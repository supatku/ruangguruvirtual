import React, { useState, useEffect } from 'react';
import './App.css';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

function App() {
  const [currentView, setCurrentView] = useState('welcome');
  const [studentId, setStudentId] = useState(localStorage.getItem('studentId'));
  const [studentName, setStudentName] = useState(localStorage.getItem('studentName') || '');
  const [dashboardData, setDashboardData] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [chatHistory, setChatHistory] = useState([]);
  const [chatMessage, setChatMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [studyMaterials, setStudyMaterials] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [progress, setProgress] = useState(null);
  const [studySessions, setStudySessions] = useState([]);

  // Enhanced data loading
  useEffect(() => {
    if (studentId) {
      loadDashboardData();
      loadTasks();
      loadChatHistory();
      loadNotifications();
      loadStudyMaterials();
      loadReminders();
      loadAchievements();
      loadProgress();
      loadStudySessions();
    }
  }, [studentId]);

  // Notification permission request
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  const loadDashboardData = async () => {
    try {
      const response = await axios.get(`${API}/students/${studentId}/dashboard`);
      setDashboardData(response.data);
    } catch (error) {
      console.error('Error loading dashboard:', error);
    }
  };

  const loadTasks = async () => {
    try {
      const response = await axios.get(`${API}/tasks/${studentId}`);
      setTasks(response.data);
    } catch (error) {
      console.error('Error loading tasks:', error);
    }
  };

  const loadChatHistory = async () => {
    try {
      const response = await axios.get(`${API}/chat/${studentId}`);
      setChatHistory(response.data);
    } catch (error) {
      console.error('Error loading chat history:', error);
    }
  };

  const loadNotifications = async () => {
    try {
      const response = await axios.get(`${API}/notifications/${studentId}`);
      setNotifications(response.data);
    } catch (error) {
      console.error('Error loading notifications:', error);
    }
  };

  const loadStudyMaterials = async () => {
    try {
      const response = await axios.get(`${API}/materials?grade=5&limit=10`);
      setStudyMaterials(response.data);
    } catch (error) {
      console.error('Error loading study materials:', error);
    }
  };

  const loadReminders = async () => {
    try {
      const response = await axios.get(`${API}/reminders/${studentId}`);
      setReminders(response.data);
    } catch (error) {
      console.error('Error loading reminders:', error);
    }
  };

  const loadAchievements = async () => {
    try {
      const response = await axios.get(`${API}/achievements/${studentId}`);
      setAchievements(response.data);
    } catch (error) {
      console.error('Error loading achievements:', error);
    }
  };

  const loadProgress = async () => {
    try {
      const response = await axios.get(`${API}/progress/${studentId}`);
      setProgress(response.data);
    } catch (error) {
      console.error('Error loading progress:', error);
    }
  };

  const loadStudySessions = async () => {
    try {
      const response = await axios.get(`${API}/study-sessions/${studentId}?days=7`);
      setStudySessions(response.data);
    } catch (error) {
      console.error('Error loading study sessions:', error);
    }
  };

  const handleNameSubmit = async (name) => {
    try {
      const response = await axios.post(`${API}/students`, { name, grade: "5" });
      const newStudentId = response.data.id;
      
      setStudentId(newStudentId);
      setStudentName(name);
      
      localStorage.setItem('studentId', newStudentId);
      localStorage.setItem('studentName', name);
      
      // Send welcome notification
      showNotification('Selamat Datang!', `Halo ${name}! Selamat datang di Dashboard Siswa yang keren! 🎉`);
      
      setCurrentView('dashboard');
    } catch (error) {
      console.error('Error creating student:', error);
    }
  };

  const showNotification = (title, body) => {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body, icon: '/favicon.ico' });
    }
  };

  const addTask = async (taskData) => {
    try {
      const response = await axios.post(`${API}/tasks`, {
        ...taskData,
        student_id: studentId
      });
      setTasks([...tasks, response.data]);
      showNotification('Tugas Baru!', `Tugas "${taskData.title}" berhasil ditambahkan! 📝`);
      loadDashboardData(); // Refresh dashboard
    } catch (error) {
      console.error('Error adding task:', error);
    }
  };

  const completeTask = async (taskId) => {
    try {
      const response = await axios.put(`${API}/tasks/${taskId}/complete`);
      loadTasks();
      loadDashboardData();
      
      if (response.data.points_earned) {
        showNotification('Tugas Selesai! 🎉', `Kamu mendapat ${response.data.points_earned} poin!`);
      }
    } catch (error) {
      console.error('Error completing task:', error);
    }
  };

  const deleteTask = async (taskId) => {
    try {
      await axios.delete(`${API}/tasks/${taskId}`);
      loadTasks();
      loadDashboardData();
    } catch (error) {
      console.error('Error deleting task:', error);
    }
  };

  const sendChatMessage = async () => {
    if (!chatMessage.trim()) return;
    
    setLoading(true);
    try {
      const response = await axios.post(`${API}/chat`, {
        student_id: studentId,
        message: chatMessage
      });
      setChatHistory([...chatHistory, response.data]);
      setChatMessage('');
      
      if (response.data.points_earned) {
        showNotification('Poin Bertanya! 🤖', `+${response.data.points_earned} poin karena bertanya ke Pak Guru!`);
      }
    } catch (error) {
      console.error('Error sending chat message:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateStudyMaterial = async (subject, topic, type = 'explanation') => {
    setLoading(true);
    try {
      const response = await axios.post(`${API}/materials/generate`, {
        subject,
        grade: "5",
        topic,
        material_type: type
      });
      
      showNotification('Materi Baru!', `Materi ${topic} sudah siap! 📚`);
      loadStudyMaterials();
      return response.data;
    } catch (error) {
      console.error('Error generating material:', error);
      alert('Gagal membuat materi. Coba lagi ya!');
    } finally {
      setLoading(false);
    }
  };

  const addReminder = async (reminderData) => {
    try {
      await axios.post(`${API}/reminders`, {
        ...reminderData,
        student_id: studentId
      });
      loadReminders();
      showNotification('Pengingat Baru!', `Pengingat "${reminderData.title}" berhasil ditambahkan! ⏰`);
    } catch (error) {
      console.error('Error adding reminder:', error);
    }
  };

  const addStudySession = async (sessionData) => {
    try {
      await axios.post(`${API}/study-sessions`, {
        ...sessionData,
        student_id: studentId
      });
      loadStudySessions();
      loadDashboardData();
      loadProgress();
      showNotification('Sesi Belajar Selesai!', `Bagus! Kamu belajar ${sessionData.subject} selama ${sessionData.duration} menit! 📖`);
    } catch (error) {
      console.error('Error adding study session:', error);
    }
  };

  const markNotificationRead = async (notificationId) => {
    try {
      await axios.put(`${API}/notifications/${notificationId}/read`);
      loadNotifications();
    } catch (error) {
      console.error('Error marking notification read:', error);
    }
  };

  const logout = () => {
    localStorage.removeItem('studentId');
    localStorage.removeItem('studentName');
    setStudentId(null);
    setStudentName('');
    setCurrentView('welcome');
    setDashboardData(null);
    setTasks([]);
    setChatHistory([]);
    setNotifications([]);
    setReminders([]);
    setAchievements([]);
    setProgress(null);
  };

  if (!studentId || currentView === 'welcome') {
    return <WelcomeScreen onNameSubmit={handleNameSubmit} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
      {/* Enhanced Header with Notifications */}
      <header className="bg-white shadow-lg border-b-4 border-blue-400">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-bold text-xl shadow-lg">
                🎓
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-800">Dashboard Siswa Premium</h1>
                <div className="flex items-center space-x-4 text-sm text-gray-600">
                  <span>Halo, {studentName}! 👋</span>
                  {dashboardData && (
                    <>
                      <span className="bg-yellow-100 text-yellow-800 px-2 py-1 rounded-full font-medium">
                        🔥 {dashboardData.study_stats.streak} hari berturut-turut
                      </span>
                      <span className="bg-green-100 text-green-800 px-2 py-1 rounded-full font-medium">
                        ⭐ {dashboardData.student.total_points || 0} poin
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              {/* Notification Bell */}
              <div className="relative">
                <button 
                  onClick={() => setCurrentView('notifications')}
                  className="relative p-2 text-gray-600 hover:bg-gray-100 rounded-full"
                >
                  🔔
                  {notifications.filter(n => !n.read).length > 0 && (
                    <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                      {notifications.filter(n => !n.read).length}
                    </span>
                  )}
                </button>
              </div>

              {/* Navigation */}
              <nav className="flex space-x-2">
                {[
                  { id: 'dashboard', label: 'Dashboard', icon: '🏠', color: 'blue' },
                  { id: 'tasks', label: 'Tugas', icon: '📝', color: 'green' },
                  { id: 'materials', label: 'Materi', icon: '📚', color: 'purple' },
                  { id: 'guru', label: 'Pak Guru', icon: '🤖', color: 'indigo' },
                  { id: 'progress', label: 'Progress', icon: '📊', color: 'pink' }
                ].map(nav => (
                  <button
                    key={nav.id}
                    onClick={() => setCurrentView(nav.id)}
                    className={`px-3 py-2 rounded-lg font-medium text-sm flex items-center space-x-1 ${
                      currentView === nav.id
                        ? `bg-${nav.color}-500 text-white shadow-md`
                        : 'text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    <span>{nav.icon}</span>
                    <span>{nav.label}</span>
                  </button>
                ))}
              </nav>

              <button
                onClick={logout}
                className="px-4 py-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 font-medium"
              >
                Keluar
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {currentView === 'dashboard' && (
          <EnhancedDashboard 
            dashboardData={dashboardData}
            setCurrentView={setCurrentView}
            addStudySession={addStudySession}
            achievements={achievements}
          />
        )}
        {currentView === 'tasks' && (
          <EnhancedTasksView 
            tasks={tasks} 
            addTask={addTask} 
            completeTask={completeTask} 
            deleteTask={deleteTask}
            addReminder={addReminder}
            reminders={reminders}
          />
        )}
        {currentView === 'materials' && (
          <StudyMaterialsView
            materials={studyMaterials}
            generateMaterial={generateStudyMaterial}
            loading={loading}
          />
        )}
        {currentView === 'guru' && (
          <EnhancedGuruView 
            chatHistory={chatHistory} 
            chatMessage={chatMessage} 
            setChatMessage={setChatMessage} 
            sendChatMessage={sendChatMessage} 
            loading={loading}
            generateMaterial={generateStudyMaterial}
          />
        )}
        {currentView === 'progress' && (
          <ProgressView
            progress={progress}
            studySessions={studySessions}
            achievements={achievements}
          />
        )}
        {currentView === 'notifications' && (
          <NotificationsView
            notifications={notifications}
            markAsRead={markNotificationRead}
          />
        )}
      </main>

      {/* Achievement Popup */}
      {achievements.length > 0 && (
        <AchievementPopup achievements={achievements.slice(0, 1)} />
      )}
    </div>
  );
}

// Welcome Screen (unchanged but enhanced)
const WelcomeScreen = ({ onNameSubmit }) => {
  const [name, setName] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (name.trim()) {
      onNameSubmit(name.trim());
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-400 via-purple-500 to-pink-400 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Animated Background Elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-10 left-10 w-20 h-20 bg-white opacity-20 rounded-full animate-bounce"></div>
        <div className="absolute top-32 right-16 w-16 h-16 bg-yellow-300 opacity-30 rounded-full animate-pulse"></div>
        <div className="absolute bottom-20 left-20 w-24 h-24 bg-pink-300 opacity-25 rounded-full animate-bounce"></div>
        <div className="absolute bottom-32 right-12 w-12 h-12 bg-green-300 opacity-30 rounded-full animate-pulse"></div>
      </div>

      <div className="bg-white rounded-3xl shadow-2xl p-8 max-w-md w-full relative z-10 transform hover:scale-105 transition-transform">
        <div className="text-center mb-8">
          <div className="text-6xl mb-4 animate-bounce">🎓</div>
          <h1 className="text-3xl font-bold text-gray-800 mb-2">Selamat Datang!</h1>
          <p className="text-gray-600">Dashboard Siswa Premium untuk Kamu</p>
          <div className="text-sm text-blue-600 mt-2 font-medium">
            ✨ Dengan AI Pak Guru Virtual & Tracking Progress!
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Siapa nama kamu? 😊
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Tulis nama kamu di sini..."
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none text-lg transition-colors"
              autoFocus
            />
          </div>

          <button
            type="submit"
            disabled={!name.trim()}
            className="w-full bg-gradient-to-r from-blue-500 to-purple-600 text-white py-3 rounded-xl font-semibold text-lg hover:from-blue-600 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-105 transition-all shadow-lg"
          >
            Mulai Petualangan Belajar! 🚀
          </button>
        </form>

        <div className="mt-6 text-xs text-gray-500 text-center space-y-1">
          <p>🔒 Data kamu tersimpan aman di komputer ini</p>
          <p>⭐ Dapatkan poin dan achievement</p>
          <p>🤖 Bertanya pada Pak Guru AI kapan saja</p>
        </div>
      </div>
    </div>
  );
};

// Enhanced Dashboard Component
const EnhancedDashboard = ({ dashboardData, setCurrentView, addStudySession, achievements }) => {
  const [showStudyTimer, setShowStudyTimer] = useState(false);

  if (!dashboardData) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  const { student, tasks, study_stats } = dashboardData;

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Study Streak */}
        <div className="bg-gradient-to-br from-orange-400 to-red-500 text-white p-6 rounded-xl shadow-lg">
          <div className="text-3xl mb-2">🔥</div>
          <h3 className="text-lg font-semibold mb-1">Streak Belajar</h3>
          <p className="text-3xl font-bold">{study_stats.streak}</p>
          <p className="text-sm opacity-90">hari berturut-turut</p>
        </div>

        {/* Total Points */}
        <div className="bg-gradient-to-br from-green-400 to-emerald-500 text-white p-6 rounded-xl shadow-lg">
          <div className="text-3xl mb-2">⭐</div>
          <h3 className="text-lg font-semibold mb-1">Total Poin</h3>
          <p className="text-3xl font-bold">{student.total_points || 0}</p>
          <p className="text-sm opacity-90">poin terkumpul</p>
        </div>

        {/* Pending Tasks */}
        <div className="bg-gradient-to-br from-blue-400 to-indigo-500 text-white p-6 rounded-xl shadow-lg">
          <div className="text-3xl mb-2">📝</div>
          <h3 className="text-lg font-semibold mb-1">Tugas Pending</h3>
          <p className="text-3xl font-bold">{tasks.pending}</p>
          <p className="text-sm opacity-90">tugas menunggu</p>
        </div>

        {/* Study Time This Week */}
        <div className="bg-gradient-to-br from-purple-400 to-pink-500 text-white p-6 rounded-xl shadow-lg">
          <div className="text-3xl mb-2">⏰</div>
          <h3 className="text-lg font-semibold mb-1">Waktu Belajar</h3>
          <p className="text-3xl font-bold">{Math.floor(study_stats.total_time_this_week / 60)}</p>
          <p className="text-sm opacity-90">jam minggu ini</p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white p-6 rounded-xl shadow-lg">
        <h3 className="text-xl font-bold text-gray-800 mb-4">Menu Cepat</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <QuickActionButton
            icon="📝"
            title="Buat Tugas"
            description="Tambah tugas baru"
            onClick={() => setCurrentView('tasks')}
            color="blue"
          />
          <QuickActionButton
            icon="🤖"
            title="Tanya Pak Guru"
            description="Chat dengan AI"
            onClick={() => setCurrentView('guru')}
            color="purple"
          />
          <QuickActionButton
            icon="⏱️"
            title="Mulai Belajar"
            description="Timer belajar"
            onClick={() => setShowStudyTimer(true)}
            color="green"
          />
          <QuickActionButton
            icon="📊"
            title="Lihat Progress"
            description="Analisis kemajuan"
            onClick={() => setCurrentView('progress')}
            color="pink"
          />
        </div>
      </div>

      {/* Recent Achievements */}
      {achievements.length > 0 && (
        <div className="bg-white p-6 rounded-xl shadow-lg">
          <h3 className="text-xl font-bold text-gray-800 mb-4">🏆 Achievement Terbaru</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {achievements.slice(0, 3).map(achievement => (
              <AchievementCard key={achievement.id} achievement={achievement} />
            ))}
          </div>
        </div>
      )}

      {/* Study Timer Modal */}
      {showStudyTimer && (
        <StudyTimer
          onClose={() => setShowStudyTimer(false)}
          onComplete={addStudySession}
        />
      )}
    </div>
  );
};

const QuickActionButton = ({ icon, title, description, onClick, color }) => (
  <button
    onClick={onClick}
    className={`p-4 bg-${color}-50 hover:bg-${color}-100 rounded-lg text-center transition-colors group`}
  >
    <div className="text-3xl mb-2 group-hover:scale-110 transition-transform">{icon}</div>
    <div className={`text-sm font-medium text-${color}-700`}>{title}</div>
    <div className="text-xs text-gray-600">{description}</div>
  </button>
);

const AchievementCard = ({ achievement }) => (
  <div className="bg-gradient-to-br from-yellow-100 to-orange-100 p-4 rounded-lg border-2 border-yellow-300">
    <div className="text-2xl mb-2">{achievement.icon}</div>
    <h4 className="font-semibold text-gray-800">{achievement.title}</h4>
    <p className="text-sm text-gray-600">{achievement.description}</p>
    <div className="text-xs text-orange-600 font-medium mt-2">+{achievement.points_earned} poin</div>
  </div>
);

// Study Timer Component
const StudyTimer = ({ onClose, onComplete }) => {
  const [minutes, setMinutes] = useState(25);
  const [seconds, setSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [subject, setSubject] = useState('Matematika');
  const [totalMinutes, setTotalMinutes] = useState(25);

  useEffect(() => {
    let interval = null;
    if (isRunning) {
      interval = setInterval(() => {
        if (seconds > 0) {
          setSeconds(seconds - 1);
        } else if (minutes > 0) {
          setMinutes(minutes - 1);
          setSeconds(59);
        } else {
          setIsRunning(false);
          // Timer completed
          onComplete({
            subject,
            duration: totalMinutes,
            quality_score: 8
          });
          alert('🎉 Selamat! Waktu belajar selesai!');
        }
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isRunning, minutes, seconds, subject, totalMinutes, onComplete]);

  const startTimer = () => {
    setIsRunning(true);
    setTotalMinutes(minutes + (seconds > 0 ? 1 : 0));
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white p-8 rounded-xl shadow-2xl max-w-md w-full mx-4">
        <h3 className="text-2xl font-bold text-gray-800 mb-6 text-center">⏱️ Timer Belajar</h3>
        
        <div className="text-center mb-6">
          <div className="text-6xl font-mono text-blue-600 mb-4">
            {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
          </div>
          
          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="px-4 py-2 border rounded-lg mb-4 w-full"
            disabled={isRunning}
          >
            <option value="Matematika">Matematika 🔢</option>
            <option value="Bahasa Indonesia">Bahasa Indonesia 📖</option>
            <option value="IPA">IPA 🔬</option>
            <option value="IPS">IPS 🌍</option>
            <option value="PKn">PKn 🇮🇩</option>
          </select>

          <div className="flex space-x-2 mb-4">
            <button
              onClick={() => !isRunning && setMinutes(15)}
              className="px-3 py-1 bg-gray-200 rounded"
              disabled={isRunning}
            >
              15 min
            </button>
            <button
              onClick={() => !isRunning && setMinutes(25)}
              className="px-3 py-1 bg-gray-200 rounded"
              disabled={isRunning}
            >
              25 min
            </button>
            <button
              onClick={() => !isRunning && setMinutes(45)}
              className="px-3 py-1 bg-gray-200 rounded"
              disabled={isRunning}
            >
              45 min
            </button>
          </div>
        </div>

        <div className="flex space-x-3">
          {!isRunning ? (
            <button
              onClick={startTimer}
              className="flex-1 bg-green-500 text-white py-3 rounded-lg font-medium"
            >
              ▶️ Mulai
            </button>
          ) : (
            <button
              onClick={() => setIsRunning(false)}
              className="flex-1 bg-red-500 text-white py-3 rounded-lg font-medium"
            >
              ⏸️ Berhenti
            </button>
          )}
          <button
            onClick={onClose}
            className="flex-1 bg-gray-300 text-gray-700 py-3 rounded-lg font-medium"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};

// Enhanced Tasks View with Reminders
const EnhancedTasksView = ({ tasks, addTask, completeTask, deleteTask, addReminder, reminders }) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [showReminderForm, setShowReminderForm] = useState(false);
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    due_date: '',
    subject: '',
    priority: 'medium',
    estimated_duration: 30
  });

  const handleAddTask = (e) => {
    e.preventDefault();
    if (newTask.title && newTask.due_date) {
      addTask({
        ...newTask,
        due_date: new Date(newTask.due_date).toISOString()
      });
      setNewTask({ title: '', description: '', due_date: '', subject: '', priority: 'medium', estimated_duration: 30 });
      setShowAddForm(false);
    }
  };

  const pendingTasks = tasks.filter(task => !task.completed);
  const completedTasks = tasks.filter(task => task.completed);

  return (
    <div className="space-y-6">
      {/* Enhanced Header with Actions */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center space-y-4 md:space-y-0">
        <div>
          <h2 className="text-3xl font-bold text-gray-800">📝 Manajemen Tugas</h2>
          <p className="text-gray-600">Kelola tugas dan pengingat belajar kamu</p>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={() => setShowReminderForm(true)}
            className="bg-purple-500 hover:bg-purple-600 text-white px-4 py-2 rounded-lg font-medium flex items-center space-x-2"
          >
            <span>⏰</span>
            <span>Tambah Pengingat</span>
          </button>
          <button
            onClick={() => setShowAddForm(true)}
            className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-lg font-medium flex items-center space-x-2"
          >
            <span>➕</span>
            <span>Tambah Tugas</span>
          </button>
        </div>
      </div>

      {/* Task Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-orange-100 border-l-4 border-orange-500 p-4 rounded">
          <div className="flex items-center">
            <div className="text-2xl mr-3">📋</div>
            <div>
              <div className="text-2xl font-bold text-orange-700">{pendingTasks.length}</div>
              <div className="text-sm text-orange-600">Tugas Pending</div>
            </div>
          </div>
        </div>
        <div className="bg-green-100 border-l-4 border-green-500 p-4 rounded">
          <div className="flex items-center">
            <div className="text-2xl mr-3">✅</div>
            <div>
              <div className="text-2xl font-bold text-green-700">{completedTasks.length}</div>
              <div className="text-sm text-green-600">Tugas Selesai</div>
            </div>
          </div>
        </div>
        <div className="bg-blue-100 border-l-4 border-blue-500 p-4 rounded">
          <div className="flex items-center">
            <div className="text-2xl mr-3">⏰</div>
            <div>
              <div className="text-2xl font-bold text-blue-700">{reminders.length}</div>
              <div className="text-sm text-blue-600">Pengingat Aktif</div>
            </div>
          </div>
        </div>
      </div>

      {/* Add Task Form */}
      {showAddForm && (
        <TaskForm
          task={newTask}
          setTask={setNewTask}
          onSubmit={handleAddTask}
          onCancel={() => setShowAddForm(false)}
        />
      )}

      {/* Add Reminder Form */}
      {showReminderForm && (
        <ReminderForm
          onSubmit={addReminder}
          onCancel={() => setShowReminderForm(false)}
        />
      )}

      {/* Tasks List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pending Tasks */}
        <TasksList
          title="📝 Tugas Pending"
          tasks={pendingTasks}
          onComplete={completeTask}
          onDelete={deleteTask}
          type="pending"
        />

        {/* Completed Tasks */}
        {completedTasks.length > 0 && (
          <TasksList
            title="✅ Tugas Selesai"
            tasks={completedTasks}
            onComplete={completeTask}
            onDelete={deleteTask}
            type="completed"
          />
        )}
      </div>
    </div>
  );
};

// Task Form Component
const TaskForm = ({ task, setTask, onSubmit, onCancel }) => (
  <div className="bg-white p-6 rounded-xl shadow-lg border-2 border-blue-200">
    <h3 className="text-lg font-semibold text-gray-800 mb-4">📝 Tambah Tugas Baru</h3>
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Judul Tugas *</label>
          <input
            type="text"
            value={task.title}
            onChange={(e) => setTask({...task, title: e.target.value})}
            placeholder="Contoh: PR Matematika Halaman 20"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Mata Pelajaran</label>
          <select
            value={task.subject}
            onChange={(e) => setTask({...task, subject: e.target.value})}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
          >
            <option value="">Pilih mata pelajaran</option>
            <option value="Matematika">Matematika 🔢</option>
            <option value="Bahasa Indonesia">Bahasa Indonesia 📖</option>
            <option value="IPA">IPA 🔬</option>
            <option value="IPS">IPS 🌍</option>
            <option value="PKn">PKn 🇮🇩</option>
            <option value="Seni Budaya">Seni & Budaya 🎨</option>
            <option value="Olahraga">Olahraga ⚽</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Prioritas</label>
          <select
            value={task.priority}
            onChange={(e) => setTask({...task, priority: e.target.value})}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
          >
            <option value="low">Rendah 🟢</option>
            <option value="medium">Sedang 🟡</option>
            <option value="high">Tinggi 🔴</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Estimasi Waktu (menit)</label>
          <input
            type="number"
            value={task.estimated_duration}
            onChange={(e) => setTask({...task, estimated_duration: parseInt(e.target.value)})}
            min="5"
            max="240"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Deskripsi</label>
        <textarea
          value={task.description}
          onChange={(e) => setTask({...task, description: e.target.value})}
          placeholder="Detail tentang tugas ini..."
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
          rows="3"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Tanggal Deadline *</label>
        <input
          type="date"
          value={task.due_date}
          onChange={(e) => setTask({...task, due_date: e.target.value})}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
          required
        />
      </div>

      <div className="flex space-x-3">
        <button
          type="submit"
          className="bg-blue-500 hover:bg-blue-600 text-white px-6 py-2 rounded-lg font-medium"
        >
          💾 Simpan Tugas
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="bg-gray-300 hover:bg-gray-400 text-gray-700 px-6 py-2 rounded-lg font-medium"
        >
          ❌ Batal
        </button>
      </div>
    </form>
  </div>
);

// Reminder Form Component
const ReminderForm = ({ onSubmit, onCancel }) => {
  const [reminder, setReminder] = useState({
    title: '',
    time: '',
    days: [],
    subject: ''
  });

  const handleDayToggle = (day) => {
    setReminder(prev => ({
      ...prev,
      days: prev.days.includes(day) 
        ? prev.days.filter(d => d !== day)
        : [...prev.days, day]
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (reminder.title && reminder.time && reminder.days.length > 0) {
      onSubmit(reminder);
      onCancel();
    }
  };

  const dayOptions = [
    { id: 'monday', label: 'Senin' },
    { id: 'tuesday', label: 'Selasa' },
    { id: 'wednesday', label: 'Rabu' },
    { id: 'thursday', label: 'Kamis' },
    { id: 'friday', label: 'Jumat' },
    { id: 'saturday', label: 'Sabtu' },
    { id: 'sunday', label: 'Minggu' }
  ];

  return (
    <div className="bg-white p-6 rounded-xl shadow-lg border-2 border-purple-200">
      <h3 className="text-lg font-semibold text-gray-800 mb-4">⏰ Tambah Pengingat</h3>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Judul Pengingat *</label>
          <input
            type="text"
            value={reminder.title}
            onChange={(e) => setReminder({...reminder, title: e.target.value})}
            placeholder="Contoh: Belajar Matematika"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
            required
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Waktu *</label>
            <input
              type="time"
              value={reminder.time}
              onChange={(e) => setReminder({...reminder, time: e.target.value})}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Mata Pelajaran</label>
            <select
              value={reminder.subject}
              onChange={(e) => setReminder({...reminder, subject: e.target.value})}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
            >
              <option value="">Pilih mata pelajaran</option>
              <option value="Matematika">Matematika</option>
              <option value="Bahasa Indonesia">Bahasa Indonesia</option>
              <option value="IPA">IPA</option>
              <option value="IPS">IPS</option>
              <option value="PKn">PKn</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Hari * (pilih minimal 1)</label>
          <div className="grid grid-cols-3 md:grid-cols-7 gap-2">
            {dayOptions.map(day => (
              <button
                key={day.id}
                type="button"
                onClick={() => handleDayToggle(day.id)}
                className={`px-3 py-2 text-sm rounded-lg transition-colors ${
                  reminder.days.includes(day.id)
                    ? 'bg-purple-500 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {day.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex space-x-3">
          <button
            type="submit"
            className="bg-purple-500 hover:bg-purple-600 text-white px-6 py-2 rounded-lg font-medium"
          >
            💾 Simpan Pengingat
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="bg-gray-300 hover:bg-gray-400 text-gray-700 px-6 py-2 rounded-lg font-medium"
          >
            ❌ Batal
          </button>
        </div>
      </form>
    </div>
  );
};

// Tasks List Component
const TasksList = ({ title, tasks, onComplete, onDelete, type }) => (
  <div className="bg-white rounded-xl shadow-lg overflow-hidden">
    <div className={`px-6 py-4 border-b ${type === 'pending' ? 'bg-orange-50' : 'bg-green-50'}`}>
      <h3 className="text-lg font-semibold text-gray-800">
        {title} ({tasks.length})
      </h3>
    </div>
    <div className="max-h-96 overflow-y-auto">
      {tasks.length === 0 ? (
        <div className="p-8 text-center text-gray-500">
          <div className="text-4xl mb-2">
            {type === 'pending' ? '📝' : '🎉'}
          </div>
          <p>
            {type === 'pending' 
              ? 'Belum ada tugas. Yuk tambah tugas baru!' 
              : 'Belum ada tugas yang selesai.'}
          </p>
        </div>
      ) : (
        <div className="divide-y">
          {tasks.map(task => (
            <TaskItem 
              key={task.id} 
              task={task} 
              onComplete={onComplete} 
              onDelete={onDelete}
              completed={type === 'completed'}
            />
          ))}
        </div>
      )}
    </div>
  </div>
);

// Enhanced Task Item
const TaskItem = ({ task, onComplete, onDelete, completed }) => {
  const getSubjectEmoji = (subject) => {
    const emojis = {
      'Matematika': '🔢',
      'Bahasa Indonesia': '📖',
      'IPA': '🔬',
      'IPS': '🌍',
      'PKn': '🇮🇩',
      'Seni Budaya': '🎨',
      'Olahraga': '⚽'
    };
    return emojis[subject] || '📝';
  };

  const getPriorityColor = (priority) => {
    const colors = {
      'low': 'bg-green-100 text-green-800',
      'medium': 'bg-yellow-100 text-yellow-800',
      'high': 'bg-red-100 text-red-800'
    };
    return colors[priority] || colors['medium'];
  };

  const isOverdue = !completed && new Date(task.due_date) < new Date();

  return (
    <div className={`p-4 ${completed ? 'bg-green-50' : isOverdue ? 'bg-red-50' : ''} hover:bg-gray-50 transition-colors`}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center space-x-3 mb-2">
            <span className="text-2xl">{getSubjectEmoji(task.subject)}</span>
            <div className="flex-1">
              <h4 className={`font-medium ${completed ? 'line-through text-gray-500' : 'text-gray-800'}`}>
                {task.title}
              </h4>
              <div className="flex items-center space-x-2 mt-1">
                {task.subject && (
                  <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs font-medium">
                    {task.subject}
                  </span>
                )}
                {task.priority && (
                  <span className={`px-2 py-1 rounded text-xs font-medium ${getPriorityColor(task.priority)}`}>
                    {task.priority}
                  </span>
                )}
                {task.estimated_duration && (
                  <span className="bg-gray-100 text-gray-600 px-2 py-1 rounded text-xs">
                    ⏱️ {task.estimated_duration} min
                  </span>
                )}
              </div>
              <p className="text-sm text-gray-600 mt-1">
                Deadline: {new Date(task.due_date).toLocaleDateString('id-ID')}
                {isOverdue && <span className="text-red-600 font-medium ml-2">⚠️ Terlambat</span>}
              </p>
            </div>
          </div>
          {task.description && (
            <p className="text-sm text-gray-600 ml-11 mb-2">{task.description}</p>
          )}
        </div>
        
        <div className="flex space-x-2 ml-4">
          {!completed && (
            <button
              onClick={() => onComplete(task.id)}
              className="bg-green-500 hover:bg-green-600 text-white px-3 py-1 rounded text-sm font-medium transition-colors"
            >
              ✓ Selesai
            </button>
          )}
          <button
            onClick={() => onDelete(task.id)}
            className="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded text-sm font-medium transition-colors"
          >
            🗑️ Hapus
          </button>
        </div>
      </div>
    </div>
  );
};

// Study Materials View
const StudyMaterialsView = ({ materials, generateMaterial, loading }) => {
  const [showGenerateForm, setShowGenerateForm] = useState(false);
  const [generateForm, setGenerateForm] = useState({
    subject: 'Matematika',
    topic: '',
    material_type: 'explanation'
  });

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (generateForm.topic.trim()) {
      await generateMaterial(generateForm.subject, generateForm.topic, generateForm.material_type);
      setGenerateForm({ subject: 'Matematika', topic: '', material_type: 'explanation' });
      setShowGenerateForm(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold text-gray-800">📚 Materi Belajar</h2>
          <p className="text-gray-600">Materi pembelajaran dengan bantuan AI</p>
        </div>
        <button
          onClick={() => setShowGenerateForm(true)}
          disabled={loading}
          className="bg-purple-500 hover:bg-purple-600 disabled:bg-gray-400 text-white px-4 py-2 rounded-lg font-medium flex items-center space-x-2"
        >
          <span>🤖</span>
          <span>{loading ? 'Generating...' : 'Generate Materi AI'}</span>
        </button>
      </div>

      {/* Generate Form */}
      {showGenerateForm && (
        <div className="bg-white p-6 rounded-xl shadow-lg border-2 border-purple-200">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">🤖 Generate Materi dengan AI</h3>
          <form onSubmit={handleGenerate} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Mata Pelajaran</label>
                <select
                  value={generateForm.subject}
                  onChange={(e) => setGenerateForm({...generateForm, subject: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
                >
                  <option value="Matematika">Matematika</option>
                  <option value="Bahasa Indonesia">Bahasa Indonesia</option>
                  <option value="IPA">IPA</option>
                  <option value="IPS">IPS</option>
                  <option value="PKn">PKn</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Jenis Materi</label>
                <select
                  value={generateForm.material_type}
                  onChange={(e) => setGenerateForm({...generateForm, material_type: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
                >
                  <option value="explanation">Penjelasan</option>
                  <option value="quiz">Kuis</option>
                  <option value="exercise">Latihan Soal</option>
                </select>
              </div>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Topik *</label>
              <input
                type="text"
                value={generateForm.topic}
                onChange={(e) => setGenerateForm({...generateForm, topic: e.target.value})}
                placeholder="Contoh: Perkalian, Tata Surya, Pancasila"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:border-purple-500 focus:outline-none"
                required
              />
            </div>

            <div className="flex space-x-3">
              <button
                type="submit"
                disabled={loading}
                className="bg-purple-500 hover:bg-purple-600 disabled:bg-gray-400 text-white px-6 py-2 rounded-lg font-medium"
              >
                {loading ? '🤖 Generating...' : '✨ Generate'}
              </button>
              <button
                type="button"
                onClick={() => setShowGenerateForm(false)}
                className="bg-gray-300 hover:bg-gray-400 text-gray-700 px-6 py-2 rounded-lg font-medium"
              >
                Batal
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Materials List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {materials.map(material => (
          <MaterialCard key={material.id} material={material} />
        ))}
      </div>

      {materials.length === 0 && (
        <div className="text-center py-12">
          <div className="text-6xl mb-4">📚</div>
          <h3 className="text-xl font-semibold text-gray-800 mb-2">Belum Ada Materi</h3>
          <p className="text-gray-600">Generate materi belajar pertama kamu dengan AI!</p>
        </div>
      )}
    </div>
  );
};

const MaterialCard = ({ material }) => (
  <div className="bg-white p-6 rounded-xl shadow-lg border-2 border-gray-100 hover:border-purple-300 transition-colors">
    <div className="flex items-start justify-between mb-3">
      <div className="text-2xl">
        {material.subject === 'Matematika' ? '🔢' :
         material.subject === 'Bahasa Indonesia' ? '📖' :
         material.subject === 'IPA' ? '🔬' :
         material.subject === 'IPS' ? '🌍' : '📝'}
      </div>
      {material.generated_by_ai && (
        <span className="bg-purple-100 text-purple-800 px-2 py-1 rounded text-xs font-medium">
          🤖 AI Generated
        </span>
      )}
    </div>
    
    <h3 className="font-semibold text-gray-800 mb-2">{material.title}</h3>
    <p className="text-sm text-gray-600 mb-3">{material.description}</p>
    
    <div className="flex items-center justify-between">
      <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs">
        {material.subject}
      </span>
      <button className="text-purple-600 hover:text-purple-800 text-sm font-medium">
        Baca →
      </button>
    </div>
  </div>
);

// Enhanced Guru View with Material Generation
const EnhancedGuruView = ({ chatHistory, chatMessage, setChatMessage, sendChatMessage, loading, generateMaterial }) => {
  const [showMaterialGen, setShowMaterialGen] = useState(false);

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendChatMessage();
    }
  };

  const quickQuestions = [
    "Pak Guru, apa itu perkalian?",
    "Jelaskan tentang tata surya dong!",
    "Bagaimana cara menulis surat yang baik?",
    "Apa saja nilai-nilai Pancasila?",
    "Cerita tentang proklamasi kemerdekaan"
  ];

  return (
    <div className="max-w-5xl mx-auto">
      <div className="bg-white rounded-xl shadow-lg overflow-hidden">
        {/* Enhanced Header */}
        <div className="bg-gradient-to-r from-purple-500 to-indigo-600 text-white p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="w-16 h-16 bg-white bg-opacity-20 rounded-full flex items-center justify-center text-3xl">
                🤖
              </div>
              <div>
                <h2 className="text-2xl font-bold">Pak Guru Virtual Premium</h2>
                <p className="text-purple-100">AI Tutor pintar yang siap membantu belajar! 🎓</p>
              </div>
            </div>
            <button
              onClick={() => setShowMaterialGen(!showMaterialGen)}
              className="bg-white bg-opacity-20 hover:bg-opacity-30 px-4 py-2 rounded-lg text-sm font-medium transition-colors"
            >
              📚 Generate Materi
            </button>
          </div>
        </div>

        {/* Material Generation Panel */}
        {showMaterialGen && (
          <div className="bg-purple-50 border-b p-4">
            <div className="text-sm text-purple-700 mb-2">
              ✨ Minta Pak Guru buatkan materi khusus untuk kamu!
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {['Perkalian Dasar', 'Tata Surya', 'Menulis Surat', 'Nilai Pancasila', 'Sejarah Indonesia'].map(topic => (
                <button
                  key={topic}
                  onClick={() => generateMaterial('Matematika', topic, 'explanation')}
                  className="bg-white hover:bg-purple-100 px-3 py-2 rounded text-sm text-purple-700 border border-purple-200 transition-colors"
                >
                  📝 {topic}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Chat History */}
        <div className="h-96 overflow-y-auto p-6 bg-gray-50">
          {chatHistory.length === 0 ? (
            <div className="text-center py-8">
              <div className="text-5xl mb-4">👋</div>
              <h3 className="text-xl font-semibold text-gray-800 mb-3">
                Halo! Aku Pak Guru Virtual Premium
              </h3>
              <p className="text-gray-600 mb-6">
                Aku bisa membantu menjelaskan pelajaran, membuat kuis, dan bahkan generate materi khusus untuk kamu!
              </p>
              
              <div className="text-left max-w-2xl mx-auto bg-white p-4 rounded-lg shadow-sm">
                <p className="text-sm font-medium text-gray-800 mb-3">💡 Contoh pertanyaan:</p>
                <div className="grid grid-cols-1 gap-2">
                  {quickQuestions.map((question, index) => (
                    <button
                      key={index}
                      onClick={() => setChatMessage(question)}
                      className="text-left text-sm text-gray-600 hover:text-purple-600 hover:bg-purple-50 p-2 rounded transition-colors"
                    >
                      • {question}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {chatHistory.map((chat, index) => (
                <div key={chat.id || index} className="space-y-3">
                  {/* Student Message */}
                  <div className="flex justify-end">
                    <div className="bg-blue-500 text-white p-4 rounded-2xl max-w-xs lg:max-w-md shadow-md">
                      <p className="text-sm">{chat.message}</p>
                    </div>
                  </div>
                  
                  {/* Guru Response */}
                  <div className="flex justify-start">
                    <div className="bg-white border border-gray-200 p-4 rounded-2xl max-w-xs lg:max-w-md shadow-md">
                      <div className="flex items-start space-x-3">
                        <span className="text-2xl flex-shrink-0">🤖</span>
                        <div className="text-sm text-gray-800 leading-relaxed">
                          {chat.response}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          
          {loading && (
            <div className="flex justify-start mt-4">
              <div className="bg-white border border-gray-200 p-4 rounded-2xl shadow-md">
                <div className="flex items-center space-x-3">
                  <span className="text-2xl">🤖</span>
                  <div className="flex space-x-1">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0.1s'}}></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                  </div>
                  <span className="text-sm text-gray-600">Pak Guru sedang berpikir...</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Enhanced Chat Input */}
        <div className="p-6 border-t bg-white">
          <div className="flex space-x-4">
            <textarea
              value={chatMessage}
              onChange={(e) => setChatMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Tanya Pak Guru tentang pelajaran apapun... (contoh: 'Pak Guru, jelaskan perkalian dong!')"
              className="flex-1 px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-purple-500 focus:outline-none resize-none transition-colors"
              rows="2"
              disabled={loading}
            />
            <button
              onClick={sendChatMessage}
              disabled={!chatMessage.trim() || loading}
              className="bg-purple-500 hover:bg-purple-600 disabled:bg-gray-300 text-white px-6 py-3 rounded-xl font-medium min-w-24 transition-colors"
            >
              {loading ? '⏳' : '📤'}
            </button>
          </div>
          <div className="flex items-center justify-between mt-2">
            <p className="text-xs text-gray-500">
              Tekan Enter untuk kirim, Shift+Enter untuk baris baru
            </p>
            <p className="text-xs text-green-600">
              +2 poin setiap bertanya! 🌟
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

// Progress View
const ProgressView = ({ progress, studySessions, achievements }) => {
  if (!progress) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold text-gray-800">📊 Progress Belajar</h2>

      {/* Overall Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-gradient-to-br from-blue-500 to-blue-600 text-white p-6 rounded-xl shadow-lg">
          <div className="text-3xl mb-2">✅</div>
          <h3 className="text-lg font-semibold">Tugas Selesai</h3>
          <p className="text-3xl font-bold">{progress.total_tasks_completed}</p>
          <p className="text-sm opacity-90">dari {progress.total_tasks} tugas</p>
        </div>

        <div className="bg-gradient-to-br from-green-500 to-green-600 text-white p-6 rounded-xl shadow-lg">
          <div className="text-3xl mb-2">📈</div>
          <h3 className="text-lg font-semibold">Progress Keseluruhan</h3>
          <p className="text-3xl font-bold">{Math.round(progress.overall_completion_rate * 100)}%</p>
          <p className="text-sm opacity-90">tingkat penyelesaian</p>
        </div>

        <div className="bg-gradient-to-br from-purple-500 to-purple-600 text-white p-6 rounded-xl shadow-lg">
          <div className="text-3xl mb-2">🏆</div>
          <h3 className="text-lg font-semibold">Total Achievement</h3>
          <p className="text-3xl font-bold">{progress.total_achievements}</p>
          <p className="text-sm opacity-90">pencapaian didapat</p>
        </div>
      </div>

      {/* Subject Progress */}
      <div className="bg-white p-6 rounded-xl shadow-lg">
        <h3 className="text-xl font-bold text-gray-800 mb-4">Progress per Mata Pelajaran</h3>
        <div className="space-y-4">
          {Object.entries(progress.task_progress).map(([subject, data]) => (
            <div key={subject} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
              <div className="flex items-center space-x-3">
                <span className="text-2xl">
                  {subject === 'Matematika' ? '🔢' :
                   subject === 'Bahasa Indonesia' ? '📖' :
                   subject === 'IPA' ? '🔬' :
                   subject === 'IPS' ? '🌍' : '📝'}
                </span>
                <div>
                  <h4 className="font-medium text-gray-800">{subject}</h4>
                  <p className="text-sm text-gray-600">
                    {data.completed} dari {data.total} tugas selesai
                  </p>
                </div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold text-blue-600">
                  {Math.round(data.completion_rate * 100)}%
                </div>
                <div className="w-20 bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-blue-600 h-2 rounded-full"
                    style={{ width: `${data.completion_rate * 100}%` }}
                  ></div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Study Time Chart */}
      <div className="bg-white p-6 rounded-xl shadow-lg">
        <h3 className="text-xl font-bold text-gray-800 mb-4">Waktu Belajar per Mata Pelajaran (30 Hari Terakhir)</h3>
        <div className="space-y-3">
          {Object.entries(progress.study_time_by_subject).map(([subject, minutes]) => (
            <div key={subject} className="flex items-center justify-between">
              <span className="font-medium text-gray-700">{subject}</span>
              <span className="text-blue-600 font-bold">{Math.floor(minutes / 60)}h {minutes % 60}m</span>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Study Sessions */}
      <div className="bg-white p-6 rounded-xl shadow-lg">
        <h3 className="text-xl font-bold text-gray-800 mb-4">Sesi Belajar Terbaru</h3>
        <div className="space-y-3">
          {studySessions.slice(0, 5).map(session => (
            <div key={session.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <div className="flex items-center space-x-3">
                <span className="text-xl">📚</span>
                <div>
                  <h4 className="font-medium text-gray-800">{session.subject}</h4>
                  <p className="text-sm text-gray-600">
                    {new Date(session.session_date).toLocaleDateString('id-ID')}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <div className="font-bold text-green-600">{session.duration} menit</div>
                <div className="text-sm text-gray-500">Kualitas: {session.quality_score}/10</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// Notifications View
const NotificationsView = ({ notifications, markAsRead }) => (
  <div className="space-y-6">
    <h2 className="text-3xl font-bold text-gray-800">🔔 Notifikasi</h2>

    <div className="space-y-3">
      {notifications.length === 0 ? (
        <div className="text-center py-12">
          <div className="text-6xl mb-4">🔔</div>
          <h3 className="text-xl font-semibold text-gray-800 mb-2">Belum Ada Notifikasi</h3>
          <p className="text-gray-600">Notifikasi kamu akan muncul di sini</p>
        </div>
      ) : (
        notifications.map(notification => (
          <div
            key={notification.id}
            className={`p-4 rounded-lg border ${
              notification.read 
                ? 'bg-gray-50 border-gray-200' 
                : 'bg-blue-50 border-blue-200'
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center space-x-2 mb-1">
                  <h4 className="font-medium text-gray-800">{notification.title}</h4>
                  {!notification.read && (
                    <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
                  )}
                </div>
                <p className="text-sm text-gray-600 mb-2">{notification.message}</p>
                <p className="text-xs text-gray-500">
                  {new Date(notification.created_at).toLocaleString('id-ID')}
                </p>
              </div>
              {!notification.read && (
                <button
                  onClick={() => markAsRead(notification.id)}
                  className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                >
                  Tandai Dibaca
                </button>
              )}
            </div>
          </div>
        ))
      )}
    </div>
  </div>
);

// Achievement Popup Component
const AchievementPopup = ({ achievements }) => {
  const [showPopup, setShowPopup] = useState(true);

  if (!showPopup || !achievements.length) return null;

  return (
    <div className="fixed top-4 right-4 z-50">
      <div className="bg-gradient-to-br from-yellow-400 to-orange-500 text-white p-6 rounded-xl shadow-2xl max-w-sm animate-bounce">
        <div className="text-center">
          <div className="text-4xl mb-2">{achievements[0].icon}</div>
          <h3 className="text-lg font-bold">🎉 Achievement Baru!</h3>
          <p className="text-sm mb-1">{achievements[0].title}</p>
          <p className="text-xs opacity-90">{achievements[0].description}</p>
          <p className="text-sm font-bold mt-2">+{achievements[0].points_earned} poin!</p>
          <button
            onClick={() => setShowPopup(false)}
            className="mt-3 bg-white bg-opacity-20 hover:bg-opacity-30 px-4 py-1 rounded text-sm"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};

export default App;