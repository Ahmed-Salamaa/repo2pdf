# Auto-Build Repository PDFs with GitHub Actions

Repo2PDF ships an official composite GitHub Action (`Ahmed-Salamaa/repo2pdf@v3`) and a CLI helper (`repo2pdf init-ci`) so any code, documentation, or notebook repository can compile fresh PDFs automatically on every `git push`.

---

## Quick Start

### Option A — Generate with `repo2pdf init-ci`

From your local repository:

```bash
repo2pdf init-ci --export-profile
```

Add `--commit` to commit the generated PDF back into your repo, or `--release-tag latest-pdf` to publish to a rolling GitHub Release.

### Option B — Add `.github/workflows/repo2pdf.yml` manually

```yaml
name: Build Repository PDF

on:
  push:
    branches: ["main"]
    paths-ignore: ["**/*.pdf", "**/*.tex"]
  workflow_dispatch:

permissions:
  contents: read

jobs:
  build-pdf:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: Ahmed-Salamaa/repo2pdf@v3
        with:
          profile: "repo2pdf.profile.json"
          preset: "default"
          output_dir: "dist"
          basename: "Repo2PDF_Output"
          format: "pdf"
```

---

## Using a Custom Layout (`repo2pdf.profile.json`)

You do not have to rely only on built-in presets:

1. Open **Web Studio**, **Desktop GUI**, or **TUI** and customize page margins, 1–4 columns, fonts, Arabic RTL mode, syntax highlighting palette, cover page, headers/footers, or raw LaTeX hooks.
2. Export a portable layout:
   - **Web Studio**: Top bar **Profile & CI -> Export Portable Layout (for CI)**, or **GitHub CI** modal to configure and download both `repo2pdf.profile.json` and `.github/workflows/repo2pdf.yml`.
   - **CLI**: `repo2pdf presets --export tech_docs -o repo2pdf.profile.json` and edit any field in the JSON.
3. Commit `repo2pdf.profile.json` in the root of your repository (legacy `cp2pdf.profile.json` is also detected automatically).

By default, the Action passes `--all-files` (`ignore_profile_selection: true`) alongside `--profile repo2pdf.profile.json`. That keeps every layout setting and `item_overrides` rule while automatically including new files you push later. Set `ignore_profile_selection: false` if you want CI to compile only the files listed in `selected_rel_paths`.

---

## Delivery Modes

### 1. Workflow Artifact (Default)
Every workflow run attaches `repo2pdf-output` to the GitHub Actions summary (`upload_artifact: true`, `permissions: contents: read`).

### 2. Auto-Commit PDF into Repository
```yaml
permissions:
  contents: write

steps:
  - uses: actions/checkout@v4
  - uses: Ahmed-Salamaa/repo2pdf@v3
    with:
      output_dir: "docs"
      basename: "Repo2PDF_Output"
      commit: true
      upload_artifact: false
```
The commit uses `[skip ci]` in its message and respects `paths-ignore` so it will not trigger an infinite build loop.

### 3. Rolling GitHub Release
```yaml
permissions:
  contents: write

steps:
  - uses: actions/checkout@v4
  - uses: Ahmed-Salamaa/repo2pdf@v3
    with:
      release_tag: "latest-pdf"
      release_title: "Latest Repository PDF"
```
This keeps generated PDFs out of git history while providing a permanent download link at `https://github.com/<user>/<repo>/releases/tag/latest-pdf`.

### 4. GitHub Pages
Combine `actions/upload-pages-artifact@v3` and `actions/deploy-pages@v4` with `${{ steps.build.outputs.output_dir }}` to host your latest PDF at `https://<user>.github.io/<repo>/Repo2PDF_Output.pdf`.

---

## All Action Inputs & Outputs

### Inputs

| Input | Default | Description |
|---|---|---|
| `directory` | `.` | Source folder inside your repository |
| `profile` | `repo2pdf.profile.json` | Custom JSON layout path (falls back to `cp2pdf.profile.json` or `preset` if missing) |
| `preset` | `default` | Fallback preset (`default`, `tech_docs`, `codebase_handbook`, `academic_notes`, `icpc_world_finals`, `classic_kactl`, `study_handbook`, `print_ink_saver`) |
| `output_dir` | `dist` | Destination folder for compiled PDF/TeX outputs |
| `basename` | `Repo2PDF_Output` | Output filename stem |
| `format` | `pdf` | `pdf`, `tex`, or `both` |
| `split` | `""` | Override split mode: `no`, `docs_and_code`, `per_top_folder` |
| `engine` | `""` | Override engine: `pdflatex`, `xelatex`, `lualatex`, `tectonic` |
| `arabic` | `""` | Override Arabic RTL shaping: `auto`, `on`, `off` |
| `columns` | `""` | Override column count (`1`–`4`) |
| `font_size` | `""` | Override base font size (`7pt`, `8pt`, `9pt`, `10pt`, `11pt`, etc.) |
| `orientation` | `""` | Override page orientation: `portrait` or `landscape` |
| `title` | `""` | Override cover title |
| `team` | `""` | Override team / organization name |
| `ignore_profile_selection` | `true` | Pass `--all-files` when loading `profile` |
| `version` | `latest` | GHCR container tag or release tag (e.g. `latest`, `v3.0.0`) |
| `runtime` | `auto` | `auto` (GHCR Docker -> `-offline` binary fallback), `docker`, or `binary` |
| `upload_artifact` | `true` | Upload `output_dir` as a GitHub Actions artifact |
| `artifact_name` | `repo2pdf-output` | Artifact name |
| `commit` | `false` | Commit and push outputs back to repository |
| `commit_message` | `docs(repo2pdf): update generated PDF [skip ci]` | Commit message when `commit: true` |
| `release_tag` | `""` | Rolling GitHub Release tag to upload PDF/TeX assets |
| `release_title` | `Latest Repository PDF` | Release title when `release_tag` is set |

### Outputs

- `output_dir` — directory containing the generated files
- `pdf_path` — path to the primary generated PDF file
