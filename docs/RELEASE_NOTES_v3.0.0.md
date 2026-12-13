# Repo2PDF v3.0.0

[![Repo2PDF v3.0.0 Showcase](https://raw.githubusercontent.com/Ahmed-Salamaa/repo2pdf/main/docs/screenshots/repo2pdf-demo.webp)](https://github.com/Ahmed-Salamaa/repo2pdf/releases/download/v3.0.0/repo2pdf-v3.0.0-showcase.mp4)

> **Full 1080p 60fps MP4 Video:** [Download `repo2pdf-v3.0.0-showcase.mp4`](https://github.com/Ahmed-Salamaa/repo2pdf/releases/download/v3.0.0/repo2pdf-v3.0.0-showcase.mp4) (also in release assets below).

**Repo2PDF** (formerly **CP2PDF**) turns any Git repository, engineering docs tree, codebase, or Unix pipe into a print-ready LaTeX PDF handbook — across CLI, Unix pipes, 9-tab TUI, PyQt5 Desktop Studio, multi-user Web Studio, Docker, Arch Linux, and GitHub Actions.

---

## Highlights in v3.0.0

- **Universal Presets (`8` Built-in + Custom Browser-Saved Styles)**:
  - Engineering & general repos: `default`, `tech_docs`, `codebase_handbook`, `academic_notes`.
  - Competitive programming & monochrome print: `icpc_world_finals`, `classic_kactl`, `study_handbook`, `print_ink_saver`.
- **Unix Pipes & Stdin Streaming**:
  - Single-stream PDF output: `cat README.md | repo2pdf build - --stdin-name README.md --preset tech_docs --stdout > handbook.pdf`
  - Tracked file list compilation: `git ls-files '*.py' '*.md' | repo2pdf build --from-stdin --preset codebase_handbook -o dist`
- **Multi-Theme Web Studio & Custom Styles**:
  - `7` built-in UI themes (`Paper Light`, `Slate Dark`, `Nord Frost`, `Solarized Warm`, `GitHub Clean`, `Tokyo Night`, `High Contrast`), live palette token controls, custom `.css` / `.json` theme import & export, persistent custom PDF layout styles, and a `samples/docs_repo` demo (`mode: "demo_docs"`).
- **Zero-Download Offline Binaries (`-offline`)**:
  - Standalone executables for Linux, Windows, and macOS bundling Python, PyQt5, Tectonic, Pandoc, bundled Noto Sans Arabic fonts, and pre-warmed LaTeX packages (`REPO2PDF_TECTONIC_OFFLINE=1`).
- **Expanded Language Support**: Added `.kt`, `.cs`, `.rb`, `.php`, `.swift`, `.sql`, `.lua`, `.jsx`, `.tsx`, plus broader default exclusions (`node_modules`, `.next`, `.nuxt`, `target`, `vendor`, lockfiles).
- **GitHub Actions Auto-Build (`Ahmed-Salamaa/repo2pdf@v3`)**: Automatically compile and publish PDFs on `git push` using your exported `repo2pdf.profile.json`.

---

## Multi-Platform Downloads & Installation

### 1. Standalone Executables (Zero Dependencies)

| Platform | 100% Offline (Recommended) | Standard Full | Lite (System TeX/Pandoc) |
|---|---|---|---|
| **Linux (`x86_64`)** | `repo2pdf-linux-x86_64-offline` | `repo2pdf-linux-x86_64-full` | `repo2pdf-linux-x86_64` |
| **Windows (`x86_64`)** | `repo2pdf-windows-x86_64-offline.exe` | `repo2pdf-windows-x86_64-full.exe` | `repo2pdf-windows-x86_64.exe` |
| **macOS (`ARM64`)** | `repo2pdf-macos-arm64-offline.zip` | `repo2pdf-macos-arm64-full.zip` | `repo2pdf-macos-arm64.zip` |

Double-click an executable to launch the **Desktop Studio GUI**, or invoke `tui`, `web`, `build`, or `init-ci` from your terminal.

### 2. Arch Linux / AUR

```bash
sudo pacman -U repo2pdf-3.0.0-1-any.pkg.tar.zst
```
AUR PKGBUILDs are included under [`packaging/aur/repo2pdf`](https://github.com/Ahmed-Salamaa/repo2pdf/tree/v3.0.0/packaging/aur/repo2pdf) and [`packaging/aur/repo2pdf-git`](https://github.com/Ahmed-Salamaa/repo2pdf/tree/v3.0.0/packaging/aur/repo2pdf-git).

### 3. Docker & Docker Compose (GHCR)

```bash
docker pull ghcr.io/ahmed-salamaa/repo2pdf:3.0.0
docker run --rm -p 8000:8000 ghcr.io/ahmed-salamaa/repo2pdf:3.0.0
```
Or run with [`docker-compose.yml`](https://github.com/Ahmed-Salamaa/repo2pdf/blob/v3.0.0/docker-compose.yml) (`docker compose up -d`).

### 4. Python (PyPI & Wheel)

Install directly from PyPI (command remains `repo2pdf`):
```bash
pip install repo2pdf-studio
pip install "repo2pdf-studio[gui]"   # + PyQt5 Desktop Studio
pip install "repo2pdf-studio[web]"   # + Gunicorn server
```
Or install from the release wheel attached below:
```bash
pip install repo2pdf_studio-3.0.0-py3-none-any.whl
```

### 5. GitHub Actions Composite Action

```yaml
- uses: Ahmed-Salamaa/repo2pdf@v3
  with:
    profile: "repo2pdf.profile.json"
    preset: "tech_docs"
    output_dir: "dist"
```

---

## Verification & Backward Compatibility

- **Checksums**: Verify downloaded release assets with `sha256sum -c SHA256SUMS.txt`.
- **Upgrading from CP2PDF**: Existing `CP2PDF_*` environment variables, `cp2pdf_sid` / `X-CP2PDF-Session` session headers, `cp2pdf.profile.json` action profiles, and `cp2pdf.*` browser `localStorage` keys continue to work automatically.
