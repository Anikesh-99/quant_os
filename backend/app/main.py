from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes.papers import router as papers_router
from app.api.routes.research import router as research_router
from app.api.routes.backtest import router as backtest_router
from app.api.routes.news import router as news_router
from app.api.routes.signals import router as signals_router
from app.api.routes.codegen import router as codegen_router
from app.core.database import Base, engine
import app.db.models.paper     # noqa: F401
import app.db.models.chunk     # noqa: F401
import app.db.models.news      # noqa: F401
import app.db.models.signal    # noqa: F401
import app.db.models.watchlist  # noqa: F401


@asynccontextmanager
async def lifespan(_):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="QuantOS",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(papers_router)
app.include_router(research_router)
app.include_router(backtest_router)
app.include_router(news_router)
app.include_router(signals_router)
app.include_router(codegen_router)