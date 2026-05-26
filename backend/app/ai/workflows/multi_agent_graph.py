from langgraph.graph import StateGraph, END
from typing import TypedDict

class State(TypedDict):
    question: str
    context: str

    draft: str
    critique: str
    final: str


async def researcher(state):
    return {"draft": "LLM answer based on context"}

async def critic(state):
    return {"critique": "flaws + risks + missing assumptions"}

async def quant_pm(state):
    return {"final": "reconciled institutional answer"}


def run_graph(db, question):
    g = StateGraph(State)

    g.add_node("researcher", researcher)
    g.add_node("critic", critic)
    g.add_node("pm", quant_pm)

    g.set_entry_point("researcher")

    g.add_edge("researcher", "critic")
    g.add_edge("critic", "pm")
    g.add_edge("pm", END)

    app = g.compile()

    return app.invoke({"question": question})