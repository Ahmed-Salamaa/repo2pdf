"""GitHub Actions workflow template generator for Repo2PDF auto-builds."""

from __future__ import annotations

from typing import List


def _yaml_scalar(val: str) -> str:
    s = str(val).replace("\\", "\\\\").replace('"', '\\"')
    return f'"{s}"'


def generate_github_workflow_yaml(
    *,
    branch: str = "main",
    directory: str = ".",
    profile: str = "repo2pdf.profile.json",
    preset: str = "default",
    output_dir: str = "dist",
    basename: str = "Repo2PDF_Output",
    output_format: str = "pdf",
    commit: bool = False,
    release_tag: str = "",
    action_ref: str = "Ahmed-Salamaa/repo2pdf@v3",
) -> str:
    """Render a clean .github/workflows/repo2pdf.yml workflow for user repositories."""
    clean_branch = (branch or "main").strip()
    clean_dir = (directory or ".").strip()
    clean_profile = (profile or "").strip()
    clean_preset = (preset or "default").strip()
    clean_out = (output_dir or "dist").strip()
    clean_base = (basename or "Repo2PDF_Output").strip()
    clean_fmt = (output_format or "pdf").strip()
    clean_tag = (release_tag or "").strip()
    needs_write = bool(commit or clean_tag)

    lines: List[str] = [
        "name: Build Repository PDF",
        "",
        "on:",
        "  push:",
        f"    branches: [{_yaml_scalar(clean_branch)}]",
        '    paths-ignore: ["**/*.pdf", "**/*.tex"]',
        "  workflow_dispatch:",
        "",
        "permissions:",
        f"  contents: {'write' if needs_write else 'read'}",
        "",
        "jobs:",
        "  build-pdf:",
        "    runs-on: ubuntu-latest",
        "    steps:",
        "      - uses: actions/checkout@v4",
        "",
        f"      - uses: {action_ref}",
        "        with:",
    ]
    if clean_dir != ".":
        lines.append(f"          directory: {_yaml_scalar(clean_dir)}")
    if clean_profile:
        lines.append(f"          profile: {_yaml_scalar(clean_profile)}")
    lines.extend([
        f"          preset: {_yaml_scalar(clean_preset)}",
        f"          output_dir: {_yaml_scalar(clean_out)}",
        f"          basename: {_yaml_scalar(clean_base)}",
        f"          format: {_yaml_scalar(clean_fmt)}",
    ])
    if commit:
        lines.append("          commit: true")
    if clean_tag:
        lines.append(f"          release_tag: {_yaml_scalar(clean_tag)}")
    lines.append("")
    return "\n".join(lines)
