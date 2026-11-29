'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Plus, Calendar, UserCheck, Clock, AlertCircle, CheckCircle, Eye, MoreVertical, X, Folder, LayoutGrid, CheckSquare } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import KanbanBoard from '@/components/KanbanBoard';
import TaskSubtasks from '@/components/TaskSubtasks';
import TaskAttachments from '@/components/TaskAttachments';
import TaskComments from '@/components/TaskComments';

export default function TaskManagementClient() {
  const supabase = createClient();
  const [tasks, setTasks] = useState<any[]>([]);
  const [statistics, setStatistics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedPeriod, setSelectedPeriod] = useState('monthly');
  const [selectedProject, setSelectedProject] = useState('all');
  const [projectsList, setProjectsList] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedTask, setSelectedTask] = useState<any>(null);
  const [selectedEmployee, setSelectedEmployee] = useState<string | null>(null);

  useEffect(() => {
    loadProjects();
  }, []);

  useEffect(() => {
    loadTasks();
    loadStatistics();
  }, [selectedPeriod, selectedProject]);

  const loadProjects = async () => {
    try {
      const res = await fetch('/api/projects');
      if (res.ok) {
        const data = await res.json();
        setProjectsList(data.projects || []);
      }
    } catch (e) {
      console.error('Error loading projects list:', e);
    }
  };

  const loadTasks = async () => {
    setLoading(true);
    try {
      const url = selectedProject !== 'all' ? `/api/tasks?project_id=${selectedProject}` : '/api/tasks';
      const response = await fetch(url);
      if (!response.ok) {
        const error = await response.json();
        console.error('Error loading tasks:', error);
        setTasks([]);
        return;
      }
      const data = await response.json();
      setTasks(data.tasks || []);
    } catch (error) {
      console.error('Error loading tasks:', error);
      setTasks([]);
    } finally {
      setLoading(false);
    }
  };

  const loadStatistics = async () => {
    try {
      const response = await fetch(`/api/tasks/statistics?period=${selectedPeriod}`);
      if (!response.ok) {
        const error = await response.json();
        console.error('Error loading statistics:', error);
        setStatistics(null);
        return;
      }
      const data = await response.json();
      setStatistics(data.stats || null);
    } catch (error) {
      console.error('Error loading statistics:', error);
      setStatistics(null);
    }
  };

  const getTodayTasks = () => {
    const today = new Date().toISOString().split('T')[0];
    return tasks.filter(task => 
      task.task_assignments.some((a: any) => 
        a.start_date <= today && a.due_date >= today && a.status !== 'COMPLETED'
      )
    );
  };

  const getUpcomingTasks = () => {
    const today = new Date().toISOString().split('T')[0];
    return tasks.filter(task => 
      task.start_date > today && task.status !== 'COMPLETED'
    );
  };

  const getInProgressTasks = () => {
    return tasks.filter(task => 
      task.task_assignments.some((a: any) => a.status === 'IN_PROGRESS')
    );
  };

  const getPendingReviewTasks = () => {
    return tasks.filter(task => 
      task.task_assignments.some((a: any) => a.status === 'REVIEW')
    );
  };

  const getRevisionRequestedTasks = () => {
    return tasks.filter(task => 
      task.task_assignments.some((a: any) => a.status === 'REVISION_REQUESTED')
    );
  };

  const getCompletedTasks = () => {
    return tasks.filter(task => 
      task.task_assignments.some((a: any) => a.status === 'COMPLETED')
    );
  };

  const getOverdueTasks = () => {
    const today = new Date().toISOString().split('T')[0];
    return tasks.filter(task => 
      task.task_assignments.some((a: any) => 
        a.due_date < today && a.status !== 'COMPLETED'
      )
    );
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'HIGH': return 'bg-red-500/20 text-red-300 border-red-500/30';
      case 'URGENT': return 'bg-red-600/20 text-red-200 border-red-600/30';
      case 'MEDIUM': return 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30';
      case 'LOW': return 'bg-green-500/20 text-green-300 border-green-500/30';
      default: return 'bg-gray-500/20 text-gray-300 border-gray-500/30';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ASSIGNED': return 'bg-blue-500/20 text-blue-300 border-blue-500/30';
      case 'IN_PROGRESS': return 'bg-purple-500/20 text-purple-300 border-purple-500/30';
      case 'REVIEW': return 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30';
      case 'COMPLETED': return 'bg-green-500/20 text-green-300 border-green-500/30';
      case 'REVISION_REQUESTED': return 'bg-orange-500/20 text-orange-300 border-orange-500/30';
      case 'CANCELLED': return 'bg-red-500/20 text-red-300 border-red-500/30';
      default: return 'bg-gray-500/20 text-gray-300 border-gray-500/30';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-white/70">Loading tasks...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20 md:pb-0">
      {/* Header */}
      <div className="bg-white/10 backdrop-blur-xl rounded-2xl shadow-lg border border-white/20 p-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-white">Task Management</h1>
            <p className="text-white/60 mt-1">Create, assign, and monitor daily work tasks</p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-xl font-medium transition-all duration-200 shadow-lg shadow-purple-600/30"
          >
            <Plus className="w-5 h-5" />
            Create Task
          </button>
        </div>
      </div>

      {/* Statistics Cards */}
      {statistics && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 md:gap-4">
          <div className="bg-white/10 backdrop-blur-xl rounded-xl p-3 md:p-4 border border-white/20">
            <div className="text-white/60 text-xs md:text-sm mb-1">Total Assigned</div>
            <div className="text-xl md:text-2xl font-bold text-white">{statistics.total_assigned}</div>
          </div>
          <div className="bg-white/10 backdrop-blur-xl rounded-xl p-3 md:p-4 border border-white/20">
            <div className="text-white/60 text-xs md:text-sm mb-1">Completed</div>
            <div className="text-xl md:text-2xl font-bold text-green-400">{statistics.total_completed}</div>
          </div>
          <div className="bg-white/10 backdrop-blur-xl rounded-xl p-3 md:p-4 border border-white/20">
            <div className="text-white/60 text-xs md:text-sm mb-1">In Progress</div>
            <div className="text-xl md:text-2xl font-bold text-purple-400">{statistics.in_progress}</div>
          </div>
          <div className="bg-white/10 backdrop-blur-xl rounded-xl p-3 md:p-4 border border-white/20">
            <div className="text-white/60 text-xs md:text-sm mb-1">Pending Review</div>
            <div className="text-xl md:text-2xl font-bold text-yellow-400">{statistics.pending_review}</div>
          </div>
          <div className="bg-white/10 backdrop-blur-xl rounded-xl p-3 md:p-4 border border-white/20">
            <div className="text-white/60 text-xs md:text-sm mb-1">Overdue</div>
            <div className="text-xl md:text-2xl font-bold text-red-400">{statistics.overdue}</div>
          </div>
          <div className="bg-white/10 backdrop-blur-xl rounded-xl p-3 md:p-4 border border-white/20">
            <div className="text-white/60 text-xs md:text-sm mb-1">Completion</div>
            <div className="text-xl md:text-2xl font-bold text-green-400">{statistics.completion_percentage}%</div>
          </div>
        </div>
      )}

      {/* Filter Bar (Period & Project) */}
      <div className="flex flex-wrap items-center gap-4 bg-white/10 backdrop-blur-xl rounded-xl p-4 border border-white/20">
        <div className="flex items-center gap-2">
          <span className="text-white/60 text-sm">Period:</span>
          <select
            value={selectedPeriod}
            onChange={(e) => setSelectedPeriod(e.target.value)}
            className="bg-white/10 text-white border border-white/20 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 [&>option]:bg-gray-900"
          >
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-white/60 text-sm">Project:</span>
          <select
            value={selectedProject}
            onChange={(e) => setSelectedProject(e.target.value)}
            className="bg-white/10 text-white border border-white/20 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 [&>option]:bg-gray-900"
          >
            <option value="all">All Projects</option>
            {projectsList.map((p: any) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 bg-white/10 backdrop-blur-xl rounded-xl p-2 border border-white/20 overflow-x-auto">
        {[
          { id: 'dashboard', label: 'Dashboard', icon: <Clock className="w-4 h-4" /> },
          { id: 'kanban', label: 'Kanban Board', icon: <LayoutGrid className="w-4 h-4 text-purple-300" /> },
          { id: 'today', label: "Today's", icon: <CheckCircle className="w-4 h-4" /> },
          { id: 'upcoming', label: 'Upcoming', icon: <Calendar className="w-4 h-4" /> },
          { id: 'in-progress', label: 'In Progress', icon: <Clock className="w-4 h-4" /> },
          { id: 'review', label: 'Review', icon: <Eye className="w-4 h-4" /> },
          { id: 'revision', label: 'Revision', icon: <AlertCircle className="w-4 h-4" /> },
          { id: 'completed', label: 'Completed', icon: <CheckCircle className="w-4 h-4" /> },
          { id: 'overdue', label: 'Overdue', icon: <AlertCircle className="w-4 h-4" /> },
          { id: 'calendar', label: 'Calendar', icon: <Calendar className="w-4 h-4" /> },
          { id: 'portfolio', label: 'Portfolio', icon: <UserCheck className="w-4 h-4" /> },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-3 md:px-4 py-2 rounded-lg transition-all duration-200 whitespace-nowrap text-sm md:text-base ${
              activeTab === tab.id
                ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30'
                : 'text-white/60 hover:text-white hover:bg-white/10'
            }`}
          >
            {tab.icon}
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Task Lists */}
      {activeTab === 'kanban' && (
        <KanbanBoard tasks={tasks} onSelectTask={setSelectedTask} onRefresh={loadTasks} />
      )}

      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <TaskSection title="Today's Tasks" tasks={getTodayTasks()} getPriorityColor={getPriorityColor} getStatusColor={getStatusColor} onSelectTask={setSelectedTask} />
          <TaskSection title="In Progress" tasks={getInProgressTasks()} getPriorityColor={getPriorityColor} getStatusColor={getStatusColor} onSelectTask={setSelectedTask} />
          <TaskSection title="Pending Review" tasks={getPendingReviewTasks()} getPriorityColor={getPriorityColor} getStatusColor={getStatusColor} onSelectTask={setSelectedTask} />
          <TaskSection title="Overdue" tasks={getOverdueTasks()} getPriorityColor={getPriorityColor} getStatusColor={getStatusColor} onSelectTask={setSelectedTask} />
        </div>
      )}

      {activeTab === 'today' && (
        <TaskSection title="Today's Tasks" tasks={getTodayTasks()} getPriorityColor={getPriorityColor} getStatusColor={getStatusColor} onSelectTask={setSelectedTask} />
      )}

      {activeTab === 'upcoming' && (
        <TaskSection title="Upcoming Tasks" tasks={getUpcomingTasks()} getPriorityColor={getPriorityColor} getStatusColor={getStatusColor} onSelectTask={setSelectedTask} />
      )}

      {activeTab === 'in-progress' && (
        <TaskSection title="In Progress" tasks={getInProgressTasks()} getPriorityColor={getPriorityColor} getStatusColor={getStatusColor} onSelectTask={setSelectedTask} />
      )}

      {activeTab === 'review' && (
        <ReviewSection tasks={getPendingReviewTasks()} getPriorityColor={getPriorityColor} getStatusColor={getStatusColor} onRefresh={loadTasks} />
      )}

      {activeTab === 'revision' && (
        <TaskSection title="Revision Requested" tasks={getRevisionRequestedTasks()} getPriorityColor={getPriorityColor} getStatusColor={getStatusColor} onSelectTask={setSelectedTask} />
      )}

      {activeTab === 'completed' && (
        <TaskSection title="Completed Tasks" tasks={getCompletedTasks()} getPriorityColor={getPriorityColor} getStatusColor={getStatusColor} onSelectTask={setSelectedTask} />
      )}

      {activeTab === 'overdue' && (
        <TaskSection title="Overdue Tasks" tasks={getOverdueTasks()} getPriorityColor={getPriorityColor} getStatusColor={getStatusColor} onSelectTask={setSelectedTask} />
      )}

      {activeTab === 'calendar' && (
        <CalendarView onRefresh={loadTasks} />
      )}

      {activeTab === 'portfolio' && (
        <PortfolioView selectedEmployee={selectedEmployee} onSelectEmployee={setSelectedEmployee} />
      )}

      {/* Create Task Modal */}
      {showCreateModal && (
        <CreateTaskModal onClose={() => setShowCreateModal(false)} onSuccess={loadTasks} />
      )}

      {/* Task Detail Modal */}
      {selectedTask && (
        <TaskDetailModal task={selectedTask} onClose={() => setSelectedTask(null)} onRefresh={loadTasks} />
      )}
    </div>
  );
}

function TaskSection({ title, tasks, getPriorityColor, getStatusColor, onSelectTask }: any) {
  return (
    <div className="bg-white/10 backdrop-blur-xl rounded-2xl shadow-lg border border-white/20 p-4 md:p-6">
      <h2 className="text-lg md:text-xl font-bold text-white mb-4">{title} ({tasks.length})</h2>
      {tasks.length === 0 ? (
        <div className="text-center py-8 text-white/40">No tasks</div>
      ) : (
        <div className="space-y-3">
          {tasks.map((task: any) => (
            <div
              key={task.id}
              onClick={() => onSelectTask(task)}
              className="bg-white/5 hover:bg-white/10 rounded-xl p-3 md:p-4 border border-white/10 cursor-pointer transition-all duration-200"
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    {task.projects?.name && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                        <Folder className="w-3 h-3" />
                        <span>{task.projects.name}</span>
                      </span>
                    )}
                    {task.category && (
                      <span className="text-[11px] text-white/40">#{task.category}</span>
                    )}
                  </div>
                  <h3 className="font-semibold text-white truncate">{task.title}</h3>
                  <p className="text-sm text-white/60 mt-1 line-clamp-2">{task.description || 'No description'}</p>
                  <div className="flex flex-wrap gap-2 mt-2 text-xs md:text-sm text-white/50">
                    <span>Start: {task.start_date}</span>
                    <span>Due: {task.due_date}</span>
                    {task.duration_days && <span>Duration: {task.duration_days} days</span>}
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    {task.task_assignments.slice(0, 3).map((assignment: any) => (
                      <div
                        key={assignment.id}
                        className="bg-white/10 rounded-lg px-2 py-1 md:px-3 md:py-2 text-xs md:text-sm"
                      >
                        <div className="text-white font-medium truncate">{assignment.profiles.full_name}</div>
                        <div className="text-white/60">{assignment.progress_percentage ?? 0}%</div>
                      </div>
                    ))}
                    {task.task_assignments.length > 3 && (
                      <div className="bg-white/10 rounded-lg px-2 py-1 md:px-3 md:py-2 text-xs md:text-sm text-white/60">
                        +{task.task_assignments.length - 3} more
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex flex-row sm:flex-col gap-2">
                  <span className={`px-2 py-1 md:px-3 md:py-1 rounded-full text-xs font-medium border ${getPriorityColor(task.priority)}`}>
                    {task.priority}
                  </span>
                  <span className={`px-2 py-1 md:px-3 md:py-1 rounded-full text-xs font-medium border ${getStatusColor(task.status)}`}>
                    {task.status}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ReviewSection({ tasks, getPriorityColor, getStatusColor, onRefresh }: any) {
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewError, setReviewError] = useState('');

  const handleReview = async (assignmentId: string, action: string) => {
    setReviewing(assignmentId);
    setReviewError('');

    try {
      const response = await fetch(`/api/task-assignments/${assignmentId}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, review_notes: reviewNotes }),
      });

      const data = await response.json();

      if (!response.ok) {
        setReviewError(data.error || 'Review action failed');
        setReviewing(null);
        return;
      }

      setReviewNotes('');
      onRefresh();
    } catch (error) {
      setReviewError('An unexpected error occurred');
    } finally {
      setReviewing(null);
    }
  };

  const reviewAssignments = tasks.flatMap((task: any) => 
    task.task_assignments
      .filter((a: any) => a.status === 'REVIEW')
      .map((a: any) => ({ ...a, task }))
  );

  return (
    <div className="bg-white/10 backdrop-blur-xl rounded-2xl shadow-lg border border-white/20 p-4 md:p-6">
      <h2 className="text-lg md:text-xl font-bold text-white mb-4">Pending Review ({reviewAssignments.length})</h2>
      {reviewAssignments.length === 0 ? (
        <div className="text-center py-8 text-white/40">No pending reviews</div>
      ) : (
        <div className="space-y-4">
          {reviewAssignments.map((item: any) => (
            <div key={item.id} className="bg-white/5 rounded-xl p-3 md:p-4 border border-white/10">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-3">
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-white truncate">{item.task.title}</h3>
                  <p className="text-sm text-white/80">{item.profiles.full_name}</p>
                  <div className="flex flex-wrap gap-2 mt-2 text-xs md:text-sm text-white/60">
                    <span>Progress: {item.progress_percentage ?? 0}%</span>
                    <span>Hours: {item.actual_hours ?? 0} hrs</span>
                    {item.submitted_at && (
                      <span>Submitted: {new Date(item.submitted_at).toLocaleDateString()}</span>
                    )}
                  </div>
                </div>
                <span className={`px-2 py-1 md:px-3 md:py-1 rounded-full text-xs font-medium border ${getStatusColor(item.status)}`}>
                  {item.status}
                </span>
              </div>
              {item.completion_notes && (
                <div className="bg-white/5 rounded-lg p-2 md:p-3 mb-3">
                  <p className="text-sm text-white/80">{item.completion_notes}</p>
                </div>
              )}
              {reviewError && (
                <div className="mb-3 bg-red-500/20 border border-red-500 text-red-200 px-4 py-2 rounded-lg text-sm">
                  {reviewError}
                </div>
              )}
              <div className="mb-3">
                <textarea
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Add review notes (optional)..."
                  className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                  rows={2}
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => handleReview(item.id, 'APPROVE')}
                  disabled={reviewing === item.id}
                  className="flex-1 bg-green-600 hover:bg-green-700 disabled:bg-green-800 text-white px-3 md:px-4 py-2 rounded-lg font-medium transition-all duration-200 text-sm md:text-base"
                >
                  {reviewing === item.id ? 'Processing...' : 'Approve'}
                </button>
                <button
                  onClick={() => handleReview(item.id, 'REQUEST_REVISION')}
                  disabled={reviewing === item.id}
                  className="flex-1 bg-orange-600 hover:bg-orange-700 disabled:bg-orange-800 text-white px-3 md:px-4 py-2 rounded-lg font-medium transition-all duration-200 text-sm md:text-base"
                >
                  {reviewing === item.id ? 'Processing...' : 'Request Revision'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CreateTaskModal({ onClose, onSuccess }: any) {
  const [loading, setLoading] = useState(false);
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [employees, setEmployees] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [showEmployeeDropdown, setShowEmployeeDropdown] = useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: '',
    priority: 'MEDIUM',
    project_id: '',
    start_date: '',
    due_date: '',
    assigned_employees: [] as string[],
  });

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowEmployeeDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    loadEmployees();
    loadProjects();
  }, []);

  const loadProjects = async () => {
    try {
      const res = await fetch('/api/projects');
      if (res.ok) {
        const data = await res.json();
        setProjects(data.projects || []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const loadEmployees = async () => {
    setLoadingEmployees(true);
    const supabase = createClient();
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, username, role, status')
      .eq('role', 'EMPLOYEE')
      .eq('status', 'ACTIVE')
      .order('full_name', { ascending: true });

    if (error) {
      console.error('Error loading employees:', error);
    } else {
      setEmployees(data || []);
    }
    setLoadingEmployees(false);
  };

  const filteredEmployees = employees.filter(emp =>
    emp.full_name.toLowerCase().includes(employeeSearch.toLowerCase()) ||
    emp.username.toLowerCase().includes(employeeSearch.toLowerCase())
  );

  const toggleEmployee = (employeeId: string) => {
    if (formData.assigned_employees.includes(employeeId)) {
      setFormData({
        ...formData,
        assigned_employees: formData.assigned_employees.filter(id => id !== employeeId)
      });
    } else {
      setFormData({
        ...formData,
        assigned_employees: [...formData.assigned_employees, employeeId]
      });
    }
    // Close dropdown after selection
    setShowEmployeeDropdown(false);
  };

  const removeEmployee = (employeeId: string) => {
    setFormData({
      ...formData,
      assigned_employees: formData.assigned_employees.filter(id => id !== employeeId)
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        onSuccess();
        onClose();
      } else {
        const error = await response.json();
        console.error('Error creating task:', error);
        alert('Failed to create task. Please try again.');
      }
    } catch (error) {
      console.error('Error creating task:', error);
      alert('Failed to create task. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-gray-900/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/20 w-full max-w-2xl max-h-[calc(100dvh-32px)] flex flex-col">
        <div className="p-4 md:p-6 border-b border-white/10 flex items-center justify-between shrink-0">
          <h2 className="text-xl md:text-2xl font-bold text-white">Create New Task</h2>
          <button onClick={onClose} className="text-white/60 hover:text-white">
            <X className="w-6 h-6" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-4 md:p-6 space-y-4 overflow-y-auto flex-1">
          <div>
            <label className="block text-white/80 text-sm mb-2">Title *</label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500"
              placeholder="Task title"
            />
          </div>
          <div>
            <label className="block text-white/80 text-sm mb-2">Description</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500"
              rows={3}
              placeholder="Task description and instructions"
            />
          </div>

          <div>
            <label className="block text-white/80 text-sm mb-2">Assign to Project (Optional)</label>
            <select
              value={formData.project_id}
              onChange={(e) => setFormData({ ...formData, project_id: e.target.value })}
              className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500 [&>option]:bg-gray-900"
            >
              <option value="">-- Independent Task (No Project) --</option>
              {projects.map((p: any) => (
                <option key={p.id} value={p.id}>📁 {p.name}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-white/80 text-sm mb-2">Priority</label>
              <select
                value={formData.priority}
                onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>
            <div>
              <label className="block text-white/80 text-sm mb-2">Category</label>
              <input
                type="text"
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500"
                placeholder="e.g., Daily Work, Maintenance"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-white/80 text-sm mb-2">Start Date</label>
              <input
                type="date"
                value={formData.start_date}
                onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
            <div>
              <label className="block text-white/80 text-sm mb-2">Due Date *</label>
              <input
                type="date"
                required
                value={formData.due_date}
                onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
          </div>
          <div>
            <label className="block text-white/80 text-sm mb-2">Assigned Employees</label>
            <div className="relative" ref={dropdownRef}>
              <div
                onClick={() => setShowEmployeeDropdown(!showEmployeeDropdown)}
                className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500 cursor-pointer min-h-[48px]"
              >
                {formData.assigned_employees.length === 0 ? (
                  <span className="text-white/40">Select employees...</span>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {formData.assigned_employees.map(empId => {
                      const emp = employees.find(e => e.id === empId);
                      return emp ? (
                        <span
                          key={empId}
                          className="bg-purple-600/30 text-purple-200 px-3 py-1 rounded-full text-sm flex items-center gap-2"
                        >
                          {emp.full_name}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeEmployee(empId);
                            }}
                            className="hover:text-white"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </span>
                      ) : null;
                    })}
                  </div>
                )}
              </div>
              
              {showEmployeeDropdown && (
                <div className="absolute z-10 w-full mt-2 bg-gray-900/95 backdrop-blur-xl rounded-xl border border-white/20 shadow-2xl max-h-64 overflow-y-auto">
                  <div className="p-3 border-b border-white/10">
                    <input
                      type="text"
                      placeholder="Search employees..."
                      value={employeeSearch}
                      onChange={(e) => setEmployeeSearch(e.target.value)}
                      className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>
                  {loadingEmployees ? (
                    <div className="p-4 text-center text-white/60">Loading employees...</div>
                  ) : filteredEmployees.length === 0 ? (
                    <div className="p-4 text-center text-white/40">
                      {employeeSearch ? 'No employees found' : 'No active employees available'}
                    </div>
                  ) : (
                    <div className="py-2">
                      {filteredEmployees.map((emp) => (
                        <div
                          key={emp.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleEmployee(emp.id);
                          }}
                          className="px-4 py-3 hover:bg-white/10 cursor-pointer flex items-center justify-between"
                        >
                          <div>
                            <div className="text-white font-medium">{emp.full_name}</div>
                            <div className="text-white/60 text-sm">@{emp.username}</div>
                          </div>
                          {formData.assigned_employees.includes(emp.id) && (
                            <CheckCircle className="w-5 h-5 text-green-400" />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
            <p className="text-white/40 text-xs mt-1">Select active employees to assign this task</p>
          </div>
          <div className="flex gap-3 justify-end pt-4 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-3 rounded-lg text-white/60 hover:text-white transition-all duration-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="bg-purple-600 hover:bg-purple-700 disabled:bg-purple-800 text-white px-6 py-3 rounded-lg font-medium transition-all duration-200"
            >
              {loading ? 'Creating...' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function TaskDetailModal({ task, onClose, onRefresh }: any) {
  const [assignmentUpdates, setAssignmentUpdates] = useState<Record<string, any[]>>({});
  const [loadingUpdates, setLoadingUpdates] = useState<Record<string, boolean>>({});
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [submittingReview, setSubmittingReview] = useState<Record<string, boolean>>({});
  const [showEditForm, setShowEditForm] = useState(false);
  const [editForm, setEditForm] = useState({
    title: task.title,
    description: task.description,
    category: task.category,
    priority: task.priority,
    due_date: task.due_date,
  });
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    task.task_assignments.forEach((assignment: any) => {
      loadAssignmentUpdates(assignment.id);
    });
  }, [task]);

  const loadAssignmentUpdates = async (assignmentId: string) => {
    setLoadingUpdates(prev => ({ ...prev, [assignmentId]: true }));
    try {
      const response = await fetch(`/api/task-assignments/${assignmentId}/updates`);
      const data = await response.json();
      setAssignmentUpdates(prev => ({ ...prev, [assignmentId]: data.updates || [] }));
    } catch (error) {
      console.error('Error loading updates:', error);
    } finally {
      setLoadingUpdates(prev => ({ ...prev, [assignmentId]: false }));
    }
  };

  const handleReview = async (assignmentId: string, action: 'APPROVE' | 'REQUEST_REVISION') => {
    setSubmittingReview(prev => ({ ...prev, [assignmentId]: true }));
    try {
      const response = await fetch(`/api/task-assignments/${assignmentId}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          review_notes: reviewNotes[assignmentId] || '',
        }),
      });

      if (response.ok) {
        onRefresh();
        loadAssignmentUpdates(assignmentId);
      }
    } catch (error) {
      console.error('Error reviewing assignment:', error);
    } finally {
      setSubmittingReview(prev => ({ ...prev, [assignmentId]: false }));
    }
  };

  const handleEditTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditing(true);
    try {
      const response = await fetch(`/api/tasks/${task.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm),
      });

      if (response.ok) {
        onRefresh();
        setShowEditForm(false);
      } else {
        alert('Failed to update task');
      }
    } catch (error) {
      console.error('Error updating task:', error);
      alert('Failed to update task');
    } finally {
      setEditing(false);
    }
  };

  const handleDeleteTask = async () => {
    setDeleting(true);
    try {
      const response = await fetch(`/api/tasks/${task.id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        onRefresh();
        onClose();
      } else {
        alert('Failed to delete task');
      }
    } catch (error) {
      console.error('Error deleting task:', error);
      alert('Failed to delete task');
    } finally {
      setDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-gray-900/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/20 w-full max-w-4xl max-h-[calc(100dvh-32px)] flex flex-col">
        <div className="p-4 md:p-6 border-b border-white/10 flex items-center justify-between shrink-0">
          <h2 className="text-xl md:text-2xl font-bold text-white truncate">{task.title}</h2>
          <div className="flex items-center gap-2">
            {!showEditForm && (
              <>
                <button
                  onClick={() => setShowEditForm(true)}
                  className="text-white/60 hover:text-white px-2 md:px-3 py-1 rounded-lg hover:bg-white/10 transition-all text-sm md:text-base"
                >
                  Edit
                </button>
                <button
                  onClick={() => setShowDeleteConfirm(true)}
                  className="text-red-400 hover:text-red-300 px-2 md:px-3 py-1 rounded-lg hover:bg-red-500/10 transition-all text-sm md:text-base"
                >
                  Delete
                </button>
              </>
            )}
            <button onClick={onClose} className="text-white/60 hover:text-white">
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>
        <div className="p-4 md:p-6 space-y-6 overflow-y-auto flex-1">
          {showEditForm ? (
            <form onSubmit={handleEditTask} className="space-y-4">
              <div>
                <label className="block text-white/80 text-sm mb-2">Title</label>
                <input
                  type="text"
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  required
                />
              </div>
              <div>
                <label className="block text-white/80 text-sm mb-2">Description</label>
                <textarea
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  rows={3}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-white/80 text-sm mb-2">Priority</label>
                  <select
                    value={editForm.priority}
                    onChange={(e) => setEditForm({ ...editForm, priority: e.target.value })}
                    className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
                <div>
                  <label className="block text-white/80 text-sm mb-2">Category</label>
                  <input
                    type="text"
                    value={editForm.category}
                    onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                    className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-white/80 text-sm mb-2">Due Date</label>
                <input
                  type="date"
                  value={editForm.due_date}
                  onChange={(e) => setEditForm({ ...editForm, due_date: e.target.value })}
                  className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  required
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowEditForm(false)}
                  className="px-4 py-2 rounded-lg text-white/60 hover:text-white transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editing}
                  className="bg-purple-600 hover:bg-purple-700 disabled:bg-purple-800 text-white px-4 py-2 rounded-lg font-medium transition-all"
                >
                  {editing ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          ) : (
            <>
              <div>
                <h3 className="text-lg font-semibold text-white mb-2">Description</h3>
                <p className="text-white/80">{task.description || 'No description'}</p>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
                <div className="bg-white/5 rounded-lg p-3 md:p-4">
                  <div className="text-white/60 text-xs md:text-sm mb-1">Priority</div>
                  <div className="text-white font-medium text-sm md:text-base">{task.priority}</div>
                </div>
                <div className="bg-white/5 rounded-lg p-3 md:p-4">
                  <div className="text-white/60 text-xs md:text-sm mb-1">Category</div>
                  <div className="text-white font-medium text-sm md:text-base truncate">{task.category || 'N/A'}</div>
                </div>
                <div className="bg-white/5 rounded-lg p-3 md:p-4">
                  <div className="text-white/60 text-xs md:text-sm mb-1">Start Date</div>
                  <div className="text-white font-medium text-sm md:text-base">{task.start_date}</div>
                </div>
                <div className="bg-white/5 rounded-lg p-3 md:p-4">
                  <div className="text-white/60 text-xs md:text-sm mb-1">Due Date</div>
                  <div className="text-white font-medium text-sm md:text-base">{task.due_date}</div>
                </div>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white mb-4">Assignments</h3>
                <div className="space-y-4">
                  {task.task_assignments.map((assignment: any) => (
                    <div key={assignment.id} className="bg-white/5 rounded-lg p-3 md:p-4 border border-white/10">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-white font-medium">{assignment.profiles?.full_name || 'Unknown'}</span>
                        <span className={`text-sm px-2 py-1 rounded ${
                          assignment.status === 'COMPLETED' ? 'bg-green-500/20 text-green-400' :
                          assignment.status === 'REVIEW' ? 'bg-yellow-500/20 text-yellow-400' :
                          assignment.status === 'REVISION_REQUESTED' ? 'bg-orange-500/20 text-orange-400' :
                          'bg-blue-500/20 text-blue-400'
                        }`}>
                          {assignment.status}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-3 md:gap-4 text-sm mb-4">
                        <div>
                          <span className="text-white/60">Progress:</span>
                          <span className="text-white ml-2">{assignment.progress_percentage ?? 0}%</span>
                        </div>
                        <div>
                          <span className="text-white/60">Hours:</span>
                          <span className="text-white ml-2">{assignment.actual_hours ?? 0} hrs</span>
                        </div>
                        <div>
                          <span className="text-white/60">Due:</span>
                          <span className="text-white ml-2">{assignment.due_date}</span>
                        </div>
                      </div>

                      {/* Daily Updates */}
                      <div className="mt-4">
                        <h4 className="text-white/80 text-sm font-medium mb-2">Progress History</h4>
                        {loadingUpdates[assignment.id] ? (
                          <div className="text-white/60 text-sm">Loading updates...</div>
                        ) : assignmentUpdates[assignment.id]?.length > 0 ? (
                          <div className="space-y-2 max-h-48 overflow-y-auto">
                            {assignmentUpdates[assignment.id].map((update: any) => (
                              <div key={update.id} className="bg-white/5 rounded p-3 text-sm">
                                <div className="flex items-center justify-between mb-1">
                                  <span className="text-white/80">{update.update_date}</span>
                                  <span className="text-purple-400">{update.progress_percentage ?? 0}%</span>
                                </div>
                                <p className="text-white/70">{update.work_description || 'No description'}</p>
                                {update.hours_spent && (
                                  <div className="text-white/60 text-xs mt-1">Hours: {update.hours_spent}</div>
                                )}
                                {update.blockers && (
                                  <div className="text-red-400 text-xs mt-1">Blockers: {update.blockers}</div>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-white/60 text-sm">No updates yet</div>
                        )}
                      </div>

                      {/* Submission Info */}
                      {assignment.submitted_at && (
                        <div className="mt-3 bg-yellow-500/10 border border-yellow-500/20 rounded p-2 text-sm">
                          <div className="text-yellow-400">Submitted: {new Date(assignment.submitted_at).toLocaleDateString()}</div>
                          {assignment.completion_notes && (
                            <div className="text-white/70 mt-1">{assignment.completion_notes}</div>
                          )}
                        </div>
                      )}

                      {/* Review Info */}
                      {assignment.reviewed_at && (
                        <div className="mt-3 bg-green-500/10 border border-green-500/20 rounded p-2 text-sm">
                          <div className="text-green-400">Reviewed: {new Date(assignment.reviewed_at).toLocaleDateString()}</div>
                          {assignment.review_notes && (
                            <div className="text-white/70 mt-1">{assignment.review_notes}</div>
                          )}
                        </div>
                      )}

                      {/* Review Actions */}
                      {assignment.status === 'REVIEW' && (
                        <div className="mt-4 border-t border-white/10 pt-4">
                          <h4 className="text-white/80 text-sm font-medium mb-2">Review Actions</h4>
                          <textarea
                            value={reviewNotes[assignment.id] || ''}
                            onChange={(e) => setReviewNotes(prev => ({ ...prev, [assignment.id]: e.target.value }))}
                            placeholder="Add review notes (optional)..."
                            className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-white text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-purple-500"
                            rows={2}
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleReview(assignment.id, 'APPROVE')}
                              disabled={submittingReview[assignment.id]}
                              className="flex-1 bg-green-600 hover:bg-green-700 disabled:bg-green-800 text-white px-3 md:px-4 py-2 rounded-lg text-sm font-medium transition-all"
                            >
                              {submittingReview[assignment.id] ? 'Processing...' : 'Approve'}
                            </button>
                            <button
                              onClick={() => handleReview(assignment.id, 'REQUEST_REVISION')}
                              disabled={submittingReview[assignment.id]}
                              className="flex-1 bg-orange-600 hover:bg-orange-700 disabled:bg-orange-800 text-white px-3 md:px-4 py-2 rounded-lg text-sm font-medium transition-all"
                            >
                              {submittingReview[assignment.id] ? 'Processing...' : 'Request Revision'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Task Subtasks, Attachments, and Discussion */}
              <div className="space-y-6 pt-4 border-t border-white/10">
                <TaskSubtasks taskId={task.id} canManage={true} />
                <TaskAttachments taskId={task.id} canUpload={true} />
                <TaskComments taskId={task.id} />
              </div>
            </>
          )}
        </div>
      </div>
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 rounded-2xl p-6 max-w-md w-full border border-white/20">
            <h3 className="text-xl font-bold text-white mb-4">Delete Task</h3>
            <p className="text-white/80 mb-6">
              Are you sure you want to delete "{task.title}"? This action cannot be undone.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 rounded-lg text-white/60 hover:text-white transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteTask}
                disabled={deleting}
                className="bg-red-600 hover:bg-red-700 disabled:bg-red-800 text-white px-4 py-2 rounded-lg font-medium transition-all"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CalendarView({ onRefresh }: any) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [calendarTasks, setCalendarTasks] = useState<any[]>([]);

  useEffect(() => {
    loadCalendarData();
  }, [currentDate]);

  const loadCalendarData = async () => {
    const startOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).toISOString().split('T')[0];
    const endOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).toISOString().split('T')[0];

    const response = await fetch(`/api/tasks/calendar?start_date=${startOfMonth}&end_date=${endOfMonth}`);
    const data = await response.json();
    setCalendarTasks(data.tasks || []);
  };

  const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay();

  return (
    <div className="bg-white/10 backdrop-blur-xl rounded-2xl shadow-lg border border-white/20 p-6">
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))}
          className="text-white hover:text-white/80"
        >
          Previous
        </button>
        <h2 className="text-xl font-bold text-white">
          {currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </h2>
        <button
          onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))}
          className="text-white hover:text-white/80"
        >
          Next
        </button>
      </div>
      <div className="grid grid-cols-7 gap-2 mb-4">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
          <div key={day} className="text-center text-white/60 font-medium py-2">{day}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-2">
        {Array.from({ length: firstDayOfMonth }).map((_, i) => (
          <div key={`empty-${i}`} className="h-24" />
        ))}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const day = i + 1;
          const dateStr = new Date(currentDate.getFullYear(), currentDate.getMonth(), day).toISOString().split('T')[0];
          const dayTasks = calendarTasks.filter((t: any) => t.start_date <= dateStr && t.due_date >= dateStr);

          return (
            <div
              key={day}
              className="h-24 bg-white/5 hover:bg-white/10 rounded-lg p-2 border border-white/10 transition-all duration-200"
            >
              <div className="text-white font-medium mb-1">{day}</div>
              <div className="space-y-1 overflow-y-auto">
                {dayTasks.slice(0, 2).map((task: any) => (
                  <div
                    key={task.id}
                    className="text-xs text-white/70 truncate"
                    title={task.title}
                  >
                    {task.title}
                  </div>
                ))}
                {dayTasks.length > 2 && (
                  <div className="text-xs text-white/50">+{dayTasks.length - 2} more</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PortfolioView({ selectedEmployee, onSelectEmployee }: any) {
  const [employees, setEmployees] = useState<any[]>([]);
  const [portfolio, setPortfolio] = useState<any[]>([]);

  useEffect(() => {
    loadEmployees();
  }, []);

  useEffect(() => {
    if (selectedEmployee) {
      loadPortfolio();
    }
  }, [selectedEmployee]);

  const loadEmployees = async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from('profiles')
      .select('id, full_name, username, role')
      .eq('role', 'EMPLOYEE');
    setEmployees(data || []);
  };

  const loadPortfolio = async () => {
    const response = await fetch(`/api/portfolio?employee=${selectedEmployee}`);
    const data = await response.json();
    setPortfolio(data.assignments || []);
  };

  return (
    <div className="bg-white/10 backdrop-blur-xl rounded-2xl shadow-lg border border-white/20 p-6">
      <div className="mb-6">
        <label className="block text-white/80 text-sm mb-2">Select Employee</label>
        <select
          value={selectedEmployee || ''}
          onChange={(e) => onSelectEmployee(e.target.value)}
          className="w-full bg-white/10 text-white border border-white/20 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500"
        >
          <option value="">Choose an employee...</option>
          {employees.map((emp) => (
            <option key={emp.id} value={emp.id}>{emp.full_name}</option>
          ))}
        </select>
      </div>
      {selectedEmployee && (
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-white">Completed Work ({portfolio.length})</h2>
          {portfolio.length === 0 ? (
            <div className="text-center py-8 text-white/40">No completed work</div>
          ) : (
            portfolio.map((item: any) => (
              <div key={item.id} className="bg-white/5 rounded-xl p-4 border border-white/10">
                <h3 className="font-semibold text-white">{item.tasks.title}</h3>
                <p className="text-sm text-white/60 mt-1 line-clamp-2">{item.tasks.description || 'No description'}</p>
                <div className="flex gap-4 mt-2 text-sm text-white/50">
                  <span>Completed: {item.reviewed_at ? new Date(item.reviewed_at).toLocaleDateString() : 'N/A'}</span>
                  <span>Hours: {item.actual_hours ?? 0} hrs</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
