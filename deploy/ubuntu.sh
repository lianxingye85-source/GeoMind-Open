#!/usr/bin/env bash
# Run from a trusted release. Nginx, TLS and firewall settings stay separate.
set -euo pipefail
umask 022
PATH=/usr/sbin:/usr/bin:/sbin:/bin
bundle="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)"
base=/opt/geomind-open
state=/var/lib/geomind-open
config="$state/service.env"
unit=/etc/systemd/system/geomind-open.service
action=${1:-}

fail() {
    echo "$*" >&2
    exit 1
}

[[ $# == 1 && "$action" =~ ^(install|upgrade|rollback)$ ]] || fail '用法：sudo bash deploy/ubuntu.sh install|upgrade|rollback'
[[ $EUID == 0 ]] || fail '请用 sudo 运行。'
[[ -d /run/systemd/system ]] || fail '此脚本用于运行 systemd 的服务器。本机试用请执行 bash scripts/install.sh。'
install -d -m 0755 "$base" "$base/releases"
exec 9>"$base/deploy.lock"
flock -n 9 || fail '已有部署操作正在进行。'

# Only manage the dedicated instance created by the competition deployment.
current=
if [[ "$action" == install ]]; then
    [[ ! -L "$base/current" && ! -e "$base/current" && ! -e "$unit" ]] ||
        fail '发现已有安装，请核对实例后改用 upgrade。'
    if [[ -n "$(ss -H -ltn 'sport = :8000')" ]]; then
        fail '8000 端口正被占用，请先核对运行中的网站。'
    fi
    getent group geomind-open >/dev/null || groupadd --system geomind-open
    id geomind-open >/dev/null 2>&1 || useradd --system --gid geomind-open \
        --home-dir "$state" --shell /usr/sbin/nologin geomind-open
    install -d -m 0700 -o geomind-open -g geomind-open "$state"
else
    [[ -L "$base/current" && -f "$unit" && -f "$config" ]] || fail '未找到按部署指南安装的竞赛站。'
    current="$(readlink -e "$base/current")"
    [[ "$current" == "$base"/releases/*/GeoMind && -x "$current/.venv/bin/gunicorn" ]] ||
        fail '当前版本路径异常，请先核对 /opt/geomind-open/current。'
fi

if [[ "$action" == rollback ]]; then
    [[ -L "$base/previous" ]] || fail '没有记录可回退的版本。'
    target="$(readlink -e "$base/previous")"
    [[ "$target" == "$base"/releases/*/GeoMind && -x "$target/.venv/bin/gunicorn" && "$target" != "$current" ]] ||
        fail '上一版本路径无效。'
else
    # Each venv uses absolute paths. Create it at its final location before stopping the live site.
    release="$(mktemp -d "$base/releases/v1.0-XXXXXXXX")"
    chmod 0755 "$release"
    target="$release/GeoMind"
    install -d -m 0755 "$target"
    cd "$bundle"
    # Copy the runtime, never local accounts, prior uploads or workstation settings.
    tar --exclude=__pycache__ -cf - backend courses course-template demo-data deploy frontend prompts scripts requirements.txt .env.example |
        tar --no-same-owner -xf - -C "$target"
    chmod -R u=rwX,go=rX "$target"
    bash "$target/scripts/install.sh" --dependencies-only
fi

cd "$target"
manage() {
    runuser -u geomind-open -- /usr/bin/python3 "$target/scripts/manage.py" --config "$config" "$@"
}

if [[ "$action" == install ]]; then
    manage init --data-dir "$state/data" --https
else
    install -d -m 0700 -o geomind-open -g geomind-open "$state/backups"
    snapshot="$state/backups/before-$action-$(date -u +%Y%m%dT%H%M%SZ).zip"
fi

# If a backup, switch or health check fails, restore the previous program automatically.
recover() {
    trap - EXIT
    set +e
    if [[ -n "$current" ]]; then
        echo '操作未完成，正在重新启用原版本。' >&2
        systemctl stop geomind-open
        ln -sfnT "$current" "$base/current"
        systemctl reset-failed geomind-open
        systemctl start geomind-open
    else
        systemctl disable --now geomind-open
        # Remove only the links and unit created by this fresh installation.
        [[ "$(readlink "$base/current")" == "$target" ]] && unlink "$base/current"
        cmp -s deploy/geomind-open.service "$unit" && unlink "$unit"
        systemctl daemon-reload
    fi
    echo '请查看 sudo journalctl -u geomind-open -n 60 --no-pager。数据、配置与已解压的程序均保留。' >&2
    exit 1
}

trap recover EXIT
if [[ -n "$current" ]]; then
    systemctl stop geomind-open
    manage backup "$snapshot"
else
    install -m 0644 deploy/geomind-open.service "$unit"
    systemctl daemon-reload
    systemctl enable geomind-open
fi
ln -sfnT "$target" "$base/current"
systemctl start geomind-open
for attempt in {1..20}; do
    if systemctl is-active --quiet geomind-open && manage check 2>/dev/null; then
        if [[ -n "$current" ]]; then
            ln -sfnT "$current" "$base/previous"
        fi
        trap - EXIT
        echo "竞赛站已通过本机检查。当前程序位于 $target"
        exit 0
    fi
    sleep 1
done
fail '启动后未通过本机检查。'
