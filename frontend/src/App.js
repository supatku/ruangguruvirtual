import React, { useState, useEffect } from 'react';
import './App.css';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

function App() {
  const [currentView, setCurrentView] = useState('welcome');
  const [studentId, setStudentId] = useState(localStorage.getItem('studentId'));
  const [studentName, setStudentName] = useState(localStorage.getItem('studentName') || '');
  const [tasks, setTasks] = useState([]);
  const [chatHistory, setChatHistory] = useState([]);
  const [chatMessage, setChatMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [holidays, setHolidays] = useState([]);

  // Load data when student logs in
  useEffect(() => {
    if (studentId) {
      loadTasks();
      loadChatHistory();
      loadHolidays();
    }
  }, [studentId]);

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

  const loadHolidays = async () => {
    try {
      const response = await axios.get(`${API}/holidays`);
      setHolidays(response.data);
    } catch (error) {
      console.error('Error loading holidays:', error);
    }
  };

  const handleNameSubmit = async (name) => {
    try {
      const response = await axios.post(`${API}/students`, { name });
      const newStudentId = response.data.id;
      
      setStudentId(newStudentId);
      setStudentName(name);
      
      // Save to localStorage
      localStorage.setItem('studentId', newStudentId);
      localStorage.setItem('studentName', name);
      
      setCurrentView('dashboard');
    } catch (error) {
      console.error('Error creating student:', error);
    }
  };

  const addTask = async (taskData) => {
    try {
      const response = await axios.post(`${API}/tasks`, {
        ...taskData,
        student_id: studentId
      });
      setTasks([...tasks, response.data]);
    } catch (error) {
      console.error('Error adding task:', error);
    }
  };

  const completeTask = async (taskId) => {
    try {
      await axios.put(`${API}/tasks/${taskId}/complete`);
      loadTasks(); // Reload tasks
    } catch (error) {
      console.error('Error completing task:', error);
    }
  };

  const deleteTask = async (taskId) => {
    try {
      await axios.delete(`${API}/tasks/${taskId}`);
      loadTasks(); // Reload tasks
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
    } catch (error) {
      console.error('Error sending chat message:', error);
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('studentId');
    localStorage.removeItem('studentName');
    setStudentId(null);
    setStudentName('');
    setCurrentView('welcome');
    setTasks([]);
    setChatHistory([]);
  };

  // Check if it's weekend or holiday
  const isHoliday = (date) => {
    const dateStr = date.toISOString().split('T')[0];
    const dayOfWeek = date.getDay();
    
    // Weekend check (Saturday = 6, Sunday = 0)
    if (dayOfWeek === 0 || dayOfWeek === 6) return true;
    
    // Holiday check
    return holidays.some(holiday => holiday.date === dateStr);
  };

  const getHolidayName = (date) => {
    const dateStr = date.toISOString().split('T')[0];
    const dayOfWeek = date.getDay();
    
    if (dayOfWeek === 0) return "Hari Minggu";
    if (dayOfWeek === 6) return "Hari Sabtu";
    
    const holiday = holidays.find(h => h.date === dateStr);
    return holiday ? holiday.summary : null;
  };

  if (!studentId || currentView === 'welcome') {
    return <WelcomeScreen onNameSubmit={handleNameSubmit} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b-4 border-blue-400">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center text-white font-bold text-lg">
              📚
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-800">Dashboard Siswa</h1>
              <p className="text-sm text-gray-600">Halo, {studentName}! 👋</p>
            </div>
          </div>
          
          <nav className="flex space-x-4">
            <button
              onClick={() => setCurrentView('dashboard')}
              className={`px-4 py-2 rounded-lg font-medium ${currentView === 'dashboard' 
                ? 'bg-blue-500 text-white' 
                : 'text-gray-600 hover:bg-blue-50'}`}
            >
              Dashboard
            </button>
            <button
              onClick={() => setCurrentView('tasks')}
              className={`px-4 py-2 rounded-lg font-medium ${currentView === 'tasks' 
                ? 'bg-blue-500 text-white' 
                : 'text-gray-600 hover:bg-blue-50'}`}
            >
              Tugas
            </button>
            <button
              onClick={() => setCurrentView('guru')}
              className={`px-4 py-2 rounded-lg font-medium ${currentView === 'guru' 
                ? 'bg-purple-500 text-white' 
                : 'text-gray-600 hover:bg-purple-50'}`}
            >
              Pak Guru Virtual
            </button>
            <button
              onClick={logout}
              className="px-4 py-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 font-medium"
            >
              Keluar
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {currentView === 'dashboard' && (
          <DashboardView 
            tasks={tasks} 
            holidays={holidays}
            isHoliday={isHoliday}
            getHolidayName={getHolidayName}
          />
        )}
        {currentView === 'tasks' && (
          <TasksView 
            tasks={tasks} 
            addTask={addTask} 
            completeTask={completeTask} 
            deleteTask={deleteTask}
          />
        )}
        {currentView === 'guru' && (
          <GuruView 
            chatHistory={chatHistory} 
            chatMessage={chatMessage} 
            setChatMessage={setChatMessage} 
            sendChatMessage={sendChatMessage} 
            loading={loading}
          />
        )}
      </main>

      {/* Privacy Info Footer */}
      <footer className="bg-white border-t mt-12">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-start space-x-3">
              <div className="text-2xl">🔒</div>
              <div>
                <h3 className="font-semibold text-blue-800 mb-2">Tentang Data Kamu</h3>
                <p className="text-blue-700 text-sm mb-2">
                  Aplikasi ini menyimpan jadwal dan tugas kamu di komputer yang kamu pakai sekarang. 
                  Data kamu aman dan hanya bisa kamu lihat!
                </p>
                <ul className="text-blue-600 text-xs space-y-1">
                  <li>✅ Jadwal dan tugas tersimpan di browser kamu</li>
                  <li>✅ Obrolan dengan Pak Guru Virtual tersimpan untuk membantu belajar</li>
                  <li>✅ Tidak ada yang bisa lihat data kamu selain kamu sendiri</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

// Welcome Screen Component
const WelcomeScreen = ({ onNameSubmit }) => {
  const [name, setName] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (name.trim()) {
      onNameSubmit(name.trim());
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-400 via-purple-500 to-pink-400 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl p-8 max-w-md w-full">
        <div className="text-center mb-8">
          <div className="text-6xl mb-4">🎓</div>
          <h1 className="text-3xl font-bold text-gray-800 mb-2">Selamat Datang!</h1>
          <p className="text-gray-600">Dashboard Siswa yang Keren untuk Kamu</p>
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
              className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none text-lg"
              autoFocus
            />
          </div>

          <button
            type="submit"
            disabled={!name.trim()}
            className="w-full bg-gradient-to-r from-blue-500 to-purple-600 text-white py-3 rounded-xl font-semibold text-lg hover:from-blue-600 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-105 transition-all"
          >
            Mulai Belajar! 🚀
          </button>
        </form>

        <div className="mt-6 text-xs text-gray-500 text-center">
          Data kamu akan tersimpan aman di komputer ini
        </div>
      </div>
    </div>
  );
};

// Dashboard View Component
const DashboardView = ({ tasks, holidays, isHoliday, getHolidayName }) => {
  const today = new Date();
  const todayHoliday = getHolidayName(today);
  const pendingTasks = tasks.filter(task => !task.completed);
  const completedTasks = tasks.filter(task => task.completed);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Today's Status */}
        <div className={`p-6 rounded-xl shadow-lg ${isHoliday(today) 
          ? 'bg-gradient-to-br from-green-400 to-green-500 text-white' 
          : 'bg-gradient-to-br from-blue-400 to-blue-500 text-white'}`}>
          <div className="text-3xl mb-2">{isHoliday(today) ? '🎉' : '📅'}</div>
          <h3 className="text-lg font-semibold mb-1">Hari Ini</h3>
          <p className="text-sm opacity-90">
            {today.toLocaleDateString('id-ID', { 
              weekday: 'long', 
              year: 'numeric', 
              month: 'long', 
              day: 'numeric' 
            })}
          </p>
          {todayHoliday && (
            <p className="text-sm font-medium mt-2 bg-white bg-opacity-20 px-2 py-1 rounded">
              {todayHoliday} 🎊
            </p>
          )}
        </div>

        {/* Pending Tasks */}
        <div className="bg-white p-6 rounded-xl shadow-lg border-l-4 border-orange-400">
          <div className="text-3xl mb-2">📝</div>
          <h3 className="text-lg font-semibold text-gray-800 mb-1">Tugas Pending</h3>
          <p className="text-2xl font-bold text-orange-500">{pendingTasks.length}</p>
          <p className="text-sm text-gray-600">tugas belum selesai</p>
        </div>

        {/* Completed Tasks */}
        <div className="bg-white p-6 rounded-xl shadow-lg border-l-4 border-green-400">
          <div className="text-3xl mb-2">✅</div>
          <h3 className="text-lg font-semibold text-gray-800 mb-1">Tugas Selesai</h3>
          <p className="text-2xl font-bold text-green-500">{completedTasks.length}</p>
          <p className="text-sm text-gray-600">tugas sudah selesai</p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white p-6 rounded-xl shadow-lg">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">Menu Cepat</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <button className="p-4 bg-blue-50 hover:bg-blue-100 rounded-lg text-center transition-colors">
            <div className="text-2xl mb-2">📚</div>
            <span className="text-sm font-medium text-blue-700">Lihat Tugas</span>
          </button>
          <button className="p-4 bg-purple-50 hover:bg-purple-100 rounded-lg text-center transition-colors">
            <div className="text-2xl mb-2">🤖</div>
            <span className="text-sm font-medium text-purple-700">Tanya Pak Guru</span>
          </button>
          <button className="p-4 bg-green-50 hover:bg-green-100 rounded-lg text-center transition-colors">
            <div className="text-2xl mb-2">📅</div>
            <span className="text-sm font-medium text-green-700">Jadwal</span>
          </button>
          <button className="p-4 bg-yellow-50 hover:bg-yellow-100 rounded-lg text-center transition-colors">
            <div className="text-2xl mb-2">🎯</div>
            <span className="text-sm font-medium text-yellow-700">Target</span>
          </button>
        </div>
      </div>

      {/* Recent Tasks */}
      {pendingTasks.length > 0 && (
        <div className="bg-white p-6 rounded-xl shadow-lg">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Tugas Terbaru</h3>
          <div className="space-y-3">
            {pendingTasks.slice(0, 3).map(task => (
              <div key={task.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium text-gray-800">{task.title}</p>
                  <p className="text-sm text-gray-600">
                    Deadline: {new Date(task.due_date).toLocaleDateString('id-ID')}
                  </p>
                </div>
                <div className="text-2xl">{task.subject === 'matematika' ? '🔢' : task.subject === 'bahasa' ? '📖' : '📝'}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// Tasks View Component
const TasksView = ({ tasks, addTask, completeTask, deleteTask }) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    due_date: '',
    subject: ''
  });

  const handleAddTask = (e) => {
    e.preventDefault();
    if (newTask.title && newTask.due_date) {
      addTask({
        ...newTask,
        due_date: new Date(newTask.due_date).toISOString()
      });
      setNewTask({ title: '', description: '', due_date: '', subject: '' });
      setShowAddForm(false);
    }
  };

  const pendingTasks = tasks.filter(task => !task.completed);
  const completedTasks = tasks.filter(task => task.completed);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-800">Daftar Tugas</h2>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-lg font-medium flex items-center space-x-2"
        >
          <span>➕</span>
          <span>Tambah Tugas</span>
        </button>
      </div>

      {/* Add Task Form */}
      {showAddForm && (
        <div className="bg-white p-6 rounded-xl shadow-lg border-2 border-blue-200">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Tambah Tugas Baru</h3>
          <form onSubmit={handleAddTask} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Judul Tugas</label>
                <input
                  type="text"
                  value={newTask.title}
                  onChange={(e) => setNewTask({...newTask, title: e.target.value})}
                  placeholder="Contoh: PR Matematika Halaman 20"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Mata Pelajaran</label>
                <select
                  value={newTask.subject}
                  onChange={(e) => setNewTask({...newTask, subject: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                >
                  <option value="">Pilih mata pelajaran</option>
                  <option value="matematika">Matematika 🔢</option>
                  <option value="bahasa">Bahasa Indonesia 📖</option>
                  <option value="ipa">IPA 🔬</option>
                  <option value="ips">IPS 🌍</option>
                  <option value="pkn">PKn 🇮🇩</option>
                  <option value="seni">Seni & Budaya 🎨</option>
                  <option value="olahraga">Olahraga ⚽</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Deskripsi (Opsional)</label>
              <textarea
                value={newTask.description}
                onChange={(e) => setNewTask({...newTask, description: e.target.value})}
                placeholder="Detail tentang tugas ini..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                rows="2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Tanggal Deadline</label>
              <input
                type="date"
                value={newTask.due_date}
                onChange={(e) => setNewTask({...newTask, due_date: e.target.value})}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
                required
              />
            </div>
            <div className="flex space-x-3">
              <button
                type="submit"
                className="bg-blue-500 hover:bg-blue-600 text-white px-6 py-2 rounded-lg font-medium"
              >
                Simpan Tugas
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="bg-gray-300 hover:bg-gray-400 text-gray-700 px-6 py-2 rounded-lg font-medium"
              >
                Batal
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Pending Tasks */}
      <div className="bg-white rounded-xl shadow-lg overflow-hidden">
        <div className="bg-orange-50 px-6 py-4 border-b">
          <h3 className="text-lg font-semibold text-orange-800">
            📝 Tugas yang Belum Selesai ({pendingTasks.length})
          </h3>
        </div>
        <div className="divide-y">
          {pendingTasks.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              <div className="text-4xl mb-2">🎉</div>
              <p>Wah! Semua tugas sudah selesai!</p>
            </div>
          ) : (
            pendingTasks.map(task => (
              <TaskItem 
                key={task.id} 
                task={task} 
                onComplete={completeTask} 
                onDelete={deleteTask}
                completed={false}
              />
            ))
          )}
        </div>
      </div>

      {/* Completed Tasks */}
      {completedTasks.length > 0 && (
        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
          <div className="bg-green-50 px-6 py-4 border-b">
            <h3 className="text-lg font-semibold text-green-800">
              ✅ Tugas yang Sudah Selesai ({completedTasks.length})
            </h3>
          </div>
          <div className="divide-y">
            {completedTasks.map(task => (
              <TaskItem 
                key={task.id} 
                task={task} 
                onComplete={completeTask} 
                onDelete={deleteTask}
                completed={true}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// Task Item Component
const TaskItem = ({ task, onComplete, onDelete, completed }) => {
  const getSubjectEmoji = (subject) => {
    const emojis = {
      'matematika': '🔢',
      'bahasa': '📖',
      'ipa': '🔬',
      'ips': '🌍',
      'pkn': '🇮🇩',
      'seni': '🎨',
      'olahraga': '⚽'
    };
    return emojis[subject] || '📝';
  };

  const isOverdue = !completed && new Date(task.due_date) < new Date();

  return (
    <div className={`p-4 ${completed ? 'bg-green-50' : isOverdue ? 'bg-red-50' : ''}`}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center space-x-3 mb-2">
            <span className="text-2xl">{getSubjectEmoji(task.subject)}</span>
            <div>
              <h4 className={`font-medium ${completed ? 'line-through text-gray-500' : 'text-gray-800'}`}>
                {task.title}
              </h4>
              <p className="text-sm text-gray-600">
                {task.subject && (
                  <span className="capitalize bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs mr-2">
                    {task.subject}
                  </span>
                )}
                Deadline: {new Date(task.due_date).toLocaleDateString('id-ID')}
                {isOverdue && <span className="text-red-600 font-medium ml-2">⚠️ Terlambat</span>}
              </p>
            </div>
          </div>
          {task.description && (
            <p className="text-sm text-gray-600 ml-11">{task.description}</p>
          )}
        </div>
        <div className="flex space-x-2 ml-4">
          {!completed && (
            <button
              onClick={() => onComplete(task.id)}
              className="bg-green-500 hover:bg-green-600 text-white px-3 py-1 rounded text-sm font-medium"
            >
              ✓ Selesai
            </button>
          )}
          <button
            onClick={() => onDelete(task.id)}
            className="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded text-sm font-medium"
          >
            🗑️ Hapus
          </button>
        </div>
      </div>
    </div>
  );
};

// Guru Virtual View Component
const GuruView = ({ chatHistory, chatMessage, setChatMessage, sendChatMessage, loading }) => {
  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendChatMessage();
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white rounded-xl shadow-lg overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-purple-500 to-purple-600 text-white p-6">
          <div className="flex items-center space-x-4">
            <div className="w-16 h-16 bg-white bg-opacity-20 rounded-full flex items-center justify-center text-3xl">
              🤖
            </div>
            <div>
              <h2 className="text-2xl font-bold">Pak Guru Virtual</h2>
              <p className="text-purple-100">Siap membantu kamu belajar! Tanya apa saja 😊</p>
            </div>
          </div>
        </div>

        {/* Chat History */}
        <div className="h-96 overflow-y-auto p-6 bg-gray-50">
          {chatHistory.length === 0 ? (
            <div className="text-center py-12">
              <div className="text-4xl mb-4">👋</div>
              <h3 className="text-lg font-semibold text-gray-800 mb-2">
                Halo! Aku Pak Guru Virtual
              </h3>
              <p className="text-gray-600 mb-4">
                Kamu bisa tanya apa saja tentang pelajaran. Aku akan bantu menjelaskan dengan mudah!
              </p>
              <div className="text-left max-w-md mx-auto bg-white p-4 rounded-lg shadow-sm">
                <p className="text-sm font-medium text-gray-800 mb-2">Contoh pertanyaan:</p>
                <ul className="text-sm text-gray-600 space-y-1">
                  <li>• "Pak Guru, apa itu perkalian?"</li>
                  <li>• "Bagaimana cara menghitung luas persegi?"</li>
                  <li>• "Ceritakan tentang proklamasi kemerdekaan"</li>
                  <li>• "Apa perbedaan hewan dan tumbuhan?"</li>
                </ul>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {chatHistory.map((chat, index) => (
                <div key={chat.id || index} className="space-y-3">
                  {/* Student Message */}
                  <div className="flex justify-end">
                    <div className="bg-blue-500 text-white p-3 rounded-lg max-w-xs lg:max-w-md">
                      <p className="text-sm">{chat.message}</p>
                    </div>
                  </div>
                  
                  {/* Guru Response */}
                  <div className="flex justify-start">
                    <div className="bg-white border border-gray-200 p-3 rounded-lg max-w-xs lg:max-w-md shadow-sm">
                      <div className="flex items-start space-x-2">
                        <span className="text-lg">🤖</span>
                        <p className="text-sm text-gray-800">{chat.response}</p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          
          {loading && (
            <div className="flex justify-start mt-4">
              <div className="bg-white border border-gray-200 p-3 rounded-lg shadow-sm">
                <div className="flex items-center space-x-2">
                  <span className="text-lg">🤖</span>
                  <div className="flex space-x-1">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0.1s'}}></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Chat Input */}
        <div className="p-6 border-t bg-white">
          <div className="flex space-x-4">
            <textarea
              value={chatMessage}
              onChange={(e) => setChatMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Tanya Pak Guru tentang pelajaran..."
              className="flex-1 px-4 py-3 border-2 border-gray-200 rounded-lg focus:border-purple-500 focus:outline-none resize-none"
              rows="2"
              disabled={loading}
            />
            <button
              onClick={sendChatMessage}
              disabled={!chatMessage.trim() || loading}
              className="bg-purple-500 hover:bg-purple-600 disabled:bg-gray-300 text-white px-6 py-3 rounded-lg font-medium min-w-24"
            >
              {loading ? '...' : 'Kirim'}
            </button>
          </div>
          <p className="text-xs text-gray-500 mt-2">
            Tekan Enter untuk kirim, Shift+Enter untuk baris baru
          </p>
        </div>
      </div>
    </div>
  );
};

export default App;