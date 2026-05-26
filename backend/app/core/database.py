from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker, declarative_base
from pgvector.psycopg2 import register_vector
from app.core.config import settings


engine = create_engine(settings.DATABASE_URL)


@event.listens_for(engine, "connect")
def on_connect(dbapi_conn, _):
    register_vector(dbapi_conn)

SessionLocal = sessionmaker(
    autoflush=False,
    autocommit=False,
    bind=engine,
)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()