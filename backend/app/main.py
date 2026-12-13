from fastapi import FastAPI
from fastapi import Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.auth import router as auth_router
from app.api.v1.admin_progress import router as admin_progress_router
from app.api.v1.assignments import router as assignments_router
from app.api.v1.health import router as health_router
from app.api.v1.modules import router as modules_router
from app.api.v1.resources import router as resources_router
from app.api.v1.h5p_content import router as h5p_content_router
from app.api.v1.teacher_training import router as teacher_training_router
from app.api.v1.teachers import router as teachers_router
from app.core.config import settings
from app.core.errors import AppError

app = FastAPI(title=settings.app_name, version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)
app.include_router(health_router, prefix="/api/v1")
app.include_router(auth_router, prefix="/api/v1")
app.include_router(teachers_router, prefix="/api/v1")
app.include_router(modules_router, prefix="/api/v1")
app.include_router(resources_router, prefix="/api/v1")
app.include_router(h5p_content_router, prefix="/api/v1")
app.include_router(assignments_router, prefix="/api/v1")
app.include_router(teacher_training_router, prefix="/api/v1")
app.include_router(admin_progress_router, prefix="/api/v1")


@app.exception_handler(AppError)
async def handle_app_error(_: Request, exc: AppError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": {"code": exc.code, "message": exc.message}},
        headers={"WWW-Authenticate": "Bearer"} if exc.status_code == 401 else None,
    )
