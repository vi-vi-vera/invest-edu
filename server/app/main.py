from fastapi import FastAPI

from .api.auth import router as auth_router
from .api.course import router as course_router
from .api.review import router as review_router
from .api.collection import router as collection_router
from .api.assistant import router as assistant_router
from .api.data import router as data_router


app = FastAPI(
    title="invest-edu API",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
)

app.include_router(auth_router, prefix="/api")
app.include_router(course_router, prefix="/api")
app.include_router(review_router, prefix="/api")
app.include_router(collection_router, prefix="/api")
app.include_router(assistant_router, prefix="/api")
app.include_router(data_router, prefix="/api")

@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
