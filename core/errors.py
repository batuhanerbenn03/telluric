"""Controlled application exceptions mapped to §5.9 HTTP status codes."""

from __future__ import annotations

from typing import Any


class TelluricError(Exception):
    """Base error with an HTTP status code and machine-readable code."""

    http_status: int = 500
    code: str = "INTERNAL_ERROR"

    def __init__(
        self,
        message: str,
        *,
        code: str | None = None,
        http_status: int | None = None,
        details: dict[str, Any] | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        if code is not None:
            self.code = code
        if http_status is not None:
            self.http_status = http_status
        self.details: dict[str, Any] = dict(details) if details else {}

    def to_dict(self) -> dict[str, Any]:
        return {
            "ok": False,
            "error": {
                "code": self.code,
                "message": self.message,
                "details": self.details,
            },
        }


class InvalidJSONError(TelluricError):
    http_status = 400
    code = "INVALID_JSON"


class NotFoundError(TelluricError):
    http_status = 404
    code = "NOT_FOUND"


class RefreshRunningError(TelluricError):
    http_status = 409
    code = "REFRESH_RUNNING"


class SnapshotMismatchError(TelluricError):
    http_status = 409
    code = "SNAPSHOT_MISMATCH"


class PayloadTooLargeError(TelluricError):
    http_status = 413
    code = "PAYLOAD_TOO_LARGE"


class InvalidParameterError(TelluricError):
    http_status = 422
    code = "INVALID_PARAMETER"


class InsufficientDataError(TelluricError):
    http_status = 422
    code = "INSUFFICIENT_DATA"


class SourceUnavailableError(TelluricError):
    http_status = 503
    code = "SOURCE_UNAVAILABLE"


class ChecksumMismatchError(TelluricError):
    http_status = 503
    code = "CHECKSUM_MISMATCH"


class ForbiddenRequestError(TelluricError):
    http_status = 403
    code = "FORBIDDEN"


class UnsupportedMediaTypeError(TelluricError):
    http_status = 415
    code = "INVALID_JSON"


class ServerBusyError(TelluricError):
    http_status = 503
    code = "SERVER_BUSY"
