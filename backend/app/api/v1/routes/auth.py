"""JWT authentication endpoints for RoadShield."""

from datetime import timedelta

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.config import get_settings
from app.core.errors import AppError, AuthenticationError, ServiceUnavailableError
from app.core.security import create_access_token, hash_password, verify_password
from app.db.models.user import User
from app.schemas.auth import (
    AuthStatusResponse,
    ForgotPasswordRequest,
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    TokenResponse,
    UserRead,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _issue_token_response(user: User, *, remember_me: bool = False) -> TokenResponse:
    settings = get_settings()
    if remember_me:
        lifetime = timedelta(days=settings.jwt_remember_me_expire_days)
    else:
        lifetime = timedelta(minutes=settings.jwt_access_token_expire_minutes)

    access_token = create_access_token(
        str(user.id),
        role=user.role,
        expires_delta=lifetime,
    )
    return TokenResponse(
        access_token=access_token,
        expires_in=int(lifetime.total_seconds()),
        user=UserRead.model_validate(user),
    )


@router.get("/status", response_model=AuthStatusResponse, summary="JWT authentication readiness")
def auth_status() -> AuthStatusResponse:
    settings = get_settings()
    return AuthStatusResponse(
        jwt_enabled=settings.jwt_enabled,
        algorithm=settings.jwt_algorithm,
        token_expiry_minutes=settings.jwt_access_token_expire_minutes,
        status="configured" if settings.jwt_enabled else "disabled",
        message=(
            "JWT authentication endpoints are active and backed by PostgreSQL."
            if settings.jwt_enabled
            else "JWT authentication is disabled in backend configuration."
        ),
    )


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new RoadShield account",
)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> TokenResponse:
    normalized_email = str(payload.email).strip().lower()

    try:
        existing = db.execute(
            select(User).where(User.email == normalized_email)
        ).scalar_one_or_none()
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Unable to reach the database. Start PostgreSQL / PostGIS and try registering again."
        ) from exc

    if existing is not None:
        raise AppError(
            "An account with this email address already exists.",
            code="email_already_registered",
            status_code=status.HTTP_409_CONFLICT,
        )

    user = User(
        email=normalized_email,
        full_name=payload.full_name,
        hashed_password=hash_password(payload.password),
        role="viewer",
        is_active=True,
    )

    try:
        db.add(user)
        db.commit()
        db.refresh(user)
    except IntegrityError as exc:
        db.rollback()
        raise AppError(
            "An account with this email address already exists.",
            code="email_already_registered",
            status_code=status.HTTP_409_CONFLICT,
        ) from exc
    except SQLAlchemyError as exc:
        db.rollback()
        raise ServiceUnavailableError(
            "Unable to save the new account because the database is currently unavailable."
        ) from exc

    return _issue_token_response(user, remember_me=False)


@router.post("/login", response_model=TokenResponse, summary="Sign in with email and password")
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    normalized_email = str(payload.email).strip().lower()

    try:
        user = db.execute(
            select(User).where(User.email == normalized_email)
        ).scalar_one_or_none()
    except SQLAlchemyError as exc:
        raise ServiceUnavailableError(
            "Unable to reach the database. Start PostgreSQL / PostGIS and try signing in again."
        ) from exc

    if user is None or not verify_password(payload.password, user.hashed_password):
        raise AuthenticationError("Incorrect email address or password.")

    if not user.is_active:
        raise AuthenticationError("This account is inactive. Contact an administrator.")

    return _issue_token_response(user, remember_me=payload.remember_me)


@router.get("/me", response_model=UserRead, summary="Get the currently authenticated user")
def read_current_user(current_user: User = Depends(get_current_user)) -> UserRead:
    return UserRead.model_validate(current_user)


@router.post(
    "/forgot-password",
    response_model=MessageResponse,
    summary="Request password reset instructions",
)
def forgot_password(payload: ForgotPasswordRequest) -> MessageResponse:
    _ = payload.email
    # Intentionally non-enumerating response; SMTP/email delivery is not configured yet.
    return MessageResponse(
        message=(
            "If an account matches that email address, reset instructions would be sent. "
            "Outbound email delivery is not yet configured in this environment, so please "
            "contact your system administrator to reset your password."
        )
    )


@router.post("/logout", response_model=MessageResponse, summary="Sign out of the current session")
def logout() -> MessageResponse:
    return MessageResponse(message="Signed out. Remove your access token from client storage.")
