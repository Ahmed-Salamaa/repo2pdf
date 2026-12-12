# System Architecture

Requests flow through an isolated session workspace into the Pandoc + LaTeX build pipeline:

<svg width="260" height="58" viewBox="0 0 260 58" xmlns="http://www.w3.org/2000/svg">
  <rect x="4" y="10" width="68" height="36" rx="4" fill="#F8F7F4" stroke="#141413" stroke-width="1.4"/>
  <text x="38" y="32" font-size="10" text-anchor="middle" fill="#141413">Repo Input</text>
  <line x1="72" y1="28" x2="96" y2="28" stroke="#141413" stroke-width="1.4"/>
  <rect x="96" y="10" width="72" height="36" rx="4" fill="#F8F7F4" stroke="#C43B25" stroke-width="1.4"/>
  <text x="132" y="32" font-size="10" text-anchor="middle" fill="#141413">Pipeline</text>
  <line x1="168" y1="28" x2="192" y2="28" stroke="#141413" stroke-width="1.4"/>
  <rect x="192" y="10" width="64" height="36" rx="4" fill="#F8F7F4" stroke="#141413" stroke-width="1.4"/>
  <text x="224" y="32" font-size="10" text-anchor="middle" fill="#141413">PDF Book</text>
</svg>

- All LaTeX builds execute with `-no-shell-escape`.
- Markdown fragments and rendered SVG PDFs are content-hashed for fast incremental rebuilds.
