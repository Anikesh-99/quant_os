from fastapi import APIRouter
from pydantic import BaseModel

from app.ai.code_gen.strategy_generator import generate_strategy_code
from app.ai.code_gen.executor import run_strategy_code

router = APIRouter(prefix="/codegen", tags=["codegen"])


class StrategyRequest(BaseModel):
    question: str
    answer: str
    context: str = ""


class RunCodeRequest(BaseModel):
    code: str


@router.post("/strategy")
async def gen_strategy(req: StrategyRequest):
    code = await generate_strategy_code(req.question, req.answer, req.context)
    return {"code": code}


@router.post("/run")
def run_code(req: RunCodeRequest):
    return run_strategy_code(req.code)
