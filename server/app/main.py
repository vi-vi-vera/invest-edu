from fastapi import FastAPI

from .auth import router as auth_router

app = FastAPI(
    title="invest-edu API",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
)

app.include_router(auth_router, prefix="/api")

@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
