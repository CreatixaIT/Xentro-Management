'use client';

import { useState, useEffect } from 'react';
import { Clock, Calendar, CheckCircle, AlertCircle, Send, X, Plus, BarChart3, Folder } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import TaskTimer from '@/components/TaskTimer';
import TaskSubtasks from '@/components/TaskSubtasks';
import TaskAttachments from '@/components/TaskAttachments';
import TaskComments from '@/components/TaskComments';

export default function EmployeeTaskClient() {
  const supabase = createClient();
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedTask, setSelectedTask] = useState<any>(null);
  const [selectedAssignment, setSelectedAssignment] = useState<any>(null);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    loadTasks();
    loadUserId();
  }, []);

  const loadUserId = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) setUserId(user.id);
  };

  const loadTasks = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data, error } = await supabase
      .from('tasks')
      .select(`
        *,
        projects (
          id,
          name
        ),
        task_assignments (
          id,
          employee_id,
          start_date,
          due_date,
          status,
          progress_percentage,
          actual_hours,
          completion_notes,
          submitted_at,
          reviewed_by,
          reviewed_at,
          review_notes
        )
      `)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error loading tasks:', error);
    } else {
      // Filter to only show tasks assigned to current user
      const userTasks = data?.filter((task: any) =>
        task.task_assignments.some((a: any) => a.employee_id === user.id)
      ) || [];
      setTasks(userTasks);
    }
    setLoading(false);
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
      task.task_assignments.some((a: any) => a.start_date > today && a.status !== 'COMPLETED')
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
      case 'HIGH': return 'bg-red-100/80 text-red-700 border-red-200';
      case 'URGENT': return 'bg-red-200/80 text-red-800 border-red-300';
      case 'MEDIUM': return 'bg-yellow-100/80 text-yellow-700 border-yellow-200';
      case 'LOW': return 'bg-green-100/80 text-green-700 border-green-200';
      default: return 'bg-gray-100/80 text-gray-700 border-gray-200';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ASSIGNED': return 'bg-blue-100/80 text-blue-700 border-blue-200';
      case 'IN_PROGRESS': return 'bg-purple-100/80 text-purple-700 border-purple-200';
      case 'REVIEW': return 'bg-yellow-100/80 text-yellow-700 border-yellow-200';
      case 'COMPLETED': return 'bg-green-100/80 text-green-700 border-green-200';
      case 'REVISION_REQUESTED': return 'bg-orange-100/80 text-orange-700 border-orange-200';
      case 'CANCELLED': return 'bg-red-100/80 text-red-700 border-red-200';
      default: return 'bg-gray-100/80 text-gray-700 border-gray-200';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-gray-600">Loading tasks...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20 md:pb-0">
      {/* Header */}
      <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-md border border-white/30 p-6">
        <h1 className="text-2xl font-bold text-gray-900">My Tasks</h1>
        <p className="text-gray-600 mt-1">Manage your daily work assignments</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-white/80 backdrop-blur-xl rounded-xl p-4 border border-white/30">
          <div className="text-gray-600 text-sm mb-1">Today</div>
          <div className="text-2xl font-bold text-gray-900">{getTodayTasks().length}</div>
        </div>
        <div className="bg-white/80 backdrop-blur-xl rounded-xl p-4 border border-white/30">
          <div className="text-gray-600 text-sm mb-1">Upcoming</div>
          <div className="text-2xl font-bold text-gray-900">{getUpcomingTasks().length}</div>
        </div>
        <div className="bg-white/80 backdrop-blur-xl rounded-xl p-4 border border-white/30">
          <div className="text-gray-600 text-sm mb-1">In Progress</div>
          <div className="text-2xl font-bold text-purple-600">{getInProgressTasks().length}</div>
        </div>
        <div className="bg-white/80 backdrop-blur-xl rounded-xl p-4 border border-white/30">
          <div className="text-gray-600 text-sm mb-1">Review</div>
          <div className="text-2xl font-bold text-yellow-600">{getPendingReviewTasks().length}</div>
        </div>
        <div className="bg-white/80 backdrop-blur-xl rounded-xl p-4 border border-white/30">
          <div className="text-gray-600 text-sm mb-1">Revision</div>
          <div className="text-2xl font-bold text-orange-600">{getRevisionRequestedTasks().length}</div>
        </div>
        <div className="bg-white/80 backdrop-blur-xl rounded-xl p-4 border border-white/30">
          <div className="text-gray-600 text-sm mb-1">Completed</div>
          <div className="text-2xl font-bold text-green-600">{getCompletedTasks().length}</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 bg-white/80 backdrop-blur-xl rounded-xl p-2 border border-white/30 overflow-x-auto">
        {[
          { id: 'dashboard', label: 'Dashboard', icon: <BarChart3 className="w-4 h-4" /> },
          { id: 'today', label: "Today's Tasks", icon: <Clock className="w-4 h-4" /> },
          { id: 'upcoming', label: 'Upcoming', icon: <Calendar className="w-4 h-4" /> },
          { id: 'in-progress', label: 'In Progress', icon: <Clock className="w-4 h-4" /> },
          { id: 'review', label: 'Review', icon: <Send className="w-4 h-4" /> },
          { id: 'revision', label: 'Revision', icon: <AlertCircle className="w-4 h-4" /> },
          { id: 'completed', label: 'Completed', icon: <CheckCircle className="w-4 h-4" /> },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all duration-200 whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-purple-600 text-white shadow-md'
                : 'text-gray-600 hover:text-gray-900 hover:bg-white/50'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Task Lists */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <TaskSection title="Today's Tasks" tasks={getTodayTasks()} getPriorityColor={getPriorityColor} getStatusColor={getStatusColor} onSelectTask={setSelectedTask} onSelectAssignment={setSelectedAssignment} userId={userId} />
          <TaskSection title="In Progress" tasks={getInProgressTasks()} getPriorityColor={getPriorityColor} getStatusColor={getStatusColor} onSelectTask={setSelectedTask} onSelectAssignment={setSelectedAssignment} userId={userId} />
          <TaskSection title="Pending Review" tasks={getPendingReviewTasks()} getPriorityColor={getPriorityColor} getStatusColor={getStatusColor} onSelectTask={setSelectedTask} onSelectAssignment={setSelectedAssignment} userId={userId} />
          <TaskSection title="Revision Requested" tasks={getRevisionRequestedTasks()} getPriorityColor={getPriorityColor} getStatusColor={getStatusColor} onSelectTask={setSelectedTask} onSelectAssignment={setSelectedAssignment} userId={userId} />
        </div>
      )}

      {activeTab === 'today' && (
        <TaskSection title="Today's Tasks" tasks={getTodayTasks()} getPriorityColor={getPriorityColor} getStatusColor={getStatusColor} onSelectTask={setSelectedTask} onSelectAssignment={setSelectedAssignment} userId={userId} />
      )}

      {activeTab === 'upcoming' && (
        <TaskSection title="Upcoming Tasks" tasks={getUpcomingTasks()} getPriorityColor={getPriorityColor} getStatusColor={getStatusColor} onSelectTask={setSelectedTask} onSelectAssignment={setSelectedAssignment} userId={userId} />
      )}

      {activeTab === 'in-progress' && (
        <TaskSection title="In Progress" tasks={getInProgressTasks()} getPriorityColor={getPriorityColor} getStatusColor={getStatusColor} onSelectTask={setSelectedTask} onSelectAssignment={setSelectedAssignment} userId={userId} />
      )}

      {activeTab === 'review' && (
        <TaskSection title="Pending Review" tasks={getPendingReviewTasks()} getPriorityColor={getPriorityColor} getStatusColor={getStatusColor} onSelectTask={setSelectedTask} onSelectAssignment={setSelectedAssignment} userId={userId} />
      )}

      {activeTab === 'revision' && (
        <TaskSection title="Revision Requested" tasks={getRevisionRequestedTasks()} getPriorityColor={getPriorityColor} getStatusColor={getStatusColor} onSelectTask={setSelectedTask} onSelectAssignment={setSelectedAssignment} userId={userId} />
      )}

      {activeTab === 'completed' && (
        <TaskSection title="Completed Tasks" tasks={getCompletedTasks()} getPriorityColor={getPriorityColor} getStatusColor={getStatusColor} onSelectTask={setSelectedTask} onSelectAssignment={setSelectedAssignment} userId={userId} />
      )}

      {/* Task Detail Modal */}
      {selectedTask && selectedAssignment && (
        <TaskDetailModal task={selectedTask} assignment={selectedAssignment} onClose={() => { setSelectedTask(null); setSelectedAssignment(null); }} onRefresh={loadTasks} />
      )}
    </div>
  );
}

function TaskSection({ title, tasks, getPriorityColor, getStatusColor, onSelectTask, onSelectAssignment, userId }: any) {
  return (
    <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-md border border-white/30 p-6">
      <h2 className="text-xl font-bold text-gray-900 mb-4">{title} ({tasks.length})</h2>
      {tasks.length === 0 ? (
        <div className="text-center py-8 text-gray-400">No tasks</div>
      ) : (
        <div className="space-y-3">
          {tasks.map((task: any) => {
            // Get the user's assignment for this task
            const userAssignment = task.task_assignments.find((a: any) => a.employee_id === userId);
            if (!userAssignment) return null;

            return (
              <div
                key={task.id}
                onClick={() => { onSelectTask(task); onSelectAssignment(userAssignment); }}
                className="bg-white/50 hover:bg-white/80 rounded-xl p-4 border border-white/20 cursor-pointer transition-all duration-200"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    {task.projects?.name && (
                      <div className="mb-1.5">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-700 border border-purple-200">
                          <Folder className="w-3 h-3" />
                          <span>{task.projects.name}</span>
                        </span>
                      </div>
                    )}
                    <h3 className="font-semibold text-gray-900">{task.title}</h3>
                    <p className="text-sm text-gray-600 mt-1 line-clamp-2">{task.description || 'No description'}</p>
                    <div className="flex gap-4 mt-2 text-sm text-gray-500">
                      <span>Start: {task.start_date}</span>
                      <span>Due: {task.due_date}</span>
                      {task.duration_days && <span>Duration: {task.duration_days} days</span>}
                    </div>
                    <div className="flex items-center gap-4 mt-3">
                      <div className="flex-1">
                        <div className="text-sm text-gray-600 mb-1">Progress</div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div
                            className="bg-purple-600 h-2 rounded-full transition-all duration-300"
                            style={{ width: `${userAssignment.progress_percentage ?? 0}%` }}
                          />
                        </div>
                        <div className="text-sm text-gray-500 mt-1">{userAssignment.progress_percentage ?? 0}%</div>
                      </div>
                      <div className="text-sm text-gray-600">
                        <div>Hours</div>
                        <div className="font-medium">{userAssignment.actual_hours}</div>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 ml-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getPriorityColor(task.priority)}`}>
                      {task.priority}
                    </span>
                    <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(userAssignment.status)}`}>
                      {userAssignment.status}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function TaskDetailModal({ task, assignment, onClose, onRefresh }: any) {
  const supabase = createClient();
  const [activeTab, setActiveTab] = useState('details');
  const [dailyUpdates, setDailyUpdates] = useState<any[]>([]);
  const [loadingUpdates, setLoadingUpdates] = useState(false);
  const [progress, setProgress] = useState(assignment.progress_percentage ?? 0);
  const [updateForm, setUpdateForm] = useState({
    update_date: new Date().toISOString().split('T')[0],
    progress_percentage: assignment.progress_percentage ?? 0,
    work_description: '',
    hours_spent: '',
    blockers: '',
  });
  const [completionNotes, setCompletionNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    loadDailyUpdates();
  }, [assignment.id]);

  const loadDailyUpdates = async () => {
    setLoadingUpdates(true);
    const response = await fetch(`/api/task-assignments/${assignment.id}/updates`);
    const data = await response.json();
    setDailyUpdates(data.updates || []);
    setLoadingUpdates(false);
  };

  const handleProgressUpdate = async () => {
    const response = await fetch(`/api/task-assignments/${assignment.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        progress_percentage: progress,
        actual_hours: parseFloat(updateForm.hours_spent) || 0,
      }),
    });

    if (response.ok) {
      onRefresh();
      onClose();
    }
  };

  const handleDailyUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const response = await fetch(`/api/task-assignments/${assignment.id}/updates`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updateForm),
    });

    if (response.ok) {
      setUpdateForm({
        ...updateForm,
        work_description: '',
        hours_spent: '',
        blockers: '',
      });
      loadDailyUpdates();
      onRefresh();
    }
  };

  const handleSubmitForReview = async () => {
    setSubmitting(true);
    setSubmitError('');

    try {
      const response = await fetch(`/api/task-assignments/${assignment.id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completion_notes: completionNotes }),
      });

      const data = await response.json();

      if (!response.ok) {
        setSubmitError(data.error || 'Submission failed. Please try again.');
        setSubmitting(false);
        return;
      }

      // Success
      onRefresh();
      onClose();
    } catch (error) {
      setSubmitError('An unexpected error occurred. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const isOverdue = new Date(assignment.due_date) < new Date() && assignment.status !== 'COMPLETED';
  const canSubmit = progress === 100 && (assignment.status === 'ASSIGNED' || assignment.status === 'IN_PROGRESS' || assignment.status === 'REVISION_REQUESTED');
  const isReadOnly = assignment.status === 'REVIEW' || assignment.status === 'COMPLETED';

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/20 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-white/10 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900">{task.title}</h2>
          <button onClick={onClose} className="text-gray-600 hover:text-gray-900">
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Modal Tabs */}
        <div className="flex gap-2 border-b border-white/10 px-6">
          {['details', 'updates', 'submit'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-3 font-medium transition-all ${
                activeTab === tab
                  ? 'text-purple-600 border-b-2 border-purple-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        <div className="p-6">
          {activeTab === 'details' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Description</h3>
                <p className="text-gray-700">{task.description || 'No description'}</p>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="text-gray-600 text-sm">Priority</div>
                  <div className="text-gray-900 font-medium">{task.priority}</div>
                </div>
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="text-gray-600 text-sm">Category</div>
                  <div className="text-gray-900 font-medium">{task.category || 'N/A'}</div>
                </div>
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="text-gray-600 text-sm">Start Date</div>
                  <div className="text-gray-900 font-medium">{task.start_date}</div>
                </div>
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="text-gray-600 text-sm">Due Date</div>
                  <div className="text-gray-900 font-medium">{task.due_date}</div>
                </div>
              </div>
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="text-gray-600 text-sm mb-2">Progress</div>
                <div className="w-full bg-gray-200 rounded-full h-3">
                  <div
                    className="bg-purple-600 h-3 rounded-full transition-all duration-300"
                    style={{ width: `${assignment.progress_percentage ?? 0}%` }}
                  />
                </div>
                <div className="text-gray-900 font-medium mt-2">{assignment.progress_percentage ?? 0}%</div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="text-gray-600 text-sm">Status</div>
                  <div className="text-gray-900 font-medium">{assignment.status}</div>
                </div>
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="text-gray-600 text-sm">Actual Hours</div>
                  <div className="text-gray-900 font-medium">{assignment.actual_hours}</div>
                </div>
              </div>
              {assignment.review_notes && (
                <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                  <div className="text-orange-800 font-medium mb-2">Review Feedback</div>
                  <p className="text-orange-700">{assignment.review_notes}</p>
                </div>
              )}
              {isOverdue && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                  <div className="text-red-800 font-medium">⚠️ This task is overdue</div>
                </div>
              )}

              {/* Live Timer */}
              {!isReadOnly && (
                <TaskTimer assignmentId={assignment.id} onTimeLogged={onRefresh} />
              )}

              {/* Checklist & Subtasks */}
              <TaskSubtasks taskId={task.id} canManage={false} />

              {/* Attachments / Deliverables */}
              <TaskAttachments taskId={task.id} assignmentId={assignment.id} canUpload={!isReadOnly} />

              {/* Comments & Discussion */}
              <TaskComments taskId={task.id} />
            </div>
          )}

          {activeTab === 'updates' && (
            <div className="space-y-6">
              {!isReadOnly && (
                <div className="bg-gray-50 rounded-xl p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Add Daily Update</h3>
                  <form onSubmit={handleDailyUpdate} className="space-y-4">
                    <div>
                      <label className="block text-gray-700 text-sm mb-2">Date</label>
                      <input
                        type="date"
                        value={updateForm.update_date}
                        onChange={(e) => setUpdateForm({ ...updateForm, update_date: e.target.value })}
                        className="w-full bg-white border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                    <div>
                      <label className="block text-gray-700 text-sm mb-2">Progress (%)</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={updateForm.progress_percentage ?? 0}
                        onChange={(e) => {
                          const value = parseInt(e.target.value);
                          setUpdateForm({ ...updateForm, progress_percentage: isNaN(value) ? 0 : Math.max(0, Math.min(100, value)) });
                        }}
                        className="w-full bg-white border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                    <div>
                      <label className="block text-gray-700 text-sm mb-2">Work Description</label>
                      <textarea
                        value={updateForm.work_description}
                        onChange={(e) => setUpdateForm({ ...updateForm, work_description: e.target.value })}
                        className="w-full bg-white border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                        rows={3}
                        placeholder="Describe the work you performed today..."
                      />
                    </div>
                    <div>
                      <label className="block text-gray-700 text-sm mb-2">Hours Spent</label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={updateForm.hours_spent ?? ''}
                        onChange={(e) => setUpdateForm({ ...updateForm, hours_spent: e.target.value })}
                        className="w-full bg-white border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <label className="block text-gray-700 text-sm mb-2">Blockers (optional)</label>
                      <textarea
                        value={updateForm.blockers}
                        onChange={(e) => setUpdateForm({ ...updateForm, blockers: e.target.value })}
                        className="w-full bg-white border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                        rows={2}
                        placeholder="Any problems preventing progress?"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-lg font-medium transition-all duration-200"
                    >
                      Add Update
                    </button>
                  </form>
                </div>
              )}

              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Update History</h3>
                {loadingUpdates ? (
                  <div className="text-center py-8 text-gray-400">Loading updates...</div>
                ) : dailyUpdates.length === 0 ? (
                  <div className="text-center py-8 text-gray-400">No updates yet</div>
                ) : (
                  <div className="space-y-3">
                    {dailyUpdates.map((update) => (
                      <div key={update.id} className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-gray-900 font-medium">{update.update_date}</span>
                          <span className="text-purple-600 font-medium">{update.progress_percentage ?? 0}%</span>
                        </div>
                        <p className="text-gray-700 text-sm">{update.work_description}</p>
                        <div className="flex gap-4 mt-2 text-sm text-gray-500">
                          <span>Hours: {update.hours_spent}</span>
                          {update.blockers && <span className="text-red-600">⚠️ Blockers: {update.blockers}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'submit' && (
            <div className="space-y-6">
              {assignment.status === 'REVIEW' && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                  <div className="text-yellow-800 font-medium">⏳ Waiting for Review</div>
                  <p className="text-yellow-700 text-sm mt-1">Your submission is being reviewed by the administrator.</p>
                </div>
              )}

              {assignment.status === 'COMPLETED' && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <div className="text-green-800 font-medium">✅ Completed</div>
                  <p className="text-green-700 text-sm mt-1">This task has been approved and completed.</p>
                  <div className="mt-2 text-sm text-green-700">
                    <span>Completed: {assignment.reviewed_at ? new Date(assignment.reviewed_at).toLocaleDateString() : 'N/A'}</span>
                  </div>
                </div>
              )}

              {assignment.status === 'REVISION_REQUESTED' && (
                <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                  <div className="text-orange-800 font-medium">🔄 Revision Requested</div>
                  <p className="text-orange-700 text-sm mt-1">Please address the feedback and resubmit.</p>
                  {assignment.review_notes && (
                    <div className="mt-2 p-3 bg-white rounded border border-orange-200">
                      <p className="text-orange-800 text-sm">{assignment.review_notes}</p>
                    </div>
                  )}
                </div>
              )}

              {canSubmit && (
                <div className="bg-gray-50 rounded-xl p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Submit for Review</h3>
                  {submitError && (
                    <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-2 rounded-lg text-sm">
                      {submitError}
                    </div>
                  )}
                  <div className="mb-4">
                    <label className="block text-gray-700 text-sm mb-2">Completion Notes</label>
                    <textarea
                      value={completionNotes}
                      onChange={(e) => setCompletionNotes(e.target.value)}
                      className="w-full bg-white border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                      rows={3}
                      placeholder="Describe your completed work..."
                    />
                  </div>
                  <button
                    onClick={handleSubmitForReview}
                    disabled={submitting}
                    className="w-full bg-green-600 hover:bg-green-700 disabled:bg-green-800 text-white px-6 py-3 rounded-lg font-medium transition-all duration-200"
                  >
                    {submitting ? 'Submitting...' : 'Submit for Review'}
                  </button>
                </div>
              )}

              {!canSubmit && assignment.status !== 'REVIEW' && assignment.status !== 'COMPLETED' && assignment.status !== 'REVISION_REQUESTED' && (
                <div className="bg-gray-50 rounded-xl p-6">
                  <p className="text-gray-600 text-center">
                    Progress must reach 100% before you can submit for review.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
