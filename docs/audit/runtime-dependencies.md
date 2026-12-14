# Python 运行依赖及检查记录

发布包仅提供锁定清单，安装时从 Python 软件包索引或管理员提供的 wheel 目录获取。版本和许可证根据实际安装包中的 METADATA 与许可证文本整理。依赖的许可证适用于对应上游软件。

| 软件包 | 发布锁定版 | 许可证 | 来源 |
| --- | --- | --- | --- |
| blinker | 1.9.0 | MIT | [PyPI](https://pypi.org/project/blinker/1.9.0/) |
| certifi | 2026.11.20 | MPL-2.0 | [PyPI](https://pypi.org/project/certifi/2026.11.20/) |
| charset-normalizer | 3.5.3 | MIT | [PyPI](https://pypi.org/project/charset-normalizer/3.5.3/) |
| click | 8.5.1 | BSD-3-Clause | [PyPI](https://pypi.org/project/click/8.5.1/) |
| Flask | 3.1.3 | BSD-3-Clause | [PyPI](https://pypi.org/project/Flask/3.1.3/) |
| gunicorn | 27.0.1 | MIT | [PyPI](https://pypi.org/project/gunicorn/27.0.1/) |
| idna | 3.20 | BSD-3-Clause | [PyPI](https://pypi.org/project/idna/3.20/) |
| itsdangerous | 2.2.0 | BSD-3-Clause | [PyPI](https://pypi.org/project/itsdangerous/2.2.0/) |
| Jinja2 | 3.1.6 | BSD-3-Clause | [PyPI](https://pypi.org/project/Jinja2/3.1.6/) |
| MarkupSafe | 3.0.4 | BSD-3-Clause | [PyPI](https://pypi.org/project/MarkupSafe/3.0.4/) |
| requests | 2.34.2 | Apache-2.0 | [PyPI](https://pypi.org/project/requests/2.34.2/) |
| urllib3 | 2.8.0 | MIT | [PyPI](https://pypi.org/project/urllib3/2.8.0/) |
| Werkzeug | 3.1.9 | BSD-3-Clause | [PyPI](https://pypi.org/project/Werkzeug/3.1.9/) |

2026-11-26 使用 pip-audit 2.10.1 查询了 requirements.txt 的 13 项依赖，返回 13 项、每项已知漏洞列表为空。查询仅包含公开的软件包名及其版本。结果对应本次核查时点和漏洞库覆盖范围。复查命令可在单独的审计虚拟环境运行。

```bash
python -m pip install pip-audit
pip-audit --disable-pip --no-deps -r requirements.txt
```

历史部署使用 Flask 3.1.2。本版升级到含会话缓存头修复的 3.1.3，并实际安装了所有锁定依赖。[Flask 官方安全公告 GHSA-68rp-wp8r-4726](https://github.com/pallets/flask/security/advisories/GHSA-68rp-wp8r-4726)
