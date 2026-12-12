import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from repo2pdf.core.md_converter import convert_markdown_files
from repo2pdf.core.pdf_compiler import compile_pdf
from repo2pdf.core.scanner import flatten_selected_files, scan_directory
from repo2pdf.core.tex_builder import generate_master_tex


def test_full_pipeline():
    sample_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "samples", "sample_repo"))
    tree = scan_directory(sample_dir)
    assert tree is not None

    selected_files = flatten_selected_files(tree)
    assert len(selected_files) == 5, f"Expected 5 files, found {len(selected_files)}"

    with tempfile.TemporaryDirectory() as tmpdir:
        build_dir = os.path.join(tmpdir, "build")
        os.makedirs(build_dir)

        processed_files = convert_markdown_files(selected_files, build_dir)
        assert len(processed_files) == len(selected_files)

        master_tex = os.path.join(tmpdir, "master.tex")
        generate_master_tex(selected_files, processed_files, sample_dir, master_tex)
        assert os.path.exists(master_tex)

        outcome = compile_pdf(master_tex)
        assert outcome.success and os.path.exists(master_tex.replace(".tex", ".pdf"))


class TestBuildIntegration(unittest.TestCase):
    def test_sample_repo_pipeline(self):
        test_full_pipeline()

    def test_docs_repo_pipeline(self):
        docs_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "samples", "docs_repo"))
        tree = scan_directory(docs_dir)
        self.assertIsNotNone(tree)
        selected_files = flatten_selected_files(tree)
        self.assertGreaterEqual(len(selected_files), 4)

        with tempfile.TemporaryDirectory() as tmpdir:
            build_dir = os.path.join(tmpdir, "build")
            os.makedirs(build_dir)
            processed_files = convert_markdown_files(selected_files, build_dir)
            master_tex = os.path.join(tmpdir, "master.tex")
            generate_master_tex(selected_files, processed_files, docs_dir, master_tex)
            outcome = compile_pdf(master_tex)
            self.assertTrue(outcome.success, outcome.errors)
            self.assertTrue(os.path.exists(master_tex.replace(".tex", ".pdf")))


if __name__ == "__main__":
    unittest.main()
