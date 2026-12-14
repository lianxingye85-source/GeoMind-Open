# 开发和验证新的课时

正式目录由 `courses/registry.json` 定义。启动服务时，后端读取注册表。浏览器从 `/course-registry.js` 取得同一份元数据，接口客户端可调用 `GET /api/courses`。八个成熟课时保留原来的交互程序。开发示例在 `course-template/`，默认没有学生或教师入口。

## 编号与旧版模式

| 公开编号 | 内部模式 mode | 作品来源 |
| --- | ---: | --- |
| CASE_001 | 1 | 主档案 fields、completed，复电含证据与路线 |
| CASE_002 | 4 | topic1Lesson2、PK 与小组记录、签发档案 |
| CASE_003 | 2 | agriculture、区域图件与修订 |
| CASE_004 | 8 | agricultureLesson2、专课版本化同步与画线作品 |
| CASE_005 | 3 | huaihe、选线方案、沙盘与课时作品 |
| CASE_006 | 5 | 第六课时服务保存的判断、证据、讨论与路线 |
| CASE_007 | 6 | defense.l1、选择题修订、海域调查简报 |
| CASE_008 | 7 | 第八课时服务保存的诊断、质询与作品 |

`id` 是公开课序，`mode` 是原有课堂界面切换使用的值。已有映射关系不能互换。`key` 是师生调度对应的课程名称，`code` 是稳定的接口标识。`stages` 必须包括四个环节。主界面的深绿、米金样式在 `frontend/index.html` 及 `frontend/assets/upgrade32/`。原内联课程程序按原执行顺序抽取到 `frontend/assets/application/`，地图、讨论和专课界面分布在 `frontend/assets/lesson*/`。

## 跑通示例

在工程根目录执行。测试创建独立的临时 SQLite 课堂，先确认正式目录为八课时，再给临时课堂装入 `CASE_DEMO`。它依次提交四份虚构作品，核对修订号，并切换教师身份检查导出。退出后临时数据库自动清理。

```bash
.venv/bin/python course-template/test_template.py
```

要在浏览器试用，可复制一份完整工程并使用独立的 `DATA_DIR`，再在副本的根目录执行以下命令。脚本检查 ID、模式、显示编号及名称是否已占用。保存后重启副本服务。

```bash
.venv/bin/python - <<'PY'
from pathlib import Path
import json
path = Path("courses/registry.json")
courses = json.loads(path.read_text())
new = json.loads(Path("course-template/manifest.json").read_text())
for key in ("id", "mode", "code", "number", "key"):
    if any(existing[key] == new[key] for existing in courses):
        raise SystemExit(f"已使用 {key} = {new[key]}")
path.write_text(json.dumps(courses + [new], ensure_ascii=False, indent=2) + "\n")
PY
```

进入学生体验，案卷目录末尾显示「校园里，两处地表怎样比较？」。依次提交四段观察，两次返回目录可以比较完成数。教师在调度页的「拓展管理」入口可以控制四个环节、逐生查看回答并下载 JSON。整课开放状态还受原调度页「整课开放管理」控制。开发完成后，参赛工程继续使用原八条注册项。

## 将观察题换成地图任务

`manifest.json` 定义案名、任务说明、四个环节及对应问题。`extension: true` 启用拓展作品和教师读取接口。`number` 用于卡片显示，`tags`、`path` 与 `total` 使用示例的结构。新编写的教学材料应保留出处和分发条件，在 `THIRD_PARTY_NOTICES.md` 中登记。

`student.html` 是扩展页面示例。按代码区分不同课时的页面时，应在服务端按已注册代码选定固定模板。用户提供的 URL 参数、文件名或提示词不能作为文件路径拼接。表单内容通过 `textContent` 或 `value` 显示。

成熟课时的地图逻辑可在现实任务相同的情况下复用。例如第六课时的 `HuaiheLineMap73.mount(container, options)` 接收底图地址、只读状态、坐标线数组及 `onChange` 回调，可按教师或学生身份绘制和回看同一幅底图。组件定义在 `frontend/assets/application/lesson6-r73-script.js`，其中同时装载了第六课时专用业务。要在独立页复用，应先把文件开头的独立地图模块连同样式拆出，保留成熟课时原有的加载顺序及坐标约定。用地图宽高归一化后的点位记录轨迹。在不同屏幕大小下重放一条相同的线，确认图像尺寸、缩放、平移及触控坐标一致。

## 保存、权限与 AI

- 学生进入 `/extensions/<code>` 后，请求 `GET /api/extensions/<code>/state` 恢复进度和环节状态。
- 示例按 `value.answers` 的阶段键保存短文本。提交到同一路径的 PUT 请求须包含 `stage`、`expected_revision` 和 `value`，成功回执带有新的 `revision`。先等待回执再标记完成。出现 409，保留草稿并重新核对服务器版本。
- 教师专用的 `GET /api/extensions/<code>/export` 返回当前课堂该课时的学生提交。下载演示数据时保留演示标记。开发图片任务应在独立服务端校验作品类型、尺寸、所有者和课时，用相应的图件接口存取作品。
- 在需要 AI 的环节，可调用同源的 `POST /api/ai`，传注册表中数值型 `course`、当前 `stage`、`stream` 及 `messages`。访问限制以服务器返回为准。扩展示例只包含观察与提交，若为其接入 AI，需要同时在教师端「设置各环节 AI」中纳入新的课程，再测试关闭环节、失败提示与非 AI 提交。模型端点和凭据只配置在服务端。

新增专课状态字段或图件时，同步验证跨账号不可读取、关闭阶段拒绝提交、重试不增加重复作品，以及教师所取图件与学生保存内容一致。发布前再用完整工程 ZIP 冷启动一次。

第一、二课时的第三环节保留两条可复核的流程。正常 AI 评价绑定学生实际提交的方案或证据卡。该次请求失败后，学生可重试，亦可读教师线索卡，提交自己的补证或核验记录后再进入讨论。第一课时在作品字段保存核验方式、方案签名及补证。第二课时在讨论前快照保存核验方式、证据卡时间与个人记录，教师可导出。可用 `python tests/browser_case001.py --offline` 和 `python tests/browser_case002.py` 验证教师关闭 AI 的实际效果。
