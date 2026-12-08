from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .api.routes import health_router, router
from .clock import Clock, SystemClock
from .config import Settings, load_settings
from .db import init_db
from .errors import register_error_handlers
from .service import TaskService


def create_app(
    settings: Settings | None = None,
    clock: Clock | None = None,
) -> FastAPI:
    settings = settings or load_settings()
    clock = clock or SystemClock()
    init_db(settings.database_path)

    app = FastAPI(title="Study Planner SLA Tracking", version="1.0.0")
    app.state.settings = settings
    app.state.clock = clock
    app.state.service = TaskService(settings, clock)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.include_router(health_router)
    app.include_router(router)
    register_error_handlers(app)
    return app


app = create_app()
