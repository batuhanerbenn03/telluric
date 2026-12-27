"""Static contract checks for web/ assets, tokens, zero CDN deps, and SRC lineage."""

from __future__ import annotations

import re
from pathlib import Path

REQUIRED_CSS_TOKENS = (
    "--bg",
    "--surface-0",
    "--surface-1",
    "--text",
    "--accent",
    "--observed",
    "--model",
    "--scenario",
    "--held-out",
    "--font-display",
    "--font-sans",
    "--font-mono",
)

EXTERNAL_URL_RE = re.compile(r"""(?:src|href|url\()\s*['"]?https?://""", re.IGNORECASE)
SRC_REF_RE = re.compile(r"\bSRC-\d{2}\b")


def test_required_web_files_exist(web_dir: Path) -> None:
    expected = (
        "index.html",
        "favicon.svg",
        "css/tokens.css",
        "css/base.css",
        "css/shell.css",
        "css/components.css",
        "css/maps.css",
        "css/views.css",
        "css/responsive.css",
        "js/app.js",
        "js/api.js",
        "js/router.js",
        "js/store.js",
        "js/i18n-tr.js",
    )
    for rel in expected:
        assert (web_dir / rel).is_file(), f"Missing web asset: {rel}"


def test_tokens_css_defines_core_design_tokens(web_dir: Path) -> None:
    tokens_text = (web_dir / "css" / "tokens.css").read_text(encoding="utf-8")
    for token in REQUIRED_CSS_TOKENS:
        assert token in tokens_text, f"Missing CSS token {token} in tokens.css"


def test_no_external_font_or_cdn_dependencies(web_dir: Path) -> None:
    hits: list[str] = []
    for path in web_dir.rglob("*"):
        if not path.is_file() or path.suffix.lower() not in {".html", ".css", ".js", ".mjs"}:
            continue
        text = path.read_text(encoding="utf-8")
        for match in EXTERNAL_URL_RE.finditer(text):
            hits.append(f"{path.relative_to(web_dir)}: {match.group(0)}")
        if "fonts.googleapis.com" in text or "fonts.gstatic.com" in text or "cdn.jsdelivr.net" in text or "unpkg.com" in text:
            hits.append(f"{path.relative_to(web_dir)}: references external font/CDN")
    assert not hits, "External frontend dependencies found:\n" + "\n".join(hits)


def test_all_src_lineage_ids_exist_in_registry(
    web_dir: Path,
    registered_source_ids: set[str],
) -> None:
    unknown: list[str] = []
    for path in web_dir.rglob("*"):
        if not path.is_file() or path.suffix.lower() not in {".html", ".js", ".mjs"}:
            continue
        text = path.read_text(encoding="utf-8")
        for match in SRC_REF_RE.finditer(text):
            sid = match.group(0)
            if sid not in registered_source_ids:
                unknown.append(f"{path.relative_to(web_dir)}: unknown source ID {sid}")
    assert not unknown, "Unknown SRC IDs referenced in web/:\n" + "\n".join(unknown)


def test_index_html_has_turkish_lang_and_module_entry(web_dir: Path) -> None:
    html = (web_dir / "index.html").read_text(encoding="utf-8")
    assert 'lang="tr"' in html
    assert 'type="module"' in html
    assert "js/app.js" in html
