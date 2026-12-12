# Repo2PDF Docs & Code Demo

A sample multi-language engineering repository combining architecture documentation, backend/frontend code, inline vector diagrams, and Arabic RTL notes.

## Highlights

- **Single source of truth**: Code, Markdown, inline `<svg>`, and PDFs compile into one indexed handbook.
- **Custom layouts**: Export `repo2pdf.profile.json` from the Studio to automate PDF builds in GitHub Actions.

| Module | Language | Purpose |
|---|---|---|
| `Backend/server.py` | Python | Multi-user WSGI server entry |
| `Frontend/client.ts` | TypeScript | Typed workspace client |
| `Architecture/overview.md` | Markdown + SVG | Request & build flow |
