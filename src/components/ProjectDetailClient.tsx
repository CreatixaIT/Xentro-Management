'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { 
  ArrowLeft, 
  Folder, 
  CheckCircle2, 
  Clock, 
  Users, 
  Plus, 
  Calendar, 
  DollarSign, 
  AlertCircle, 
  Edit2, 
  Trash2, 
  RefreshCw,
  X,
  Flag,
  CheckSquare
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

interface ProjectDetailClientProps {
  projectId: string;
  isAdmin?: boolean;
}

export default function ProjectDetailClient({ projectId, isAdmin = false }: ProjectDetailClientProps) {
  const router = useRouter();
  const [project, setProject] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'tasks' | 'milestones' | 'team'>('tasks');
  const [refreshing, setRefreshing] = useState(false);
  
  // Modals
  const [showAddMilestone, setShowAddMilestone] = useState(false);
  const [showAddMember, setShowAddMember] = useState(false);
  const [showCreateTask, setShowCreateTask] = useState(false);

  useEffect(() => {
    loadProject();
  }, [projectId]);

  const loadProject = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/projects/${projectId}`);
      if (res.ok) {
        const data = await res.json();
        setProject(data.project);
      }
    } catch (err) {
      console.error('Error loading project details:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRecalculate = async () => {
    setRefreshing(true);
    try {
      await fetch(`/api/projects/${projectId}/recalculate`, { method: 'POST' });
      await loadProject();
    } catch (err) {
      console.error('Recalculate failed:', err);
    } finally {
      setRefreshing(false);
    }
  };

  const handleDeleteProject = async () => {
    if (!project) return;
    if (!confirm(`Are you sure you want to delete project "${project.name}"?`)) return;

    try {
      const res = await fetch(`/api/projects/${projectId}`, { method: 'DELETE' });
      if (res.ok) {
        router.push(isAdmin ? '/admin/projects' : '/projects');
      } else {
        const error = await res.json();
        alert(error.error || 'Failed to delete project');
      }
    } catch (err) {
      console.error('Delete failed:', err);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ACTIVE': return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
      case 'ON_HOLD': return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
      case 'COMPLETED': return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
      case 'CANCELLED': return 'bg-rose-500/20 text-rose-400 border-rose-500/30';
      default: return 'bg-white/10 text-white/70 border-white/20';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'URGENT': return 'bg-rose-500/20 text-rose-400 border-rose-500/30';
      case 'HIGH': return 'bg-orange-500/20 text-orange-400 border-orange-500/30';
      case 'MEDIUM': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
      case 'LOW': return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
      default: return 'bg-white/10 text-white/70 border-white/20';
    }
  };

  if (loading) {
    return (
      <div className="text-center py-24 text-white/50">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-purple-400 mb-3" />
        <p>Loading project details...</p>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="bg-white/10 backdrop-blur-xl rounded-2xl border border-white/20 p-12 text-center my-8">
        <AlertCircle className="w-12 h-12 text-rose-400 mx-auto mb-3" />
        <h2 className="text-xl font-bold text-white">Project Not Found</h2>
        <p className="text-white/60 text-sm mt-1">This project does not exist or you do not have permission to view it.</p>
        <Link
          href={isAdmin ? '/admin/projects' : '/projects'}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-sm font-medium"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Projects
        </Link>
      </div>
    );
  }

  const stats = project.stats || { total: 0, completed: 0, in_progress: 0, review: 0, todo: 0 };
  const progress = project.progress ?? 0;

  return (
    <div className="space-y-6 pb-20 md:pb-6">
      {/* Top Navigation Back */}
      <div className="flex items-center justify-between">
        <Link
          href={isAdmin ? '/admin/projects' : '/projects'}
          className="inline-flex items-center gap-2 text-white/70 hover:text-white text-sm font-medium transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Projects
        </Link>

        {isAdmin && (
          <div className="flex items-center gap-2">
            <button
              onClick={handleRecalculate}
              disabled={refreshing}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-medium transition-colors"
              title="Refresh and auto-recalculate progress & hours from tasks"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Sync Stats</span>
            </button>
            <button
              onClick={handleDeleteProject}
              className="p-2 text-white/50 hover:text-rose-400 hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
              title="Delete Project"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Main Project Hero Banner */}
      <div className="bg-white/10 backdrop-blur-xl rounded-2xl shadow-xl border border-white/20 p-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                {project.category || 'GENERAL'}
              </span>
              <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(project.status)}`}>
                {project.status}
              </span>
              <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${getPriorityColor(project.priority)}`}>
                {project.priority} Priority
              </span>
            </div>

            <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">{project.name}</h1>
            <p className="text-white/70 text-sm mt-2 max-w-3xl leading-relaxed">
              {project.description || 'No detailed description provided for this project.'}
            </p>

            {/* Quick Metadata Bar */}
            <div className="flex flex-wrap items-center gap-4 md:gap-6 mt-4 text-xs text-white/60">
              <div className="flex items-center gap-1.5">
                <Users className="w-4 h-4 text-purple-400" />
                <span>Lead: <strong className="text-white">{project.lead?.full_name || 'Unassigned'}</strong></span>
              </div>
              <div className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-blue-400" />
                <span>Timeline: <strong className="text-white">{project.start_date || 'N/A'} → {project.end_date || 'N/A'}</strong></span>
              </div>
              {project.budget > 0 && (
                <div className="flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4 text-emerald-400" />
                  <span>Budget: <strong className="text-white">{Number(project.budget).toLocaleString()}</strong></span>
                </div>
              )}
            </div>
          </div>

          {/* Progress Widget */}
          <div className="lg:w-72 bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs text-white/70 mb-2">
                <span>Overall Completion</span>
                <span className="text-lg font-bold text-white">{progress}%</span>
              </div>
              <div className="w-full bg-white/10 rounded-full h-3 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-purple-500 to-indigo-400 h-3 rounded-full transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-white/10 text-center text-xs">
              <div className="bg-white/5 rounded-lg p-2">
                <span className="text-white/50 block text-[11px]">Tasks Done</span>
                <span className="text-sm font-bold text-emerald-400">{stats.completed}/{stats.total}</span>
              </div>
              <div className="bg-white/5 rounded-lg p-2">
                <span className="text-white/50 block text-[11px]">Logged Time</span>
                <span className="text-sm font-bold text-amber-300">{Number(project.total_logged_hours || 0).toFixed(1)}h</span>
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 mt-6 pt-4 border-t border-white/10 overflow-x-auto">
          <button
            onClick={() => setActiveTab('tasks')}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'tasks' ? 'bg-purple-600 text-white' : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            <CheckSquare className="w-4 h-4" />
            <span>Tasks ({project.tasks?.length || 0})</span>
          </button>

          <button
            onClick={() => setActiveTab('milestones')}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'milestones' ? 'bg-purple-600 text-white' : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            <Flag className="w-4 h-4" />
            <span>Milestones ({project.milestones?.length || 0})</span>
          </button>

          <button
            onClick={() => setActiveTab('team')}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'team' ? 'bg-purple-600 text-white' : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Team Members ({project.members?.length || 0})</span>
          </button>
        </div>
      </div>

      {/* TAB 1: TASKS */}
      {activeTab === 'tasks' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <CheckSquare className="w-5 h-5 text-purple-400" /> Project Tasks
            </h2>
            {isAdmin && (
              <button
                onClick={() => setShowCreateTask(true)}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-medium transition-colors shadow-lg shadow-purple-600/30"
              >
                <Plus className="w-4 h-4" /> Add Task
              </button>
            )}
          </div>

          {(!project.tasks || project.tasks.length === 0) ? (
            <div className="bg-white/10 backdrop-blur-xl rounded-2xl border border-white/20 p-12 text-center">
              <CheckSquare className="w-12 h-12 text-white/30 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-white">No tasks created for this project yet</h3>
              <p className="text-white/50 text-xs mt-1">Break this project down by creating actionable tasks.</p>
              {isAdmin && (
                <button
                  onClick={() => setShowCreateTask(true)}
                  className="mt-4 inline-flex items-center gap-2 px-3.5 py-1.5 bg-purple-600 hover:bg-purple-500 text-white text-xs font-medium rounded-xl"
                >
                  <Plus className="w-4 h-4" /> Create First Task
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {project.tasks.map((task: any) => {
                const assignments = task.task_assignments || [];
                return (
                  <div
                    key={task.id}
                    className="bg-white/10 backdrop-blur-xl rounded-xl border border-white/15 p-4 hover:border-purple-500/40 transition-colors flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${getStatusColor(task.status)}`}>
                          {task.status}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-medium border ${getPriorityColor(task.priority)}`}>
                          {task.priority}
                        </span>
                        {task.category && (
                          <span className="text-[11px] text-white/40">#{task.category}</span>
                        )}
                      </div>

                      <h3 className="font-semibold text-white text-base truncate">{task.title}</h3>
                      <p className="text-xs text-white/60 mt-0.5 line-clamp-1">{task.description || 'No description'}</p>

                      <div className="flex flex-wrap items-center gap-3 mt-2 text-[11px] text-white/50">
                        <span>Due: {task.due_date || 'N/A'}</span>
                        {task.duration_days && <span>Duration: {task.duration_days}d</span>}
                      </div>
                    </div>

                    {/* Assigned Team */}
                    <div className="flex items-center gap-2 border-t sm:border-t-0 pt-2 sm:pt-0 border-white/10">
                      <div className="text-right">
                        <span className="text-[11px] text-white/40 block">Assignees:</span>
                        <div className="flex items-center gap-1 mt-0.5">
                          {assignments.length === 0 ? (
                            <span className="text-xs text-white/50">None</span>
                          ) : (
                            assignments.map((a: any) => (
                              <span
                                key={a.id}
                                className="px-2 py-0.5 rounded bg-white/10 text-white text-[11px] font-medium"
                              >
                                {a.profiles?.full_name || 'Member'}
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MILESTONES */}
      {activeTab === 'milestones' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Flag className="w-5 h-5 text-purple-400" /> Project Milestones
            </h2>
            {isAdmin && (
              <button
                onClick={() => setShowAddMilestone(true)}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-medium transition-colors shadow-lg shadow-purple-600/30"
              >
                <Plus className="w-4 h-4" /> Add Milestone
              </button>
            )}
          </div>

          {(!project.milestones || project.milestones.length === 0) ? (
            <div className="bg-white/10 backdrop-blur-xl rounded-2xl border border-white/20 p-12 text-center">
              <Flag className="w-12 h-12 text-white/30 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-white">No milestones defined yet</h3>
              <p className="text-white/50 text-xs mt-1">Set phases or key checkpoints to monitor project lifecycle.</p>
              {isAdmin && (
                <button
                  onClick={() => setShowAddMilestone(true)}
                  className="mt-4 inline-flex items-center gap-2 px-3.5 py-1.5 bg-purple-600 hover:bg-purple-500 text-white text-xs font-medium rounded-xl"
                >
                  <Plus className="w-4 h-4" /> Add First Milestone
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {project.milestones.map((ms: any, index: number) => {
                const isCompleted = ms.status === 'COMPLETED';
                return (
                  <div
                    key={ms.id}
                    className="bg-white/10 backdrop-blur-xl rounded-xl border border-white/15 p-4 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3">
                      <div className={`p-2 rounded-lg mt-0.5 ${isCompleted ? 'bg-emerald-500/20 text-emerald-400' : 'bg-purple-500/20 text-purple-300'}`}>
                        {isCompleted ? <CheckCircle2 className="w-5 h-5" /> : <Flag className="w-5 h-5" />}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-white/40">Phase {index + 1}:</span>
                          <h4 className="font-semibold text-white text-base">{ms.title}</h4>
                        </div>
                        {ms.description && (
                          <p className="text-xs text-white/60 mt-0.5">{ms.description}</p>
                        )}
                        <span className="text-[11px] text-white/40 block mt-1">Due: {ms.due_date || 'No date set'}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={`px-2.5 py-1 rounded text-xs font-medium border ${
                        ms.status === 'COMPLETED' ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' :
                        ms.status === 'IN_PROGRESS' ? 'bg-amber-500/20 text-amber-400 border-amber-500/30' :
                        'bg-white/10 text-white/60 border-white/20'
                      }`}>
                        {ms.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: TEAM MEMBERS */}
      {activeTab === 'team' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-purple-400" /> Team Roster
            </h2>
            {isAdmin && (
              <button
                onClick={() => setShowAddMember(true)}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-medium transition-colors shadow-lg shadow-purple-600/30"
              >
                <Plus className="w-4 h-4" /> Add Team Member
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {project.members?.map((member: any) => {
              const isLead = member.role === 'LEAD' || member.profile_id === project.lead_id;
              return (
                <div
                  key={member.id}
                  className="bg-white/10 backdrop-blur-xl rounded-xl border border-white/15 p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-purple-500/30 border border-purple-400/40 flex items-center justify-center text-white font-bold text-sm">
                      {member.profiles?.full_name?.charAt(0) || 'U'}
                    </div>
                    <div>
                      <h4 className="font-semibold text-white text-sm">{member.profiles?.full_name}</h4>
                      <p className="text-xs text-white/50">{member.profiles?.designation || member.profiles?.username}</p>
                    </div>
                  </div>

                  <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                    isLead ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' : 'bg-white/10 text-white/60 border-white/10'
                  }`}>
                    {isLead ? 'LEAD' : member.role}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Add Milestone Modal */}
      {showAddMilestone && (
        <AddMilestoneModal
          projectId={projectId}
          onClose={() => setShowAddMilestone(false)}
          onSuccess={() => {
            setShowAddMilestone(false);
            loadProject();
          }}
        />
      )}

      {/* Add Member Modal */}
      {showAddMember && (
        <AddMemberModal
          projectId={projectId}
          existingMemberIds={project.members?.map((m: any) => m.profile_id) || []}
          onClose={() => setShowAddMember(false)}
          onSuccess={() => {
            setShowAddMember(false);
            loadProject();
          }}
        />
      )}

      {/* Create Task in Project Modal */}
      {showCreateTask && (
        <CreateProjectTaskModal
          projectId={projectId}
          members={project.members || []}
          onClose={() => setShowCreateTask(false)}
          onSuccess={() => {
            setShowCreateTask(false);
            loadProject();
          }}
        />
      )}
    </div>
  );
}

// ============================================================================
// ADD MILESTONE MODAL
// ============================================================================
function AddMilestoneModal({ projectId, onClose, onSuccess }: any) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setSubmitting(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/milestones`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description, due_date: dueDate }),
      });
      if (res.ok) {
        onSuccess();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-[#121624] border border-white/20 rounded-2xl w-full max-w-md p-6 shadow-2xl relative">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <h3 className="font-bold text-white flex items-center gap-2">
            <Flag className="w-5 h-5 text-purple-400" /> Add Milestone
          </h3>
          <button onClick={onClose} className="p-1 text-white/50 hover:text-white rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label className="block text-xs font-medium text-white/70 mb-1">Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Phase 1: Track Survey"
              className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-purple-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-white/70 mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Milestone deliverables..."
              className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-purple-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-white/70 mb-1">Target Due Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-purple-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
            <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs text-white/60 hover:text-white">Cancel</button>
            <button type="submit" disabled={submitting} className="px-4 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-medium">
              {submitting ? 'Adding...' : 'Add Milestone'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// ADD MEMBER MODAL
// ============================================================================
function AddMemberModal({ projectId, existingMemberIds, onClose, onSuccess }: any) {
  const [employees, setEmployees] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [role, setRole] = useState('MEMBER');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadAvailableEmployees();
  }, []);

  const loadAvailableEmployees = async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from('profiles')
      .select('id, full_name, username, designation')
      .eq('status', 'ACTIVE');

    const unassigned = (data || []).filter(e => !existingMemberIds.includes(e.id));
    setEmployees(unassigned);
    if (unassigned.length > 0) setSelectedId(unassigned[0].id);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;

    setSubmitting(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/members`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile_id: selectedId, role }),
      });
      if (res.ok) {
        onSuccess();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-[#121624] border border-white/20 rounded-2xl w-full max-w-md p-6 shadow-2xl relative">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <h3 className="font-bold text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-purple-400" /> Add Team Member
          </h3>
          <button onClick={onClose} className="p-1 text-white/50 hover:text-white rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label className="block text-xs font-medium text-white/70 mb-1">Select Employee</label>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-purple-500 [&>option]:bg-gray-900"
            >
              {employees.length === 0 ? (
                <option value="">All active employees are already in this project</option>
              ) : (
                employees.map(emp => (
                  <option key={emp.id} value={emp.id}>
                    {emp.full_name} ({emp.designation || emp.username})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-white/70 mb-1">Role in Project</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-purple-500 [&>option]:bg-gray-900"
            >
              <option value="MEMBER">Member (Contributor)</option>
              <option value="LEAD">Lead (Manager)</option>
              <option value="OBSERVER">Observer (Reviewer)</option>
            </select>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
            <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs text-white/60 hover:text-white">Cancel</button>
            <button type="submit" disabled={submitting || !selectedId} className="px-4 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-medium disabled:opacity-50">
              {submitting ? 'Adding...' : 'Add Member'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// CREATE TASK IN PROJECT MODAL
// ============================================================================
function CreateProjectTaskModal({ projectId, members, onClose, onSuccess }: any) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Project Work');
  const [priority, setPriority] = useState('MEDIUM');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [assignedEmployees, setAssignedEmployees] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const handleToggle = (id: string) => {
    setAssignedEmployees(prev =>
      prev.includes(id) ? prev.filter(e => e !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dueDate) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          category,
          priority,
          project_id: projectId,
          start_date: startDate || dueDate,
          due_date: dueDate,
          assigned_employees: assignedEmployees,
        }),
      });

      if (res.ok) {
        onSuccess();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-[#121624] border border-white/20 rounded-2xl w-full max-w-lg p-6 shadow-2xl relative">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <h3 className="font-bold text-white flex items-center gap-2">
            <CheckSquare className="w-5 h-5 text-purple-400" /> Create Task in Project
          </h3>
          <button onClick={onClose} className="p-1 text-white/50 hover:text-white rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label className="block text-xs font-medium text-white/70 mb-1">Task Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Order track barriers"
              className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-purple-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-white/70 mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Specific deliverables..."
              className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-purple-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-white/70 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-purple-500 [&>option]:bg-gray-900"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-white/70 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-purple-500 [&>option]:bg-gray-900"
              >
                <option value="Project Work">Project Work</option>
                <option value="Technical">Technical</option>
                <option value="Procurement">Procurement</option>
                <option value="Maintenance">Maintenance</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-white/70 mb-1">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-purple-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-white/70 mb-1">Due Date *</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-purple-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-white/70 mb-1">Assign to Project Member(s)</label>
            <div className="max-h-28 overflow-y-auto border border-white/10 rounded-xl p-2 bg-white/5 space-y-1">
              {members.length === 0 ? (
                <div className="text-xs text-white/40 p-2">No members in this project yet</div>
              ) : (
                members.map((m: any) => {
                  const emp = m.profiles || {};
                  const isChecked = assignedEmployees.includes(m.profile_id);
                  return (
                    <div
                      key={m.profile_id}
                      onClick={() => handleToggle(m.profile_id)}
                      className={`flex items-center justify-between p-1.5 rounded-lg text-xs cursor-pointer ${
                        isChecked ? 'bg-purple-600/30 text-white border border-purple-500/40' : 'hover:bg-white/5 text-white/70'
                      }`}
                    >
                      <span className="font-medium">{emp.full_name || 'Member'}</span>
                      <span className="text-white/40 text-[10px]">{m.role}</span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
            <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs text-white/60 hover:text-white">Cancel</button>
            <button type="submit" disabled={submitting} className="px-4 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-medium">
              {submitting ? 'Creating...' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
