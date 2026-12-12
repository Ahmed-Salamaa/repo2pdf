# Security Policy

## Supported Versions

Security fixes are provided for the latest `main` branch and the most recent `v3.x` release.

## Multi-User & LaTeX Sandbox Model

Repo2PDF compiles untrusted repository source code, Markdown, SVG, and raw LaTeX snippets. All web-triggered builds run with:
- Session-isolated workspaces validated via `owner_hash` (`HttpOnly; SameSite=Lax` cookie `repo2pdf_sid` or `X-Repo2PDF-Session`)
- Path traversal and symlink checks (`safe_resolve_project_path`, zip-slip protection)
- LaTeX `-no-shell-escape` and `sanitize_untrusted_tex()` filtering on user-supplied TeX hooks

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.

Instead, report privately via **GitHub Security Advisories**:
1. Open the [Security tab](https://github.com/Ahmed-Salamaa/repo2pdf/security/advisories/new) on the repository.
2. Provide steps to reproduce, affected version/component, and potential impact.

We will acknowledge reports promptly and coordinate a fix before public disclosure.
