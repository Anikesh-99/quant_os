import asyncio
from sentence_transformers import SentenceTransformer

_model = SentenceTransformer("all-MiniLM-L6-v2")


async def create_embedding(text: str) -> list:
    loop = asyncio.get_event_loop()
    embedding = await loop.run_in_executor(None, _model.encode, text)
    return embedding.tolist()
