"""CLI, Unix pipe, TUI, GUI, and Web Server entrypoint dispatcher for Repo2PDF."""

from __future__ import annotations

import argparse
import atexit
import os
import shutil
import sys
import tempfile
from typing import List, Optional

from repo2pdf import __version__
from repo2pdf.core.github_fetcher import fetch_github_repo, is_github_url
from repo2pdf.core.pipeline import run_build_pipeline
from repo2pdf.core.profile import BUILTIN_PRESETS, BuildProfile, get_preset_profile
from repo2pdf.core.scanner import scan_directory
from repo2pdf.core.tools import setup_bundled_path
from repo2pdf.env import load_dotenv, load_settings


def _load_initial_profile(
    preset: Optional[str] = None,
    profile_path: Optional[str] = None,
    directory: Optional[str] = None,
    github_url: Optional[str] = None,
    log_stream=None,
) -> BuildProfile:
    stream = log_stream or sys.stdout
    if profile_path:
        profile = BuildProfile.load_json(profile_path)
    elif preset:
        profile = get_preset_profile(preset)
    else:
        profile = BuildProfile()

    gh_source = github_url
    if not gh_source and directory and is_github_url(directory):
        gh_source = directory

    if gh_source:
        tmp_dir = tempfile.mkdtemp(prefix="repo2pdf_gh_")
        atexit.register(shutil.rmtree, tmp_dir, True)
        print(f"Fetching GitHub repository: {gh_source} ...", file=stream)
        spec = fetch_github_repo(gh_source, tmp_dir, allow_shorthand=True)
        profile.project.target_dir = tmp_dir
        profile.cover.cover_subtitle = spec.slug
        print(f"Imported {spec.slug} into temporary workspace.", file=stream)
    elif directory:
        profile.project.target_dir = directory
    return profile


def _run_tui_flow(profile: BuildProfile) -> int:
    from repo2pdf.ui.config_menu import run_config_menu
    from repo2pdf.ui.tree_selector import run_interactive_ui

    while True:
        updated = run_config_menu(profile)
        if not updated:
            print("Configuration cancelled.")
            return 0
        profile = updated

        target_dir = os.path.abspath(profile.project.target_dir)
        if not os.path.isdir(target_dir):
            print(f"Error: Directory '{target_dir}' does not exist.")
            return 1

        tree_root = scan_directory(target_dir, profile=profile)
        if not tree_root.children:
            print("No supported files found in the directory.")
            return 1

        selection = run_interactive_ui(tree_root, profile=profile)
        if selection == "BACK":
            continue
        if not selection:
            print("No files selected. Exiting.")
            return 0

        print(f"Selected {len(selection)} files. Running build pipeline...")
        result = run_build_pipeline(profile, selected_files=selection)
        print(f"\nDone in {result.duration_seconds}s | Files: {result.total_files} | Lines: {result.total_lines} | Pages: {result.total_pages}")
        for art in result.artifacts:
            if art.pdf_path:
                print(f"  PDF ({art.label}, {art.page_count} pp): {art.pdf_path}")
            if art.tex_path:
                print(f"  TeX ({art.label}): {art.tex_path}")
        for w in result.warnings:
            print(f"  WARNING: {w}")
        if not result.success:
            for e in result.errors:
                print(f"  ERROR: {e}")
            return 1
        return 0


def _stage_raw_stdin_workspace(stdin_name: str, stdin_bytes: Optional[bytes] = None) -> tuple[str, str]:
    tmp_dir = tempfile.mkdtemp(prefix="repo2pdf_stdin_")
    atexit.register(shutil.rmtree, tmp_dir, True)
    clean_rel = (stdin_name or "stdin.md").replace("\\", "/").lstrip("/")
    if not clean_rel or ".." in clean_rel.split("/"):
        clean_rel = "stdin.md"
    dest = os.path.abspath(os.path.join(tmp_dir, clean_rel))
    if os.path.commonpath([os.path.abspath(tmp_dir), dest]) != os.path.abspath(tmp_dir):
        dest = os.path.join(tmp_dir, "stdin.md")
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    raw = sys.stdin.buffer.read() if stdin_bytes is None else stdin_bytes
    with open(dest, "wb") as f:
        f.write(raw)
    return tmp_dir, dest


def _stage_file_list_workspace(raw_lines: Optional[str] = None) -> tuple[str, List[str]]:
    tmp_dir = tempfile.mkdtemp(prefix="repo2pdf_pipe_files_")
    atexit.register(shutil.rmtree, tmp_dir, True)
    cwd_abs = os.path.abspath(os.getcwd())
    text = sys.stdin.read() if raw_lines is None else raw_lines
    staged_files: List[str] = []
    seen: set[str] = set()
    for raw_line in text.splitlines():
        cand = raw_line.strip()
        if not cand:
            continue
        abs_src = os.path.abspath(cand)
        if not os.path.isfile(abs_src):
            continue
        try:
            rel = os.path.relpath(abs_src, cwd_abs)
            if rel.startswith("..") or os.path.isabs(rel):
                rel = os.path.basename(abs_src)
        except ValueError:
            rel = os.path.basename(abs_src)
        rel = rel.replace("\\", "/").lstrip("/")
        if not rel or rel in seen:
            continue
        seen.add(rel)
        dest = os.path.abspath(os.path.join(tmp_dir, rel))
        if os.path.commonpath([os.path.abspath(tmp_dir), dest]) != os.path.abspath(tmp_dir):
            continue
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        shutil.copy2(abs_src, dest)
        staged_files.append(dest)
    return tmp_dir, staged_files


def _handle_build_cmd(args: argparse.Namespace) -> int:
    log_stream = sys.stderr if args.stdout else sys.stdout
    raw_dir = args.directory
    staged_selected: Optional[List[str]] = None

    if args.from_stdin:
        tmp_dir, staged_selected = _stage_file_list_workspace()
        if not staged_selected:
            print("Error: --from-stdin received no existing file paths.", file=sys.stderr)
            return 1
        raw_dir = tmp_dir
    elif raw_dir == "-":
        tmp_dir, single_file = _stage_raw_stdin_workspace(args.stdin_name)
        staged_selected = [single_file]
        raw_dir = tmp_dir

    profile = _load_initial_profile(
        preset=args.preset,
        profile_path=args.profile,
        directory=None if args.github else raw_dir,
        github_url=args.github,
        log_stream=log_stream,
    )
    if args.all_files:
        profile.selected_rel_paths = None

    if args.output:
        profile.project.output_dir = args.output
    elif args.stdout:
        tmp_out = tempfile.mkdtemp(prefix="repo2pdf_stdout_")
        atexit.register(shutil.rmtree, tmp_out, True)
        profile.project.output_dir = tmp_out

    if args.basename:
        profile.project.output_basename = args.basename
    if args.format:
        profile.project.output_format = args.format
    elif args.stdout and not args.format:
        profile.project.output_format = "pdf"
    if args.split:
        profile.project.split_documents = args.split
    if args.engine:
        profile.project.latex_engine = args.engine
    if args.arabic:
        profile.typography.arabic_support = args.arabic
    if args.arabic_font is not None:
        profile.typography.arabic_font = args.arabic_font
    if args.columns is not None:
        profile.page.columns = int(args.columns)
    if args.font_size:
        profile.typography.font_size = args.font_size
    if args.orientation:
        profile.page.orientation = args.orientation
    if args.title:
        profile.cover.cover_title = args.title
    if args.team:
        profile.cover.team_name = args.team
    if args.no_cover:
        profile.cover.include_cover_page = False
    if args.no_toc:
        profile.toc.include_toc = False
    if args.hashes:
        profile.code.show_code_hash = True
    if args.save_profile:
        profile.save_json(args.save_profile)
        print(f"Saved profile to {args.save_profile}", file=log_stream)

    progress_cb = (lambda m: print(m, file=sys.stderr)) if args.stdout else None
    result = run_build_pipeline(
        profile,
        selected_files=staged_selected,
        progress_callback=progress_cb,
    )
    print(
        f"Build {'succeeded' if result.success else 'FAILED'} in {result.duration_seconds}s | "
        f"Files: {result.total_files} | Lines: {result.total_lines} | Pages: {result.total_pages}",
        file=log_stream,
    )
    for art in result.artifacts:
        if art.pdf_path:
            print(f"  PDF: {art.pdf_path} ({art.page_count} pages)", file=log_stream)
        if art.tex_path:
            print(f"  TeX: {art.tex_path}", file=log_stream)
    for w in result.warnings:
        print(f"  WARNING: {w}", file=log_stream)
    if not result.success:
        for e in result.errors:
            print(f"  ERROR: {e}", file=sys.stderr)
        return 1

    if args.stdout:
        target_path: Optional[str] = None
        for art in result.artifacts:
            if profile.project.output_format == "tex" and art.tex_path and os.path.isfile(art.tex_path):
                target_path = art.tex_path
                break
            if art.pdf_path and os.path.isfile(art.pdf_path):
                target_path = art.pdf_path
                break
            if art.tex_path and os.path.isfile(art.tex_path):
                target_path = art.tex_path
                break
        if not target_path:
            print("Error: No output artifact produced for --stdout.", file=sys.stderr)
            return 1
        with open(target_path, "rb") as out_f:
            sys.stdout.buffer.write(out_f.read())
            sys.stdout.buffer.flush()
    return 0


def _handle_presets_cmd(args: argparse.Namespace) -> int:
    if args.export:
        profile = get_preset_profile(args.export)
        out_file = args.output or f"{args.export}.profile.json"
        profile.save_json(out_file)
        print(f"Exported preset '{args.export}' to {out_file}")
        return 0

    print("Available Repo2PDF Presets:")
    for key, info in BUILTIN_PRESETS.items():
        print(f"  - {key:<20} {info['name']}: {info['description']}")
    return 0


def _handle_init_ci_cmd(args: argparse.Namespace) -> int:
    from repo2pdf.core.ci_templates import generate_github_workflow_yaml

    target_root = os.path.abspath(args.directory or ".")
    wf_dir = os.path.join(target_root, ".github", "workflows")
    wf_path = os.path.join(wf_dir, "repo2pdf.yml")
    if os.path.exists(wf_path) and not args.force:
        print(f"Error: '{wf_path}' already exists. Pass --force to overwrite.", file=sys.stderr)
        return 1

    profile_rel = (args.profile or "").strip()
    if args.export_profile:
        prof = get_preset_profile(args.preset or "default")
        prof.project.target_dir = "."
        prof.project.output_dir = args.output_dir or "dist"
        prof.project.output_basename = args.basename or "Repo2PDF_Output"
        prof.project.output_format = args.format or "pdf"
        prof.selected_rel_paths = None
        prof_out = os.path.join(target_root, profile_rel or "repo2pdf.profile.json")
        if os.path.exists(prof_out) and not args.force:
            print(f"Error: '{prof_out}' already exists. Pass --force to overwrite.", file=sys.stderr)
            return 1
        os.makedirs(os.path.dirname(prof_out), exist_ok=True)
        prof.save_json(prof_out)
        print(f"Created custom layout profile: {prof_out}")

    os.makedirs(wf_dir, exist_ok=True)
    yml = generate_github_workflow_yaml(
        branch=args.branch,
        directory=".",
        profile=profile_rel,
        preset=args.preset,
        output_dir=args.output_dir,
        basename=args.basename,
        output_format=args.format,
        commit=bool(args.commit),
        release_tag=args.release_tag or "",
    )
    with open(wf_path, "w", encoding="utf-8") as f:
        f.write(yml)
    print(f"Created GitHub Actions workflow: {wf_path}")
    print("Next steps:")
    print("  1. Customize layout in Web Studio / Desktop GUI and export to repo2pdf.profile.json (optional).")
    print("  2. git add .github/workflows/repo2pdf.yml && git commit -m 'ci: auto-build repository PDF' && git push")
    return 0


def _build_parser(default_host: str = "127.0.0.1", default_port: int = 8000) -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="repo2pdf",
        description=f"Repo2PDF v{__version__} — Universal Repository-to-PDF Publishing Studio (CLI / Pipes / TUI / GUI / Web).",
    )
    parser.add_argument("--gui", action="store_true", help="Launch Desktop GUI Studio.")
    parser.add_argument("--web", action="store_true", help="Launch Web Studio & Backend Server.")

    sub = parser.add_subparsers(dest="command")

    p_tui = sub.add_parser("tui", help="Launch interactive Terminal UI Studio.")
    p_tui.add_argument("directory", nargs="?", default=None, help="Target repository directory or GitHub URL.")
    p_tui.add_argument("--github", default=None, help="GitHub repo URL or owner/repo shorthand.")
    p_tui.add_argument("--preset", default=None, help="Start from a built-in preset.")
    p_tui.add_argument("--profile", default=None, help="Load JSON build profile.")

    p_gui = sub.add_parser("gui", help="Launch native PyQt5 Desktop Studio.")
    p_gui.add_argument("directory", nargs="?", default=None, help="Target repository directory or GitHub URL.")
    p_gui.add_argument("--github", default=None, help="GitHub repo URL or owner/repo shorthand.")
    p_gui.add_argument("--preset", default=None, help="Start from a built-in preset.")
    p_gui.add_argument("--profile", default=None, help="Load JSON build profile.")

    p_web = sub.add_parser("web", help="Launch Web Studio and deployable WSGI backend.")
    p_web.add_argument("--host", default=default_host, help=f"Bind host (default {default_host}).")
    p_web.add_argument("--port", type=int, default=default_port, help=f"Bind port (default {default_port}).")
    p_web.add_argument("--data-dir", default=None, help="Workspace storage directory.")
    p_web.add_argument("--mode", choices=["development", "production"], default=None, help="Server mode (development or production).")
    p_web.add_argument("--dev", action="store_true", help="Shortcut for --mode development.")
    p_web.add_argument("--prod", action="store_true", help="Shortcut for --mode production.")
    p_web.add_argument("--open", action="store_true", help="Open browser automatically.")

    p_build = sub.add_parser("build", help="Headless CLI or Unix pipe build.")
    p_build.add_argument("directory", nargs="?", default=".", help="Target repository directory, GitHub URL, or '-' for stdin.")
    p_build.add_argument("--github", default=None, help="GitHub repo URL or owner/repo shorthand.")
    p_build.add_argument("--stdin-name", default="stdin.md", help="Virtual filename when reading content from stdin ('-').")
    p_build.add_argument("--from-stdin", action="store_true", help="Read newline-separated file paths from stdin.")
    p_build.add_argument("--stdout", action="store_true", help="Write primary PDF (or .tex with --format tex) to stdout.")
    p_build.add_argument("-o", "--output", default=None, help="Output directory.")
    p_build.add_argument("--basename", default=None, help="Output file base name.")
    p_build.add_argument("--preset", default=None, help="Built-in preset name.")
    p_build.add_argument("--profile", default=None, help="Path to JSON profile.")
    p_build.add_argument("--save-profile", default=None, help="Save resolved profile JSON.")
    p_build.add_argument("--format", choices=["both", "pdf", "tex"], default=None)
    p_build.add_argument("--split", choices=["no", "docs_and_code", "per_top_folder"], default=None)
    p_build.add_argument("--engine", choices=["pdflatex", "xelatex", "lualatex", "tectonic"], default=None)
    p_build.add_argument("--arabic", choices=["auto", "on", "off"], default=None, help="Arabic RTL shaping mode (auto detects Arabic text).")
    p_build.add_argument("--arabic-font", default=None, help="Custom OpenType Arabic font name (empty uses bundled Noto Sans Arabic).")
    p_build.add_argument("--columns", type=int, default=None)
    p_build.add_argument("--font-size", default=None)
    p_build.add_argument("--orientation", choices=["portrait", "landscape"], default=None)
    p_build.add_argument("--title", default=None)
    p_build.add_argument("--team", default=None)
    p_build.add_argument("--no-cover", action="store_true")
    p_build.add_argument("--no-toc", action="store_true")
    p_build.add_argument("--hashes", action="store_true")
    p_build.add_argument("--all-files", action="store_true", help="Ignore selected_rel_paths in a loaded profile so all matching repo files are included.")

    p_presets = sub.add_parser("presets", help="List built-in presets or export one to JSON.")
    p_presets.add_argument("--export", default=None, help="Preset name to export.")
    p_presets.add_argument("-o", "--output", default=None, help="Output JSON filename.")

    p_ci = sub.add_parser("init-ci", help="Generate a GitHub Actions workflow (.github/workflows/repo2pdf.yml) for auto-building PDFs.")
    p_ci.add_argument("directory", nargs="?", default=".", help="Target local repository directory (default '.').")
    p_ci.add_argument("--branch", default="main", help="Branch to trigger automatic PDF builds on push (default 'main').")
    p_ci.add_argument("--preset", default="default", help="Fallback built-in preset name.")
    p_ci.add_argument("--profile", default="repo2pdf.profile.json", help="Custom layout profile path inside repository.")
    p_ci.add_argument("--output-dir", default="dist", help="Generated PDF output folder inside repository.")
    p_ci.add_argument("--basename", default="Repo2PDF_Output", help="Output file base name.")
    p_ci.add_argument("--format", choices=["pdf", "tex", "both"], default="pdf", help="Output format to produce.")
    p_ci.add_argument("--commit", action="store_true", help="Commit generated PDFs back into the repository with [skip ci].")
    p_ci.add_argument("--release-tag", default="", help="Optional rolling GitHub Release tag (e.g. latest-pdf).")
    p_ci.add_argument("--export-profile", action="store_true", help="Also write a starter portable repo2pdf.profile.json.")
    p_ci.add_argument("--force", action="store_true", help="Overwrite existing workflow/profile files.")

    return parser


def _launch_gui_with_profile(args: argparse.Namespace) -> int:
    try:
        from repo2pdf.gui.app import launch_gui
    except ImportError:
        print(
            "Error: PyQt5 is required for the Desktop Studio GUI. "
            "Install via 'pip install PyQt5' or 'sudo pacman -S python-pyqt5'.",
            file=sys.stderr,
        )
        return 1
    profile = _load_initial_profile(
        preset=getattr(args, "preset", None),
        profile_path=getattr(args, "profile", None),
        directory=getattr(args, "directory", None),
        github_url=getattr(args, "github", None),
    )
    return launch_gui(profile)


def run_app(argv: Optional[List[str]] = None) -> int:
    load_dotenv()
    setup_bundled_path()
    settings = load_settings()
    raw_argv = list(sys.argv[1:] if argv is None else argv)

    # Support shorthand `repo2pdf <directory>` when first positional arg is not a known subcommand
    known_cmds = {"tui", "gui", "web", "build", "presets", "init-ci", "-h", "--help", "--gui", "--web"}
    if raw_argv and not raw_argv[0].startswith("-") and raw_argv[0] not in known_cmds:
        raw_argv = ["tui"] + raw_argv

    parser = _build_parser(default_host=settings.host, default_port=settings.port)
    args = parser.parse_args(raw_argv)

    if args.gui or args.command == "gui":
        return _launch_gui_with_profile(args)

    if args.web or args.command == "web":
        from repo2pdf.web.server import run_web_server
        if getattr(args, "prod", False):
            os.environ["REPO2PDF_ENV"] = "production"
        elif getattr(args, "dev", False):
            os.environ["REPO2PDF_ENV"] = "development"
        elif getattr(args, "mode", None):
            os.environ["REPO2PDF_ENV"] = args.mode
        run_web_server(
            host=getattr(args, "host", settings.host),
            port=getattr(args, "port", settings.port),
            data_dir=getattr(args, "data_dir", None),
            open_browser=getattr(args, "open", False),
        )
        return 0

    if args.command == "build":
        return _handle_build_cmd(args)

    if args.command == "presets":
        return _handle_presets_cmd(args)

    if args.command == "init-ci":
        return _handle_init_ci_cmd(args)

    # Zero-argument launch: double-clicking a binary or REPO2PDF_DEFAULT_UI=gui opens Desktop GUI directly.
    if not raw_argv:
        mode = settings.default_ui
        if mode == "web":
            from repo2pdf.web.server import run_web_server
            run_web_server(host=settings.host, port=settings.port, open_browser=True)
            return 0
        want_gui = mode == "gui" or (
            mode == "auto" and (getattr(sys, "frozen", False) or not sys.stdin.isatty() or not sys.stdout.isatty())
        )
        if want_gui:
            try:
                from repo2pdf.gui.app import launch_gui  # noqa: F401
                return _launch_gui_with_profile(args)
            except ImportError:
                if mode == "gui":
                    return _launch_gui_with_profile(args)

    profile = _load_initial_profile(
        preset=getattr(args, "preset", None),
        profile_path=getattr(args, "profile", None),
        directory=getattr(args, "directory", None),
        github_url=getattr(args, "github", None),
    )
    return _run_tui_flow(profile)


def run_gui_entry() -> int:
    return run_app(["gui"] + sys.argv[1:])


def run_web_entry() -> int:
    return run_app(["web"] + sys.argv[1:])
