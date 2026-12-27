"""TELLURIC — Local-first HTTP server and API entry point (§5.9 & §5.11)."""

from __future__ import annotations

import argparse
import mimetypes
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import unquote, urlsplit

from api.handlers import AppContext
from api.responses import encode_json_response
from api.routes import dispatch_get, dispatch_post
from api.validation import (
    parse_json_body,
    validate_host_header,
    validate_json_content_type,
    validate_origin_header,
)
from core.errors import (
    InvalidJSONError,
    NotFoundError,
    PayloadTooLargeError,
    TelluricError,
)
from core.serialization import loads_strict

ROOT_DIR = Path(__file__).resolve().parent

STATIC_MIME_TYPES: dict[str, str] = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".txt": "text/plain; charset=utf-8",
    ".woff2": "font/woff2",
}


def load_defaults(root: Path) -> dict[str, Any]:
    path = root / "config" / "defaults.json"
    if not path.is_file():
        raise FileNotFoundError(f"Missing configuration file: {path}")
    return loads_strict(path.read_bytes())


def _safe_static_path(web_dir: Path, url_path: str) -> Path:
    """Resolve a URL path strictly inside web_dir, rejecting traversal attempts."""
    decoded = unquote(url_path)
    if "\x00" in decoded or "\\" in decoded:
        raise NotFoundError("Dosya bulunamadı.")
    rel = "/" if decoded in {"", "/"} else decoded
    if rel == "/":
        candidate = (web_dir / "index.html").resolve()
    else:
        parts = [p for p in rel.split("/") if p != ""]
        if any(p in {".", ".."} for p in parts):
            raise NotFoundError("Dosya bulunamadı.")
        candidate = web_dir.joinpath(*parts).resolve()
    if not candidate.is_relative_to(web_dir.resolve()):
        raise NotFoundError("Dosya bulunamadı.")
    if candidate.is_dir():
        raise NotFoundError("Dizin listeleme devre dışıdır.")
    if not candidate.is_file():
        raise NotFoundError("Dosya bulunamadı.")
    return candidate


def _guess_content_type(file_path: Path) -> str:
    ext = file_path.suffix.lower()
    if ext in STATIC_MIME_TYPES:
        return STATIC_MIME_TYPES[ext]
    guessed, _ = mimetypes.guess_type(str(file_path))
    return guessed or "application/octet-stream"


class TelluricHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True

    def __init__(
        self,
        server_address: tuple[str, int],
        handler_class: type[BaseHTTPRequestHandler],
        context: AppContext,
    ) -> None:
        self.app_context = context
        super().__init__(server_address, handler_class)
        self.bound_host = str(self.server_address[0])
        self.bound_port = int(self.server_address[1])


class TelluricHandler(BaseHTTPRequestHandler):
    """HTTP handler serving strict JSON API routes and static web/ assets."""

    server_version = "TELLURIC/1.0.0"

    @property
    def ctx(self) -> AppContext:
        return self.server.app_context  # type: ignore[attr-defined]

    @property
    def bound_host(self) -> str:
        return self.server.bound_host  # type: ignore[attr-defined]

    @property
    def bound_port(self) -> int:
        return self.server.bound_port  # type: ignore[attr-defined]

    def log_message(self, format: str, *args: Any) -> None:
        sys.stderr.write(f"[TELLURIC] {self.address_string()} - {format % args}\n")

    def _apply_security_headers(self) -> None:
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cache-Control", "no-store")

    def send_json(
        self,
        status: int,
        payload: dict[str, Any],
        *,
        extra_headers: dict[str, str] | None = None,
        head_only: bool = False,
    ) -> None:
        body = encode_json_response(payload)
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self._apply_security_headers()
        if extra_headers:
            for key, value in extra_headers.items():
                self.send_header(key, value)
        self.end_headers()
        if not head_only:
            self.wfile.write(body)

    def _send_bytes(
        self,
        status: int,
        content_type: str,
        body: bytes,
        *,
        extra_headers: dict[str, str] | None = None,
        head_only: bool = False,
    ) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self._apply_security_headers()
        if extra_headers:
            for key, value in extra_headers.items():
                self.send_header(key, value)
        self.end_headers()
        if not head_only:
            self.wfile.write(body)

    def _handle_error(self, exc: Exception, *, head_only: bool = False) -> None:
        if isinstance(exc, TelluricError):
            self.send_json(exc.http_status, exc.to_dict(), head_only=head_only)
            return
        sys.stderr.write(f"[TELLURIC] Unhandled error: {exc!r}\n")
        err = TelluricError("Beklenmeyen sunucu hatası.")
        self.send_json(500, err.to_dict(), head_only=head_only)

    def _serve_get_or_head(self, *, head_only: bool) -> None:
        try:
            validate_host_header(self.headers.get("Host"), self.bound_host, self.bound_port)
            parsed = urlsplit(self.path)
            path = parsed.path

            if path.startswith("/api/"):
                kind, status, payload, extra_headers = dispatch_get(self.ctx, path, parsed.query)
                if kind == "csv_download":
                    data = str(payload).encode("utf-8")
                    self._send_bytes(
                        status,
                        "text/csv; charset=utf-8",
                        data,
                        extra_headers=extra_headers,
                        head_only=head_only,
                    )
                else:
                    self.send_json(
                        status,
                        payload,
                        extra_headers=extra_headers,
                        head_only=head_only,
                    )
                return

            file_path = _safe_static_path(self.ctx.web_dir, path)
            data = file_path.read_bytes()
            content_type = _guess_content_type(file_path)
            self._send_bytes(status=200, content_type=content_type, body=data, head_only=head_only)
        except Exception as exc:
            self._handle_error(exc, head_only=head_only)

    def do_GET(self) -> None:
        self._serve_get_or_head(head_only=False)

    def do_HEAD(self) -> None:
        self._serve_get_or_head(head_only=True)

    def do_POST(self) -> None:
        try:
            validate_host_header(self.headers.get("Host"), self.bound_host, self.bound_port)
            validate_origin_header(self.headers.get("Origin"), self.bound_host, self.bound_port)

            parsed = urlsplit(self.path)
            path = parsed.path
            if not path.startswith("/api/"):
                raise NotFoundError("POST yalnızca /api/ uç noktalarında desteklenir.")

            validate_json_content_type(self.headers.get("Content-Type"))

            content_length_raw = self.headers.get("Content-Length")
            if content_length_raw is None:
                raise InvalidJSONError("Content-Length başlığı eksik.")
            try:
                content_length = int(content_length_raw)
            except ValueError as exc:
                raise InvalidJSONError("Geçersiz Content-Length başlığı.") from exc
            if content_length < 0:
                raise InvalidJSONError("Content-Length negatif olamaz.")
            if content_length > self.ctx.max_request_bytes:
                raise PayloadTooLargeError(
                    "İstek gövdesi izin verilen sınırı aşıyor.",
                    details={"bytes": content_length, "max_bytes": self.ctx.max_request_bytes},
                )

            raw_body = self.rfile.read(content_length) if content_length > 0 else b""
            allow_empty = path in {"/api/refresh", "/api/verify"}
            body = parse_json_body(
                raw_body,
                max_bytes=self.ctx.max_request_bytes,
                allow_empty=allow_empty,
            )
            status, payload = dispatch_post(self.ctx, path, body)
            self.send_json(status, payload)
        except Exception as exc:
            self._handle_error(exc)


def create_server(
    host: str = "127.0.0.1",
    port: int = 8780,
    *,
    root: Path | None = None,
) -> ThreadingHTTPServer:
    """Create a loopback-bound TELLURIC ThreadingHTTPServer."""
    if host not in {"127.0.0.1", "localhost"}:
        raise ValueError("TELLURIC server must bind exclusively to loopback (127.0.0.1).")
    app_root = (root or ROOT_DIR).resolve()
    defaults = load_defaults(app_root)
    context = AppContext(app_root, defaults)
    return TelluricHTTPServer((host, port), TelluricHandler, context)


def main(argv: list[str] | None = None) -> int:
    defaults = load_defaults(ROOT_DIR)
    default_port = int(defaults.get("server", {}).get("port", 8780))

    parser = argparse.ArgumentParser(
        description="TELLURIC — Global Seismic Intelligence Laboratory local server"
    )
    parser.add_argument(
        "--port",
        type=int,
        default=default_port,
        help=f"Loopback TCP port to bind on 127.0.0.1 (default: {default_port})",
    )
    parser.add_argument(
        "--no-auto-refresh",
        action="store_true",
        help="Do not trigger background source refresh on startup if manifest is missing.",
    )
    args = parser.parse_args(argv)

    if args.port < 1 or args.port > 65535:
        sys.stderr.write(f"Hata: Geçersiz port numarası: {args.port}\n")
        return 2

    # Ensure data directories exist
    (ROOT_DIR / "data" / "experiments").mkdir(parents=True, exist_ok=True)

    try:
        server = create_server(host="127.0.0.1", port=args.port, root=ROOT_DIR)
    except OSError as exc:
        sys.stderr.write(
            f"Hata: 127.0.0.1:{args.port} portu kullanımda veya açılamıyor ({exc}). "
            f"Alternatif port için --port kullanın.\n"
        )
        return 1

    ctx: AppContext = server.app_context  # type: ignore[attr-defined]
    manifest = ctx.load_manifest_safe()
    if manifest is None and not args.no_auto_refresh:
        ctx.start_background_refresh(force=False, verify_docs=False)

    print(f"TELLURIC v{ctx.version} running at http://127.0.0.1:{args.port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nTELLURIC kapatılıyor...")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
