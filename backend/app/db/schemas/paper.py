from pydantic import BaseModel


class PaperResponse(BaseModel):
    id: int
    title: str
    summary: str | None

    class Config:
        from_attributes = True