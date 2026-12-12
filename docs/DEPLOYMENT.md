# Self-Hosting & Production Deployment Guide

**Repo2PDF v3.0** ships as a WSGI web application (`repo2pdf.web.wsgi:app`) backed by **SQLite WAL** (`state.sqlite3`), browser-saved styles (`localStorage`), file-only workspace storage, and automatic background self-cleaning. Multiple Gunicorn workers share state cleanly with zero external Redis or database service required.

---

## 1. Environment Variables & `.env`

[.env.example](../.env.example) is the single source of truth for shared runtime defaults across local runs, Docker, Docker Compose, and standalone binaries, loaded automatically with precedence `os.environ` > `.env` > `.env.example` (or via `REPO2PDF_ENV_FILE`). Legacy `CP2PDF_*` environment variables remain honored automatically as fallbacks.

| Variable | Default | Description |
|---|---|---|
| `REPO2PDF_ENV` | `development` | Set to `production` to redact internal server paths and stack traces from API/log responses |
| `REPO2PDF_DEFAULT_UI` | `auto` | Default UI on zero-arg launch (`auto`, `gui`, `tui`, `web`) |
| `REPO2PDF_HOST` | `127.0.0.1` | Default web server bind host (`repo2pdf web`) |
| `REPO2PDF_PORT` | `8000` | Default web server bind port (also honors `PORT`) |
| `REPO2PDF_LOCAL_COMPILE_TIMEOUT_SEC` | `0` (unlimited) | Local CLI/Pipes/TUI/GUI LaTeX timeout (`0` = no limit; set positive seconds to cap) |
| `REPO2PDF_LOCAL_TOOL_TIMEOUT_SEC` | `0` (unlimited) | Local `pandoc`/`rsvg-convert` timeout (`0` = no limit) |
| `REPO2PDF_WEB_COMPILE_TIMEOUT_SEC` | `0` (unlimited) | Per-pass LaTeX timeout on Web (`0` = no limit) |
| `REPO2PDF_WEB_PANDOC_TIMEOUT_SEC` | `0` (unlimited) | `pandoc` Markdown conversion timeout on Web (`0` = no limit) |
| `REPO2PDF_WEB_SVG_TIMEOUT_SEC` | `0` (unlimited) | `rsvg-convert` timeout on Web (`0` = no limit) |
| `REPO2PDF_WEB_RENDER_TIMEOUT_SEC` | `0` (unlimited) | Page PNG preview renderer timeout on Web (`0` = no limit) |
| `REPO2PDF_GITHUB_TIMEOUT_SEC` | `0` (unlimited) | GitHub archive download / `git clone` timeout (`0` = no limit) |
| `REPO2PDF_DATA_DIR` | `/tmp/repo2pdf_web_data` | Persistent storage for `state.sqlite3`, workspaces, and jobs |
| `REPO2PDF_TRUST_PROXY` | `0` | Set to `1` behind Caddy/Nginx/Cloudflare to trust `X-Forwarded-For` and `X-Forwarded-Proto` |
| `REPO2PDF_MAX_UPLOAD_MB` | `128` | Max `.zip`, folder upload, or GitHub archive size in MB |
| `REPO2PDF_MAX_BUILDS_PER_MIN` | `12` | Sliding-window compile limit per user session/IP (`429 Retry-After`) |
| `REPO2PDF_MAX_ACTIVE_BUILDS_PER_USER` | `1` | Max concurrent queued/running builds per user |
| `REPO2PDF_MAX_PROJECTS_PER_USER` | `20` | Max stored workspaces per user session |
| `REPO2PDF_MAX_DISK_MB` | `4096` | Global workspace disk cap (oldest workspaces are LRU-evicted) |
| `REPO2PDF_RETENTION_HOURS` | `2` | Uploaded workspace file TTL before automatic self-cleanup (or use `REPO2PDF_RETENTION_MINUTES`) |
| `REPO2PDF_JOB_RETENTION_MINUTES` | `30` | Completed/failed job artifact TTL before automatic cleanup |
| `REPO2PDF_MAX_JOBS_PER_PROJECT` | `2` | Max retained job artifacts per workspace (older builds are pruned immediately) |
| `REPO2PDF_CLEANUP_INTERVAL_SEC` | `120` | Background janitor interval for automatic self-cleaning |
| `REPO2PDF_MD_CACHE_MAX_MB` | `128` | Max disk size in MB for the Pandoc/SVG fragment cache |
| `REPO2PDF_PRERENDER_PAGES` | `3` | Pages pre-rendered to PNG after build (remaining pages render on demand) |
| `REPO2PDF_RENDER_DPI` | `125` | PNG preview resolution in DPI |
| `REPO2PDF_BUILD_THREADS` | `1` | Worker thread pool size per Gunicorn worker |
| `REPO2PDF_TEX_EXTRA_MEM` | `20000000` | Extra TeX memory words (`extra_mem_bot` / `extra_mem_top`) for large 1,000+ file repos |
| `REPO2PDF_TECTONIC_OFFLINE` | `0` | Set to `1` to force Tectonic strict `--only-cached` mode |

> **Note (Public Hosting):** Timeouts default to `0` (unlimited) and upload/disk limits are sized generously so huge repositories (1,000+ files) build cleanly locally or for a trusted team. If you expose Web Studio publicly to untrusted users, set bounded limits in `.env` (for example `REPO2PDF_WEB_COMPILE_TIMEOUT_SEC=300`, `REPO2PDF_WEB_PANDOC_TIMEOUT_SEC=90`, `REPO2PDF_WEB_SVG_TIMEOUT_SEC=45`, `REPO2PDF_WEB_RENDER_TIMEOUT_SEC=90`, `REPO2PDF_GITHUB_TIMEOUT_SEC=60`).

---

## 2. Self-Hosting with Docker & Docker Compose

```bash
cp .env.example .env
docker compose up --build -d
```

The included [Dockerfile](../Dockerfile) bundles Python 3.12, `pandoc`, `librsvg2-bin`, `poppler-utils`, `texlive-latex-extra`, `lmodern`, `texlive-xetex`, `texlive-luatex`, bundled Noto Sans Arabic fonts, and `gunicorn`, persisting workspaces on `/data/repo2pdf_workspaces` with a container `HEALTHCHECK` probing `/api/health`.

---

## 3. Reverse Proxy Examples (Caddy & Nginx)

Always enable `REPO2PDF_TRUST_PROXY=1` and `REPO2PDF_ENV=production` when terminating TLS behind a proxy.

### Caddy (`Caddyfile`)

```caddyfile
repo2pdf.example.com {
    request_body {
        max_size 130MB
    }
    reverse_proxy 127.0.0.1:8000
}
```

### Nginx (`/etc/nginx/sites-available/repo2pdf`)

```nginx
server {
    listen 80;
    server_name repo2pdf.example.com;
    client_max_body_size 130M;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 180s;
    }
}
```

---

## 4. Ubuntu / Debian VPS (Gunicorn + systemd)

```bash
sudo apt-get update && sudo apt-get install -y \
  pandoc librsvg2-bin poppler-utils \
  texlive-latex-base texlive-latex-recommended texlive-latex-extra \
  texlive-fonts-recommended lmodern texlive-xetex texlive-luatex \
  python3-venv

sudo mkdir -p /opt/repo2pdf /var/lib/repo2pdf
git clone https://github.com/Ahmed-Salamaa/repo2pdf.git /opt/repo2pdf
python3 -m venv /opt/repo2pdf/.venv
/opt/repo2pdf/.venv/bin/pip install "/opt/repo2pdf[web]"
```

Create `/etc/systemd/system/repo2pdf.service`:
```ini
[Unit]
Description=Repo2PDF Multi-User Web Studio
After=network.target

[Service]
User=www-data
WorkingDirectory=/opt/repo2pdf
Environment=REPO2PDF_ENV=production
Environment=REPO2PDF_DATA_DIR=/var/lib/repo2pdf
Environment=REPO2PDF_TRUST_PROXY=1
Environment=REPO2PDF_MAX_DISK_MB=4096
ExecStart=/opt/repo2pdf/.venv/bin/gunicorn --bind 127.0.0.1:8000 --workers 2 --threads 4 --timeout 360 repo2pdf.web.wsgi:app
Restart=always

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now repo2pdf
```

---

## 5. Multi-User Security Model

- **Session Isolation**: Workspaces and build jobs are bound to a `SHA-256` hash of the user's `repo2pdf_sid` `HttpOnly; SameSite=Lax` cookie or `X-Repo2PDF-Session` header (`403 Forbidden` on cross-user access).
- **LaTeX Hardening**: Compilers always run with `-interaction=nonstopmode -no-shell-escape`, and `sanitize_untrusted_tex()` blocks `\write18`, `\openin`, `\openout`, and absolute/traversal file inclusion (`\input{/etc/...}`, `\lstinputlisting{../...}`).
- **Filesystem Jailing**: All repository read/write/delete operations and `.zip`/GitHub archive extractions enforce `os.path.commonpath` checks and reject symlinks.
- **SSRF & Git Flag Injection Defense**: GitHub imports allow only `github.com` / `codeload.github.com` over HTTPS and reject refs starting with `-`.
