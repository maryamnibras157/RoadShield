"""Shared FastAPI dependencies for database sessions and JWT authentication."""

import uuid

from fastapi import Depends
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AuthenticationError, ServiceUnavailableError
from app.core.security import decode_access_token
from app.db.models.user import User
from app.db.session import get_db
from app.schemas.auth import TokenPayload

settings = get_settings()

oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl=f"{settings.api_v1_prefix}/auth/login",
    auto_error=False,
)


def get_current_token_payload(token: str | None = Depends(oauth2_scheme)) -> TokenPayload:
    """Validate the Bearer JWT on protected endpoints."""
    if not token:
        raise AuthenticationError("Authentication is required. Please sign in to continue.")
    payload = decode_access_token(token)
    subject = payload.get("sub")
    if not isinstance(subject, str) or not subject:
        raise AuthenticationError("Access token is missing a valid user identifier.")
    role = payload.get("role", "viewer")
    return TokenPayload(sub=subject, role=str(role))


def get_current_user(
    token_payload: TokenPayload = Depends(get_current_token_payload),
    db: Session = Depends(get_db),
) -> User:
    """Load the authenticated, active user record from PostgreSQL."""
    try:
        user_id = uuid.UUID(token_payload.sub)
    except ValueError as exc:
        raise AuthenticationError("Access token contains an invalid user identifier.") from exc

    try:
        user = db.get(User, user_id)
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Unable to verify your session because the database is currently unreachable."
        ) from exc

    if user is None:
        raise AuthenticationError("Account associated with this token was not found.")
    if not user.is_active:
        raise AuthenticationError("This account has been deactivated.")
    return user


__all__ = ["get_db", "get_current_token_payload", "get_current_user", "oauth2_scheme"]
