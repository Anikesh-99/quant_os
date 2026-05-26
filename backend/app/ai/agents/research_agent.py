from anthropic import AsyncAnthropic
from app.core.config import settings


client = AsyncAnthropic(api_key=settings.ANTHROPIC_API_KEY)


SYSTEM_PROMPT = """
You are a quantitative finance research assistant.

Your job is to:
- explain financial concepts clearly
- summarize papers accurately
- avoid hallucinating calculations
- cite retrieved context
- reason carefully about assumptions
"""


async def answer_research_question(question: str, context: str):
    response = await client.messages.create(
        model="claude-opus-4-7",
        max_tokens=16000,
        system=[
            {
                "type": "text",
                "text": SYSTEM_PROMPT,
                "cache_control": {"type": "ephemeral"},
            }
        ],
        messages=[
            {
                "role": "user",
                "content": f"Context:\n{context}\n\nQuestion:\n{question}",
            }
        ],
    )

    return response.content[0].text