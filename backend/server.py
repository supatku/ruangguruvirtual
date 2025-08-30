from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone
import requests
import asyncio
from emergentintegrations.llm.chat import LlmChat, UserMessage

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Models
class Student(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Task(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    student_id: str
    title: str
    description: Optional[str] = ""
    due_date: datetime
    completed: bool = False
    subject: Optional[str] = ""
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ChatMessage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    student_id: str
    message: str
    response: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class StudentCreate(BaseModel):
    name: str

class TaskCreate(BaseModel):
    student_id: str
    title: str
    description: Optional[str] = ""
    due_date: datetime
    subject: Optional[str] = ""

class ChatRequest(BaseModel):
    student_id: str
    message: str

class HolidayInfo(BaseModel):
    date: str
    summary: str
    is_holiday: bool

def prepare_for_mongo(data):
    """Helper function to prepare data for MongoDB storage"""
    if isinstance(data, dict):
        for key, value in data.items():
            if isinstance(value, datetime):
                data[key] = value.isoformat()
    return data

def parse_from_mongo(item):
    """Helper function to parse data from MongoDB"""
    if isinstance(item.get('created_at'), str):
        item['created_at'] = datetime.fromisoformat(item['created_at'])
    if isinstance(item.get('due_date'), str):
        item['due_date'] = datetime.fromisoformat(item['due_date'])
    if isinstance(item.get('timestamp'), str):
        item['timestamp'] = datetime.fromisoformat(item['timestamp'])
    return item

# Routes
@api_router.get("/")
async def root():
    return {"message": "Selamat datang di Aplikasi Siswa!"}

@api_router.post("/students", response_model=Student)
async def create_student(student: StudentCreate):
    student_obj = Student(**student.dict())
    student_dict = prepare_for_mongo(student_obj.dict())
    await db.students.insert_one(student_dict)
    return student_obj

@api_router.get("/students/{student_id}", response_model=Student)
async def get_student(student_id: str):
    student = await db.students.find_one({"id": student_id})
    if not student:
        raise HTTPException(status_code=404, detail="Siswa tidak ditemukan")
    return Student(**parse_from_mongo(student))

@api_router.post("/tasks", response_model=Task)
async def create_task(task: TaskCreate):
    task_obj = Task(**task.dict())
    task_dict = prepare_for_mongo(task_obj.dict())
    await db.tasks.insert_one(task_dict)
    return task_obj

@api_router.get("/tasks/{student_id}", response_model=List[Task])
async def get_student_tasks(student_id: str):
    tasks = await db.tasks.find({"student_id": student_id}).to_list(1000)
    return [Task(**parse_from_mongo(task)) for task in tasks]

@api_router.put("/tasks/{task_id}/complete")
async def complete_task(task_id: str):
    result = await db.tasks.update_one(
        {"id": task_id}, 
        {"$set": {"completed": True}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Tugas tidak ditemukan")
    return {"message": "Tugas berhasil diselesaikan!"}

@api_router.delete("/tasks/{task_id}")
async def delete_task(task_id: str):
    result = await db.tasks.delete_one({"id": task_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Tugas tidak ditemukan")
    return {"message": "Tugas berhasil dihapus!"}

@api_router.post("/chat", response_model=ChatMessage)
async def chat_with_guru(chat_request: ChatRequest):
    try:
        # Initialize Pak Guru Virtual with Gemini
        chat = LlmChat(
            api_key=os.environ['EMERGENT_LLM_KEY'],
            session_id=f"student_{chat_request.student_id}",
            system_message="Kamu adalah Pak Guru Virtual yang ramah dan sabar. Tugasmu adalah membantu siswa SD kelas 5-6 memahami pelajaran dengan bahasa yang mudah dipahami. Selalu berikan penjelasan yang sederhana, gunakan contoh sehari-hari, dan dorong siswa untuk terus belajar. Jawab dalam bahasa Indonesia yang ramah dan mudah dipahami anak-anak."
        ).with_model("gemini", "gemini-2.0-flash")
        
        user_message = UserMessage(text=chat_request.message)
        response = await chat.send_message(user_message)
        
        # Save chat history
        chat_obj = ChatMessage(
            student_id=chat_request.student_id,
            message=chat_request.message,
            response=response
        )
        chat_dict = prepare_for_mongo(chat_obj.dict())
        await db.chat_history.insert_one(chat_dict)
        
        return chat_obj
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Pak Guru sedang istirahat: {str(e)}")

@api_router.get("/chat/{student_id}", response_model=List[ChatMessage])
async def get_chat_history(student_id: str):
    chats = await db.chat_history.find({"student_id": student_id}).sort("timestamp", 1).to_list(50)
    return [ChatMessage(**parse_from_mongo(chat)) for chat in chats]

@api_router.get("/holidays")
async def get_indonesian_holidays():
    """Get Indonesian holidays from Google Calendar"""
    try:
        # This is a simplified approach - for full Google Calendar API, you'd need proper OAuth
        # For now, we'll return some Indonesian holidays manually
        holidays = [
            {"date": "2025-01-01", "summary": "Tahun Baru", "is_holiday": True},
            {"date": "2025-02-12", "summary": "Imlek", "is_holiday": True},
            {"date": "2025-03-14", "summary": "Isra Mi'raj", "is_holiday": True},
            {"date": "2025-03-29", "summary": "Wafat Isa Al-Masih", "is_holiday": True},
            {"date": "2025-03-31", "summary": "Hari Raya Nyepi", "is_holiday": True},
            {"date": "2025-04-18", "summary": "Jumat Agung", "is_holiday": True},
            {"date": "2025-05-01", "summary": "Hari Buruh", "is_holiday": True},
            {"date": "2025-05-12", "summary": "Hari Raya Waisak", "is_holiday": True},
            {"date": "2025-05-29", "summary": "Kenaikan Isa Al-Masih", "is_holiday": True},
            {"date": "2025-06-01", "summary": "Hari Lahir Pancasila", "is_holiday": True},
            {"date": "2025-08-17", "summary": "Hari Kemerdekaan RI", "is_holiday": True}
        ]
        return holidays
    except Exception as e:
        return {"error": f"Gagal mengambil data hari libur: {str(e)}"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()