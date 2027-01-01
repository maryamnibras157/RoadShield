"""SQLAlchemy session management and PostgreSQL/PostGIS connectivity check."""

from collections.abc import Generator
from dataclasses import dataclass

from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings

settings = get_settings()

connect_args: dict[str, object] = {}
if settings.database_url.startswith("postgresql"):
    connect_args["connect_timeout"] = settings.database_connect_timeout

engine = create_engine(
    settings.database_url,
    echo=settings.database_echo,
    pool_pre_ping=True,
    future=True,
    connect_args=connect_args,
)

SessionLocal = sessionmaker(
    bind=engine,
    autocommit=False,
    autoflush=False,
    expire_on_commit=False,
    class_=Session,
)


def get_db() -> Generator[Session, None, None]:
    """Yield a database session per request and ensure proper cleanup."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@dataclass(frozen=True)
class DatabaseHealth:
    connected: bool
    postgis_available: bool
    postgis_version: str | None
    message: str


def check_database_connection() -> DatabaseHealth:
    """Verify live PostgreSQL connectivity and whether PostGIS is enabled."""
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
            postgis_row = conn.execute(
                text("SELECT extversion FROM pg_extension WHERE extname = 'postgis'")
            ).fetchone()
            if postgis_row:
                return DatabaseHealth(
                    connected=True,
                    postgis_available=True,
                    postgis_version=str(postgis_row[0]),
                    message="PostgreSQL connected and PostGIS extension is active.",
                )
            return DatabaseHealth(
                connected=True,
                postgis_available=False,
                postgis_version=None,
                message="PostgreSQL connected, but PostGIS extension is not enabled yet.",
            )
    except SQLAlchemyError:
        return DatabaseHealth(
            connected=False,
            postgis_available=False,
            postgis_version=None,
            message="Database is unreachable. Start PostgreSQL/PostGIS and verify DATABASE_URL.",
        )
