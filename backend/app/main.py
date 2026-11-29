from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import CORS_ORIGINS
from .db import init_indexes
from .routes import auth, graph


@asynccontextmanager
async def lifespan(_: FastAPI):
    await init_indexes()
    yield


app = FastAPI(title="Marauder API", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS,
                   allow_methods=["*"], allow_headers=["*"])
app.include_router(auth)
app.include_router(graph)


@app.get("/api/health")
async def health():
    return {"status": "ok"}
