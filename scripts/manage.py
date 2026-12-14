"""Install and maintain an independent GeoMind instance (Python standard library)."""

import argparse
import contextlib
import datetime as dt
import fcntl
import json
import os
import re
import secrets
import shutil
import sqlite3
import stat
import sys
import tempfile
import urllib.request
import zipfile
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[1]
MARKER = ".geomind-open-instance"
LOCK = ".geomind-maintenance.lock"
INSTANCE_FORMAT = "geomind-open-v1"
CONFIRM = "RESET-DEMO-ROOMS"
ENV_KEY = re.compile(r"^[A-Z][A-Z0-9_]*$")
ROOM_ID = re.compile(r"^[0-9a-f]{32}$")


def config_values(path):
    if not path.is_file():
        raise ValueError(f"配置文件缺失 {path}，请先运行 init。")
    if path.stat().st_mode & 0o077:
        raise ValueError(f"配置文件允许其他用户访问，请先 chmod 600 {path}")
    values = {}
    for row, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        key, sep, value = stripped.partition("=")
        if not sep or not ENV_KEY.fullmatch(key) or key in values:
            raise ValueError(f"配置第 {row} 行无效，格式应为 KEY=value，每个键只能出现一次。")
        if len(value) >= 2 and value[0] == value[-1] and value[0] in {"'", '"'}:
            value = value[1:-1]
        values[key] = value
    return values


def data_path(values):
    supplied = values.get("DATA_DIR")
    if not supplied:
        raise ValueError("请在配置文件指定 DATA_DIR。")
    return (ROOT / supplied).resolve()


def new_marker():
    return json.dumps({"format": INSTANCE_FORMAT, "instance": secrets.token_hex(16)}) + "\n"


def verify_data(path):
    marker = path / MARKER
    if not marker.is_file() or marker.is_symlink():
        raise ValueError("数据目录缺少本工具的实例标记，请核对路径。")
    record = json.loads(marker.read_text(encoding="utf-8"))
    if record.get("format") != INSTANCE_FORMAT or not ROOM_ID.fullmatch(str(record.get("instance", ""))):
        raise ValueError("数据目录的实例标记无效。")


def init(args):
    path = args.config
    if path.exists():
        values = config_values(path)
        data = data_path(values)
        if args.data_dir and args.data_dir.resolve() != data:
            raise ValueError("指定目录与已有 DATA_DIR 不同；现有配置已保留。")
        if args.https and any(values.get(key, "").lower() != "true"
                              for key in ("COOKIE_SECURE", "TRUST_LOCAL_PROXY")):
            raise ValueError("请在现有配置启用 COOKIE_SECURE=true 和 TRUST_LOCAL_PROXY=true 后重试。")
    else:
        data = (args.data_dir or ROOT / "runtime" / "data").resolve()
        values = {}
    data.mkdir(mode=0o700, parents=True, exist_ok=True)
    marker = data / MARKER
    if marker.exists():
        verify_data(data)
    else:
        if any(data.iterdir()):
            raise ValueError("目录中有其他文件，拒绝作为新的竞赛数据目录。")
        marker.write_text(new_marker(), encoding="utf-8")
    if not values:
        path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        lines = ["# GeoMind 独立实例，保存在服务器本地。", f"DATA_DIR={data}",
                 "SESSION_SECRET=" + secrets.token_urlsafe(48),
                 "TEACHER_PASSWORD=" + secrets.token_urlsafe(24),
                 "COOKIE_SECURE=" + ("true" if args.https else "false"),
                 "TRUST_LOCAL_PROXY=" + ("true" if args.https else "false"),
                 "AI_PROVIDER=mock", "REGISTRATION_OPEN=false", "PORT=8000"]
        with path.open("x", encoding="utf-8") as output:
            output.write("\n".join(lines) + "\n")
    print(f"实例就绪，配置 {path}，数据 {data}。")


@contextlib.contextmanager
def maintenance(data):
    verify_data(data)
    with (data / LOCK).open("a+", encoding="ascii") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as exc:
            raise ValueError("服务或维护操作正在使用该目录，请先停服再试。") from exc
        yield


def start(args, values, data):
    verify_data(data)
    # The wrapper owns these settings. Other process environment is inherited.
    env = {**os.environ, **values, "DATA_DIR": str(data), "PYTHONDONTWRITEBYTECODE": "1"}
    port = checked_port(env, args.port)
    run = ROOT / ".venv" / "bin" / "gunicorn"
    if not run.is_file():
        raise ValueError("缺少 .venv/bin/gunicorn，请执行安装脚本。")
    command = [str(run), "--chdir", str(ROOT), "--bind", f"127.0.0.1:{port}",
               "--workers", "1", "--worker-class", "gthread", "--threads", "8",
               "--timeout", "90", "--graceful-timeout", "30", "--error-logfile", "-",
               "backend.app:app"]
    # util-linux flock keeps a shared lock throughout the child server's lifetime.
    exe = shutil.which("flock")
    if not exe:
        raise ValueError("缺少 util-linux 中的 flock。")
    os.execve(exe, [exe, "--no-fork", "--nonblock", "--shared", str(data / LOCK), *command], env)


def checked_port(values, override):
    port = override if override is not None else int(values.get("PORT", "8000"))
    if not 1 <= port <= 65535:
        raise ValueError("端口超出范围。")
    return port


def check(args, values):
    port = checked_port(values, args.port)
    origin = f"http://127.0.0.1:{port}"
    client = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    registry = json.loads((ROOT / "courses/registry.json").read_text(encoding="utf-8"))
    for route in ["/api/health", "/api/courses", "/"]:
        with client.open(origin + route, timeout=5) as response:
            if response.status != 200:
                raise ValueError(f"{route} 返回 {response.status}")
            if route.startswith("/api/"):
                payload = json.load(response)
                if route == "/api/health" and (payload.get("status") != "ok" or payload.get("database") is not True):
                    raise ValueError("应用报告数据库未就绪。")
                if route == "/api/courses" and (not registry or payload.get("courses") != registry):
                    raise ValueError("线上课程与此版本的注册表不一致，请核对运行版本和端口。")
            else:
                if b"<html" not in response.read(4096).lower():
                    raise ValueError("首页格式异常。")
        print(f"HTTP 200  {route}")


def backup(args, data):
    output = args.destination.resolve()
    if output.is_relative_to(data) or output.exists():
        raise ValueError("备份文件须位于数据目录之外，且文件名尚未使用。")
    if not output.parent.is_dir():
        raise ValueError("备份目标目录不存在。")
    with maintenance(data), tempfile.TemporaryDirectory(dir=output.parent) as scratch:
        tmp = Path(scratch) / "snapshot.zip"
        with zipfile.ZipFile(tmp, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=2) as z:
            for source in sorted(data.rglob("*")):
                if source.is_symlink():
                    raise ValueError("数据中发现符号链接，备份已中止。")
                if source.is_file() and source.name != LOCK:
                    z.write(source, source.relative_to(data).as_posix())
        with zipfile.ZipFile(tmp) as z:
            if z.testzip():
                raise ValueError("备份 CRC 校验失败。")
        # Publish only the complete file without overwriting a concurrent backup.
        os.link(tmp, output)
    print(f"备份已完成 {output}")


def restore(args):
    dest = args.destination.resolve()
    if dest.exists() or not dest.parent.is_dir():
        raise ValueError("请指定已有父目录下的全新目标目录。")
    with tempfile.TemporaryDirectory(dir=dest.parent) as scratch:
        data = Path(scratch) / "data"
        data.mkdir(mode=0o700)
        with zipfile.ZipFile(args.archive) as z:
            entries = z.infolist()
            if len(entries) > 100_000 or sum(i.file_size for i in entries) > 32 * 1024**3:
                raise ValueError("备份超过默认恢复容量，须由管理员另行核验。")
            if sum(i.file_size for i in entries) > shutil.disk_usage(dest.parent).free:
                raise ValueError("恢复目标空间不足。")
            for entry in entries:
                name = PurePosixPath(entry.filename)
                if (name.is_absolute() or ".." in name.parts or "\\" in entry.filename
                        or not name.parts or entry.is_dir() or entry.filename != name.as_posix()
                        or stat.S_IFMT(entry.external_attr >> 16) not in (0, stat.S_IFREG)):
                    raise ValueError("备份含不支持的路径或文件类型。")
                out = data / name
                out.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
                with z.open(entry) as src, out.open("xb") as dst:
                    shutil.copyfileobj(src, dst, 1024 * 1024)
        verify_data(data)
        for db in data.rglob("*.sqlite3"):
            with contextlib.closing(sqlite3.connect(db.as_uri() + "?mode=ro", uri=True)) as conn:
                if conn.execute("PRAGMA quick_check").fetchall() != [("ok",)]:
                    raise ValueError("数据库一致性检查失败。")
        data.rename(dest)
    print(f"已恢复到新目录 {dest}，当前服务的数据目录未更改。")


def reset(args, data):
    if args.confirm != CONFIRM:
        raise ValueError(f"请显式提供 --confirm {CONFIRM}。")
    with maintenance(data):
        rooms = data / "rooms"
        if not rooms.exists():
            print("当前没有演示房间。")
            return
        if rooms.is_symlink() or not rooms.is_dir():
            raise ValueError("房间目录异常。")
        # Rename only the dedicated sandbox tree; other teaching records stay in place.
        now = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        dst = data.parent / f"rooms-before-reset-{now}-{secrets.token_hex(3)}"
        rooms.rename(dst)
    print(f"演示房间已归档至 {dst}。再次进入体验会创建新的演示数据。")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", type=Path,
                        default=Path(os.getenv("GEOMIND_ENV_FILE", ROOT / ".env")))
    commands = parser.add_subparsers(dest="command", required=True)
    setup = commands.add_parser("init")
    setup.add_argument("--data-dir", type=Path)
    setup.add_argument("--https", action="store_true")
    for name in ("start", "check"):
        commands.add_parser(name).add_argument("--port", type=int)
    commands.add_parser("backup").add_argument("destination", type=Path)
    restore_parser = commands.add_parser("restore")
    restore_parser.add_argument("archive", type=Path)
    restore_parser.add_argument("destination", type=Path)
    commands.add_parser("reset-demo").add_argument("--confirm", required=True)
    args = parser.parse_args()
    os.umask(0o077)
    args.config = args.config.resolve()
    if args.command == "init":
        init(args)
    elif args.command == "restore":
        restore(args)
    else:
        values = config_values(args.config)
        data = data_path(values)
        if args.command == "start":
            start(args, values, data)
        elif args.command == "check":
            check(args, values)
        elif args.command == "backup":
            backup(args, data)
        else:
            reset(args, data)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, sqlite3.Error, zipfile.BadZipFile) as err:
        sys.exit(str(err))
