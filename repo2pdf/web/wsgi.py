"""WSGI entrypoint for gunicorn / uWSGI / cloud hosts: `repo2pdf.web.wsgi:app`."""

from repo2pdf.web.app import create_app

app = create_app()
application = app
