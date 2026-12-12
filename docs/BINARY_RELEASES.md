# Standalone Binaries, Arch Linux & Automated Releases

Repo2PDF builds self-contained executables containing Python, CLI, Unix Pipes, TUI (`windows-curses` on Windows), PyQt5 Desktop GUI, and Web Studio static assets and sample repositories.

---

## Supported Release Targets

| Target Artifact | Runner | Architecture | Notes |
|---|---|---|---|
| `repo2pdf-linux-x86_64` / `-full` / `-offline` | `ubuntu-24.04` | Linux x86_64 | Single binary |
| `repo2pdf-windows-x86_64.exe` / `-full.exe` / `-offline.exe` | `windows-latest` | Windows x86_64 | Double-click `.exe` |
| `repo2pdf-macos-arm64.zip` / `-full.zip` / `-offline.zip` | `macos-14` | macOS Apple Silicon | Unzipped with `+x` preserved |
| `repo2pdf-3.0.0-1-any.pkg.tar.zst` | `archlinux:latest` container | Arch Linux (`any`) | Native `pacman` package |

Double-clicking any downloaded binary (or running with zero arguments outside a TTY) launches the **PyQt5 Desktop Studio** directly (`REPO2PDF_DEFAULT_UI=auto`). From a terminal, pass `tui`, `web`, `build`, or `init-ci` for the other interfaces.

---

## Triggering a Release via GitHub Actions

1. Ensure workflows are enabled in your repository (`Actions` tab).
2. Push a version tag starting with `v`:
   ```bash
   git tag -a v3.0.0 -m "Release v3.0.0"
   git push origin v3.0.0
   ```
3. [release-binaries.yml](../.github/workflows/release-binaries.yml) builds all three variants (`lite`, `-full`, `-offline`) for Linux, Windows, and macOS in parallel, smoke-tests each executable (`--help`, `presets`, and offline PDF compilation), builds the Arch Linux package inside an `archlinux:latest` container, combines checksums into `SHA256SUMS.txt`, and publishes a GitHub Release automatically.
4. You can also run **Build & Release Standalone Binaries** manually via `workflow_dispatch` to download test artifacts without tagging.

---

## Building Locally

```bash
pip install ".[bundle]"
python packaging/build_binary.py
```

Outputs are placed in `dist/` alongside `<binary>.sha256`.

### Three Variants

| Variant | Contents |
|---|---|
| `repo2pdf-<os>-<arch>` (lite) | Python, PyQt5, Noto Sans Arabic fonts, and the app. Uses `pdflatex`/`xelatex`/`lualatex`, `pandoc`, `rsvg-convert`, and `pdftoppm` from your `PATH`. |
| `...-full` | Lite plus bundled Tectonic and Pandoc (in `bin/`), and Python fallbacks (`pypdfium2` for page previews, `svglib` for SVG). Downloads LaTeX packages once on first PDF build. |
| `...-offline` | Everything in `-full` plus a pre-warmed `tectonic_cache.tar.gz` archive seeded automatically on first build so PDF compilation works with **zero internet downloads** (`REPO2PDF_TECTONIC_OFFLINE=1` passes `--only-cached`). |

Pre-warm and build the `-offline` variant locally:

```bash
pip install ".[bundle]"
python packaging/prewarm_tectonic_cache.py --tools-dir ./tools --output tools_cache/tectonic_cache.tar.gz
python packaging/build_binary.py --tools-dir ./tools --tectonic-cache tools_cache/tectonic_cache.tar.gz --name repo2pdf-linux-x86_64-offline
```

At startup the app adds the bundled `bin/` folder to `PATH` (`repo2pdf.core.tools.setup_bundled_path`). A system TeX engine is used when present; otherwise Tectonic runs automatically.

---

## Arch Linux Native Package (`pacman` / `makepkg`)

Repo2PDF ships an official [PKGBUILD](../packaging/arch/PKGBUILD), desktop launcher ([repo2pdf.desktop](../packaging/arch/repo2pdf.desktop)), scalable icon ([repo2pdf.svg](../packaging/arch/repo2pdf.svg)), and helper script ([build_arch_pkg.sh](../packaging/arch/build_arch_pkg.sh)).

### Install Release Package

```bash
sudo pacman -U repo2pdf-3.0.0-1-any.pkg.tar.zst
```

### Build & Install Locally

```bash
bash packaging/arch/build_arch_pkg.sh
sudo pacman -U dist/repo2pdf-*.pkg.tar.*
```

### Installed System Paths & Commands

| Item | Path |
|---|---|
| CLI / 9-Tab TUI entrypoint | `/usr/bin/repo2pdf` |
| Desktop Studio GUI entrypoint | `/usr/bin/repo2pdf-gui` |
| Web Studio Server entrypoint | `/usr/bin/repo2pdf-web` |
| Desktop launcher (`Repo2PDF Studio`) | `/usr/share/applications/repo2pdf.desktop` |
| Scalable icon | `/usr/share/icons/hicolor/scalable/apps/repo2pdf.svg` |
| Samples & `.env.example` | `/usr/share/repo2pdf/samples/{sample_repo,docs_repo}`, `/usr/share/repo2pdf/.env.example` |

To uninstall later:

```bash
sudo pacman -R repo2pdf
```

---

## AUR Packages (`repo2pdf` & `repo2pdf-git`)

Ready-to-publish AUR metadata lives under `packaging/aur/`:
- [packaging/aur/repo2pdf/](../packaging/aur/repo2pdf/PKGBUILD) (`repo2pdf` + `.SRCINFO` pinned to release tag `v3.0.0`)
- [packaging/aur/repo2pdf-git/](../packaging/aur/repo2pdf-git/PKGBUILD) (`repo2pdf-git` + `.SRCINFO` tracking `main`)

To publish either package to `aur.archlinux.org`:

```bash
# Release package (after pushing tag v3.0.0)
git clone ssh://aur@aur.archlinux.org/repo2pdf.git /tmp/aur-repo2pdf
cp packaging/aur/repo2pdf/PKGBUILD packaging/aur/repo2pdf/.SRCINFO /tmp/aur-repo2pdf/
cd /tmp/aur-repo2pdf && updpkgsums && makepkg --printsrcinfo > .SRCINFO && git add PKGBUILD .SRCINFO && git commit -m "Update to 3.0.0" && git push

# VCS package (tracks main branch directly)
git clone ssh://aur@aur.archlinux.org/repo2pdf-git.git /tmp/aur-repo2pdf-git
cp packaging/aur/repo2pdf-git/PKGBUILD packaging/aur/repo2pdf-git/.SRCINFO /tmp/aur-repo2pdf-git/
cd /tmp/aur-repo2pdf-git && git add PKGBUILD .SRCINFO && git commit -m "Initial import: repo2pdf-git" && git push
```
