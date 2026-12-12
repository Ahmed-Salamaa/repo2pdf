"""Configuration constants for Repo2PDF."""

SUPPORTED_EXTENSIONS = (
    '.cpp', '.cc', '.cxx', '.c', '.h', '.hpp',
    '.py', '.java', '.kt', '.rs', '.go',
    '.js', '.jsx', '.ts', '.tsx', '.cs',
    '.rb', '.php', '.swift', '.sql', '.sh', '.lua',
    '.txt', '.md', '.tex', '.pdf',
)

DOC_EXTENSIONS = ('.md', '.tex', '.pdf')

# Only map extensions to languages guaranteed to exist in standard TeX Live listings.
# Unsupported languages fall back to "" (plain monospace) so pdflatex never errors.
LANGUAGE_BY_EXT = {
    '.cpp': 'C++',
    '.cc': 'C++',
    '.cxx': 'C++',
    '.hpp': 'C++',
    '.h': 'C++',
    '.c': 'C',
    '.py': 'Python',
    '.java': 'Java',
    '.sh': 'bash',
    '.sql': 'SQL',
    '.rb': 'Ruby',
    '.php': 'PHP',
    '.lua': 'Lua',
    '.kt': '',
    '.rs': '',
    '.go': '',
    '.js': '',
    '.jsx': '',
    '.ts': '',
    '.tsx': '',
    '.cs': '',
    '.swift': '',
    '.txt': '',
}

DEFAULT_EXCLUDES = {
    '.git',
    '.vscode',
    '.idea',
    '__pycache__',
    'node_modules',
    '.venv',
    'venv',
    '.next',
    '.nuxt',
    'target',
    'vendor',
    'coverage',
    'build',
    'dist',
    'repo2pdf',
    'cp2pdf',
    'package-lock.json',
    'yarn.lock',
    'pnpm-lock.yaml',
    'Cargo.lock',
    'poetry.lock',
    'Repo2PDF_Output.pdf',
    'Repo2PDF_Output.tex',
    'Repo2PDF_Output_Code.pdf',
    'Repo2PDF_Output_Code.tex',
    'Repo2PDF_Output_Docs.pdf',
    'Repo2PDF_Output_Docs.tex',
    'CP_Template.pdf',
    'CP_Template.tex',
    'CP_Template_Code.pdf',
    'CP_Template_Code.tex',
    'CP_Template_Docs.pdf',
    'CP_Template_Docs.tex',
}

# Backward-compatible alias
HIDDEN_DIRS = DEFAULT_EXCLUDES

STRUCTURE_FILE = 'structure.json'
MASTER_TEX = 'master.tex'
FINAL_PDF = 'Repo2PDF_Output.pdf'
BUILD_DIR = 'build'
