# Marauder

A visual knowledge graph with spatial navigation. FastAPI + MongoDB backend, React canvas frontend.

## Run

**Backend** (needs MongoDB running locally or an Atlas URL)
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # set JWT_SECRET
uvicorn app.main:app --reload
```
API docs: http://localhost:8000/docs

**Frontend**
```bash
cd frontend
npm install
npm run dev
```
Open http://localhost:5173 (requests to `/api` are proxied to port 8000).

## API
| Method | Path | Purpose |
|---|---|---|
| POST | /api/auth/register, /api/auth/login | Get a JWT |
| GET | /api/auth/me | Current user |
| GET | /api/graph | All nodes and links for the user |
| POST / PATCH / DELETE | /api/nodes[/{id}] | Manage nodes |
| POST / DELETE | /api/edges[/{id}] | Manage links |

All graph routes require `Authorization: Bearer <token>`; data is scoped per user.

## Using the canvas
Drag the background to pan, scroll or pinch to zoom, drag nodes to move them, use "Link nodes" then click two nodes to connect them, and double-click a line to remove it.
