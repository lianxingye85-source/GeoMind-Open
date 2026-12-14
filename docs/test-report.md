# GeoMind 开源版测试报告

**最新结果见 [v1.0 复验报告](verification-1.0.md)。** 本页为早期内部基线测试。2026 年 12 月 6 日的五课时修改、逐条复验及当次并发结果见[部署定版验收](competition/定版验收.md)。

2026 年 11 月 26 日，在全新的虚构课堂中验证前八课时。使用 Chromium 操作学生端与教师端，在独立 HTTP 会话中核对服务器保存内容、角色权限及下载文件。第一、四、五、六、七、八课时完成四环节浏览器实操。第二、三课时分别验证时序地图与双人 PK、江苏划区与教师作品提取。30 名学生并发测得 247 个计时请求全部成功，教师收齐 30 份作品，逐份校验图片内容。

## 环境与方法

| 项目 | 条件 |
| --- | --- |
| 服务 | Debian GNU/Linux 13 x86_64，Python 3.12.14，SQLite 3.53.1，Flask 3.1.3，Gunicorn 27.0.1。测试环境可用 9 个逻辑 CPU，系统报告约 9.73 GiB 内存。 |
| 客户端 | Chromium Headless Shell 156.0.8078.79、Playwright 1.62.0。常用视口 1366×768 与 1920×1080。第五课三维工作台使用 Chromium 的软件 WebGL。 |
| 数据 | 临时空目录、随机会话签名与临时密码。普通课堂通过教师口令和班级加入码建立，公开体验通过独立 Cookie 建立。测试账号、作答、图片、留言和模型回复均为生成数据。 |
| 可重复性 | 常规回归在独立进程启动临时 Gunicorn，浏览器操作后的关键记录通过 HTTP 或教师端下载再读回。AI 故障使用本地模拟上游。并发测试用 30 个不同 Cookie，非 30 个浏览器窗口。干净 ZIP 的下载、解压、安装与代理验证另有独立记录。 |

## 八课时验收

| 课时 | 浏览器实际操作、核验结果 | 复现脚本 |
| --- | --- | --- |
| CASE 001 | 填写初始判断，两次手绘，阅读四幅图，小组讨论与模拟 AI 协查，提交并签发。服务器记录四环节，刷新后签发文本一致。 | [第一课](../tests/browser_case001.py) |
| CASE 002 | 依次查看 1990、2000、2010、2020 四个时间点，三组相邻年份图均加载。两个独立学生从页面匹配、确认，各答 8 题。教师报告保留两人正确率、时间和逐题作答。测试用接口预置前置案卷和证据卡。另验证对战期间 AI 禁用、重复答题不跳题。 | [双人浏览器](../tests/browser_case002.py)、[接口](../tests/test_flows.py) |
| CASE 003 | 填写观察表，在江苏底图绘制并保存一条线。教师端按需打开该作品，导出 JSON 和 296224 字节 PNG，JSON 坐标与学生所存笔画一致，PNG 文件完整。 | [第三、七课](../tests/browser_case03_07.py) |
| CASE 004 | 绘制个人初图，再为 A–D 四组分别画线并选证据。实际进入、退出全屏，小组发言后重画四条线，调透明度查看对照。离线输入答案、恢复网络并提交，签发后服务端四环节齐全，下载 640211 字节合成 PNG，刷新后文书一致。教师展示选择、教师按同一学生提取图像、重复操作和冲突另有接口测试。 | [第四、五课](../tests/browser_courses.py)、[接口](../tests/test_flows.py) |
| CASE 005 | 翻阅两页导入材料，提交初判与观察图，在旧道、新道、入江三方案上分别绘线。操作三维地形开挖并提交含 15 个点的定版路线，翻看开挖前后对照，讨论并修订后提交最终图、反思。服务器确认四个环节，签发页两张作品均可显示、下载；最终路线图为 626920 字节，三维定版图为 228899 字节。两名普通学生同室同步地形修改及重试另有接口测试。 | [第四、五课](../tests/browser_courses.py)、[接口](../tests/test_flows.py) |
| CASE 006 | 初判冻结，画入江、入海两条线，完成 5.5% 计算、分组讨论和模拟 AI 追问，改变初始判断并签发。教师下载 JSON，与学生四环节、绘图、留言和 AI 记录逐项核对。 | [第六课专项](audit/case006-browser.md) |
| CASE 007 | 地图标记、四道海洋知识题、调查计划，保留枢纽题首次选项及订正；保存两组证据、签发简报。读回学生记录，核对标记、首答、订正、证据和签发时间。 | [第三、七课](../tests/browser_case03_07.py) |
| CASE 008 | 完成 36 道分阶段题目与订正，进行海峡诊断、匿名对照，检查三类地图标记与撤销，签发后导出学生 PNG、JSON。三个普通学生跨浏览器验证同组消息与异组匿名卡。教师整包导出含 9 份 CSV、可读取的 PNG；末轮连续三次导出未还原图件为 0。 | [第八课专项](audit/case008-browser.md) |

学生签发和教师提取的画面来自本次测试。[第一课签发](screenshots/case001-signed.png) · [第三课教师绘图](screenshots/case003-teacher-drawing.png) · [第四课两版叠图](audit/screenshots/case004-overlay.png) · [第五课三维工作台](audit/screenshots/case005-terrain.png) · [第六课签发](audit/screenshots/case006-signed.png) · [第七课订正](screenshots/case007-correction.png) · [第八课标记](audit/screenshots/case008-markers.png) · [第八课签发](audit/screenshots/case008-signed.png)。

## 权限、存储与模型

- 19 个自动用例全部通过，包括 8 个 HTTP 课堂场景、7 个 Flask 模型策略与故障场景、4 个导出与身份保护用例。检查了服务端和浏览器侧 CSV 对公式形态文本的字面值处理，并确认学生填写的姓名不能替换会话所属账号。目录及教师控制只出现八课时，第九课及未注册模板直达接口未开放。独立模板在临时注册配置中经过进入、四环节提交和导出验证。[课时模板测试](../course-template/test_template.py)
- 访客不能读取作答，普通学生不能读教师汇总、操作教师闸门或下载他人图件；缺少加入码无法注册。无效角色、超长体及跨站体验请求在分配教室前被拒绝；同一访客切换师生身份复用同一间，达限时新访客收到明确提示。两间演示教室的教师设置互不影响，正式测试课堂的设置也保持独立。退出后原浏览器不可读取学生记录，重新登录可取回先前确认的成果。
- 同一写操作重试返回原修订号，旧基线版本的不同写操作被拒绝。浏览器模拟断网期间输入草稿、恢复后继续提交，以及浏览器刷新；30 个并发学生分别保存独立状态，并通过教师侧图片哈希逐人核对。
- AI 实测包括无密钥模拟交互、按课时和环节启停、关闸拒绝、PK 禁调、第六课先独立判断、并发占满拒绝、每分钟配额耗尽后仍能正常保存作业。用本地替身检验 OpenAI 兼容请求、分块 SSE 读取转浏览器流、中断时返回错误且释放并发名额、连接超时只重试一次、上游 503 和未配置模式的出错响应。赛事指定模型的账号、请求配额、服务地址和正式响应须在取得授权后另行联调。[AI 测试](../tests/test_ai.py)
- 浏览器回归曾发现第一课页面显示四环节而服务端只计三个、第五课首次点击可能无响应、仅查看已定版地形的开挖前后对照会撤销提交。修复后在新房间重走完整课程，分别核对服务端四环节和最终作品。
- 公开素材仅按发行包列明的权利与替代范围验收。可加载示意图不代表已取得原始照片、扫描件、地图或高程数据的再分发授权。原件授权和教学精读所需材料见[素材审计](audit/materials.md)及[权利说明](../THIRD_PARTY_NOTICES.md)。

第一、第二课另以真实 HTTP 403 验证教师关闭 AI 后的学习路径。学生读教师线索卡、写个人核验，继续讨论、签发或参加 PK，服务器将这项操作记录为本地核验。

## 30 人并发

单个 Gunicorn worker、8 个 gthread 线程，回环 HTTP。先建立 30 个独立账号，再同时登录、拉取首页和目录、进入第四课。30 人在屏障处等待后同时保存带笔画的第一阶段作业，随后复发相同操作、各上传约 2.45 MiB 的独立有效 PNG 并读回。教师同时访问轻量汇总。结束后按账号下载 30 张图，对比 SHA-256；逐人检查教师所见完成环节和修订号。

| 计时动作 | 发行版请求数 | 发行版 P50，毫秒 | 发行版 P95，毫秒 | 恢复基线 P95，毫秒 |
| --- | ---: | ---: | ---: | ---: |
| 登录 | 30 | 296.73 | 513.72 | 612.10 |
| 首页文档 | 30 | 133.84 | 300.08 | 423.37 |
| 课时目录 | 30 | 59.13 | 98.41 | 96.59 |
| 读取环节数据 | 30 | 103.83 | 135.59 | 99.76 |
| 同时提交阶段 | 30 | 82.43 | 178.57 | 144.80 |
| 同一操作重试 | 30 | 99.60 | 118.61 | 78.13 |
| 上传 PNG | 30 | 239.96 | 451.95 | 620.17 |
| 学生读回 | 30 | 193.71 | 262.77 | 423.71 |
| 教师轻量汇总 | 7 | 86.42 | 337.57 | 444.09 |

本次发行版 247/247 个计时请求成功（100%，错误 0%），总阶段用时 1.457 秒。另行校验 30/30 份成果各有且仅有一版，30/30 张 PNG 字节内容一致；共上传 77,003,935 字节。每 50 毫秒采样 Gunicorn 进程树，记录 CPU 5.52 秒，RSS 峰值 270.9 MiB，含共享页重复计数。

历史基线使用同机、同类虚构数据、相同并发脚本及旧目录端点；耗时 1.724 秒，CPU 5.10 秒，RSS 峰值 279.7 MiB，教师汇总轮询 9 次，作品和 PNG 同样各 30/30 份。发行版这次首页、上传及教师汇总的 P95 较低，状态读取、提交和重试的 P95 较高。两次单轮短测不能代表公网尾延迟或整节课持续负载，也不能推断所有环境下的性能差异。[原始统计](audit/performance.json) · [负载脚本](../tests/load_classroom.py)。

## 部署与未验证项

从单根目录 ZIP 解压、新建 venv、安装锁定依赖，经真实 Gunicorn、Nginx 及本地 TLS 启动。经代理上传 8,603,723 字节 PNG 并由教师原样下载，已测试停服备份、恢复与重启。13 个锁定依赖均经 pip-audit 查询。目标阿里云 Ubuntu 主机、域名解析、公网证书续期、systemd 开机启动、赛事真实模型及其他浏览器/显卡组合留待目标环境确认。[部署实测](audit/deployment-verification.md) · [依赖审计](audit/runtime-dependencies.md) · [现场核查事项](audit/known-issues.md)。

## 复跑

在解压后的工程根目录，按 README 安装运行依赖，再运行以下命令。浏览器侧 CSV 单元测试还需 Node.js；缺少 Node.js 时该项会显示跳过。脚本创建临时课堂，结束时清理。

```bash
.venv/bin/python -m unittest discover -s tests -p 'test_*.py' -v
.venv/bin/python course-template/test_template.py
.venv/bin/python tests/load_classroom.py --users 30
```

浏览器测试另需 Playwright 和 Chromium。已有兼容浏览器可设置环境变量；下例用 Playwright 安装的 Chromium。浏览器测试与服务依赖可使用同一个虚拟环境。独立部署验证方法见部署实测记录。

```bash
.venv/bin/python -m pip install playwright==1.62.0
.venv/bin/python -m playwright install chromium
export CHROMIUM_PATH="$(.venv/bin/python -c 'from playwright.sync_api import sync_playwright; p=sync_playwright().start(); print(p.chromium.executable_path); p.stop()')"
export CHROMIUM_BIN="$CHROMIUM_PATH" CHROMIUM_EXECUTABLE="$CHROMIUM_PATH"
.venv/bin/python tests/browser_case001.py
.venv/bin/python tests/browser_case001.py --offline
.venv/bin/python tests/browser_case002.py
.venv/bin/python tests/browser_case03_07.py
.venv/bin/python tests/browser_courses.py
.venv/bin/python tests/browser_case006.py
.venv/bin/python tests/browser_case008.py
```
