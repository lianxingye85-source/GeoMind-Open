# GeoMind v1.0｜阿里云轻量应用服务器部署指南

**服务器已在运行内部测试版 v1.2 系列时，直接查看[已有竞赛站升级与回退](阿里云原图恢复.md)。** 本版提供第三方地图和书刊原页。请在开放公网前核对[使用范围](../THIRD_PARTY_NOTICES.md)。

适用系统为 Ubuntu 24.04 LTS，系统镜像，Python 3.12。请使用独立竞赛服务器和能执行 sudo 的运维账号。保留原教学站及其数据库。测试使用虚构身份和虚构的学生作答。

| 现在的情况 | 从哪里开始 |
| --- | --- |
| 电脑上想先看看 | 第一节，启动本机演示 |
| 新买的空服务器 | 第二节，安装后在服务器上验收。域名准备好再做第三节 |
| 已按旧指南装好 内部测试版 v1.1.0 竞赛站 | 第六节，在原竞赛实例上升级。已有证书和站点配置继续使用 |
| 准备提交源码 | 另看 [仓库发布指引](publication.md)，用干净的发布目录，运行数据留在服务器 |

## 一、电脑上先试用（可跳过）

在 Linux 或 Windows 的 WSL Ubuntu 中，把压缩包解到 Linux 用户主目录，进入能直接看见 `README.md`、`backend`、`deploy` 和 `scripts` 的 GeoMind 目录。

```bash
sudo apt-get update
sudo apt-get install -y python3 python3-venv util-linux
python3 --version
bash scripts/install.sh
bash scripts/start.sh
```

在这台电脑的浏览器打开 `http://127.0.0.1:8000/`。保持该终端运行，在第二个终端进入同一目录并检查。

```bash
python3 scripts/manage.py check
```

三个入口应分别返回 HTTP 200。点「学生体验」进入第一课时（01），封存第一判断。确认保存后退出，在同一浏览器点「教师体验」，选择第一课时，刷新调查记录并调阅刚才的案卷。首次安装会创建 `.venv`、权限为 600 的 `.env` 和 `runtime/data`。再次安装会保留已有密码和数据。按 Ctrl+C 停止服务。

## 二、在全新服务器上安装

### 1. 获取工程文件

如果直接克隆仓库，请先完成第 2 步中的 Ubuntu 依赖安装，然后在包含 `README.md` 的工程根目录运行 `sudo bash deploy/ubuntu.sh install`。如果使用 GitHub 的 Download ZIP，请先解压，进入包含 `backend`、`frontend` 和 `deploy` 的目录，按同样方法安装。下文的固定文件名和 `GeoMind/` 目录仅适用于独立部署包。

#### 使用独立部署包

先在阿里云控制台核对新服务器的公网 IP，远程登录这台服务器。将 `GeoMind_Public_v1.0.zip` 上传到当前登录用户的主目录（执行 `pwd` 和 `ls -lh` 核对）。Windows 用户也可以在 ZIP 所在的文件夹打开 PowerShell，执行下面三行，按提示输入实际登录名和 IP。

```powershell
$ServerUser = Read-Host "输入服务器登录名"
$ServerIp = Read-Host "输入新服务器公网 IPv4"
scp .\GeoMind_Public_v1.0.zip "${ServerUser}@${ServerIp}:~/"
```

这里按默认 SSH 端口 22 编写。如使用自定义端口，请在 scp 后加 `-P 端口号`。以下命令均在**服务器终端**中运行。每段成功后再继续，出现红色错误先查看第七节。

### 2. 准备 Ubuntu 和安装目录

```bash
cd ~
ls -lh GeoMind_Public_v1.0.zip
df -h /var/lib /opt
free -h
sudo apt-get update
sudo apt-get install -y python3 python3-venv util-linux iproute2 unzip curl
python3 --version
```

```bash
cd ~
unzip -tq GeoMind_Public_v1.0.zip
sha256sum GeoMind_Public_v1.0.zip
```

确认校验无报错，有发布方提供的 SHA-256 时核对完整数值。仅使用可信的完整工程。下面的命令会创建独立暂存目录，避免旧文件混入。若通过 Git 克隆，直接在仓库根目录执行最后一行。

```bash
STAGE=$(mktemp -d "$HOME/geomind-v1.0-XXXXXXXX") &&
unzip -q "$HOME/GeoMind_Public_v1.0.zip" -d "$STAGE" &&
cd "$STAGE/GeoMind" &&
sudo bash deploy/ubuntu.sh install
```

安装脚本使用独立的 `geomind-open` 系统用户，将运行所需文件复制到 `/opt/geomind-open/releases/v1.0-…/GeoMind`，在该目录安装锁定依赖并配置 systemd 开机自启。它会检查 8000 端口和现有竞赛站，发现已有实例就停止。若依赖下载中断，处理网络后从同一暂存目录重新执行安装命令。

### 3. 确认服务可用

```bash
sudo systemctl is-enabled geomind-open
sudo systemctl is-active geomind-open
sudo -u geomind-open python3 /opt/geomind-open/current/scripts/manage.py --config /var/lib/geomind-open/service.env check
curl -fsS http://127.0.0.1:8000/api/health
```

依次应见 `enabled`、`active` 和三条 `HTTP 200`。检查同时核对课程接口与本版注册表。这里的 `127.0.0.1` 指服务器本身。若域名尚未就绪，先做完这一步即可。主服务仅监听本机，公网入口在第三节配置。

健康响应应含 `"status":"ok"` 和 `"database":true`。数据库由应用启动时创建，初始主班级为空。账号密码和会话密钥单独保存在 `/var/lib/geomind-open/service.env`。该文件支持 UTF-8 的 `KEY=value`、独立注释行、可选成对引号，配置值中的 shell 表达式按普通文字处理。以本地编辑器查看或修改，避免把内容贴入聊天、命令历史或工单。

| 需要配置的项目 | 设置 |
| --- | --- |
| 默认演示 | `AI_PROVIDER=mock` 即可，学生体验和教师体验均可用。默认开启访客入口。 |
| 公网 Cookie 与代理 | 初始化时 `--https` 设置 `COOKIE_SECURE=true` 和 `TRUST_LOCAL_PROXY=true`。沿用本机 Nginx 单跳反代，其配置会覆盖 X-Forwarded-For 与 X-Forwarded-Proto。学生登录使用 HTTPS。 |
| 独立主班级 | 教师使用本机生成的 `TEACHER_PASSWORD`。需要注册学生时同时设 `REGISTRATION_OPEN=true` 与独立的 `STUDENT_JOIN_CODE`。注册结束后将开关改回 false。 |
| 赛事 AI | 取得平台正式接口文档、模型名和授权后，依据 `.env.example` 配置。仅对兼容其请求/响应约定的接口选 `AI_PROVIDER=openai-compatible`；访客演示始终使用模拟助手。 |
| 房间数与容量 | `MAX_DEMO_ROOMS` 默认 100，`DEMO_QUOTA_MIB` 默认每个演示房间 96 MiB。预留空间，定期检查 `du -sh /var/lib/geomind-open/data`。 |
| 内部端口 | `PORT` 默认 8000，仅监听回环。如改端口，同时修改 Nginx 的 `proxy_pass`。 |

在服务器上执行 `sudoedit /var/lib/geomind-open/service.env` 可以修改配置。保存后运行 `sudo systemctl restart geomind-open`，重新检查健康接口。

## 三、对外开放与 HTTPS

### 1. 域名和端口

将域名的 A 记录指向新服务器公网 IPv4，使用 AAAA 记录时也要有对应的 IPv6 网络。控制台防火墙允许公网 TCP 80、443，SSH 保留运维账号实际使用的端口和来源。8000 仅供本机反代。先检查服务器上是否已有占用 80、443 的服务，避免覆盖其他网站。

```bash
sudo ss -lntp
sudo apt-get install -y nginx certbot python3-certbot-nginx
```

若服务器已启用 UFW，再执行以下命令。云防火墙与操作系统防火墙都要允许 80、443。

```bash
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw status
```

### 2. 接入 Nginx 和证书

这段命令用于**首次**配置新域名。输入已解析的纯域名，例如 `geo.example.org`，省略协议和路径。脚本把模板中的 `example.invalid` 换为实际域名。已配置过的同名文件会触发停止，防止覆盖 Certbot 写入的 SSL 配置。

```bash
read -rp '输入已解析到本服务器的域名：' DOMAIN
(
  set -eu -o pipefail
  [[ "$DOMAIN" =~ ^[a-zA-Z0-9][a-zA-Z0-9.-]*[.][a-zA-Z]{2,}$ ]] || { echo '请检查域名格式'; exit 1; }
  SITE=/etc/nginx/sites-available/geomind-open
  LINK=/etc/nginx/sites-enabled/geomind-open
  if sudo test -e "$SITE" || sudo test -L "$LINK"; then
    echo '已有站点配置，请先核对站点和证书。'
    exit 1
  fi
  sed "s/example[.]invalid/$DOMAIN/g" /opt/geomind-open/current/deploy/nginx.conf | sudo tee "$SITE" >/dev/null
  sudo ln -s "$SITE" "$LINK"
  sudo nginx -t
  sudo systemctl enable --now nginx
  sudo systemctl reload nginx
)
```

只有在 Nginx 配置检查成功后，才在同一终端申请证书。按 Certbot 提示提供联系邮箱。若证书申请受阻，排除第七节中的问题后，仅重试以下步骤。

```bash
sudo certbot --nginx --redirect -d "$DOMAIN"
sudo certbot renew --dry-run
curl -fsS "https://$DOMAIN/api/health"
```

### 3. 用评委的访问方式验收

1. 在另一台电脑或手机流量网络打开实际 HTTPS 网址。首页应出现两个体验入口，八个课时均可进入。
2. 在电脑浏览器用学生体验进入第四课画线、保存、修订、签发。回到同一浏览器切换教师体验，检查导出作品与刚才的提交一致。
3. 在第六、八课分别保存含图件的虚构作业。教师端逐课下载，解压后核对作答内容与图件，避免只根据下载完成提示判定成功。
4. 在没有其他访客操作时运行 `sudo systemctl restart geomind-open`，等第二节的检查再次通过，再从原浏览器调阅作品。

Nginx 与应用的请求体上限均为 16 MiB。图件和个人档案另有业务上限。新版站点模板为 JavaScript 启用 gzip，并关闭 `/api/` 响应缓冲，便于接收 AI 分段回答和教师大文件。服务以一个 Gunicorn 进程、八个线程运行。建议按计划并发量和实际图件大小在目标主机复验。

## 四、查看服务和日志

```bash
sudo systemctl status geomind-open nginx --no-pager
sudo journalctl -u geomind-open -n 60 --no-pager
sudo ss -lntp
df -h /var/lib/geomind-open
sudo du -sh /var/lib/geomind-open/data
```

健康检查正常时，`ss` 应显示应用绑定在 `127.0.0.1:8000`。完成 Nginx 配置后，公网端口由 Nginx 接收。本站点禁用逐请求访问日志，避免历史课堂接口的查询参数进入日志。排错可使用时间段、状态码与应用错误类型。

## 五、备份、恢复和演示重置

备份采用短暂停服，复制一致的数据库与作品文件。它只收录指定数据目录。运维人员应另行安全保管 `service.env`，恢复同一实例身份时将使用相应配置。备份和演示归档可能包含使用者提交的内容，应保存在团队控制的加密介质中。

```bash
cd /opt/geomind-open/current
sudo install -d -m 0700 -o geomind-open -g geomind-open /var/lib/geomind-open/backups
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
sudo systemctl stop geomind-open
sudo -u geomind-open python3 scripts/manage.py --config /var/lib/geomind-open/service.env backup "/var/lib/geomind-open/backups/geomind-$STAMP.zip"
sudo systemctl start geomind-open
```

如备份失败，先保留现有数据并恢复服务，再处理磁盘空间或权限问题。运行中的官方启动脚本持有共享锁，备份与重置会拒绝并发执行。恢复先写入**全新的目录**，检查文件和数据库完整性。示例中由管理员输入已验证备份的绝对路径。

```bash
read -rp '输入要恢复的备份 ZIP 绝对路径：' SNAPSHOT
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
cd /opt/geomind-open/current
sudo -u geomind-open python3 scripts/manage.py restore "$SNAPSHOT" "/var/lib/geomind-open/restored-$STAMP"
```

确认恢复目录正确后，在同一终端、维护时段切换数据。以下命令保留切换前的目录，恢复失败时尝试移回原目录。

```bash
(
  set -eu
  DIR=/var/lib/geomind-open
  sudo test -f "$DIR/restored-${STAMP:?}/.geomind-open-instance"
  if sudo test -e "$DIR/data-before-$STAMP"; then exit 1; fi
  sudo systemctl stop geomind-open
  trap 'sudo systemctl start geomind-open' EXIT
  sudo -u geomind-open mv -T "$DIR/data" "$DIR/data-before-$STAMP"
  if ! sudo -u geomind-open mv -T "$DIR/restored-$STAMP" "$DIR/data"; then
    sudo -u geomind-open mv -T "$DIR/data-before-$STAMP" "$DIR/data"
    exit 1
  fi
)
curl --retry 6 --retry-connrefused --retry-delay 1 --fail http://127.0.0.1:8000/api/health
```

如只想重新开始访客体验，停止服务并执行以下命令。旧房间会归档到 `/var/lib/geomind-open/rooms-before-reset-*`，独立主班级继续使用原目录。

```bash
cd /opt/geomind-open/current
sudo systemctl stop geomind-open
sudo -u geomind-open python3 scripts/manage.py --config /var/lib/geomind-open/service.env reset-demo --confirm RESET-DEMO-ROOMS
sudo systemctl start geomind-open
```

## 六、已部署 内部测试版 v1.1.0 的竞赛站升级与回退

### 1. 确认原来的竞赛站

以下步骤适用于按旧版指南配置的 `geomind-open` 实例。先检查当前程序、服务和备份所需空间。若系统找不到这些路径，先核对是否连接到了正确的竞赛服务器。

```bash
readlink -f /opt/geomind-open/current
sudo systemctl status geomind-open --no-pager
sudo du -sh /var/lib/geomind-open/data
df -h /var/lib/geomind-open /opt
```

### 2. 在维护时段切换

通过第二节的上传步骤把新版完整 ZIP 传到主目录。确认上传成功后执行以下命令。经 Git 获取新版的用户可在新版仓库根目录直接执行最后一行。

```bash
cd ~
unzip -tq GeoMind_Public_v1.0.zip &&
STAGE=$(mktemp -d "$HOME/geomind-v1.0-XXXXXXXX") &&
unzip -q "$HOME/GeoMind_Public_v1.0.zip" -d "$STAGE" &&
cd "$STAGE/GeoMind" &&
sudo bash deploy/ubuntu.sh upgrade
```

安装脚本先在新的版本目录准备依赖，然后暂停服务并创建备份。备份位于 `/var/lib/geomind-open/backups/before-upgrade-时间.zip`。文件校验通过后才切换程序。启动或检查失败时脚本会尝试重新启用原版本。已有数据、配置、域名、证书沿用原实例。升级后检查本机版本，再按第三节在公网测试，重新打开旧浏览器标签页。

```bash
readlink -f /opt/geomind-open/current
readlink -f /opt/geomind-open/previous
sudo systemctl is-active geomind-open
sudo ls -lh /var/lib/geomind-open/backups
```

### 3. 已配置 HTTPS 的旧站点

若旧站按 内部测试版 v1.1.0 模板配置，可让 Nginx 同时压缩 `text/javascript` 并及时发送 API 响应。先备份现有站点配置，保留 Certbot 生成的域名、监听和证书行。

```bash
SITE=/etc/nginx/sites-available/geomind-open
sudo cp -p "$SITE" "$SITE.before-v1.0-$(date -u +%Y%m%dT%H%M%SZ)"
sudoedit "$SITE"
```

在原 `gzip_types` 列表中补上 `text/javascript`。在原 `location / {` 块内增加一行 `proxy_buffering off;`。已有同名设置时直接修改原行。保存后执行 `sudo nginx -t && sudo systemctl reload nginx`。如果检查失败，运行中的 Nginx 将继续使用之前加载的配置，按报错行核对修改。

### 4. 必要时切回

升级成功后如发现界面或操作异常，先记下问题和时间，再执行下列命令。回退前也会生成一份当前数据备份。

```bash
sudo bash /opt/geomind-open/current/deploy/ubuntu.sh rollback
readlink -f /opt/geomind-open/current
sudo systemctl status geomind-open --no-pager
```

回退切换的是程序版本。若还需恢复旧数据，先保留升级后的新提交，再按第五节处理。数据会回到备份时点。

## 七、常见问题

| 现象 | 排查位置 |
| --- | --- |
| 安装时报 venv 或版本错误 | 执行 `python3 --version`。Ubuntu 24.04 使用 `sudo apt-get install python3-venv`。 |
| 安装时无法连接 Python 包索引 | 在相同架构和 Python 版本的联网设备中运行 `python3 -m pip download --only-binary=:all: -r requirements.txt -d wheels`。复制此目录后运行 `sudo env WHEELHOUSE=/完整路径/wheels bash deploy/ubuntu.sh install`。升级使用 `upgrade`。 |
| 502 或服务循环重启 | 查 systemd 日志，确认 `current` 指向正确版本、该版本已有 `.venv`、数据目录可写、端口未被占用。 |
| 健康检查通过，登录后立即退出 | 使用 HTTPS 域名。核对 `COOKIE_SECURE`、系统时间、浏览器 Cookie；轮换密钥后重新登录。 |
| 显示演示房间已满 | 查看磁盘和房间数量；维护时段归档重置，再重新进入体验。 |
| 上传返回 413 | 先区分图片文件、整个 HTTP 请求和个人状态 JSON；核对应用提示、图像尺寸和 Nginx 的 16m 限制。 |
| 地图底图或资料缺失 | 逐项核对浏览器请求、部署版本与素材清单。需授权的原件按材料文档安装；未配置授权在线地图服务时使用包内示意材料。 |
| AI 不可用 | 确认课时阶段、教师开关与模拟/真实服务配置；检查供应商配额和超时。其他活动仍可保存。 |
| 大量作品后服务变慢 | 统计磁盘、内存、各房间体积与慢请求时间，先复跑压力测试，再确定容量。 |
| HTTPS 证书申请失败 | 检查 DNS、AAAA 的 IPv6 可达性、安全组、主机防火墙、Nginx 域名和 80 端口。 |

## 八、复跑部署验证

有完整发布包、Python 3.12、Nginx 和 OpenSSL 的 Linux 机器上，可从解压后的工程根目录运行以下测试。它会在临时目录重新安装，使用临时端口、虚构作答和测试证书，结束后清理。

```bash
python3 tests/deployment_smoke.py "$HOME/GeoMind_Public_v1.0.zip" --nginx /usr/sbin/nginx
systemd-analyze verify deploy/geomind-open.service
```

旧版部署记录见 [历史验收](audit/deployment-verification.md)。云安全组、公网 DNS、CA 签发、真实服务器自启需在新服务器上核验。
