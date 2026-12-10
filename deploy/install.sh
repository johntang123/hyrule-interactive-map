#!/usr/bin/env bash
# 海拉鲁互动地图 —— 自建云存档一键安装脚本
# 用法：
#   curl -fsSL <本脚本地址> | sudo bash -s -- [选项]
# 选项：
#   --scheme http|https     对外协议（默认 http）
#   --port  N               对外端口（默认 18080；https 默认 18443）
#   --domain D              域名（https 建议填写，用于证书 CN 与 Let's Encrypt）
#   --email  E              Let's Encrypt 邮箱（与 --letsencrypt 同用）
#   --letsencrypt           尝试用 certbot 申请免费证书（需 80 端口可达、域名已解析）
#   --self-signed           生成自签证书（默认在无证书时使用）
#   --cert PATH --key PATH  使用已有证书
#   --internal-port N       服务内部端口（默认 18711，仅监听 127.0.0.1）
#   --name N                服务名（默认 hyrule-sync，便于同机多实例）
#   --install-dir PATH      程序目录（默认 /opt/<name>）
#   --data-dir PATH         数据目录（默认 /var/www/<name>）
#   --uninstall             卸载（保留数据目录，除非加 --purge）
#   --purge                 卸载时同时删除数据
set -euo pipefail

SCHEME="http"; PORT=""; DOMAIN=""; EMAIL=""; LETSENCRYPT=0; SELF_SIGNED=0
CERT=""; KEY=""; INTERNAL_PORT="18711"; NAME="hyrule-sync"
INSTALL_DIR=""; DATA_DIR=""; MODE="install"; PURGE=0

while [ $# -gt 0 ]; do
  case "$1" in
    --scheme) SCHEME="${2:-}"; shift 2;;
    --port) PORT="${2:-}"; shift 2;;
    --domain) DOMAIN="${2:-}"; shift 2;;
    --email) EMAIL="${2:-}"; shift 2;;
    --letsencrypt) LETSENCRYPT=1; shift;;
    --self-signed) SELF_SIGNED=1; shift;;
    --cert) CERT="${2:-}"; shift 2;;
    --key) KEY="${2:-}"; shift 2;;
    --internal-port) INTERNAL_PORT="${2:-}"; shift 2;;
    --name) NAME="${2:-}"; shift 2;;
    --install-dir) INSTALL_DIR="${2:-}"; shift 2;;
    --data-dir) DATA_DIR="${2:-}"; shift 2;;
    --uninstall) MODE="uninstall"; shift;;
    --purge) PURGE=1; shift;;
    -h|--help) sed -n '2,20p' "$0"; exit 0;;
    *) echo "未知参数：$1"; exit 2;;
  esac
done

INSTALL_DIR="${INSTALL_DIR:-/opt/$NAME}"
DATA_DIR="${DATA_DIR:-/var/www/$NAME}"
[ -z "$PORT" ] && { [ "$SCHEME" = "https" ] && PORT=18443 || PORT=18080; }

c_ok()  { printf '\033[32m  ✔ %s\033[0m\n' "$*"; }
c_inf() { printf '\033[36m  » %s\033[0m\n' "$*"; }
c_err() { printf '\033[31m  !  %s\033[0m\n' "$*" >&2; }
die()   { c_err "$*"; exit 1; }

# ---------- 基础环境 ----------
need_root() {
  [ "$(id -u)" = "0" ] || die "请用 root 运行（sudo bash）"
}

install_pkgs() {
  if command -v apt-get >/dev/null 2>&1; then
    export DEBIAN_FRONTEND=noninteractive
    apt-get update -qq >/dev/null 2>&1 || true
    apt-get install -y -qq python3 nginx curl openssl ca-certificates >/dev/null 2>&1 || true
    command -v firewall-cmd >/dev/null 2>&1 || apt-get install -y -qq firewalld >/dev/null 2>&1 || true
  elif command -v dnf >/dev/null 2>&1; then
    dnf install -y -q python3 nginx curl openssl ca-certificates >/dev/null 2>&1 || true
  elif command -v yum >/dev/null 2>&1; then
    yum install -y -q python3 nginx curl openssl ca-certificates >/dev/null 2>&1 || true
  else
    die "未识别的包管理器，请手动安装 python3 与 nginx"
  fi
  command -v python3 >/dev/null 2>&1 || die "python3 安装失败"
  command -v nginx   >/dev/null 2>&1 || die "nginx 安装失败"
}

open_port() {
  if command -v firewall-cmd >/dev/null 2>&1 && firewall-cmd --state >/dev/null 2>&1; then
    firewall-cmd --permanent --add-port="${PORT}/tcp" >/dev/null 2>&1 || true
    firewall-cmd --reload >/dev/null 2>&1 || true
    c_ok "firewalld 已放行 ${PORT}/tcp"
  elif command -v ufw >/dev/null 2>&1 && ufw status >/dev/null 2>&1; then
    ufw allow "${PORT}/tcp" >/dev/null 2>&1 || true
    c_ok "ufw 已放行 ${PORT}/tcp"
  fi
}

# ---------- 服务安装 ----------
write_server() {
  mkdir -p "$INSTALL_DIR"
  cat > "$INSTALL_DIR/server.py" <<'PYEOF'
#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""海拉鲁互动地图 —— 自建云存档服务。

存储：SQLite（单文件、ACID、WAL），路径 /var/www/hyrule-sync/sync.db
鉴权：用户口令经 PBKDF2-SHA256 派生为存档键，服务端不保存口令明文。
接口（均为 POST application/json，端口 127.0.0.1:18711，由 nginx /api/sync 反代）：
  /api/sync/status  {pass}                 -> {ok, exists, ver, updated, size, count}
  /api/sync/pull    {pass}                 -> {ok, exists, data, ver, updated}
  /api/sync/push    {pass, data, baseVer}  -> {ok, ver} | {ok:false, conflict:true, ver, updated}
"""

import json
import os
import sqlite3
import sys
import time
import hashlib
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

DB = os.environ.get("HYRULE_SYNC_DB", "/var/www/hyrule-sync/sync.db")
BIND_PORT = int(os.environ.get("HYRULE_SYNC_PORT", "18711"))
SALT = b"hyrule-sync-v1"
ITER = 120000
MAX_BODY = 4 * 1024 * 1024
TZ = timezone(timedelta(hours=8))

SCHEMA = """
CREATE TABLE IF NOT EXISTS saves (
  k        TEXT PRIMARY KEY,
  payload  TEXT NOT NULL,
  ver      INTEGER NOT NULL DEFAULT 1,
  updated  REAL NOT NULL,
  size     INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_saves_updated ON saves(updated);
"""


def db():
    os.makedirs(os.path.dirname(DB), exist_ok=True)
    conn = sqlite3.connect(DB, timeout=10)
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA synchronous=NORMAL")
    return conn


def key_of(pwd):
    return hashlib.pbkdf2_hmac("sha256", pwd.encode("utf-8"), SALT, ITER).hex()


class Handler(BaseHTTPRequestHandler):
    server_version = "hyrule-sync/1.0"

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def _send(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self._cors()
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def _read(self):
        try:
            n = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            return None
        if n <= 0 or n > MAX_BODY:
            return None
        try:
            return json.loads(self.rfile.read(n).decode("utf-8"))
        except Exception:
            return None

    def do_GET(self):
        path = self.path.split("?")[0]
        if path.endswith("/api/sync/ping"):
            self._send(200, {"ok": True, "service": "hyrule-sync", "ver": 1})
            return
        self._send(404, {"ok": False, "error": "not found"})

    def do_POST(self):
        path = self.path.split("?")[0]
        if path.endswith("/api/sync/ping"):
            self._send(200, {"ok": True, "service": "hyrule-sync", "ver": 1})
            return
        if not path.startswith("/api/sync"):
            self._send(404, {"ok": False, "error": "not found"})
            return
        body = self._read()
        if not isinstance(body, dict):
            self._send(400, {"ok": False, "error": "invalid payload"})
            return

        pwd = str(body.get("pass") or "")
        if len(pwd) < 6:
            self._send(400, {"ok": False, "error": "passphrase too short"})
            return
        k = key_of(pwd)

        if path.endswith("/status"):
            conn = db()
            row = conn.execute("SELECT ver, updated, size, payload FROM saves WHERE k=?", (k,)).fetchone()
            conn.close()
            if not row:
                self._send(200, {"ok": True, "exists": False})
                return
            try:
                data = json.loads(row[3])
                count = len((data.get("done") or {}))
            except Exception:
                count = 0
            self._send(200, {"ok": True, "exists": True, "ver": row[0],
                             "updated": row[1], "size": row[2], "count": count})
            return

        if path.endswith("/pull"):
            conn = db()
            row = conn.execute("SELECT payload, ver, updated FROM saves WHERE k=?", (k,)).fetchone()
            conn.close()
            if not row:
                self._send(200, {"ok": True, "exists": False})
                return
            self._send(200, {"ok": True, "exists": True, "data": json.loads(row[0]),
                             "ver": row[1], "updated": row[2]})
            return

        if path.endswith("/push"):
            data = body.get("data")
            if not isinstance(data, dict):
                self._send(400, {"ok": False, "error": "invalid data"})
                return
            raw = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
            if len(raw) > MAX_BODY // 2:
                self._send(413, {"ok": False, "error": "save too large"})
                return
            base = body.get("baseVer")
            if base is None:
                base = -1  # 强制覆盖
            now = time.time()
            conn = db()
            row = conn.execute("SELECT ver, updated FROM saves WHERE k=?", (k,)).fetchone()
            if row and int(base) not in (-1, row[0]):
                conn.close()
                self._send(409, {"ok": False, "conflict": True, "ver": row[0], "updated": row[1]})
                return
            ver = (row[0] + 1) if row else 1
            conn.execute(
                "INSERT INTO saves(k,payload,ver,updated,size) VALUES(?,?,?,?,?) "
                "ON CONFLICT(k) DO UPDATE SET payload=excluded.payload, ver=excluded.ver, "
                "updated=excluded.updated, size=excluded.size",
                (k, raw, ver, now, len(raw.encode("utf-8"))))
            conn.commit()
            conn.close()
            self._send(200, {"ok": True, "ver": ver, "updated": now})
            return

        self._send(404, {"ok": False, "error": "not found"})

    def log_message(self, fmt, *args):
        sys.stderr.write("%s %s\n" % (datetime.now(TZ).strftime("%F %T"), fmt % args))


if __name__ == "__main__":
    os.makedirs(os.path.dirname(DB), exist_ok=True)
    conn = db()
    conn.executescript(SCHEMA)
    conn.commit()
    conn.close()
    ThreadingHTTPServer(("127.0.0.1", BIND_PORT), Handler).serve_forever()
PYEOF
  python3 -m py_compile "$INSTALL_DIR/server.py" || die "server.py 语法检查失败"
}

write_unit() {
  cat > "/etc/systemd/system/${NAME}.service" <<EOF
[Unit]
Description=Hyrule Map sync store ($NAME, 127.0.0.1:$INTERNAL_PORT)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
Environment=HYRULE_SYNC_PORT=$INTERNAL_PORT
Environment=HYRULE_SYNC_DB=$DATA_DIR/sync.db
ExecStart=/usr/bin/python3 $INSTALL_DIR/server.py
Restart=always
RestartSec=3
User=root

[Install]
WantedBy=multi-user.target
EOF
  systemctl daemon-reload
  systemctl enable "$NAME" >/dev/null 2>&1 || true
  systemctl restart "$NAME"
  sleep 0.6
  systemctl is-active --quiet "$NAME" || { journalctl -u "$NAME" -n 20 --no-pager || true; die "服务启动失败"; }
  c_ok "服务 ${NAME} 已启动（127.0.0.1:${INTERNAL_PORT}）"
}

# 同一台机器可能由不同 unit 托管 nginx（例如自带打包二进制的站点服务），逐一尝试
reload_nginx() {
  local units="hyrule-map nginx nginx-full"
  local u
  for u in $units; do
    if systemctl is-active --quiet "$u" 2>/dev/null; then
      systemctl reload "$u" >/dev/null 2>&1 && echo "  » 已重载 $u" && return 0
    fi
  done
  nginx -s reload >/dev/null 2>&1 || true
}

port_listening() {
  if command -v ss >/dev/null 2>&1; then
    ss -lnt 2>/dev/null | grep -qE "[:.]${PORT}[[:space:]]"
  else
    netstat -lnt 2>/dev/null | grep -qE "[:.]${PORT}[[:space:]]"
  fi
}

gen_self_signed() {
  mkdir -p /etc/nginx/ssl
  local cn="${DOMAIN:-$(hostname -I 2>/dev/null | awk '{print $1}')}"
  [ -n "$cn" ] || cn="hyrule-sync"
  if [ ! -s /etc/nginx/ssl/${NAME}.crt ]; then
    openssl req -x509 -nodes -newkey rsa:2048 -days 3650 \
      -subj "/CN=${cn}" -keyout /etc/nginx/ssl/${NAME}.key \
      -out /etc/nginx/ssl/${NAME}.crt >/dev/null 2>&1 || die "自签证书生成失败"
    c_ok "已生成自签证书（CN=${cn}）"
  fi
  CERT="/etc/nginx/ssl/${NAME}.crt"; KEY="/etc/nginx/ssl/${NAME}.key"
}

write_nginx() {
  local conf="/etc/nginx/conf.d/${NAME}.conf"
  cat > "$conf" <<EOF
# 由 hyrule-sync 安装脚本生成，重复运行会覆盖
server {
    listen ${PORT}$( [ "$SCHEME" = "https" ] && echo " ssl" );
    $( [ -n "$DOMAIN" ] && echo "server_name ${DOMAIN};" )
    client_max_body_size 4m;

$( if [ "$SCHEME" = "https" ]; then
     echo "    ssl_certificate     ${CERT};"
     echo "    ssl_certificate_key ${KEY};"
     echo "    ssl_protocols TLSv1.2 TLSv1.3;"
   fi )

    location ^~ /api/sync {
        proxy_pass http://127.0.0.1:${INTERNAL_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 20s;
    }

    location = / { default_type application/json; return 200 '{"ok":true,"service":"hyrule-sync"}'; }
}
EOF
  nginx -t >/dev/null 2>&1 || { nginx -t || true; die "nginx 配置校验失败"; }
  reload_nginx
  c_ok "nginx 已加载配置，监听 ${PORT}（${SCHEME}）"
}

letsencrypt_try() {
  [ "$LETSENCRYPT" = "1" ] || return 0
  [ -n "$DOMAIN" ] || { c_inf "未提供 --domain，跳过 Let's Encrypt"; return 0; }
  command -v certbot >/dev/null 2>&1 || {
    if command -v apt-get >/dev/null 2>&1; then
      DEBIAN_FRONTEND=noninteractive apt-get install -y -qq certbot python3-certbot-nginx >/dev/null 2>&1 || true
    fi
  }
  command -v certbot >/dev/null 2>&1 || { c_inf "certbot 不可用，改用自签证书"; return 0; }
  if certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos \
      ${EMAIL:+-m "$EMAIL"} --redirect >/dev/null 2>&1; then
    c_ok "Let's Encrypt 证书已签发：${DOMAIN}"
    return 0
  fi
  c_inf "Let's Encrypt 签发失败（域名未解析或 80 端口不可达），改用自签证书"
}

verify() {
  local url="http://127.0.0.1:${PORT}"
  [ "$SCHEME" = "https" ] && url="https://127.0.0.1:${PORT}"
  local body
  local body=""
  local i=0
  sleep 1
  while [ "$i" -lt 20 ]; do
    body=$(curl -sSk -m 4 "${url}/api/sync/ping" 2>/dev/null || true)
    case "$body" in
      *hyrule-sync*) c_ok "接口自检通过：${url}/api/sync"; return 0 ;;
    esac
    i=$((i + 1))
    sleep 1
  done
  if ! port_listening; then
    c_err "端口 ${PORT} 未被监听：可能被其它服务占用，或被 SELinux/防火墙拦截"
  else
    c_err "端口已监听但接口无响应，请查看 nginx 错误日志"
  fi
  exit 1
}

# ---------- 卸载 ----------
do_uninstall() {
  systemctl disable --now "$NAME" >/dev/null 2>&1 || true
  rm -f "/etc/systemd/system/${NAME}.service"
  systemctl daemon-reload || true
  rm -f "/etc/nginx/conf.d/${NAME}.conf"
  nginx -t >/dev/null 2>&1 && systemctl reload nginx 2>/dev/null || true
  rm -rf "$INSTALL_DIR"
  if [ "$PURGE" = "1" ]; then rm -rf "$DATA_DIR"; c_ok "数据目录已删除：$DATA_DIR"; else c_inf "数据保留在 $DATA_DIR"; fi
  c_ok "已卸载 ${NAME}"
  exit 0
}

# ---------- 主流程 ----------
need_root
[ "$MODE" = "uninstall" ] && do_uninstall

c_inf "安装目录 $INSTALL_DIR ；数据目录 $DATA_DIR ；对外 ${SCHEME}://<主机>:${PORT}"
install_pkgs
mkdir -p "$DATA_DIR"
write_server
write_unit
open_port
if [ "$SCHEME" = "https" ]; then
  if [ -n "$CERT" ] && [ -n "$KEY" ] && [ -s "$CERT" ] && [ -s "$KEY" ]; then
    c_ok "使用已有证书：$CERT"
  else
    letsencrypt_try
    [ -s "${CERT:-/nonexistent}" ] || gen_self_signed
  fi
fi
write_nginx
verify

cat <<EOF

  自建云存档已就绪
  ─────────────────────────────
  对外地址：${SCHEME}://<你的主机或域名>:${PORT}
  在 App「云存储 → 自定义」中填入上面的地址，
  再设置同一「同步口令」，即可上传 / 下载。
$( [ "$SCHEME" = "https" ] && [ "$LETSENCRYPT" != "1" ] && echo "  注意：自签证书会被浏览器拦截，请用自有域名 + Let's Encrypt，或在 APK 内使用。" )
  管理：systemctl status ${NAME} / journalctl -u ${NAME} -f
  卸载：bash $0 --uninstall
EOF
