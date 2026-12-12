FROM python:3.12-slim

LABEL org.opencontainers.image.title="Repo2PDF" \
      org.opencontainers.image.description="Turn any Git repository into a print-ready LaTeX PDF handbook" \
      org.opencontainers.image.source="https://github.com/Ahmed-Salamaa/repo2pdf" \
      org.opencontainers.image.licenses="MIT"

# Shared defaults (timeouts, upload/disk caps, retention, DPI, TeX mem) load automatically
# from .env.example at startup. Only container-specific overrides live here.
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    REPO2PDF_ENV=production \
    REPO2PDF_HOST=0.0.0.0 \
    REPO2PDF_PORT=8000 \
    REPO2PDF_DATA_DIR=/data/repo2pdf_workspaces \
    REPO2PDF_TRUST_PROXY=1 \
    PORT=8000

RUN apt-get update && apt-get install -y --no-install-recommends \
    pandoc \
    librsvg2-bin \
    poppler-utils \
    pango1.0-tools \
    fontconfig \
    texlive-latex-base \
    texlive-latex-recommended \
    texlive-latex-extra \
    texlive-fonts-recommended \
    lmodern \
    texlive-xetex \
    texlive-luatex \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY pyproject.toml README.md LICENSE run.py .env.example ./
COPY repo2pdf ./repo2pdf
COPY samples ./samples

RUN pip install --no-cache-dir . gunicorn \
    && mkdir -p /data/repo2pdf_workspaces /usr/local/share/fonts/repo2pdf \
    && cp /app/repo2pdf/fonts/*.ttf /usr/local/share/fonts/repo2pdf/ \
    && fc-cache -f

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD python3 -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=4).read()"

CMD ["sh", "-c", "gunicorn --bind 0.0.0.0:${PORT:-8000} --workers ${REPO2PDF_WEB_WORKERS:-1} --threads ${REPO2PDF_WEB_THREADS:-8} --timeout 360 repo2pdf.web.wsgi:app"]
