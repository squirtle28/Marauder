from pydantic import BaseModel, EmailStr, Field


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)


class UserOut(BaseModel):
    id: str
    email: EmailStr


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class NodeCreate(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    content: str = Field(default="", max_length=5000)
    x: float = 0
    y: float = 0
    color: str = Field(default="#f2c14e", pattern=r"^#[0-9a-fA-F]{6}$")


class NodeUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=120)
    content: str | None = Field(default=None, max_length=5000)
    x: float | None = None
    y: float | None = None
    color: str | None = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")


class NodeOut(NodeCreate):
    id: str


class EdgeCreate(BaseModel):
    source: str
    target: str
    label: str = Field(default="", max_length=60)


class EdgeOut(EdgeCreate):
    id: str


class GraphOut(BaseModel):
    nodes: list[NodeOut]
    edges: list[EdgeOut]
