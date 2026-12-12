"""Minimal WSGI health & workspace handler snippet."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict


@dataclass(frozen=True)
class BuildSummary:
    project_id: str
    pages: int
    engine: str = "pdflatex"

    def to_dict(self) -> Dict[str, object]:
        return {
            "project_id": self.project_id,
            "pages": self.pages,
            "engine": self.engine,
        }
