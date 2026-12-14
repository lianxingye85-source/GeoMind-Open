# GeoMind API

所有路径以当前站点根地址为起点。除 PNG 文件与可下载的导出外，写操作采用同源 JSON。浏览器使用服务端签名 cookie 保持会话；学生标签页在历史客户端需要的请求中同时携带 `X-GeoMind-Student-Token`。不要把登录口令、cookie、标签页令牌写入教学材料或错误日志。演示入口由 `PUBLIC_DEMO` 控制，同一浏览器可切换师生角色观察同一份模拟作品；其他访客拥有各自的模拟课堂。

## 四步调用示例

同一浏览器控制台中运行。示例会修改本浏览器的虚构演示数据。

```javascript
async function api(path, method = "GET", value) {
  const init = { method, credentials: "same-origin" };
  if (value !== undefined) {
    init.headers = { "Content-Type": "application/json" };
    init.body = JSON.stringify(value);
  }
  const response = await fetch(path, init);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error?.message || body.error || response.status);
  return body;
}
await api("/api/demo/start", "POST", {role: "student"});
const current = await api("/api/state");
current.data.fields.example = "演示数据：两侧人口点位疏密不同。";
const receipt = await api("/api/state", "PUT", {
  expected_revision: current.revision,
  data: current.data
});
const hint = await api("/api/ai", "POST", {
  course: 1, stage: 1, messages: [{role: "user", content: "请提示该对照哪两项证据。"}]
});
await api("/api/demo/start", "POST", {role: "teacher"});
const lesson = "专题一·第一课时";
const status = await api("/api/classroom/gates", "POST", {
  gates: {[lesson]: [true, true, false, false]}
});
console.log(receipt.revision, hint.choices[0].message.content, status.gates[lesson]);
```

上例用新的隔离库和模拟 provider 实际执行对应 HTTP 请求。通用写回返回 `{"ok":true,"revision":2}`。示例中的教师调度返回有 `session`、`courses`、`gates` 的完整状态，更新后的第一课为 `[true,true,false,false]`。AI 的非流式答案在 `choices[0].message.content`；请求体使用 `"stream":true` 时返回逐行 NDJSON，每行含 `type:"delta"` 与 `text`，最后一行为 `{"type":"done"}`。模拟访客只使用模拟响应。

## 保存与导出约定

- 通用记录先 GET，修改返回值的副本，再带当前 `expected_revision` 写回。已重复接收的相同内容可返回 `duplicate:true`。遇到冲突，先读取最新状态并让用户保留自己的草稿。
- 第四课先保存矢量坐标，得到 `drawing_hashes` 与版本，再以同一槽位和账户代际保存 PNG。独立 PNG 接口上限 12 MiB，宽、高各不超过 4096 像素，校验 PNG 块的 CRC 和 IEND。前后两次绘图均由后端返回的摘要关联。支持从 `GET /api/lesson4/state` 取得 `epoch`。不同内容必须使用新的操作编号；超时重发沿用原编号和原正文。
- 第五课的槽位有 `observation, old, new, river, revision, reflection, ai, legacy, initial, rough, terrain, finalmap`；每次只提交一个槽位。第六课的阶段键为 `inquiry, evidence, discussion, future`。第八课的实体同时保留前次作答、修订与讨论所需字段，因此读、改、存时应携回完整 `value`。
- 分课讨论沿用 `CASE001` 等早期键；目录 API 的稳定代码为 `CASE_001` 等，环节调度与 `course-students54` 使用注册表的中文 `key`，`course-export76` 和 `course-export77` 路径使用课时数字编号。各接口允许的取值由下表标明。
- 第六课教师文本包可请求 `GET /api/course-export77/6?format=zip`。第八课完整个案文件可请求 `GET /api/lesson8/export75?format=zip`。`GET /api/course-export76/8` 返回浏览器绘图与分表需要的 JSON 清单。下载响应应按实际 Content-Type 或 Content-Disposition 保存。演示响应带 `X-GeoMind-Data: fictional-demo`。

### 教师端批量导出

所有请求均需本课堂有效教师会话。演示教师只能读取自己的演示库。以下示例接续上文的教师登录状态，读取第二课包含小组互动和 PK 的记录。

```javascript
const archive = await api("/api/teacher/course-students54", "POST", {
  course: "专题一·第二课时", known: {}, export: true
});
const records = archive.students.map(s => s.data.courseArchive);
```

| 课时 | 教师端读取方式与字段 |
| --- | --- |
| 1、2、3、7 | 向 `/api/teacher/course-students54` 发送上述请求。指定 `export:true` 会忽略 `known` 的增量筛选，返回当前启用账号及对应课时的记录。`students[].data.courseArchive.feedback` 为课后留言。1 至 3 课的 `memberships` 与 `messages` 按账号版本收集本课不同轮次的分组、发言和成果，省略入组凭证。第二课另有旧版讨论和 `pk`，每场含题包、题目、本人逐题选择与用时、正确题数、总毫秒数和比赛状态。旧 PK 以用户名和注册时间核对，原表未保存账号版本。 |
| 4 | `GET /api/lesson4/teacher/summary?light=1` 取名单，按账号读取 `/api/lesson4/teacher/student/<username>?export=1`。返回当前 `payload`、图片版本信息、`feedback` 与 `history`。修订表仅保留最近至多 10 次记录。另从 `/api/lesson4/teacher/discussion/<username>` 读取讨论与分享快照。 |
| 5 | `GET /api/lesson5/teacher/summary` 后逐人读取 `/api/lesson5/teacher/student/<username>`。返回槽位、历史、本人发送的文字与分享图、完成状态和 `feedback`。 |
| 6、8 | 完整图件导出分别读取 `GET /api/course-export77/6` 和 `GET /api/course-export76/8`。响应中的 `entries` 提供文件名与文本，`drawings` 提供底图和可绘制的归一化坐标。两个接口均读取当前数据库的本课历史和停用账号数据。浏览器负责生成 PNG、整理索引与核对清单。 |

服务端的 JSON 清单支持 HTTP gzip 协商。批量响应预先生成后发送，压缩或编码后的暂存文件超过 2 MiB 会转到系统临时目录，响应关闭后释放。该阈值仅适用于响应缓冲，准备课时快照和绘图仍需内存。客户端应按 `Content-Encoding` 处理响应，浏览器使用 `fetch().then(r => r.json())` 可自动解压。

第六、八课的 `counts.unrenderedDrawings` 记录服务端未能还原的绘图项数。浏览器把它与本地生成失败数合并，写入 ZIP 内的 `export-result77.json`。同一人同一图形可被多个历史版本引用。第八课的底图或坐标无法识别时，其原始字段保留在 `all-data.json`，详见 `warnings` 和生成的 `export-issues.csv`。遇到无法按课时区分的旧全局存档时，仅记录提示。

## 错误处理

| HTTP | 使用场景 |
| --- | --- |
| 400 / 422 | 参数、数据结构或必答内容校验未通过；读取错误说明，保留当前输入。 |
| 401 / 403 | 会话或账户失效、角色权限不足、课程/AI 未开放或跨站写入被拒绝。 |
| 404 / 410 | 对象或课程不存在，或历史控制入口已经停用。 |
| 409 | 修订号、操作编号、轮次冲突；PK 中的 AI 暂停也会返回此状态。 |
| 413 / 423 | 上传过大，或专课提交的阶段尚未开放。 |
| 429 | 登录尝试、AI 频率、日配额或并发限制。 |
| 502 / 503 / 504 | 上游响应异常、服务未配置/暂时不可用、超时。 |
| 507 | 所属演示课堂的可写存储额度已满。 |

业务错误通常以 `{"error":"说明"}` 返回，模型接口还使用 `{"error":{"message":"说明"}}`。错误对象可能另外带服务器最新版本、冲突代码或缺失字段。第六课须先冻结初次判断才可向 AI 提问。

## 路由索引

此表按发布工程运行时的 Flask 路由表生成，列出 108 项 API 方法组合。HEAD 与 OPTIONS 由框架处理。课时 URL 中的修订号是原客户端的接口契约。

### 账号、教学调度与公共服务

| 方法 | 路径 | 调用身份 | 字段与用途 |
| --- | --- | --- | --- |
| POST | `/api/ai` | 学生 | course、stage、messages；可选 stream。返回 choices 或 NDJSON。 |
| POST | `/api/auth/change-password` | 学生 | old_password、new_password，限定当前学生本人。 |
| POST | `/api/auth/logout` | 公开入口 | 撤销当前会话；返回 ok。 |
| POST | `/api/auth/register` | 公开入口 | username、password、join_code，可选 initial_state。注册开关与邀请校验由服务器配置。 |
| GET | `/api/auth/session` | 公开入口 | 查询当前 role、username、demo 和账号代际；已登录学生可取得本标签页凭证。 |
| POST | `/api/auth/student-login` | 公开入口 | username、password → 本人 data、revision、账号代际及标签页凭证。 |
| POST | `/api/auth/teacher-login` | 公开入口 | password → ok；会话角色设为教师。 |
| GET | `/api/classroom/ai` | 公开 | GET→rules；POST 传 course 数字编号与 stages（四个布尔值）。 |
| POST | `/api/classroom/ai` | 教师 | GET→rules；POST 传 course 数字编号与 stages（四个布尔值）。 |
| POST | `/api/classroom/courses` | 教师 | courses 为课时 key → 布尔值映射，返回课堂状态。 |
| POST | `/api/classroom/gates` | 教师 | gates 为课时 key → 四个布尔值映射，可带 session 做轮次校验。 |
| POST | `/api/classroom/join` | 学生 | 可带当前 session；返回本人的组别、成员、消息与下一步所需 token。 |
| POST | `/api/classroom/message` | 学生 | token、text；将文本发给自己的讨论组。 |
| POST | `/api/classroom/new-session` | 兼容入口 | 保留兼容入口。请求返回 409，重新分组应走对应课时的 reset。 |
| GET | `/api/classroom/room` | 学生 | 查询参数 token；刷新本组成员与讨论。 |
| GET | `/api/classroom/status` | 公开入口 | 读取会话、组额、开放课程及环节，canManage 表示是否为教师。 |
| GET | `/api/courses` | 公开入口 | 返回 courses 数组，含 id、code、key、title 和四个 stages。 |
| POST | `/api/demo/start` | 公开入口 | role 为 student 或 teacher；成功后设置演示课堂和角色 cookie。 |
| GET | `/api/fix33/health` | 公开 | 课程模块的兼容健康探针，返回版本与运行状态。 |
| GET | `/api/health` | 公开 | 应用与数据库状态、已配置的模型类型及地图配置标志。 |
| GET | `/api/lesson-feedback` | 学生 | GET 查询 course；POST 传 course、message，写入本人课时留言。 |
| POST | `/api/lesson-feedback` | 学生 | GET 查询 course；POST 传 course、message，写入本人课时留言。 |
| GET | `/api/state` | 学生 | GET 返回 data、revision；PUT 传 data，建议带 expected_revision，返回 ok、revision。 |
| PUT | `/api/state` | 学生 | GET 返回 data、revision；PUT 传 data，建议带 expected_revision，返回 ok、revision。 |
| POST | `/api/state-beacon` | 学生 | 通用保存的兼容入口，字段同 PUT /api/state。 |
| GET | `/api/upgrade32/health` | 公开 | 课程模块的兼容健康探针，返回版本与运行状态。 |

### 分课讨论

| 方法 | 路径 | 调用身份 | 字段与用途 |
| --- | --- | --- | --- |
| GET | `/api/course-groups73/<course>/discussions` | 教师 | 查询 session、group、after；返回分页讨论记录和游标。 |
| POST | `/api/course-groups73/<course>/join` | 学生 | 可带 session，成功取得本轮组别及 token。 |
| POST | `/api/course-groups73/<course>/message` | 学生 | token、kind、content 或 text；支持 message、result、personal。 |
| POST | `/api/course-groups73/<course>/reset` | 教师 | 可带 session；更新此课分组轮次。 |
| GET | `/api/course-groups73/<course>/room` | 学生 | 查询 token；返回组员与本组消息。 |
| GET | `/api/course-groups73/<course>/status` | 公开入口 | 查询轮次及课堂开关。course 仅支持 CASE001、CASE002、CASE003。 |

### 第二课与 PK

| 方法 | 路径 | 调用身份 | 字段与用途 |
| --- | --- | --- | --- |
| POST | `/api/case002/sign` | 学生 | report 含 caseId（CASE 002）、national、internal、signedAt。成功返回 ok、signedAt。 |
| GET | `/api/lesson2-fix35/health` | 公开 | 课程模块的兼容健康探针，返回版本与运行状态。 |
| POST | `/api/lesson2-fix35/message` | 学生 | token、kind、content；提交消息、个人结论或小组成果。 |
| GET | `/api/lesson2-fix35/room` | 学生 | 查询 token，读取当前讨论组。 |
| POST | `/api/lesson2-fix36/control` | 教师 | 保留的教师旧入口，返回 410。 |
| GET | `/api/lesson2-fix36/discussions` | 教师 | 查询 session、group、after；返回分组讨论记录。 |
| GET | `/api/lesson2-fix36/health` | 公开 | 课程模块的兼容健康探针，返回版本与运行状态。 |
| GET | `/api/lesson2-fix36/pace` | 师生 | 返回当前 PK 轮次、阶段和 serverNow。 |
| POST | `/api/lesson2-fix36/pk` | 学生 | session、action；匹配时可带 pack，加入/准备/轮询带 code，答题带 index、choice。 |
| POST | `/api/lesson2-fix36/pk-presence` | 学生 | token、open 布尔值，登记小游戏页面的打开/关闭状态。 |
| GET | `/api/lesson2-fix37/health` | 公开 | 课程模块的兼容健康探针，返回版本与运行状态。 |
| GET | `/api/lesson2-fix38/health` | 公开 | 课程模块的兼容健康探针，返回版本与运行状态。 |
| GET | `/api/lesson2-fix38/pk-report` | 教师 | 查询 session、student、offset；返回对局、正确率、用时与分题统计。 |
| GET | `/api/lesson2-fix39/health` | 公开 | 课程模块的兼容健康探针，返回版本与运行状态。 |
| GET | `/api/lesson2-fix43/health` | 公开 | 课程模块的兼容健康探针，返回版本与运行状态。 |

### 第四课

| 方法 | 路径 | 调用身份 | 字段与用途 |
| --- | --- | --- | --- |
| GET | `/api/lesson4/health` | 公开 | 课程模块的兼容健康探针，返回版本与运行状态。 |
| GET | `/api/lesson4/health54` | 公开 | 课程模块的兼容健康探针，返回版本与运行状态。 |
| GET | `/api/lesson4/health55` | 公开 | 课程模块的兼容健康探针，返回版本与运行状态。 |
| GET | `/api/lesson4/health56` | 公开 | 课程模块的兼容健康探针，返回版本与运行状态。 |
| GET | `/api/lesson4/health57` | 公开 | 课程模块的兼容健康探针，返回版本与运行状态。 |
| GET | `/api/lesson4/health58` | 公开 | 课程模块的兼容健康探针，返回版本与运行状态。 |
| GET | `/api/lesson4/health59` | 公开 | 课程模块的兼容健康探针，返回版本与运行状态。 |
| PUT | `/api/lesson4/images/<slot>` | 学生 | slot 为 initial 或 lines；上传 PNG 字节，头部含 X-Drawing-Hash、X-Account-Epoch。 |
| GET, POST | `/api/lesson4/room` | 学生 | GET 可传 after；POST 传 action（join、leave、text、share），按动作传 room、text、operation_id。 |
| GET | `/api/lesson4/showcase` | 学生 | 读取教师已发布的作品集合。 |
| GET, PATCH, PUT | `/api/lesson4/state` | 学生 | GET 读原始 revision、epoch、payload；PUT 以 payload 替换，PATCH 传 changes；写入还需 operation_id、base_revision、epoch。 |
| GET | `/api/lesson4/teacher/artwork/<username>` | 教师 | 查询 kind=lines 或 initial；读取用于推送的作品。 |
| GET | `/api/lesson4/teacher/discussion/<username>` | 教师 | 读取该学生参加的讨论室及消息。 |
| GET | `/api/lesson4/teacher/image/<username>/<slot>` | 教师 | 按学生和 initial/lines 读取保存的 PNG。 |
| GET | `/api/lesson4/teacher/showcase` | 教师 | GET 读当前展示；PUT 传 session、version、selections，发布班级代表作。 |
| PUT | `/api/lesson4/teacher/showcase` | 教师 | GET 读当前展示；PUT 传 session、version、selections，发布班级代表作。 |
| GET | `/api/lesson4/teacher/student/<username>` | 教师 | 读该学生的作图、字段、修订号及反馈。查询参数 export=1 附加现存修订。 |
| GET | `/api/lesson4/teacher/summary` | 教师 | 查询可选 light 参数；返回课时学生统计。 |

### 第五课

| 方法 | 路径 | 调用身份 | 字段与用途 |
| --- | --- | --- | --- |
| GET | `/api/lesson5/gates` | 学生 | 读取本课四个环节开关。 |
| GET | `/api/lesson5/health60` | 公开 | 课程模块的兼容健康探针，返回版本与运行状态。 |
| GET | `/api/lesson5/health61` | 公开 | 课程模块的兼容健康探针，返回版本与运行状态。 |
| GET | `/api/lesson5/health62` | 公开 | 课程模块的兼容健康探针，返回版本与运行状态。 |
| GET | `/api/lesson5/health63` | 公开 | 课程模块的兼容健康探针，返回版本与运行状态。 |
| GET, POST | `/api/lesson5/play` | 学生 | GET 传 room、after；POST 以 action 加入、编辑地形单元 cells、轮询或离开。 |
| PUT | `/api/lesson5/record/<slot>` | 学生 | epoch、operation、revision、submitted、value；各 slot 分别保存、确认版本。 |
| GET, POST | `/api/lesson5/room` | 学生 | GET 可带 after；POST传 action（join、leave、send），发言含 room、operation、text 或 drawing。 |
| GET | `/api/lesson5/state` | 学生 | 返回本人的 epoch、各任务 slots、completed 与 gates。 |
| GET, POST | `/api/lesson5/teacher/gates` | 教师 | GET 读开关；POST 传 gates（四个布尔值）。 |
| GET | `/api/lesson5/teacher/student/<username>` | 教师 | 读取学生各任务 slots、历史、讨论、课后反馈与完成情况。 |
| GET | `/api/lesson5/teacher/summary` | 教师 | 读取 students 与本课 gates。 |

### 第六课

| 方法 | 路径 | 调用身份 | 字段与用途 |
| --- | --- | --- | --- |
| GET | `/api/lesson6r73/ai-context` | 学生 | 冻结初判后，返回本人指定时点的课程证据与 contextRevision。 |
| GET | `/api/lesson6r73/ai-history` | 学生 | 读取本人的提问、回复及对应上下文修订号。 |
| POST | `/api/lesson6r73/ai-record` | 学生 | operation、question、answer、contextRevision；保存客户端观察到的答复。 |
| GET | `/api/lesson6r73/export` | 教师 | format=json（默认）或 csv，导出本课记录。 |
| GET | `/api/lesson6r73/group` | 学生 | 查询 after，返回本组成员、消息、轮次及游标。 |
| POST | `/api/lesson6r73/group/join` | 学生 | round、operation；加入本课分组。 |
| POST | `/api/lesson6r73/group/message` | 学生 | round、operation、text；发送组内讨论。 |
| POST | `/api/lesson6r73/group/reset` | 教师 | operation；重建本课讨论轮次，保留此前记录。 |
| POST | `/api/lesson6r73/judgment` | 学生 | operation、revision、stage、choice、confidence、reason；分别冻结初步与最终判断。 |
| GET, POST | `/api/lesson6r73/state` | 学生 | GET 读 payload、judgments、gates、revision；POST 传 operation、revision、payload（answers、lines 等）。 |
| POST | `/api/lesson6r73/submit` | 学生 | operation、revision、stage；服务端核对本环节证据，最终环节写入签发记录。 |
| GET | `/api/lesson6r73/teacher` | 教师 | 可选 username；读取摘要或单个学生的过程数据。 |
| GET | `/api/lesson6r73/teacher/groups` | 教师 | 可选 round；读取本轮或历史轮次的分组数据。 |

### 第八课

| 方法 | 路径 | 调用身份 | 字段与用途 |
| --- | --- | --- | --- |
| GET | `/api/lesson8/export75` | 教师 | format=zip（默认）或 json，返回第八课完整记录。 |
| GET | `/api/lesson8/peers` | 学生 | 按 strait 查询同伴已提交的诊断卡。 |
| GET, POST | `/api/lesson8/room` | 学生 | GET 可带 after；POST action 为 join、leave、send；按动作带 strait、text、card、operation。 |
| GET, POST | `/api/lesson8/state` | 学生 | GET 读 value、revision；POST 传 operation、baseRevision、value（lesson、case）。 |
| GET | `/api/lesson8/status` | 学生 | 读取本人的 epoch、gates 和本次课堂 session。 |
| GET | `/api/lesson8/teacher` | 教师 | 可选 username；返回班级摘要或个人历史与小组讨论。 |

### 教师调阅与导出

| 方法 | 路径 | 调用身份 | 字段与用途 |
| --- | --- | --- | --- |
| GET | `/api/course-export76/<int:course>` | 教师 | 仅 6 或 8；返回教师端制图及分表用的 JSON 清单。 |
| GET | `/api/course-export77/<int:course>` | 教师 | 仅 6；format=json（默认）或 zip，返回聚合记录或文本/原始数据压缩包。 |
| GET | `/api/teacher/accounts33` | 教师 | 查询当前班级学生账号列表。 |
| POST | `/api/teacher/course-students54` | 教师 | course、known，可带 overview59 读取摘要。批量导出用 export=true，详见上文。 |
| POST | `/api/teacher/delete-account33` | 教师 | username、confirm_username、account_epoch33；重名与代际均须吻合。 |
| GET | `/api/teacher/lesson-feedback` | 教师 | 查询 course、page，分页读取学生留言。 |
| POST | `/api/teacher/reset-password` | 教师 | username、new_password。 |
| GET | `/api/teacher/students` | 教师 | 按更新时间读取当前课堂学生记录，返回 students。 |
| POST | `/api/teacher/students-delta` | 教师 | known 为学生名→客户端版本标识；返回 roster、tokens、变动的 students。 |

### 扩展课时

| 方法 | 路径 | 调用身份 | 字段与用途 |
| --- | --- | --- | --- |
| GET | `/api/extensions/<code>/export` | 教师 | 仅已注册扩展。返回本课学生记录与修订号。 |
| GET, PUT | `/api/extensions/<code>/state` | 学生 | 仅已注册扩展。GET 读 value、revision、gates；PUT 传 value、stage、expected_revision。 |

地图均由本站静态目录提供。健康检查的 map_provider 为 local。
