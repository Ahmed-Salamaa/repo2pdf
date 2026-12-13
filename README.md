# Repo2PDF

[![CI](https://github.com/Ahmed-Salamaa/repo2pdf/actions/workflows/ci.yml/badge.svg)](https://github.com/Ahmed-Salamaa/repo2pdf/actions/workflows/ci.yml)
[![Release Binaries](https://github.com/Ahmed-Salamaa/repo2pdf/actions/workflows/release-binaries.yml/badge.svg)](https://github.com/Ahmed-Salamaa/repo2pdf/actions/workflows/release-binaries.yml)
[![Docker GHCR](https://github.com/Ahmed-Salamaa/repo2pdf/actions/workflows/docker-ghcr.yml/badge.svg)](https://github.com/Ahmed-Salamaa/repo2pdf/actions/workflows/docker-ghcr.yml)
[![Sample PDFs](https://github.com/Ahmed-Salamaa/repo2pdf/actions/workflows/build-sample-pdf.yml/badge.svg)](https://github.com/Ahmed-Salamaa/repo2pdf/actions/workflows/build-sample-pdf.yml)
[![Real-Repo E2E Matrix](https://github.com/Ahmed-Salamaa/repo2pdf/actions/workflows/real-repos-e2e.yml/badge.svg)](https://github.com/Ahmed-Salamaa/repo2pdf/actions/workflows/real-repos-e2e.yml)
[![PyPI](https://img.shields.io/pypi/v/repo2pdf-studio.svg)](https://pypi.org/project/repo2pdf-studio/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**Repo2PDF** turns any Git repository, documentation tree, codebase, or piped stream into a print-ready LaTeX PDF handbook.

It compiles **Markdown, inline SVGs, raw LaTeX, PDFs, and multi-language source code** (C++, C, Python, Java, Rust, Go, JavaScript/TypeScript, Kotlin, C#, Ruby, PHP, Swift, SQL, Lua, Shell — including **Arabic RTL text**, comments, and headings via bundled Noto Sans Arabic fonts) into structured PDFs with a table of contents, cover page, optional verification hashes, and page-budget tracking — across **CLI, Unix pipes, 9-tab TUI, Desktop GUI, Web Studio, Docker, Arch Linux, and GitHub Actions**.

---

## Highlights

- **Universal Presets (8 Built-in + Custom Saved Styles)**:
  - **General Repositories**: `default` (Repository Reference), `tech_docs` (clean 1-column Engineering Docs), `codebase_handbook` (2-column Source Reference with line numbers & hashes), `academic_notes` (Course & Study Notes).
  - **Competitive Programming & Print**: `icpc_world_finals`, `classic_kactl`, `study_handbook`, `print_ink_saver`.
- **Unix Pipes & Stdin Streaming**: Pipe single Markdown/code streams (`cat README.md | repo2pdf build - --stdin-name README.md --stdout > doc.pdf`) or file lists (`git ls-files '*.py' | repo2pdf build --from-stdin -o dist`).
- **Zero-Download Standalone Binaries (`-offline`)**: Self-contained executables for Linux, Windows, and macOS shipping Tectonic, Pandoc, Noto Sans Arabic fonts, Python fallbacks, and a pre-warmed LaTeX package cache.
- **Customizable Web Studio & Desktop GUI**:
  - **7 Built-in UI Themes** (`Paper Light`, `Slate Dark`, `Nord Frost`, `Solarized Warm`, `GitHub Clean`, `Tokyo Night`, `High Contrast`), live CSS variable token tweaker, custom CSS/JSON theme import & export, and user-saved custom PDF layout styles.
- **Self-Hostable OSS Infrastructure**: Multi-user WSGI Web Studio with automatic workspace retention & janitor cleanup, `Dockerfile` with `/api/health`, `docker-compose.yml`, and reverse-proxy deployment guides.
- **GitHub Actions Auto-Build (`Ahmed-Salamaa/repo2pdf@v3`)**: Automatically regenerate and publish PDFs on `git push` using your exported `repo2pdf.profile.json`.

---

## Demo & Screenshots

[![Repo2PDF v3.0 Showcase](docs/screenshots/repo2pdf-demo.webp)](https://github.com/Ahmed-Salamaa/repo2pdf/releases/download/v3.0.0/repo2pdf-v3.0.0-showcase.mp4)

> **Full 1080p 60fps MP4 Video:** [View in Repo (`docs/screenshots/repo2pdf-showcase.mp4`)](docs/screenshots/repo2pdf-showcase.mp4) · [Direct MP4 Download](https://github.com/Ahmed-Salamaa/repo2pdf/releases/download/v3.0.0/repo2pdf-v3.0.0-showcase.mp4)

| Web Studio Overview | Web Studio Workspace |
|---|---|
| ![Repo2PDF Web Studio Overview](docs/screenshots/web-home.png) | ![Repo2PDF Web Studio Workspace](docs/screenshots/web-studio.png) |

| UI Themes & Custom CSS | Desktop GUI (Light — Tech Docs) |
|---|---|
| ![Repo2PDF UI Themes & Appearance Modal](docs/screenshots/web-themes.png) | ![Desktop GUI Light](docs/screenshots/desktop-gui.png) |

| Desktop GUI (Dark — Algorithms) | 9-Tab Curses TUI Studio |
|---|---|
| ![Desktop GUI Dark](docs/screenshots/desktop-gui-dark.png) | ![Curses TUI Studio](docs/screenshots/tui-studio.png) |

Sample compiled outputs: [`samples/Repo2PDF_Docs_Sample.pdf`](samples/Repo2PDF_Docs_Sample.pdf) and [`samples/Repo2PDF_Sample.pdf`](samples/Repo2PDF_Sample.pdf).

---

## Installation & Quick Start

### 1. Pre-Built OS Binaries (Zero Dependencies Needed)

Download from [Releases](https://github.com/Ahmed-Salamaa/repo2pdf/releases):

| Edition | What Is Included | Typical Size |
|---|---|---|
| `repo2pdf-<system>-offline` | **100% offline, zero downloads.** Includes `-full` plus a pre-warmed Tectonic LaTeX package cache and bundled Arabic fonts. | ~160–200 MB |
| `repo2pdf-<system>-full` | Includes Tectonic, Pandoc, Noto Sans Arabic fonts, and Python fallbacks. Fetches missing TeX packages once on first build, then runs offline. | ~105–130 MB |
| `repo2pdf-<system>` | Lightweight binary using TeX Live / Pandoc / `rsvg-convert` / `pdftoppm` from your system `PATH`. | ~27–64 MB |

Double-click a release executable to open the **Desktop Studio GUI** (on macOS, unzip `repo2pdf-macos-arm64-offline.zip` first), or invoke `tui`, `web`, `build`, or `init-ci` from a terminal. Set `REPO2PDF_TECTONIC_OFFLINE=1` to force strict offline cache mode.

### 2. Arch Linux / AUR

Prebuilt `.pkg.tar.zst` packages are attached to every GitHub Release:
```bash
sudo pacman -U repo2pdf-*.pkg.tar.zst
```
Or build locally with `makepkg` using [packaging/arch/](packaging/arch/PKGBUILD):
```bash
./packaging/arch/build_arch_pkg.sh
sudo pacman -U dist/repo2pdf-*.pkg.tar.*
```
AUR PKGBUILDs are maintained in [packaging/aur/repo2pdf/](packaging/aur/repo2pdf/PKGBUILD) (`repo2pdf`) and [packaging/aur/repo2pdf-git/](packaging/aur/repo2pdf-git/PKGBUILD) (`repo2pdf-git`).

### 3. Python (`pip`)

```bash
pip install repo2pdf-studio               # CLI + 9-tab TUI
pip install "repo2pdf-studio[gui]"        # + PyQt5 Desktop Studio
pip install "repo2pdf-studio[web]"        # + Gunicorn production server
```

The installed CLI command remains `repo2pdf`. Or from source:
```bash
git clone https://github.com/Ahmed-Salamaa/repo2pdf.git
cd repo2pdf
pip install -e ".[gui,web]"
```

### 4. Self-Hosted Docker & Docker Compose

```bash
cp .env.example .env
docker compose up -d
# Web Studio is live at http://127.0.0.1:8000 (healthcheck: /api/health)
```

Or pull from GitHub Container Registry:
```bash
docker run --rm -p 8000:8000 ghcr.io/ahmed-salamaa/repo2pdf:latest
```

---

## CLI & Unix Pipes Usage

```bash
repo2pdf                                        # Interactive 9-tab TUI Studio
repo2pdf gui                                    # PyQt5 Desktop Studio
repo2pdf web --open                             # Web Studio at http://127.0.0.1:8000
repo2pdf presets                                # List all 8 built-in PDF presets
repo2pdf build . -o ./dist                      # Compile current repo into dist/Repo2PDF_Output.pdf
repo2pdf init-ci --export-profile               # Generate .github/workflows/repo2pdf.yml + profile JSON
```

### Examples

```bash
# Build technical documentation handbook from a local folder or GitHub URL
repo2pdf build samples/docs_repo -o ./out --preset tech_docs
repo2pdf build https://github.com/Ahmed-Salamaa/repo2pdf/tree/main/samples/docs_repo -o ./out

# Compile a KACTL or ICPC notebook directly from GitHub
repo2pdf build https://github.com/kth-competitive-programming/kactl/tree/main/content --preset classic_kactl -o ./out

# Pipe content from stdin directly to stdout PDF
cat README.md | repo2pdf build - --stdin-name README.md --preset tech_docs --stdout > readme.pdf

# Pipe a filtered list of tracked files from git / fd / find
git ls-files '*.py' '*.md' | repo2pdf build --from-stdin --preset codebase_handbook -o ./out
```

Run `repo2pdf build --help` for all flags (`--preset`, `--profile`, `--engine`, `--arabic`, `--columns`, `--font-size`, `--orientation`, `--split`, `--title`, `--team`, `--hashes`, `--all-files`, `--stdout`, `--stdin-name`, `--from-stdin`).

---

## Automatic PDF Builds with GitHub Actions

Generate workflows automatically with `repo2pdf init-ci --export-profile`, or copy `.github/workflows/repo2pdf.yml`:

```yaml
name: Build Repository PDF

on:
  push:
    branches: [main]
    paths-ignore: ["**/*.pdf", "**/*.tex"]
  workflow_dispatch:

permissions:
  contents: read   # use 'write' only when commit: true or release_tag is set

jobs:
  build-pdf:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: Ahmed-Salamaa/repo2pdf@v3
        with:
          profile: "repo2pdf.profile.json"   # optional custom layout exported from Studio
          preset: "tech_docs"                # fallback preset if profile file does not exist
          output_dir: "dist"
          basename: "Repo2PDF_Output"
          format: "pdf"
```

1. **Customize visually** in the Web Studio or Desktop GUI (**Profile & CI -> Export Portable Layout (for CI)**, or `repo2pdf presets --export tech_docs -o repo2pdf.profile.json`).
2. **Commit `repo2pdf.profile.json`** in your repository root (`ignore_profile_selection: true` keeps every style rule while automatically picking up newly committed files).

See the full [GitHub Actions Guide](docs/GITHUB_ACTIONS.md) for releasing PDFs to GitHub Releases, committing updated PDFs back, and split multi-part builds.

---

## Architecture & Security Model

- Multi-user Web Studio runs strictly isolated workspaces (`owner_hash` signed session cookie `repo2pdf_sid` / `X-Repo2PDF-Session`), traversal & zip-slip guards, and background auto-cleanup (`REPO2PDF_RETENTION_HOURS`, `REPO2PDF_JOB_RETENTION_MINUTES`).
- Untrusted LaTeX compiles with `-no-shell-escape` and `sanitize_untrusted_tex()`.
- Existing `CP2PDF_*` environment variables, `cp2pdf_sid` cookies, and `cp2pdf.profile.json` action defaults remain supported automatically as backward-compatible fallbacks.

---

## Documentation

| Guide | Topics Covered |
|---|---|
| [User Guide](docs/USER_GUIDE.md) | CLI, Unix pipes, TUI, Desktop GUI, Web Studio appearance & custom styles |
| [Customization Reference](docs/CUSTOMIZATION_REFERENCE.md) | All 9 `BuildProfile` categories, 8 presets, `ItemOverride`, JSON schema |
| [GitHub Actions Guide](docs/GITHUB_ACTIONS.md) | Auto-build workflows, `repo2pdf.profile.json`, Release & commit modes |
| [Deployment & Self-Hosting](docs/DEPLOYMENT.md) | Docker Compose, Caddy/Nginx reverse proxy, `.env` tuning, systemd |
| [HTTP & WebSocket-free API](docs/API.md) | REST endpoints, session headers, stateless rescan & preview APIs |
| [Architecture](docs/ARCHITECTURE.md) | Module design, scanning, pandoc/latex pipeline, security boundaries |
| [Binary & Arch Releases](docs/BINARY_RELEASES.md) | PyInstaller `-offline` builds, Tectonic cache seeding, Arch/AUR PKGBUILDs |

---

## License

Licensed under the [MIT License](LICENSE). Bundled Arabic fonts (`repo2pdf/fonts/NotoSansArabic-*.ttf`) are licensed under the [SIL Open Font License 1.1](repo2pdf/fonts/OFL.txt).
