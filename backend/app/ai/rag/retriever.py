from sqlalchemy.orm import Session
from sqlalchemy import text


async def retrieve_relevant_chunks(db: Session, embedding, top_k=5):
    query = text(
        """
        SELECT content
        FROM paper_chunks
        ORDER BY embedding <=> :embedding
        LIMIT :top_k
        """
    )

    results = db.execute(
        query,
        {
            "embedding": str(embedding),
            "top_k": top_k,
        },
    )

    return [row[0] for row in results.fetchall()]