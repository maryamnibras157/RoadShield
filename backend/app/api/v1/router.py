"""Aggregate router for API v1."""

from fastapi import APIRouter

from app.api.v1.routes import (
    analysis,
    auth,
    blackspots,
    data_management,
    decision,
    health,
    map as map_routes,
    meta,
    overview,
    reports,
    risk,
    statistics,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(meta.router)
api_router.include_router(auth.router)
api_router.include_router(overview.router)
api_router.include_router(map_routes.router)
api_router.include_router(analysis.router)
api_router.include_router(risk.router)
api_router.include_router(decision.router)
api_router.include_router(reports.router)
api_router.include_router(data_management.router)
api_router.include_router(statistics.router)
api_router.include_router(blackspots.router)
