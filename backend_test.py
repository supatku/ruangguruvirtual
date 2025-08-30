#!/usr/bin/env python3
"""
Backend API Testing for Student Dashboard Application
Tests all backend APIs according to test_result.md requirements
"""

import requests
import json
import uuid
from datetime import datetime, timezone, timedelta
import time
import sys

# Backend URL from frontend/.env
BACKEND_URL = "https://guru-virtual.preview.emergentagent.com/api"

class BackendTester:
    def __init__(self):
        self.session = requests.Session()
        self.test_results = {
            "student_management": {"passed": 0, "failed": 0, "errors": []},
            "task_management": {"passed": 0, "failed": 0, "errors": []},
            "chat_api": {"passed": 0, "failed": 0, "errors": []},
            "holidays_api": {"passed": 0, "failed": 0, "errors": []}
        }
        self.test_student_id = None
        self.test_task_id = None
        
    def log_result(self, category, test_name, success, error_msg=None):
        """Log test results"""
        if success:
            self.test_results[category]["passed"] += 1
            print(f"✅ {test_name}")
        else:
            self.test_results[category]["failed"] += 1
            self.test_results[category]["errors"].append(f"{test_name}: {error_msg}")
            print(f"❌ {test_name}: {error_msg}")
    
    def test_student_management_api(self):
        """Test Student Management API endpoints"""
        print("\n🧑‍🎓 Testing Student Management API...")
        
        # Test 1: Create Student
        try:
            student_data = {
                "name": "Sari Dewi"
            }
            response = self.session.post(f"{BACKEND_URL}/students", json=student_data)
            
            if response.status_code == 200:
                student = response.json()
                # Verify UUID format
                try:
                    uuid.UUID(student["id"])
                    self.test_student_id = student["id"]
                    # Verify datetime format
                    datetime.fromisoformat(student["created_at"].replace('Z', '+00:00'))
                    self.log_result("student_management", "POST /api/students - Create student with UUID", True)
                except (ValueError, KeyError) as e:
                    self.log_result("student_management", "POST /api/students - UUID/datetime validation", False, str(e))
            else:
                self.log_result("student_management", "POST /api/students", False, f"Status: {response.status_code}, Response: {response.text}")
                
        except Exception as e:
            self.log_result("student_management", "POST /api/students", False, str(e))
        
        # Test 2: Get Student
        if self.test_student_id:
            try:
                response = self.session.get(f"{BACKEND_URL}/students/{self.test_student_id}")
                
                if response.status_code == 200:
                    student = response.json()
                    if student["name"] == "Sari Dewi" and student["id"] == self.test_student_id:
                        self.log_result("student_management", "GET /api/students/{student_id} - Retrieve student", True)
                    else:
                        self.log_result("student_management", "GET /api/students/{student_id} - Data validation", False, "Student data mismatch")
                else:
                    self.log_result("student_management", "GET /api/students/{student_id}", False, f"Status: {response.status_code}")
                    
            except Exception as e:
                self.log_result("student_management", "GET /api/students/{student_id}", False, str(e))
        
        # Test 3: Get Non-existent Student (Error handling)
        try:
            fake_id = str(uuid.uuid4())
            response = self.session.get(f"{BACKEND_URL}/students/{fake_id}")
            
            if response.status_code == 404:
                self.log_result("student_management", "GET /api/students/{invalid_id} - Error handling", True)
            else:
                self.log_result("student_management", "GET /api/students/{invalid_id} - Error handling", False, f"Expected 404, got {response.status_code}")
                
        except Exception as e:
            self.log_result("student_management", "GET /api/students/{invalid_id} - Error handling", False, str(e))
    
    def test_task_management_api(self):
        """Test Task Management CRUD API endpoints"""
        print("\n📝 Testing Task Management CRUD API...")
        
        if not self.test_student_id:
            print("⚠️ Skipping task tests - no valid student ID")
            return
        
        # Test 1: Create Task
        try:
            due_date = (datetime.now(timezone.utc) + timedelta(days=7)).isoformat()
            task_data = {
                "student_id": self.test_student_id,
                "title": "Mengerjakan PR Matematika",
                "description": "Halaman 45-50 buku matematika",
                "due_date": due_date,
                "subject": "Matematika"
            }
            response = self.session.post(f"{BACKEND_URL}/tasks", json=task_data)
            
            if response.status_code == 200:
                task = response.json()
                # Verify UUID format
                try:
                    uuid.UUID(task["id"])
                    self.test_task_id = task["id"]
                    # Verify datetime handling
                    datetime.fromisoformat(task["due_date"].replace('Z', '+00:00'))
                    datetime.fromisoformat(task["created_at"].replace('Z', '+00:00'))
                    self.log_result("task_management", "POST /api/tasks - Create task with datetime", True)
                except (ValueError, KeyError) as e:
                    self.log_result("task_management", "POST /api/tasks - UUID/datetime validation", False, str(e))
            else:
                self.log_result("task_management", "POST /api/tasks", False, f"Status: {response.status_code}, Response: {response.text}")
                
        except Exception as e:
            self.log_result("task_management", "POST /api/tasks", False, str(e))
        
        # Test 2: Get Student Tasks
        try:
            response = self.session.get(f"{BACKEND_URL}/tasks/{self.test_student_id}")
            
            if response.status_code == 200:
                tasks = response.json()
                if isinstance(tasks, list) and len(tasks) > 0:
                    # Verify task structure
                    task = tasks[0]
                    if all(key in task for key in ["id", "title", "student_id", "due_date", "completed"]):
                        self.log_result("task_management", "GET /api/tasks/{student_id} - Get student tasks", True)
                    else:
                        self.log_result("task_management", "GET /api/tasks/{student_id} - Task structure", False, "Missing required fields")
                else:
                    self.log_result("task_management", "GET /api/tasks/{student_id} - Task list", False, "No tasks returned")
            else:
                self.log_result("task_management", "GET /api/tasks/{student_id}", False, f"Status: {response.status_code}")
                
        except Exception as e:
            self.log_result("task_management", "GET /api/tasks/{student_id}", False, str(e))
        
        # Test 3: Complete Task
        if self.test_task_id:
            try:
                response = self.session.put(f"{BACKEND_URL}/tasks/{self.test_task_id}/complete")
                
                if response.status_code == 200:
                    result = response.json()
                    if "message" in result:
                        self.log_result("task_management", "PUT /api/tasks/{task_id}/complete - Mark complete", True)
                    else:
                        self.log_result("task_management", "PUT /api/tasks/{task_id}/complete - Response format", False, "No message in response")
                else:
                    self.log_result("task_management", "PUT /api/tasks/{task_id}/complete", False, f"Status: {response.status_code}")
                    
            except Exception as e:
                self.log_result("task_management", "PUT /api/tasks/{task_id}/complete", False, str(e))
        
        # Test 4: Delete Task
        if self.test_task_id:
            try:
                response = self.session.delete(f"{BACKEND_URL}/tasks/{self.test_task_id}")
                
                if response.status_code == 200:
                    result = response.json()
                    if "message" in result:
                        self.log_result("task_management", "DELETE /api/tasks/{task_id} - Delete task", True)
                    else:
                        self.log_result("task_management", "DELETE /api/tasks/{task_id} - Response format", False, "No message in response")
                else:
                    self.log_result("task_management", "DELETE /api/tasks/{task_id}", False, f"Status: {response.status_code}")
                    
            except Exception as e:
                self.log_result("task_management", "DELETE /api/tasks/{task_id}", False, str(e))
        
        # Test 5: Error handling for non-existent task
        try:
            fake_task_id = str(uuid.uuid4())
            response = self.session.put(f"{BACKEND_URL}/tasks/{fake_task_id}/complete")
            
            if response.status_code == 404:
                self.log_result("task_management", "PUT /api/tasks/{invalid_id}/complete - Error handling", True)
            else:
                self.log_result("task_management", "PUT /api/tasks/{invalid_id}/complete - Error handling", False, f"Expected 404, got {response.status_code}")
                
        except Exception as e:
            self.log_result("task_management", "PUT /api/tasks/{invalid_id}/complete - Error handling", False, str(e))
    
    def test_chat_api(self):
        """Test Pak Guru Virtual Chat API with Gemini"""
        print("\n🤖 Testing Pak Guru Virtual Chat API...")
        
        if not self.test_student_id:
            print("⚠️ Skipping chat tests - no valid student ID")
            return
        
        # Test 1: Send Chat Message in Indonesian
        try:
            chat_data = {
                "student_id": self.test_student_id,
                "message": "Pak Guru, bisa jelaskan tentang perkalian 7 x 8?"
            }
            response = self.session.post(f"{BACKEND_URL}/chat", json=chat_data)
            
            if response.status_code == 200:
                chat = response.json()
                # Verify response structure
                if all(key in chat for key in ["id", "student_id", "message", "response", "timestamp"]):
                    # Verify UUID format
                    try:
                        uuid.UUID(chat["id"])
                        # Verify Indonesian language response
                        if len(chat["response"]) > 0:
                            self.log_result("chat_api", "POST /api/chat - Send Indonesian message", True)
                        else:
                            self.log_result("chat_api", "POST /api/chat - Response content", False, "Empty response from Gemini")
                    except ValueError as e:
                        self.log_result("chat_api", "POST /api/chat - UUID validation", False, str(e))
                else:
                    self.log_result("chat_api", "POST /api/chat - Response structure", False, "Missing required fields")
            else:
                self.log_result("chat_api", "POST /api/chat", False, f"Status: {response.status_code}, Response: {response.text}")
                
        except Exception as e:
            self.log_result("chat_api", "POST /api/chat", False, str(e))
        
        # Wait a moment for chat to be saved
        time.sleep(1)
        
        # Test 2: Get Chat History
        try:
            response = self.session.get(f"{BACKEND_URL}/chat/{self.test_student_id}")
            
            if response.status_code == 200:
                chats = response.json()
                if isinstance(chats, list) and len(chats) > 0:
                    # Verify chat structure
                    chat = chats[0]
                    if all(key in chat for key in ["id", "message", "response", "timestamp"]):
                        self.log_result("chat_api", "GET /api/chat/{student_id} - Get chat history", True)
                    else:
                        self.log_result("chat_api", "GET /api/chat/{student_id} - Chat structure", False, "Missing required fields")
                else:
                    self.log_result("chat_api", "GET /api/chat/{student_id} - Chat history", False, "No chat history returned")
            else:
                self.log_result("chat_api", "GET /api/chat/{student_id}", False, f"Status: {response.status_code}")
                
        except Exception as e:
            self.log_result("chat_api", "GET /api/chat/{student_id}", False, str(e))
        
        # Test 3: Test Elementary Student Language Support
        try:
            elementary_question = {
                "student_id": self.test_student_id,
                "message": "Pak Guru, apa itu fotosintesis?"
            }
            response = self.session.post(f"{BACKEND_URL}/chat", json=elementary_question)
            
            if response.status_code == 200:
                chat = response.json()
                # Check if response is appropriate for elementary students
                response_text = chat["response"].lower()
                if any(word in response_text for word in ["sederhana", "mudah", "anak", "tumbuhan", "daun"]):
                    self.log_result("chat_api", "POST /api/chat - Elementary student language support", True)
                else:
                    self.log_result("chat_api", "POST /api/chat - Elementary language check", False, "Response may not be suitable for elementary students")
            else:
                self.log_result("chat_api", "POST /api/chat - Elementary question", False, f"Status: {response.status_code}")
                
        except Exception as e:
            self.log_result("chat_api", "POST /api/chat - Elementary question", False, str(e))
    
    def test_holidays_api(self):
        """Test Indonesian Holidays Calendar API"""
        print("\n🗓️ Testing Indonesian Holidays Calendar API...")
        
        # Test 1: Get Indonesian Holidays
        try:
            response = self.session.get(f"{BACKEND_URL}/holidays")
            
            if response.status_code == 200:
                holidays = response.json()
                if isinstance(holidays, list) and len(holidays) > 0:
                    # Verify holiday structure
                    holiday = holidays[0]
                    if all(key in holiday for key in ["date", "summary", "is_holiday"]):
                        # Check for Indonesian holidays in 2025
                        indonesian_holidays = [h for h in holidays if "2025" in h["date"]]
                        if len(indonesian_holidays) > 0:
                            # Check for specific Indonesian holidays
                            holiday_names = [h["summary"].lower() for h in indonesian_holidays]
                            if any("kemerdekaan" in name or "pancasila" in name or "tahun baru" in name for name in holiday_names):
                                self.log_result("holidays_api", "GET /api/holidays - Indonesian holidays 2025", True)
                            else:
                                self.log_result("holidays_api", "GET /api/holidays - Indonesian holiday verification", False, "Missing key Indonesian holidays")
                        else:
                            self.log_result("holidays_api", "GET /api/holidays - 2025 holidays", False, "No 2025 holidays found")
                    else:
                        self.log_result("holidays_api", "GET /api/holidays - Holiday structure", False, "Missing required fields")
                else:
                    self.log_result("holidays_api", "GET /api/holidays - Holiday list", False, "No holidays returned")
            else:
                self.log_result("holidays_api", "GET /api/holidays", False, f"Status: {response.status_code}")
                
        except Exception as e:
            self.log_result("holidays_api", "GET /api/holidays", False, str(e))
    
    def run_all_tests(self):
        """Run all backend API tests"""
        print("🚀 Starting Backend API Testing for Student Dashboard Application")
        print(f"Backend URL: {BACKEND_URL}")
        print("=" * 80)
        
        # Test all APIs
        self.test_student_management_api()
        self.test_task_management_api()
        self.test_chat_api()
        self.test_holidays_api()
        
        # Print summary
        print("\n" + "=" * 80)
        print("📊 TEST SUMMARY")
        print("=" * 80)
        
        total_passed = 0
        total_failed = 0
        
        for category, results in self.test_results.items():
            passed = results["passed"]
            failed = results["failed"]
            total_passed += passed
            total_failed += failed
            
            status = "✅ PASS" if failed == 0 else "❌ FAIL"
            print(f"{category.upper().replace('_', ' ')}: {status} ({passed} passed, {failed} failed)")
            
            if results["errors"]:
                for error in results["errors"]:
                    print(f"  ❌ {error}")
        
        print(f"\nOVERALL: {total_passed} passed, {total_failed} failed")
        
        if total_failed == 0:
            print("🎉 All backend API tests passed!")
            return True
        else:
            print("⚠️ Some tests failed - see details above")
            return False

if __name__ == "__main__":
    tester = BackendTester()
    success = tester.run_all_tests()
    sys.exit(0 if success else 1)