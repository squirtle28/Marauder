from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Depends, HTTPException, status
from pymongo.errors import DuplicateKeyError

from .db import db
from .schemas import (EdgeCreate, EdgeOut, GraphOut, NodeCreate, NodeOut,
                      NodeUpdate, TokenOut, UserCreate, UserOut)
from .security import create_token, current_user, hash_password, verify_password

auth = APIRouter(prefix="/api/auth", tags=["auth"])
graph = APIRouter(prefix="/api", tags=["graph"], dependencies=[Depends(current_user)])


def oid(value: str) -> ObjectId:
    try:
        return ObjectId(value)
    except (InvalidId, TypeError):
        raise HTTPException(404, "Not found")


def node_out(d: dict) -> NodeOut:
    return NodeOut(id=str(d["_id"]), title=d["title"], content=d["content"],
                   x=d["x"], y=d["y"], color=d["color"])


def edge_out(d: dict) -> EdgeOut:
    return EdgeOut(id=str(d["_id"]), source=d["source"], target=d["target"], label=d["label"])


def token_for(user: dict) -> TokenOut:
    uid = str(user["_id"])
    return TokenOut(access_token=create_token(uid), user=UserOut(id=uid, email=user["email"]))


# ---------- auth ----------
@auth.post("/register", response_model=TokenOut, status_code=201)
async def register(body: UserCreate):
    doc = {"email": body.email.lower(), "password": hash_password(body.password)}
    try:
        res = await db.users.insert_one(doc)
    except DuplicateKeyError:
        raise HTTPException(status.HTTP_409_CONFLICT, "That email is already registered")
    doc["_id"] = res.inserted_id
    return token_for(doc)


@auth.post("/login", response_model=TokenOut)
async def login(body: UserCreate):
    user = await db.users.find_one({"email": body.email.lower()})
    if not user or not verify_password(body.password, user["password"]):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Email or password is incorrect")
    return token_for(user)


@auth.get("/me", response_model=UserOut)
async def me(user: dict = Depends(current_user)):
    return UserOut(id=str(user["_id"]), email=user["email"])


# ---------- graph ----------
@graph.get("/graph", response_model=GraphOut)
async def get_graph(user: dict = Depends(current_user)):
    nodes = [node_out(n) async for n in db.nodes.find({"user_id": user["_id"]})]
    edges = [edge_out(e) async for e in db.edges.find({"user_id": user["_id"]})]
    return GraphOut(nodes=nodes, edges=edges)


@graph.post("/nodes", response_model=NodeOut, status_code=201)
async def create_node(body: NodeCreate, user: dict = Depends(current_user)):
    doc = {**body.model_dump(), "user_id": user["_id"]}
    doc["_id"] = (await db.nodes.insert_one(doc)).inserted_id
    return node_out(doc)


@graph.patch("/nodes/{node_id}", response_model=NodeOut)
async def update_node(node_id: str, body: NodeUpdate, user: dict = Depends(current_user)):
    changes = body.model_dump(exclude_none=True)
    doc = await db.nodes.find_one_and_update(
        {"_id": oid(node_id), "user_id": user["_id"]},
        {"$set": changes}, return_document=True) if changes else \
        await db.nodes.find_one({"_id": oid(node_id), "user_id": user["_id"]})
    if not doc:
        raise HTTPException(404, "Node not found")
    return node_out(doc)


@graph.delete("/nodes/{node_id}", status_code=204)
async def delete_node(node_id: str, user: dict = Depends(current_user)):
    res = await db.nodes.delete_one({"_id": oid(node_id), "user_id": user["_id"]})
    if not res.deleted_count:
        raise HTTPException(404, "Node not found")
    await db.edges.delete_many({"user_id": user["_id"],
                                "$or": [{"source": node_id}, {"target": node_id}]})


@graph.post("/edges", response_model=EdgeOut, status_code=201)
async def create_edge(body: EdgeCreate, user: dict = Depends(current_user)):
    if body.source == body.target:
        raise HTTPException(422, "A node can't link to itself")
    for nid in (body.source, body.target):
        if not await db.nodes.find_one({"_id": oid(nid), "user_id": user["_id"]}):
            raise HTTPException(404, "Node not found")
    doc = {**body.model_dump(), "user_id": user["_id"]}
    doc["_id"] = (await db.edges.insert_one(doc)).inserted_id
    return edge_out(doc)


@graph.delete("/edges/{edge_id}", status_code=204)
async def delete_edge(edge_id: str, user: dict = Depends(current_user)):
    res = await db.edges.delete_one({"_id": oid(edge_id), "user_id": user["_id"]})
    if not res.deleted_count:
        raise HTTPException(404, "Link not found")
