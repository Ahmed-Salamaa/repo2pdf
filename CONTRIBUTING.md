# Contributing to Repo2PDF

Thank you for contributing to **Repo2PDF**! Whether you are fixing a LaTeX edge case, adding a preset or customization option, improving the CLI/pipes/TUI/GUI/Web Studio, or expanding test coverage, this guide outlines how the codebase is structured and verified.

---

## Repository Layout

| Path | Responsibility |
|---|---|
| `repo2pdf/core/` | `BuildProfile` schema & 8 presets (`profile.py`), directory scanner (`scanner.py`), code highlighter & KACTL hasher (`code_processor.py`), fence-safe Markdown/SVG converter (`md_converter.py`), LaTeX generator (`tex_builder.py`), compiler (`pdf_compiler.py`), build orchestrator (`pipeline.py`), GitHub fetcher (`github_fetcher.py`), CI workflow helper (`ci_templates.py`) |
| `repo2pdf/ui/` | 9-tab curses TUI studio (`config_menu.py`), file tree selector (`tree_selector.py`), directory picker (`dir_picker.py`) |
| `repo2pdf/gui/` | Native PyQt5 Desktop Studio (`app.py`, `widgets.py`, `preview_pane.py`, `theme.py`) |
| `repo2pdf/web/` | Multi-user WSGI server (`app.py`, `wsgi.py`, `server.py`), SQLite WAL store (`db.py`), workspace/job manager (`storage.py`), multi-theme frontend (`static/`) |
| `repo2pdf/resources.py` | Source, system `/usr/share/repo2pdf`, & PyInstaller `_MEIPASS` resource resolution |
| `packaging/` | Cross-platform PyInstaller binary builder (`build_binary.py`), Arch/AUR PKGBUILDs, Tectonic offline cache seeder (`prewarm_tectonic_cache.py`) |
| `action.yml` | Official composite GitHub Action (`Ahmed-Salamaa/repo2pdf@v3`) for automatic repository PDF builds |
| `.github/workflows/` | CI matrix (`ci.yml`), GHCR Docker image (`docker-ghcr.yml`), PyPI release (`publish-pypi.yml`), multi-OS binaries & Arch package (`release-binaries.yml`), sample PDFs (`build-sample-pdf.yml`) |
| `docs/` | GitHub Actions, User Guide, Customization Reference, Deployment, API, Architecture, and Binary Release docs |
| `tests/` | `unittest` suite covering core, pipeline, Unix pipes, profile, CLI, GUI, Web API, multi-user isolation, and packaging |

---

## Local Development Setup

```bash
git clone https://github.com/Ahmed-Salamaa/repo2pdf.git
cd repo2pdf
pip install -e ".[gui,web]"
```

System tools needed for full integration tests: `pdflatex` (and optionally `xelatex`/`lualatex`/`tectonic`), `pandoc`, `rsvg-convert`, and `pdftoppm`.

---

## Running Tests

Run the entire `unittest` suite:
```bash
python3 -m unittest discover -s tests -v
```

For headless environments (CI or SSH without a display server):
```bash
QT_QPA_PLATFORM=offscreen QT_QPA_PLATFORMTHEME="" python3 -m unittest discover -s tests -v
```

Check Web Studio JavaScript syntax:
```bash
node --check repo2pdf/web/static/app.js
```

---

## Guidelines

1. **Single Schema Source of Truth**: When adding a new customization option, add it to the appropriate dataclass and `PROFILE_SCHEMA` in `repo2pdf/core/profile.py` so the TUI, Desktop GUI, and Web Customizer pick it up automatically.
2. **LaTeX Package Safety**: Any optional `.sty` package or font metric must be wrapped in `\IfFileExists{...}{...}{}` in `repo2pdf/core/tex_builder.py` so minimal TeX Live installations never abort.
3. **Multi-User Web Security**:
   - Every workspace/job endpoint must enforce `owner_hash` ownership via `_assert_project_access` / `_assert_job_access`.
   - Never run LaTeX without `-no-shell-escape` in `safe_mode=True`, and always route user-supplied LaTeX through `sanitize_untrusted_tex()`.
   - Resolve all workspace paths through `safe_resolve_project_path()`.
4. **Pull Requests**: Keep changes focused, update relevant `docs/` if behavior changes, and verify `python3 -m unittest discover -s tests -v` passes before opening a PR.
