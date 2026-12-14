"""Exercise a trusted GeoMind release ZIP in an entirely new directory.

Usage: python3 tests/deployment_smoke.py GeoMind_Public_v1.0.zip
Optional: --wheelhouse DIR --nginx /path/to/nginx
"""
import argparse
import contextlib
import hashlib
import http.cookiejar
import json
import os
from pathlib import Path
import signal
import socket
import sqlite3
import ssl
import stat
import struct
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
import zipfile
import zlib


def free_port():
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        return listener.getsockname()[1]


def run(args, cwd, env=None, success=True):
    job = subprocess.run(args, cwd=cwd, env=env, stdout=subprocess.PIPE,
                         stderr=subprocess.STDOUT, text=True, timeout=180)
    if (job.returncode == 0) != success:
        # Server secrets and session bodies are never needed for this check.
        raise RuntimeError(f"{args[0]} returned {job.returncode}\n{job.stdout[-1600:]}")
    return job.stdout


@contextlib.contextmanager
def server(command, cwd, ready_url, logfile, opener=None):
    opener = opener or urllib.request.build_opener()
    with logfile.open("ab") as log:
        job = subprocess.Popen(command, cwd=cwd, stdin=subprocess.DEVNULL,
                               stdout=log, stderr=log, start_new_session=True)
        try:
            for _ in range(150):
                if job.poll() is not None:
                    raise RuntimeError(f"启动失败：{logfile.read_text(errors='replace')[-1500:]}")
                try:
                    with opener.open(ready_url, timeout=1) as response:
                        if response.status == 200:
                            break
                except (OSError, urllib.error.HTTPError):
                    time.sleep(.15)
            else:
                raise RuntimeError("启动健康检查超时")
            yield
        finally:
            if job.poll() is None:
                os.killpg(job.pid, signal.SIGTERM)
                try:
                    job.wait(timeout=15)
                except subprocess.TimeoutExpired:
                    os.killpg(job.pid, signal.SIGKILL)
                    job.wait()


def api(client, base, path, method="GET", body=None):
    content = json.dumps(body).encode() if body is not None else None
    headers = {"Content-Type": "application/json", "Origin": base}
    req = urllib.request.Request(base + path, data=content, method=method, headers=headers)
    with client.open(req, timeout=15) as response:
        return json.load(response)


def artwork_upload(client, base):
    # Valid 2048 × 1400 RGB PNG. Stored DEFLATE blocks create a repeatable >7 MiB request.
    width, height = 2048, 1400
    row = bytes((x // 3) % 256 for x in range(width * 3))
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))
    pixels = zlib.compress((b"\0" + row) * height, level=0)
    raw = (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
           + chunk(b"IDAT", pixels) + chunk(b"IEND", b""))
    current = api(client, base, "/api/lesson4/state")
    payload = current["payload"]
    payload["agricultureLesson2"].setdefault("drawings", {})["chinaInitial"] = [
        {"type": "stroke", "color": "#163d32", "points": [{"x": .3, "y": .4}, {"x": .4, "y": .45}]}]
    saved = api(client, base, "/api/lesson4/state", "PUT", {
        "payload": payload, "epoch": current["epoch"], "base_revision": current["revision"],
        "operation_id": "release-smoke-first-map"})
    req = urllib.request.Request(base + "/api/lesson4/images/initial", data=raw, method="PUT",
        headers={"Content-Type": "image/png", "X-Drawing-Hash": saved["drawing_hashes"]["initial"],
                 "X-Account-Epoch": current["epoch"], "Origin": base})
    with client.open(req, timeout=30) as response:
        assert json.load(response)["ok"]
    return len(raw), hashlib.sha256(raw).digest()


def nginx_setup(nginx, root, scratch, app_port):
    proxy_dir = scratch / "nginx"
    proxy_dir.mkdir()
    for k in ("client", "proxy", "fastcgi", "scgi", "uwsgi"):
        (proxy_dir / k).mkdir()
    port = free_port()
    cert, key = proxy_dir / "cert.pem", proxy_dir / "cert.key"
    run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1",
         "-subj", "/CN=localhost", "-addext", "subjectAltName=IP:127.0.0.1",
         "-keyout", str(key), "-out", str(cert)], proxy_dir)
    site = (root / "deploy/nginx.conf").read_text()
    site = site.replace("listen 80;", f"listen 127.0.0.1:{port} ssl;")
    site = site.replace("listen [::]:80;", f'ssl_certificate "{cert}";\nssl_certificate_key "{key}";')
    site = site.replace("example.invalid", "localhost").replace("127.0.0.1:8000", f"127.0.0.1:{app_port}")
    config = proxy_dir / "nginx.conf"
    config.write_text(f"""worker_processes 1;
pid "{proxy_dir}/nginx.pid";
error_log stderr error;
events {{ worker_connections 128; }}
http {{
 client_body_temp_path "{proxy_dir}/client";
 proxy_temp_path "{proxy_dir}/proxy";
 fastcgi_temp_path "{proxy_dir}/fastcgi";
 scgi_temp_path "{proxy_dir}/scgi";
 uwsgi_temp_path "{proxy_dir}/uwsgi";
 {site}
}}
""")
    command = [str(nginx), "-e", "stderr", "-p", str(proxy_dir), "-c", str(config)]
    run(command + ["-t"], proxy_dir)
    trust = ssl.create_default_context(cafile=str(cert))
    cookies = http.cookiejar.CookieJar()
    client = urllib.request.build_opener(urllib.request.ProxyHandler({}),
                                         urllib.request.HTTPCookieProcessor(cookies),
                                         urllib.request.HTTPSHandler(context=trust))
    return command + ["-g", "daemon off;"], f"https://127.0.0.1:{port}", client, cookies


def exercise(args, scratch):
    with zipfile.ZipFile(args.archive) as z:
        assert z.testzip() is None, "压缩包完整性检查失败"
        for e in z.infolist():
            if not e.filename.startswith("GeoMind/") or ".." in Path(e.filename).parts or (
                    stat.S_ISLNK(e.external_attr >> 16)):
                raise ValueError("仅接受单一 GeoMind/ 根目录且无链接的官方工程包")
        z.extractall(scratch)
    root = scratch / "GeoMind"
    initial_env = dict(os.environ)
    if args.wheelhouse:
        initial_env["WHEELHOUSE"] = str(args.wheelhouse.resolve())
    start_time = time.monotonic()
    run(["bash", "scripts/install.sh"], root, initial_env)
    first_boot_config = (root / ".env").read_bytes()
    assert (root / ".env").stat().st_mode & 0o777 == 0o600
    run(["bash", "scripts/install.sh"], root, initial_env)
    assert (root / ".env").read_bytes() == first_boot_config
    print(f"PASS 全新 venv、锁定依赖、初始化及重复安装保留配置（{time.monotonic()-start_time:.1f} 秒）")
    # Real protected cookies can be replayed through the loopback TLS reverse proxy.
    if args.nginx:
        (root / ".env").write_text(first_boot_config.decode().replace("COOKIE_SECURE=false", "COOKIE_SECURE=true").replace("TRUST_LOCAL_PROXY=false", "TRUST_LOCAL_PROXY=true"))
    port = free_port()
    base = f"http://127.0.0.1:{port}"
    app = ["bash", "scripts/start.sh", "--port", str(port)]
    manage = [sys.executable, "scripts/manage.py"]
    layer = nginx_setup(args.nginx, root, scratch, port) if args.nginx else None
    with contextlib.ExitStack() as stack:
        stack.enter_context(server(app, root, base+"/api/health", scratch/"server.log"))
        run(manage + ["check", "--port", str(port)], root)
        plain = urllib.request.build_opener()
        counts = api(plain, base, "/api/courses")["courses"]
        assert [c["id"] for c in counts] == list(range(1, 9))
        print("PASS Gunicorn 实际监听、健康接口、课程接口（8 课）、HTML 首页")
        if layer:
            proxy, public, client, jar = layer
            stack.enter_context(server(proxy, root, public+"/api/health", scratch/"proxy.log", client))
        else:
            public, jar = base, http.cookiejar.CookieJar()
            client = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
        health = api(client, public, "/api/health")
        assert health['map_provider']=='local' and health['version']=='GeoMind-1.0'
        with client.open(public+'/assets/reading-room/catalog.json', timeout=12) as response:
            catalog=json.load(response)
        assert len(catalog['courses'])==8 and len(catalog['items'])==294
        for path in ['reading-room/index.html','reading-room/pdfjs/pdf.worker.min.mjs',
                     'lesson5-r63/jiangsu-hd.jpg','reading-room/pages/figures.html']:
            with client.open(public+'/assets/'+path,timeout=12) as response:
                assert response.read()==(root/'frontend/assets'/path).read_bytes()
                if path.endswith('.mjs'):
                    assert 'javascript' in response.headers['Content-Type']
        for removed in ['007bccd3702cf485589e.pdf','reading-room/book.json','reading-room/thumbs/0.jpg']:
            try:
                client.open(public+'/assets/'+removed,timeout=10).close()
            except urllib.error.HTTPError as exc:
                assert exc.code == 404
            else:
                raise AssertionError('旧资料仍可读取')
        article=next(v['file'] for v in catalog['items'] if v['id']==94)
        req=urllib.request.Request(public+'/assets/'+article,headers={'Range':'bytes=0-255'})
        with client.open(req,timeout=15) as response:
            payload=response.read()
            assert response.status==206 and len(payload)==256 and payload.startswith(b'%PDF-')
        print('PASS 教学资料目录、阅读器模块、原图、图文、旧整书路径失效、PDF 分段读取')
        api(client, public, "/api/demo/start", "POST", {"role":"student"})
        if layer:
            assert len(list(jar)) >= 2 and all(c.secure for c in jar)
        current = api(client, public, "/api/state")
        current["data"]["fields"]["release_test"] = "演示数据：部署备份校验"
        api(client, public, "/api/state", "PUT", {"data":current["data"],"expected_revision":current["revision"]})
        assert api(client, public, "/api/state")["data"]["fields"]["release_test"].endswith("校验")
        size, original_hash = artwork_upload(client, public)
        api(client, public, "/api/demo/start", "POST", {"role":"teacher"})
        rows = api(client, public, "/api/teacher/students")["students"]
        assert any(r["data"]["fields"].get("release_test") for r in rows)
        image_path = "/api/lesson4/teacher/image/demo_explorer/initial"
        with client.open(public + image_path, timeout=30) as download:
            assert hashlib.sha256(download.read()).digest() == original_hash
        print(f"PASS 第四课时 PNG 上传及教师下载逐字节哈希相符（{size:,} B）")
        print("PASS 学生保存及教师查看" + ("；Nginx 实际 TLS 转发、证书校验及 Secure Cookie" if layer else ""))
        run(manage + ["backup", str(scratch/"must-not-exist.zip")], root, success=False)
        assert not (scratch/"must-not-exist.zip").exists()
        print("PASS 服务运行中拒绝备份")
    backup = scratch/"snapshot.zip"
    run(manage + ["backup", str(backup)], root)
    restore_dir = scratch/"restored"
    run(manage + ["restore", str(backup),str(restore_dir)], root)
    run(manage + ["restore", str(backup),str(restore_dir)], root, success=False)
    data = root / "runtime/data"
    active_databases = list((data/"rooms").rglob("geomind.sqlite3"))
    assert len(active_databases) == 1
    with contextlib.closing(sqlite3.connect(restore_dir/active_databases[0].relative_to(data))) as conn:
        assert any("部署备份校验" in item[0] for item in conn.execute("SELECT state_json FROM student_states"))
    with zipfile.ZipFile(backup) as z:
        assert not any(Path(n).name in {".env","service.env"} for n in z.namelist())
    run(manage + ["reset-demo","--confirm","wrong"], root, success=False)
    run(manage + ["reset-demo","--confirm","RESET-DEMO-ROOMS"], root)
    assert not (data/"rooms").exists() and (data/"classroom/geomind.sqlite3").is_file()
    with server(app, root, base+"/api/health", scratch/"server.log"):
        run(manage+["check","--port",str(port)], root)
    print("PASS 停服备份、全新目录恢复原作品、阻止覆盖、房间重置保护、重启")
    print("所有数据、密钥、证书与日志均置于本次临时目录，验证结束自动清理。")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--wheelhouse", type=Path)
    parser.add_argument("--nginx", type=Path, help="本机可运行的 Nginx 程序，另需 openssl")
    args = parser.parse_args()
    args.archive = args.archive.resolve()
    args.nginx = args.nginx.resolve() if args.nginx else None
    with tempfile.TemporaryDirectory(prefix="geomind-release-") as temp:
        exercise(args, Path(temp))
