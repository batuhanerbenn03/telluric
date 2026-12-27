"""Verify the active TELLURIC provenance manifest and on-disk checksums."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

_PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(_PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(_PROJECT_ROOT))

from core.provenance import (  # noqa: E402
    load_manifest,
    load_registry,
    resolve_data_path,
    validate_manifest,
)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Verify data/provenance_manifest.json and all retained file checksums."
    )
    parser.add_argument(
        "--root",
        type=Path,
        default=_PROJECT_ROOT,
        help="Path to the telluric project root directory.",
    )
    parser.add_argument(
        "--require-all-verified",
        action="store_true",
        help="Exit non-zero if any source is not in status verified/cached.",
    )
    args = parser.parse_args()

    root = args.root.resolve()
    registry_path = root / "config" / "sources.json"
    data_dir = root / "data"

    try:
        registry = load_registry(registry_path)
        manifest = load_manifest(data_dir)
    except Exception as exc:
        print(f"ERROR: Could not load registry or manifest: {exc}", file=sys.stderr)
        return 2

    errors = validate_manifest(
        manifest,
        registry=registry,
        data_dir=data_dir,
        verify_files=True,
    )

    # Verify that every source in registry is represented in the manifest.
    manifest_ids = {s.get("source_id") for s in manifest.get("sources", []) if isinstance(s, dict)}
    missing_from_manifest = sorted(set(registry.keys()) - manifest_ids)
    if missing_from_manifest:
        errors.append(f"Registry sources missing from manifest: {missing_from_manifest}")

    # Verify evidence record JSON integrity where present.
    for src in manifest.get("sources", []):
        ev_path = src.get("evidence_path")
        if isinstance(ev_path, str):
            try:
                resolved = resolve_data_path(data_dir, ev_path)
                if resolved.is_file():
                    ev_doc = json.loads(resolved.read_text(encoding="utf-8"))
                    if ev_doc.get("sha256") != src.get("sha256"):
                        errors.append(
                            f"{src['source_id']}: evidence sha256 does not match manifest."
                        )
                    if ev_doc.get("source_id") != src.get("source_id"):
                        errors.append(
                            f"{src['source_id']}: evidence source_id mismatch."
                        )
            except Exception as exc:
                errors.append(f"{src.get('source_id')}: invalid evidence file: {exc}")

    sources = manifest.get("sources", [])
    counts: dict[str, int] = {}
    for src in sources:
        st = str(src.get("status"))
        counts[st] = counts.get(st, 0) + 1

    print(
        f"Manifest snapshot={manifest.get('snapshot_id')} | "
        f"sources={len(sources)} | counts={counts}"
    )

    if errors:
        print(f"VALIDATION FAILED ({len(errors)} error(s)):", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
        return 1

    if args.require_all_verified:
        non_ok = [
            s.get("source_id")
            for s in sources
            if s.get("status") not in ("verified", "cached")
        ]
        if non_ok:
            print(f"INCOMPLETE: unverified sources: {non_ok}", file=sys.stderr)
            return 1

    print("MANIFEST VERIFICATION PASSED: schema, registry alignment, and disk checksums OK.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
