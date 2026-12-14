# GeoMind v1.0｜一个人完成建仓、上传与验收

**建议先用私有仓库核验。** 课堂节选、地图、历史影像和照片会随 frontend/assets 一起进入仓库，也能经静态地址直接获取。按 [304 项文件清单](audit/material-register.csv) 分开确认课堂使用、公网展示与代码仓库再分发范围。未获确认的文件不要提交到公开仓库及其历史。公开前如需剥离原件，请另建独立发布目录，重新核对依赖路径并运行相应版本的测试。

把项目分成两份。用电脑上刚解压的干净目录建 Git 仓库，需要新装时再把原始 ZIP 传到阿里云运行。评委需要一个可读源码的仓库地址和一个能登录操作的演示网址。GitHub Pages 仅托管静态资源，本项目的登录、数据库、作答与导出由 Python 后端处理。

已有旧版提交的团队请先阅读[新建独立仓库的步骤](阿里云原图恢复.md)。含有整书或旧论文的仓库请保持私有。

## 第一步　选好起点

- 现在只想试课，可以直接看部署指南第二节，在独立服务器安装。已有早期内部竞赛站请看第六节。日常教学服务器保持原样。
- 准备上传代码时，在团队控制的账号下新建空仓库，建议取名 `GeoMind-Open`。以下以 [GitHub 新建仓库](https://github.com/new) 为例，也可用 [Gitee 新建仓库](https://gitee.com/projects/new)。选择私有，先不要让平台自动创建 README、.gitignore 或 LICENSE。复制页面给出的仓库 HTTPS 地址，以 `.git` 结尾。
- 公开前先核对根目录 `LICENSE` 与 `THIRD_PARTY_NOTICES.md`。本版自主代码采用 MIT，署名 2026 GeoMind Team。逐项检查 `docs/audit/material-register.csv` 中地图、课堂节选、插图的公开范围。未确认权利前请保持私有，并限制访问人。学校实测、学生档案、原始作品和密钥都留在独立环境。

## 第二步　提交干净的源码目录

Windows 上安装 [Git for Windows](https://git-scm.com/download/win)。解压完整 ZIP，打开能直接看见 README.md、frontend、backend 和 deploy 的 GeoMind 文件夹。右键空白处，选择“在此处打开 Git Bash”。在这里逐段执行。

```bash
pwd
ls
git init -b main
git config --local core.autocrlf false
git add -n .
```

列表里应有 `.env.example`。如果有 `.env`、数据库、上传目录、备份、课堂导出、私钥或真实学生资料，先停止并换用刚解压的目录。允许把交付包中的虚构演示脚本 `demo-data/` 提交到仓库。

```bash
git add .
git status --short
git diff --cached --stat
```

长列表显示到一半时，按空格翻页、按 q 退出。确认没有私人文件再运行下段。Git 如提示缺少身份，在本仓库配置你希望公开显示的署名和邮箱，避免误用私人邮箱。按提示粘贴新仓库的 HTTPS 地址，使用浏览器或 Git 凭据管理器登录，地址中不要放密码或令牌。

```bash
git commit -m "GeoMind v1.0 八课时竞赛工程"
read -r -p '粘贴你的空仓库 HTTPS 地址并回车 ' repo_url
git remote add origin "$repo_url"
git remote -v
git push -u origin main
```

如果已有同名仓库、远程不是空仓库或推送被拒绝，先用 `git remote -v` 核对地址和账号权限。不要强制覆盖旧仓库。已推送过私密文件时，立即限制访问并轮换相关密钥，再核查提交历史。

## 第三步　从远程仓库重新安装

在 Ubuntu 24.04 或 WSL 的临时目录里执行，按提示粘贴仓库地址。私有仓库需要登录。若使用全新服务器且要配置开机启动，使用部署指南第二节的安装脚本，本节仅用于复现本机课堂。

```bash
sudo apt-get update
sudo apt-get install -y git python3 python3-venv util-linux
read -r -p '粘贴仓库 HTTPS 地址并回车 ' repo_url
CHECK=$(mktemp -d) &&
git clone --depth 1 "$repo_url" "$CHECK/GeoMind" &&
cd "$CHECK/GeoMind" &&
python3 -B tests/release_check.py . &&
python3 -B tests/check_materials.py &&
bash scripts/install.sh &&
bash scripts/start.sh
```

在同一台电脑上打开 http://127.0.0.1:8000/ 。学生体验进入第四课保存作图，退出后在同一浏览器选择教师体验，切到第四课下载作业，解压后核对刚才的作品。按 Ctrl+C 停止。不要把这个运行目录重新上传。

## 第四步　正式公开并留存版本

1. 在电脑上的**原始建仓目录**补齐已确认的许可证、素材说明、项目演示地址与实际 AI 接入状态。如果文件有修改，执行 `git add LICENSE THIRD_PARTY_NOTICES.md README.md`，检查 `git diff --cached`，提交并推送，再按第三步验证最终提交。素材有变动时还需同步更新登记和复验。
2. 在授权、脱敏与安装核验完成后，将仓库可见性改为公开。确认 `git status --short` 没有遗漏文件。以下命令给同一提交打版本标签，并从该标签生成一个可单独核验的完整源码包。若已发布同名标签，保留原标签，按实际版本另发新版。

```bash
git tag -a v1.0 -m "GeoMind 八课时竞赛版"
git push origin v1.0
OUT=$(mktemp -d "$HOME/geomind-release-XXXXXXXX") &&
git archive --format=zip --prefix=GeoMind/ -o "$OUT/GeoMind_Public_v1.0.zip" v1.0 &&
sha256sum "$OUT/GeoMind_Public_v1.0.zip"
```

3. 在未登录的隐身窗口查看仓库，检查首页、LICENSE、源码、部署指南、标签及下载。用独立网络访问演示站，按部署指南第三节末尾的清单复测。仓库链接填写仓库首页地址，作品演示地址填写 HTTPS 网站。Git 再打包后压缩方式、时间和许可文件可能变化，应记录当次校验值。
4. 提交材料在 `docs/competition/`。按清单提交作品说明 PDF、汇报 PPT 和实际公开链接。指定平台真实接入情况要与申报内容一致。

参考 [GitHub 已有源码上传指南](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github) 和 [GitHub Pages 说明](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)。
