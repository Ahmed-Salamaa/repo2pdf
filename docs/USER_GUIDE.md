# Repo2PDF v3.0 User Guide

This guide covers all five interfaces of **Repo2PDF v3.0**: the **Web Studio**, **PyQt5 Desktop GUI**, **9-Tab Terminal UI**, **Headless CLI**, and **Unix Pipes**.

---

## 1. Web Studio

Start locally with:
```bash
repo2pdf web --host 127.0.0.1 --port 8000 --open
# Use --prod / --dev to switch REPO2PDF_ENV between production and development
```

### Creating or Opening a Workspace
From the Landing View you can:
- **Open CP Showcase** (`mode: "demo"`) — loads the bundled Competitive Programming showcase (`samples/sample_repo`).
- **Open Docs Demo** (`mode: "demo_docs"`) — loads the bundled engineering documentation & multi-language demo (`samples/docs_repo`).
- **Upload Folder** or **Upload `.zip`** — uploads or drag-and-drops a directory or `.zip` archive (up to 128 MB by default, configurable via `REPO2PDF_MAX_UPLOAD_MB`).
- **Import GitHub Repo** — paste any `https://github.com/owner/repo`, `/tree/<branch>/<subdir>`, or `owner/repo` shorthand.
- **Start Blank** — creates an empty starter repository you can edit in-browser.

Each browser session automatically receives an isolated `repo2pdf_sid` cookie. Use the **Workspace** dropdown in the top bar (or bookmark `#project=<id>`) to switch between your active workspaces.

### Appearance, Themes & Custom Styles
- Click **Appearance** in the top bar (or quick **Dark / Light Mode** toggle) to pick from **7 built-in UI themes** (`Paper Light`, `Slate Dark`, `Nord Frost`, `Solarized Warm`, `GitHub Clean`, `Tokyo Night`, `High Contrast`), tweak CSS tokens (background, surface, text, accent, border, radius, base font size), edit raw CSS, or **import/export `.css` / `.json` theme files**.
- Click **Profile & CI -> Save Current Layout as Custom Style…** to save your custom PDF layout preset locally in your browser under **My Saved Styles**.

### Working Inside the Studio
- **Left Rail (Repository)**:
  - Filter files, check/uncheck files or folders, reorder siblings with **Up / Down**, create files/folders with **Add (+)**, delete items, or export the workspace source tree as `.zip`.
  - Click any file to open it in the **Source & Overrides** editor (`Ctrl+S` / `Cmd+S` saves immediately).
- **Center Stage**:
  - **Customizer**: Configure all 9 categories while watching the **Live Layout Blueprint** update instantaneously. Your UI theme, document styles, and workspace selections are stored in browser `localStorage`, while the server retains only uploaded source files for the configured TTL.
  - **Source & Overrides**: Edit source code / Markdown and configure per-file `Custom Title`, `Complexity / Tag`, `Language`, `Pre-file Note`, `Page break before`, and `Column break before`.
  - **Live `.tex`**: Inspect or copy the exact generated `master.tex`.
- **Right Stage (PDF Output)**:
  - Click **Compile PDF** (warm builds reuse `.aux` and Pandoc/SVG caches for fast single-pass convergence).
  - Switch between **Sheet View** (high-DPI PNG pages) and **Vector PDF** (native browser PDF viewer).
  - Export individual `.pdf`, `.tex`, or **Export All (.zip)** (PDFs + `.tex` + `repo2pdf.profile.json`).

---

## 2. PyQt5 Desktop Studio GUI

Launch with:
```bash
repo2pdf gui [directory_or_github_url] [--preset NAME] [--profile FILE]
```

- **Top Toolbar**: Choose local **Open Repo...**, reload **Sample**, import **GitHub...**, apply built-in **Presets**, **Load/Save JSON** profiles, toggle **Light/Dark Theme**, **Refresh .tex**, and **Compile PDF** asynchronously.
- **Left Pane**: Searchable tri-state tree (`All`, `None`, `+Fold`, `-Fold`, `Up`, `Down`) plus **Overrides** and **Edit Source** tabs.
- **Center Pane**: 9 scrollable customization tabs + **Live .tex** tab.
- **Right Pane**: Page budget badge (`Pages: X / 25`), artifact switcher, page navigation, zoom controls, **Open PDF**, and compiler log.

---

## 3. Extended 9-Tab Terminal UI (TUI)

Launch with:
```bash
repo2pdf [directory_or_github_url]
# or explicitly:
repo2pdf tui [directory_or_github_url] [--preset NAME] [--profile FILE]
```

### Configuration Studio Keys
| Key | Action |
|---|---|
| `Tab` / `Shift+Tab` / `1`–`9` | Switch between the 9 customization categories |
| `↑` / `↓` or `j` / `k` | Move cursor |
| `←` / `→` | Step enum/boolean/numeric options |
| `Enter` | Edit string, directory picker, or multiline LaTeX hook (`Ctrl+S` saves, `Ctrl+E` opens `$EDITOR`) |
| `P` | Open Built-in Preset picker |
| `G` | Import a GitHub repository URL or `owner/repo` |
| `S` / `L` | Save or Load a JSON profile |
| `F5` | Proceed to File Selection |
| `Q` / `Esc` | Quit |

### File Tree Selector Keys
| Key | Action |
|---|---|
| `↑` / `↓` / `j` / `k` | Move cursor |
| `←` / `→` / `h` / `l` | Collapse / expand folder |
| `Space` | Toggle file or folder recursively |
| `/` | Live filter by filename/path (`Esc` clears filter) |
| `M` | Edit Per-Item Overrides |
| `U` / `D` | Reorder item up/down among siblings |
| `A` / `C` / `E` / `W` | Select All / Clear All / Expand All / Collapse All |
| `B` / `Esc` | Return to Configuration Studio keeping all settings |
| `Enter` | Confirm selection and build PDF |

---

## 4. Headless CLI & Unix Pipes

```bash
# Build using any preset (e.g. tech_docs, codebase_handbook, icpc_world_finals)
repo2pdf build ./my_repo -o ./dist --preset tech_docs

# Build directly from a GitHub repo or subfolder
repo2pdf build https://github.com/owner/repo/tree/main/src -o ./dist --hashes

# Pipe Markdown or source code from stdin straight to PDF on stdout
cat README.md | repo2pdf build - --stdin-name README.md --preset tech_docs --stdout > readme.pdf

# Pipe a filtered list of tracked files from git / find / fd
git ls-files '*.py' '*.md' | repo2pdf build --from-stdin --preset codebase_handbook -o ./dist

# Override layout flags and save the resulting profile JSON for reuse
repo2pdf build ./my_repo -o ./dist \
  --columns 2 --orientation portrait --font-size 9pt \
  --split docs_and_code --hashes \
  --save-profile repo2pdf.profile.json

# Generate GitHub Actions workflow & profile JSON
repo2pdf init-ci --export-profile --preset tech_docs
```
