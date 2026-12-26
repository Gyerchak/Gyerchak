#!/usr/bin/env python3
"""Tie the three README metrics image URLs to the generated SVG contents."""

from collections import Counter
import hashlib
from pathlib import Path
import re


IMAGE_URL = re.compile(
    r'''(?P<prefix>\b(?P<attribute>srcset|src)=(?P<quote>["'])(?:\./)?'''
    r'''github-metrics-(?P<theme>light|dark)\.svg)'''
    r'''(?:\?[^#"'\s]*)?(?P<fragment>#[^"'\s]*)?(?P=quote)'''
)
EXPECTED = Counter(
    [
        ("srcset", "light", "#gh-light-mode-only"),
        ("srcset", "dark", "#gh-dark-mode-only"),
        ("src", "light", ""),
    ]
)


def main() -> None:
    readme = Path("README.md")
    original = readme.read_text(encoding="utf-8")
    digest = hashlib.sha256()
    for theme in ("light", "dark"):
        image = Path(f"github-metrics-{theme}.svg").read_bytes()
        digest.update(hashlib.sha256(image).digest())
    version = digest.hexdigest()[:16]
    seen = Counter()

    def update(match: re.Match[str]) -> str:
        fragment = match["fragment"] or ""
        seen[match["attribute"], match["theme"], fragment] += 1
        return f'{match["prefix"]}?v={version}{fragment}{match["quote"]}'

    updated = IMAGE_URL.sub(update, original)
    if seen != EXPECTED:
        raise SystemExit("Expected light and dark metrics sources and a light fallback in README.md.")
    if updated != original:
        readme.write_text(updated, encoding="utf-8")


if __name__ == "__main__":
    main()
