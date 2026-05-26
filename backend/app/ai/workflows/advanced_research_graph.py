from typing import TypedDict, List, Literal
from sqlalchemy.orm import Session
from langgraph.graph import StateGraph, END
from app.ai.rag.embeddings import create_embedding
from app.ai.rag.retriever import retrieve_relevant_chunks
from app.ai.agents.research_agent import answer_research_question
from app.quant.backtesting.engine import BacktestEngine


class ResearchState(TypedDict):
    question: str
    query_embedding: list
    chunks: List[str]
    context: str
    context_quality: Literal["good", "bad"]
    intent: Literal["explanation", "strategy", "math", "unknown"]
    answer: str
    backtest_result: dict

async def embed(state: ResearchState):
    emb = await create_embedding(state["question"])
    return {"query_embedding": emb}

async def retrieve(state: ResearchState, db: Session):
    chunks = await retrieve_relevant_chunks(
        db=db,
        embedding=state["query_embedding"],
        top_k=6
    )
    return {"chunks": chunks}

def build_context(state: ResearchState):
    return {
        "context": "\n\n".join(state["chunks"])
    }

def check_context(state: ResearchState):
    if len(state["chunks"]) < 3:
        return {"context_quality": "bad"}
    return {"context_quality": "good"}

async def detect_intent(state: ResearchState):
    q = state["question"].lower()
    if "backtest" in q or "strategy" in q:
        intent = "strategy"
    elif "derive" in q or "formula" in q:
        intent = "math"
    else:
        intent = "explanation"
    return {"intent": intent}

async def generate(state: ResearchState):
    answer = await answer_research_question(
        question=state["question"],
        context=state["context"],
    )
    return {"answer": answer}


def run_backtest(state: ResearchState):
    engine = BacktestEngine()

    # very simplified placeholder logic
    result = engine.run_moving_average_strategy(
        close_prices=state.get("dummy_prices", [])
    )

    return {"backtest_result": result["metrics"]}

async def run_research_graph(db, question):
    async def retrieve_with_db(state: ResearchState):
        return await retrieve(state, db)

    g = StateGraph(ResearchState)

    g.add_node("embed", embed)
    g.add_node("retrieve", retrieve_with_db)
    g.add_node("check_context", check_context)
    g.add_node("context", build_context)
    g.add_node("detect_intent", detect_intent)
    g.add_node("generate", generate)

    g.set_entry_point("embed")

    g.add_edge("embed", "retrieve")
    g.add_edge("retrieve", "check_context")
    g.add_edge("check_context", "context")
    g.add_edge("context", "detect_intent")
    g.add_edge("detect_intent", "generate")
    g.add_edge("generate", END)

    compiled = g.compile()

    return await compiled.ainvoke({"question": question})