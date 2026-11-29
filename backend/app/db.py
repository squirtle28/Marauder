from motor.motor_asyncio import AsyncIOMotorClient
from .config import MONGO_URL, DB_NAME

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]


async def init_indexes():
    await db.users.create_index("email", unique=True)
    await db.nodes.create_index("user_id")
    await db.edges.create_index("user_id")
