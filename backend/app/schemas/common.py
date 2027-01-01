"""Shared API response envelope schemas."""

from typing import Any

from pydantic import BaseModel


class ErrorBody(BaseModel):
    code: str
    message: str
    details: Any = None


class ApiErrorResponse(BaseModel):
    error: ErrorBody
