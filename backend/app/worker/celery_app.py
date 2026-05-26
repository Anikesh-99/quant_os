from celery import Celery
from celery.schedules import crontab
from app.core.config import settings

celery = Celery(
    "quant_os",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
    include=["app.worker.tasks"],
)

celery.conf.beat_schedule = {
    "fetch-arxiv-daily": {
        "task": "app.worker.tasks.ingest_arxiv_papers",
        "schedule": crontab(hour=7, minute=0),
    },
    "fetch-news-every-4h": {
        "task": "app.worker.tasks.ingest_news_task",
        "schedule": crontab(minute=0, hour="*/4"),
    },
    "compute-signals-daily": {
        "task": "app.worker.tasks.compute_signals_task",
        "schedule": crontab(hour=21, minute=30),  # after US market close
    },
}

celery.conf.timezone = "UTC"
