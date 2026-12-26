from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest

PROFILE = Path(__file__).resolve().parents[2]
REFRESH = PROFILE / ".github/scripts/refresh_metrics_urls.py"
ORIGINAL = (PROFILE / "README.md").read_text()


class RefreshTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.readme = self.root / "README.md"
        self.readme.write_text(ORIGINAL)
        for theme in ("light", "dark"):
            self.image(theme).write_text(f"<svg>{theme}</svg>")

    def image(self, theme):
        return self.root / f"github-metrics-{theme}.svg"

    def refresh(self):
        subprocess.run([sys.executable, REFRESH], cwd=self.root, check=True)

    def verify_urls(self):
        text = self.readme.read_text()
        versions = re.findall(r"github-metrics-(?:light|dark)\.svg\?v=([a-f0-9]{16})", text)
        self.assertEqual(len(versions), 3)
        self.assertEqual(len(set(versions)), 1)
        version = versions[0]
        self.assertIn(f'srcset="./github-metrics-dark.svg?v={version}#gh-dark-mode-only"', text)
        self.assertIn(f'srcset="./github-metrics-light.svg?v={version}#gh-light-mode-only"', text)
        self.assertIn(f'src="./github-metrics-light.svg?v={version}"', text)
        return version

    def test_existing_or_missing_queries_and_stamp_both_variants(self):
        original = self.readme.read_text()
        self.readme.write_text(re.sub(r"\?v=[a-f0-9]+", "", original))
        self.refresh()
        version = self.verify_urls()
        for theme in ("dark", "light"):
            self.image(theme).write_text(f"<svg>regenerated {theme}</svg>")
            self.refresh()
            refreshed = self.verify_urls()
            self.assertNotEqual(version, refreshed)
            version = refreshed

    def test_idempotent_and_preserves_every_other_byte(self):
        self.refresh()
        content = self.readme.read_bytes()
        modified = self.readme.stat().st_mtime_ns
        self.refresh()
        self.assertEqual(content, self.readme.read_bytes())
        self.assertEqual(modified, self.readme.stat().st_mtime_ns)
        unwrap = lambda s: re.sub(r"\?v=[a-f0-9]+", "", s)
        self.assertEqual(unwrap(self.readme.read_text()), unwrap(ORIGINAL))

    def test_bad_readme_leaves_file_intact(self):
        document = ORIGINAL.replace("#gh-light-mode-only", "")
        self.readme.write_text(document)
        result = subprocess.run([sys.executable, REFRESH], cwd=self.root, capture_output=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(document, self.readme.read_text())


if __name__ == "__main__":
    unittest.main(verbosity=2)
