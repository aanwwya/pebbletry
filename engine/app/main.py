from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api import account, decks, history, material, revision
from app.copy import ERROR_COPY
from app.core.config import settings
from app.core.errors import EngineError, error_payload
from app.db.session import init_db

settings.validate_runtime()


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    await init_db()
    yield


app = FastAPI(
    title="Pebble Learning Engine",
    version="0.1.0",
    docs_url="/docs" if settings.env != "production" else None,
    redoc_url=None,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(EngineError)
async def engine_error_handler(request: Request, exc: EngineError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content=error_payload(exc.code, exc.message),
    )


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    fields = [str(error.get("loc", ["", ""])[-1]) for error in exc.errors()]
    if "email" in fields:
        return JSONResponse(
            status_code=422,
            content=error_payload("invalid_email", ERROR_COPY["invalid_email"], "email"),
        )
    if "password" in fields:
        return JSONResponse(
            status_code=422,
            content=error_payload("weak_password", ERROR_COPY["weak_password"], "password"),
        )
    return JSONResponse(
        status_code=422,
        content=error_payload("invalid_request", ERROR_COPY["invalid_request"]),
    )


@app.exception_handler(StarletteHTTPException)
async def http_error_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    if exc.status_code == 404:
        return JSONResponse(status_code=404, content=error_payload("not_found", ERROR_COPY["not_found"]))
    return JSONResponse(
        status_code=exc.status_code,
        content=error_payload("invalid_request", ERROR_COPY["invalid_request"]),
    )


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


app.include_router(account.router)
app.include_router(material.router)
app.include_router(decks.router)
app.include_router(revision.router)
app.include_router(history.router)
