# 独立部署验证记录

测试日期为 2026-11-26。使用 Debian 13 x86_64、Python 3.12.14、Flask 3.1.3、Gunicorn 27.0.1、Nginx 1.26.3。每轮测试均从单根目录 GeoMind 的 ZIP 开始，在新的临时目录解包并安装。Python 包来自与 `requirements.txt` 一致的轮包目录。未复用开发虚拟环境、登录身份、数据库或照片。

| 检查 | 运行方式与结果 |
| --- | --- |
| 包与依赖 | ZIP CRC 检查通过。创建新 venv，安装全部 13 项锁定依赖，`pip check` 通过。再次运行安装脚本后，原配置文件字节完全一致，权限为 600。首轮安装与重复安装合计约 4 秒，使用本地 wheel 缓存。 |
| 真实应用进程 | 用 `scripts/start.sh` 启动 Gunicorn。回环 HTTP 的首页、健康接口、课程接口均返回 200。课程接口顺序为整数 1 至 8。 |
| HTTPS 反向代理 | 使用随包站点配置，在高位回环端口实际运行 Nginx。测试环境调整监听端口、域名、临时目录，并加本次测试生成的证书。客户端验证证书且以 Secure Cookie 完成师生切换。 |
| 作品与师生关系 | 学生提交虚构文字，教师在同一演示房间读到相同文本。另生成有效的 2048×1400 RGB PNG，实际请求体为 8,603,723 字节。经 TLS 和反代存储后，教师下载数据与上传数据的 SHA-256 一致。 |
| 维护锁 | 服务仍运行时，备份命令被拒绝且未生成备份文件。 |
| 恢复与重启 | 停服后生成 CRC 校验通过的备份；在新目录恢复并执行数据库快速一致性检查，能读到原测试作品。重复覆盖恢复被拒绝。错误重置确认被拒绝。正确确认仅归档演示房间，主班级数据库仍在，重启后健康检查通过。 |
| 服务模板 | `systemd-analyze verify deploy/geomind-open.service` 成功。环境的 PID 1 不是 systemd，服务器重启后的自启须在目标主机验证。 |
| 依赖安全 | pip-audit 2.10.1 核对 13 个锁定版本，均返回空的已知漏洞列表。明细见 `runtime-dependencies.md`。 |

## 复跑

在解压出的 GeoMind 目录执行。第一个参数使用要检查的完整发布包路径，测试会另行解压，结束后清理临时身份、数据和自签发证书。

```bash
python3 tests/deployment_smoke.py ../GeoMind_OpenSource_v1.0.zip
```

如要覆盖实际 TLS 反代，需已安装 Nginx 和 OpenSSL；如需离线安装 Python 依赖，按部署指南准备相同 Python 版本和架构的 wheels。

```bash
python3 tests/deployment_smoke.py ../GeoMind_OpenSource_v1.0.zip --nginx /usr/sbin/nginx --wheelhouse /完整路径/wheels
systemd-analyze verify deploy/geomind-open.service
```

实际公网域名解析、Ubuntu 24.04 的 systemd 开机启动、安全组、受信 CA 证书签发与自动续期、赛事平台真实模型请求未纳入本地验证。部署指南为这些项目提供了新服务器检查点。
