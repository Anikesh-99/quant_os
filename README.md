# quant_os

A workspace for quantitative research that keeps the whole loop in one place: read papers and market news, ask questions against them, generate a strategy from an idea, and backtest it — without switching between a PDF reader, a news feed, and a notebook.

**Status: work in progress.** This is a personal research workbench, not a polished product. The core loop works end to end (paper ingestion → RAG-backed Q&A → strategy code-gen → vectorbt backtest), but parts are still scaffolding — for example, the multi-agent LangGraph workflow has its node logic stubbed out. It exists to make my own research loop faster, and I build it out as that loop demands.

Case study: [anikeshb.vercel.app/projects/quant-os](https://anikeshb.vercel.app/projects/quant-os)

## What's inside

**Backend** (`backend/app`) — FastAPI, Python:

- `ai/agents` — research agent built directly on the Anthropic SDK (Claude Opus with prompt caching). Answers research questions grounded in retrieved paper/news context.
- `ai/rag` — chunking, embeddings (sentence-transformers `all-MiniLM-L6-v2`), and retrieval over pgvector.
- `ai/code_gen` — turns a research answer into a runnable backtest: Claude writes a constrained yfinance + pandas + vectorbt script (JSON metrics as the last stdout line), and an executor runs it.
- `ai/workflows` — LangGraph graphs, including a researcher → critic → PM pipeline. Currently scaffolded: the graph wiring is real, the node implementations are placeholders.
- `api/routes` — REST endpoints: `/papers` (upload + list), `/research/query`, `/backtest`, `/news` (today + refresh), `/signals` (list, refresh, per-symbol history, watchlist), `/codegen` (generate strategy, run it).
- `quant/backtesting` — vectorbt engine (moving-average crossover as the reference strategy) with Sharpe, max drawdown, and total return metrics.
- `db` — SQLAlchemy models for papers, chunks, news, signals, notes, and watchlists; tables are created on app startup.
- `worker` — Celery worker + beat schedule: arXiv ingestion daily at 07:00 UTC, news every 4 hours, signal computation daily at 21:30 UTC (after US close), plus a relevance filter for incoming items.

**Frontend** (`frontend`) — Next.js 15 / React 19 / Tailwind, with pages for papers, news, research, signals, and backtesting.

## Stack

FastAPI, SQLAlchemy, Postgres + pgvector, Redis, Celery, Anthropic SDK (Claude), LangGraph, sentence-transformers, vectorbt, yfinance, pandas — Next.js 15, React 19, TypeScript, Tailwind CSS.

## Quickstart

Prereqs: Python 3.11+, Node 18+, Docker.

**1. Infrastructure** (Postgres with pgvector, and Redis):

```bash
docker compose up -d
```

Note: Docker Compose currently runs only the databases; the backend and frontend run locally.

**2. Backend:**

```bash
cd backend
pip install -r requirements.txt
```

Create `backend/app/.env` (that exact location — config loads it from there):

```env
ANTHROPIC_API_KEY=sk-ant-...
DATABASE_URL=postgresql://postgres:password@localhost:5432/quant_os
REDIS_URL=redis://localhost:6379/0
```

Run the API from `backend/`:

```bash
uvicorn app.main:app --reload
```

Interactive docs at `http://localhost:8000/docs`.

**3. Background workers** (optional — scheduled ingestion and signals):

```bash
cd backend
celery -A app.worker.celery_app worker --loglevel=info
celery -A app.worker.celery_app beat --loglevel=info
```

**4. Frontend:**

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000` (the API's CORS config expects the frontend there).

## Repo layout

```
backend/
  app/
    ai/
      agents/         # Claude research agent
      rag/            # chunking, embeddings, retrieval
      code_gen/       # strategy generation + execution
      workflows/      # LangGraph multi-agent graphs (WIP)
    api/routes/       # papers, research, backtest, news, signals, codegen
    core/             # settings (pydantic-settings), database
    db/               # SQLAlchemy models + schemas
    quant/backtesting/  # vectorbt engine + metrics
    services/         # business logic per domain
    worker/           # Celery app, tasks, arXiv/news fetchers
  requirements.txt
frontend/             # Next.js app (papers, news, research, signals, backtest)
docker/init.sql
docker-compose.yml    # Postgres (pgvector) + Redis
```
