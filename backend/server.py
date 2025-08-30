from fastapi import FastAPI, APIRouter, HTTPException, Depends, File, UploadFile, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import requests
import asyncio
from emergentintegrations.llm.chat import LlmChat, UserMessage
from supabase import create_client, Client
from apscheduler.schedulers.asyncio import AsyncIOScheduler
import json

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection (keeping for backward compatibility)
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Supabase connection
supabase_url = os.environ.get('SUPABASE_URL')
supabase_key = os.environ.get('SUPABASE_ANON_KEY')
supabase: Client = create_client(supabase_url, supabase_key)

# Initialize scheduler
scheduler = AsyncIOScheduler()

# Create the main app without a prefix
app = FastAPI(title="Enhanced Student Dashboard API", version="2.0.0")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Security
security = HTTPBearer(auto_error=False)

# Enhanced Models
class Student(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    email: Optional[str] = None
    grade: Optional[str] = "5"  # Default to grade 5
    study_streak: int = 0
    total_points: int = 0
    avatar_url: Optional[str] = None
    study_preferences: Dict[str, Any] = {}
    parent_email: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Task(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    student_id: str
    title: str
    description: Optional[str] = ""
    due_date: datetime
    completed: bool = False
    subject: Optional[str] = ""
    priority: str = "medium"  # low, medium, high
    estimated_duration: Optional[int] = 30  # in minutes
    points_reward: int = 10
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class StudyReminder(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    student_id: str
    title: str
    time: str  # HH:MM format
    days: List[str]  # ["monday", "tuesday", etc.]
    subject: Optional[str] = ""
    active: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class StudySession(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    student_id: str
    subject: str
    duration: int  # in minutes
    completed_tasks: int = 0
    notes: Optional[str] = ""
    quality_score: int = 5  # 1-10 scale
    session_date: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Achievement(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    student_id: str
    title: str
    description: str
    icon: str
    points_earned: int
    achieved_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class StudyMaterial(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    description: str
    subject: str
    grade: str
    content_type: str  # "pdf", "video", "quiz", "ai_generated"
    file_path: Optional[str] = None
    file_url: Optional[str] = None
    generated_by_ai: bool = False
    created_by: str  # teacher_id or "ai_system"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Progress(BaseModel):
    student_id: str
    subject: str
    completed_lessons: int = 0
    total_lessons: int = 0
    mastery_level: float = 0.0  # 0.0 to 1.0
    last_updated: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Request Models
class StudentCreate(BaseModel):
    name: str
    email: Optional[str] = None
    grade: Optional[str] = "5"
    parent_email: Optional[str] = None

class TaskCreate(BaseModel):
    student_id: str
    title: str
    description: Optional[str] = ""
    due_date: datetime
    subject: Optional[str] = ""
    priority: str = "medium"
    estimated_duration: Optional[int] = 30

class ReminderCreate(BaseModel):
    student_id: str
    title: str
    time: str
    days: List[str]
    subject: Optional[str] = ""

class StudySessionCreate(BaseModel):
    student_id: str
    subject: str
    duration: int
    completed_tasks: int = 0
    notes: Optional[str] = ""
    quality_score: int = 5

class ChatRequest(BaseModel):
    student_id: str
    message: str

class MaterialRequest(BaseModel):
    subject: str
    grade: str
    topic: str
    material_type: str = "explanation"  # explanation, quiz, exercise

# Helper functions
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
    if isinstance(item.get('session_date'), str):
        item['session_date'] = datetime.fromisoformat(item['session_date'])
    if isinstance(item.get('achieved_at'), str):
        item['achieved_at'] = datetime.fromisoformat(item['achieved_at'])
    if isinstance(item.get('last_updated'), str):
        item['last_updated'] = datetime.fromisoformat(item['last_updated'])
    return item

async def calculate_study_streak(student_id: str) -> int:
    """Calculate current study streak for student"""
    today = datetime.now(timezone.utc).date()
    streak = 0
    current_date = today
    
    while True:
        sessions = await db.study_sessions.find({
            "student_id": student_id,
            "session_date": {
                "$gte": datetime.combine(current_date, datetime.min.time()),
                "$lt": datetime.combine(current_date + timedelta(days=1), datetime.min.time())
            }
        }).to_list(None)
        
        if sessions:
            streak += 1
            current_date -= timedelta(days=1)
        else:
            break
            
        if streak > 365:  # Safety limit
            break
    
    return streak

async def award_points(student_id: str, points: int, reason: str):
    """Award points to student and check for achievements"""
    # Update student points
    await db.students.update_one(
        {"id": student_id},
        {"$inc": {"total_points": points}}
    )
    
    # Check for achievements
    student = await db.students.find_one({"id": student_id})
    if student:
        total_points = student.get("total_points", 0)
        
        # Achievement thresholds
        achievements_to_check = [
            (100, "First Century", "Earned your first 100 points!", "🎯"),
            (500, "Point Master", "Reached 500 points!", "⭐"),
            (1000, "Study Champion", "Achieved 1000 points!", "🏆"),
            (2500, "Learning Legend", "Incredible! 2500 points!", "👑")
        ]
        
        for threshold, title, description, icon in achievements_to_check:
            if total_points >= threshold:
                # Check if achievement already exists
                existing = await db.achievements.find_one({
                    "student_id": student_id,
                    "title": title
                })
                
                if not existing:
                    achievement = Achievement(
                        student_id=student_id,
                        title=title,
                        description=description,
                        icon=icon,
                        points_earned=threshold
                    )
                    await db.achievements.insert_one(prepare_for_mongo(achievement.dict()))

# Routes
@api_router.get("/")
async def root():
    return {"message": "Enhanced Student Dashboard API v2.0", "features": ["AI Study Materials", "Progress Tracking", "Reminders", "Achievements"]}

# Enhanced Student Management
@api_router.post("/students", response_model=Student)
async def create_student(student: StudentCreate):
    student_obj = Student(**student.dict())
    student_dict = prepare_for_mongo(student_obj.dict())
    await db.students.insert_one(student_dict)
    
    # Award welcome points
    await award_points(student_obj.id, 50, "Welcome bonus")
    
    return student_obj

@api_router.get("/students/{student_id}", response_model=Student)
async def get_student(student_id: str):
    student = await db.students.find_one({"id": student_id})
    if not student:
        raise HTTPException(status_code=404, detail="Siswa tidak ditemukan")
    
    # Update study streak
    streak = await calculate_study_streak(student_id)
    await db.students.update_one(
        {"id": student_id},
        {"$set": {"study_streak": streak}}
    )
    student["study_streak"] = streak
    
    return Student(**parse_from_mongo(student))

@api_router.get("/students/{student_id}/dashboard")
async def get_student_dashboard(student_id: str):
    """Get comprehensive dashboard data"""
    student = await db.students.find_one({"id": student_id})
    if not student:
        raise HTTPException(status_code=404, detail="Siswa tidak ditemukan")
    
    # Get tasks
    tasks = await db.tasks.find({"student_id": student_id}).to_list(100)
    pending_tasks = [task for task in tasks if not task.get("completed", False)]
    completed_tasks = [task for task in tasks if task.get("completed", False)]
    
    # Get recent achievements
    achievements = await db.achievements.find({"student_id": student_id}).sort("achieved_at", -1).limit(5).to_list(5)
    
    # Get study sessions (last 7 days)
    week_ago = datetime.now(timezone.utc) - timedelta(days=7)
    study_sessions = await db.study_sessions.find({
        "student_id": student_id,
        "session_date": {"$gte": week_ago}
    }).to_list(50)
    
    # Calculate progress
    total_study_time = sum(session.get("duration", 0) for session in study_sessions)
    
    # Get reminders
    reminders = await db.study_reminders.find({
        "student_id": student_id,
        "active": True
    }).to_list(10)
    
    return {
        "student": parse_from_mongo(student),
        "tasks": {
            "pending": len(pending_tasks),
            "completed": len(completed_tasks),
            "overdue": len([t for t in pending_tasks if datetime.fromisoformat(t["due_date"]) < datetime.now(timezone.utc)])
        },
        "achievements": [parse_from_mongo(achievement) for achievement in achievements],
        "study_stats": {
            "total_time_this_week": total_study_time,
            "sessions_this_week": len(study_sessions),
            "streak": student.get("study_streak", 0)
        },
        "active_reminders": len(reminders)
    }

# Enhanced Task Management
@api_router.post("/tasks", response_model=Task)
async def create_task(task: TaskCreate):
    task_obj = Task(**task.dict())
    task_dict = prepare_for_mongo(task_obj.dict())
    await db.tasks.insert_one(task_dict)
    
    # Award points for creating task
    await award_points(task.student_id, 5, "Task created")
    
    return task_obj

@api_router.put("/tasks/{task_id}/complete")
async def complete_task(task_id: str):
    task = await db.tasks.find_one({"id": task_id})
    if not task:
        raise HTTPException(status_code=404, detail="Tugas tidak ditemukan")
    
    result = await db.tasks.update_one(
        {"id": task_id}, 
        {"$set": {"completed": True}}
    )
    
    if result.modified_count > 0:
        # Award points for completing task
        points = task.get("points_reward", 10)
        await award_points(task["student_id"], points, f"Completed task: {task['title']}")
    
    return {"message": "Tugas berhasil diselesaikan!", "points_earned": task.get("points_reward", 10)}

# Study Reminders
@api_router.post("/reminders", response_model=StudyReminder)
async def create_reminder(reminder: ReminderCreate):
    reminder_obj = StudyReminder(**reminder.dict())
    reminder_dict = prepare_for_mongo(reminder_obj.dict())
    await db.study_reminders.insert_one(reminder_dict)
    return reminder_obj

@api_router.get("/reminders/{student_id}", response_model=List[StudyReminder])
async def get_student_reminders(student_id: str):
    reminders = await db.study_reminders.find({"student_id": student_id}).to_list(50)
    return [StudyReminder(**parse_from_mongo(reminder)) for reminder in reminders]

@api_router.delete("/reminders/{reminder_id}")
async def delete_reminder(reminder_id: str):
    result = await db.study_reminders.delete_one({"id": reminder_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Reminder tidak ditemukan")
    return {"message": "Reminder berhasil dihapus"}

# Study Sessions
@api_router.post("/study-sessions", response_model=StudySession)
async def create_study_session(session: StudySessionCreate):
    session_obj = StudySession(**session.dict())
    session_dict = prepare_for_mongo(session_obj.dict())
    await db.study_sessions.insert_one(session_dict)
    
    # Award points for study session
    points = max(session.duration // 10, 5)  # 1 point per 10 minutes, minimum 5
    await award_points(session.student_id, points, f"Study session: {session.subject}")
    
    return session_obj

@api_router.get("/study-sessions/{student_id}")
async def get_study_sessions(student_id: str, days: int = 30):
    """Get study sessions for the last N days"""
    start_date = datetime.now(timezone.utc) - timedelta(days=days)
    sessions = await db.study_sessions.find({
        "student_id": student_id,
        "session_date": {"$gte": start_date}
    }).sort("session_date", -1).to_list(100)
    
    return [parse_from_mongo(session) for session in sessions]

# Achievements
@api_router.get("/achievements/{student_id}", response_model=List[Achievement])
async def get_student_achievements(student_id: str):
    achievements = await db.achievements.find({"student_id": student_id}).sort("achieved_at", -1).to_list(50)
    return [Achievement(**parse_from_mongo(achievement)) for achievement in achievements]

# AI-Generated Study Materials
@api_router.post("/materials/generate", response_model=StudyMaterial)
async def generate_study_material(request: MaterialRequest):
    """Generate AI study materials using Gemini"""
    try:
        chat = LlmChat(
            api_key=os.environ['EMERGENT_LLM_KEY'],
            session_id=f"material_generation_{uuid.uuid4()}",
            system_message=f"""Kamu adalah guru SD yang ahli dalam membuat materi pembelajaran untuk kelas {request.grade}. 
            Buatlah materi pembelajaran yang menarik, mudah dipahami, dan sesuai dengan kurikulum Indonesia.
            Gunakan bahasa yang sederhana dan contoh yang mudah dipahami anak-anak."""
        ).with_model("gemini", "gemini-2.0-flash")
        
        if request.material_type == "explanation":
            prompt = f"Buatlah penjelasan tentang '{request.topic}' untuk mata pelajaran {request.subject} kelas {request.grade}. Jelaskan dengan bahasa sederhana, gunakan contoh sehari-hari, dan buat menarik untuk anak-anak."
        elif request.material_type == "quiz":
            prompt = f"Buatlah 5 soal kuis tentang '{request.topic}' untuk mata pelajaran {request.subject} kelas {request.grade}. Sertakan pilihan ganda dan jawabannya."
        else:  # exercise
            prompt = f"Buatlah 3 latihan soal tentang '{request.topic}' untuk mata pelajaran {request.subject} kelas {request.grade}. Berikan langkah-langkah penyelesaiannya."
        
        user_message = UserMessage(text=prompt)
        ai_content = await chat.send_message(user_message)
        
        # Create material record
        material = StudyMaterial(
            title=f"{request.topic} - {request.subject}",
            description=f"Materi {request.material_type} untuk kelas {request.grade}",
            subject=request.subject,
            grade=request.grade,
            content_type="ai_generated",
            generated_by_ai=True,
            created_by="ai_system"
        )
        
        material_dict = prepare_for_mongo(material.dict())
        material_dict["ai_content"] = ai_content
        
        await db.study_materials.insert_one(material_dict)
        
        return material
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal generate materi: {str(e)}")

@api_router.get("/materials")
async def get_study_materials(subject: str = None, grade: str = None, limit: int = 20):
    """Get study materials with optional filtering"""
    query = {}
    if subject:
        query["subject"] = subject
    if grade:
        query["grade"] = grade
    
    materials = await db.study_materials.find(query).sort("created_at", -1).limit(limit).to_list(limit)
    return [parse_from_mongo(material) for material in materials]

@api_router.get("/materials/{material_id}")
async def get_material_content(material_id: str):
    """Get full material content including AI generated content"""
    material = await db.study_materials.find_one({"id": material_id})
    if not material:
        raise HTTPException(status_code=404, detail="Materi tidak ditemukan")
    
    return parse_from_mongo(material)

# Enhanced Chat with Context
@api_router.post("/chat")
async def chat_with_guru(chat_request: ChatRequest):
    try:
        # Get student info for personalization
        student = await db.students.find_one({"id": chat_request.student_id})
        student_name = student.get("name", "Siswa") if student else "Siswa"
        grade = student.get("grade", "5") if student else "5"
        
        # Get recent chat history for context
        recent_chats = await db.chat_history.find({
            "student_id": chat_request.student_id
        }).sort("timestamp", -1).limit(3).to_list(3)
        
        context = ""
        if recent_chats:
            context = "\n".join([f"Siswa: {chat['message']}\nGuru: {chat['response']}" for chat in reversed(recent_chats)])
            context = f"Percakapan sebelumnya:\n{context}\n\n"
        
        chat = LlmChat(
            api_key=os.environ['EMERGENT_LLM_KEY'],
            session_id=f"student_{chat_request.student_id}",
            system_message=f"""Kamu adalah Pak Guru Virtual yang ramah dan sabar untuk {student_name} kelas {grade} SD. 
            Tugasmu membantu siswa memahami pelajaran dengan bahasa sederhana dan contoh sehari-hari.
            Selalu berikan pujian, motivasi, dan dorong siswa untuk terus belajar.
            Jika siswa bertanya di luar pelajaran sekolah, arahkan kembali ke topik belajar dengan lembut.
            
            {context}Sekarang jawab pertanyaan siswa dengan ramah dan mudah dipahami."""
        ).with_model("gemini", "gemini-2.0-flash")
        
        user_message = UserMessage(text=chat_request.message)
        response = await chat.send_message(user_message)
        
        # Save chat history
        chat_obj = {
            "id": str(uuid.uuid4()),
            "student_id": chat_request.student_id,
            "message": chat_request.message,
            "response": response,
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
        await db.chat_history.insert_one(chat_obj)
        
        # Award points for asking questions
        await award_points(chat_request.student_id, 2, "Asked Pak Guru a question")
        
        return {"message": chat_request.message, "response": response, "points_earned": 2}
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Pak Guru sedang istirahat: {str(e)}")

# Progress Tracking
@api_router.get("/progress/{student_id}")
async def get_student_progress(student_id: str):
    """Get detailed progress analytics"""
    # Get all tasks
    all_tasks = await db.tasks.find({"student_id": student_id}).to_list(None)
    completed_tasks = [t for t in all_tasks if t.get("completed", False)]
    
    # Group by subject
    subject_progress = {}
    for task in all_tasks:
        subject = task.get("subject", "Other")
        if subject not in subject_progress:
            subject_progress[subject] = {"total": 0, "completed": 0}
        subject_progress[subject]["total"] += 1
        if task.get("completed", False):
            subject_progress[subject]["completed"] += 1
    
    # Calculate completion rates
    for subject in subject_progress:
        total = subject_progress[subject]["total"]
        completed = subject_progress[subject]["completed"]
        subject_progress[subject]["completion_rate"] = completed / total if total > 0 else 0
    
    # Get study time by subject (last 30 days)
    thirty_days_ago = datetime.now(timezone.utc) - timedelta(days=30)
    study_sessions = await db.study_sessions.find({
        "student_id": student_id,
        "session_date": {"$gte": thirty_days_ago}
    }).to_list(None)
    
    study_time_by_subject = {}
    for session in study_sessions:
        subject = session.get("subject", "Other")
        if subject not in study_time_by_subject:
            study_time_by_subject[subject] = 0
        study_time_by_subject[subject] += session.get("duration", 0)
    
    # Get achievements count
    achievements_count = await db.achievements.count_documents({"student_id": student_id})
    
    return {
        "task_progress": subject_progress,
        "study_time_by_subject": study_time_by_subject,
        "total_achievements": achievements_count,
        "total_tasks_completed": len(completed_tasks),
        "total_tasks": len(all_tasks),
        "overall_completion_rate": len(completed_tasks) / len(all_tasks) if all_tasks else 0
    }

# Notification System
@api_router.post("/notifications/send")
async def send_notification(student_id: str, title: str, message: str, type: str = "info"):
    """Send notification to student (for future web push implementation)"""
    notification = {
        "id": str(uuid.uuid4()),
        "student_id": student_id,
        "title": title,
        "message": message,
        "type": type,  # info, reminder, achievement, urgent
        "read": False,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.notifications.insert_one(notification)
    return {"message": "Notification sent", "notification": notification}

@api_router.get("/notifications/{student_id}")
async def get_notifications(student_id: str, unread_only: bool = False):
    """Get student notifications"""
    query = {"student_id": student_id}
    if unread_only:
        query["read"] = False
    
    notifications = await db.notifications.find(query).sort("created_at", -1).limit(50).to_list(50)
    return [parse_from_mongo(notification) for notification in notifications]

@api_router.put("/notifications/{notification_id}/read")
async def mark_notification_read(notification_id: str):
    """Mark notification as read"""
    result = await db.notifications.update_one(
        {"id": notification_id},
        {"$set": {"read": True}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Notification tidak ditemukan")
    return {"message": "Notification marked as read"}

# Legacy endpoints (keeping for compatibility)
@api_router.get("/tasks/{student_id}", response_model=List[Task])
async def get_student_tasks(student_id: str):
    tasks = await db.tasks.find({"student_id": student_id}).to_list(1000)
    return [Task(**parse_from_mongo(task)) for task in tasks]

@api_router.delete("/tasks/{task_id}")
async def delete_task(task_id: str):
    result = await db.tasks.delete_one({"id": task_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Tugas tidak ditemukan")
    return {"message": "Tugas berhasil dihapus!"}

@api_router.get("/chat/{student_id}")
async def get_chat_history(student_id: str):
    chats = await db.chat_history.find({"student_id": student_id}).sort("timestamp", 1).to_list(50)
    return [parse_from_mongo(chat) for chat in chats]

@api_router.get("/holidays")
async def get_indonesian_holidays():
    """Get Indonesian holidays"""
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

# Scheduler for daily reminders
async def send_daily_reminders():
    """Send daily study reminders to students"""
    current_time = datetime.now().strftime("%H:%M")
    current_day = datetime.now().strftime("%A").lower()
    
    # Find active reminders for current time and day
    reminders = await db.study_reminders.find({
        "active": True,
        "time": current_time,
        "days": current_day
    }).to_list(None)
    
    for reminder in reminders:
        await send_notification(
            reminder["student_id"],
            f"🔔 Waktunya {reminder['title']}!",
            f"Jangan lupa belajar {reminder.get('subject', 'sekarang')}. Semangat!",
            "reminder"
        )

# Start scheduler
@app.on_event("startup")
async def startup_event():
    scheduler.add_job(send_daily_reminders, "cron", minute="*")  # Check every minute
    scheduler.start()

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
    scheduler.shutdown()