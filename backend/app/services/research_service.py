from app.ai.workflows.advanced_research_graph import run_research_graph

async def query_research(db, question: str):
    return await run_research_graph(db=db, question=question)