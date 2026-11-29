'use client';

import React, { useState, useEffect } from 'react';
import { CheckSquare, Square, Plus, Trash2, Loader2 } from 'lucide-react';

interface TaskSubtasksProps {
  taskId: string;
  canManage?: boolean;
}

export default function TaskSubtasks({ taskId, canManage = true }: TaskSubtasksProps) {
  const [subtasks, setSubtasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [newTitle, setNewTitle] = useState('');
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    loadSubtasks();
  }, [taskId]);

  const loadSubtasks = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/tasks/${taskId}/subtasks`);
      if (res.ok) {
        const data = await res.json();
        setSubtasks(data.subtasks || []);
      }
    } catch (err) {
      console.error('Error loading subtasks:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = async (subtask: any) => {
    const updatedStatus = !subtask.is_completed;
    // Optimistic update
    setSubtasks(prev =>
      prev.map(st => st.id === subtask.id ? { ...st, is_completed: updatedStatus } : st)
    );

    try {
      await fetch(`/api/tasks/${taskId}/subtasks`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subtask_id: subtask.id,
          is_completed: updatedStatus,
        }),
      });
    } catch (err) {
      console.error('Failed to toggle subtask:', err);
      loadSubtasks();
    }
  };

  const handleAddSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    setAdding(true);
    try {
      const res = await fetch(`/api/tasks/${taskId}/subtasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newTitle.trim() }),
      });
      if (res.ok) {
        setNewTitle('');
        loadSubtasks();
      }
    } catch (err) {
      console.error('Failed to add subtask:', err);
    } finally {
      setAdding(false);
    }
  };

  const handleDeleteSubtask = async (id: string) => {
    try {
      await fetch(`/api/tasks/${taskId}/subtasks?subtask_id=${id}`, {
        method: 'DELETE',
      });
      setSubtasks(prev => prev.filter(st => st.id !== id));
    } catch (err) {
      console.error('Failed to delete subtask:', err);
    }
  };

  const completedCount = subtasks.filter(st => st.is_completed).length;
  const progress = subtasks.length > 0 ? Math.round((completedCount / subtasks.length) * 100) : 0;

  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl p-4 md:p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CheckSquare className="w-5 h-5 text-purple-400" />
          <h3 className="font-semibold text-white text-base">Checklist & Subtasks</h3>
          <span className="text-xs px-2 py-0.5 rounded-full bg-white/10 text-white/70">
            {completedCount}/{subtasks.length}
          </span>
        </div>
        {subtasks.length > 0 && (
          <span className="text-xs font-semibold text-purple-300">{progress}% Done</span>
        )}
      </div>

      {subtasks.length > 0 && (
        <div className="w-full bg-white/10 rounded-full h-1.5 overflow-hidden">
          <div
            className="bg-purple-500 h-1.5 rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {loading ? (
        <div className="text-center py-4 text-white/40 text-xs">Loading subtasks...</div>
      ) : (
        <div className="space-y-2">
          {subtasks.map(st => (
            <div
              key={st.id}
              className={`flex items-center justify-between p-2.5 rounded-xl border transition-all ${
                st.is_completed
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-white/60'
                  : 'bg-white/5 border-white/10 text-white hover:border-white/20'
              }`}
            >
              <button
                type="button"
                onClick={() => handleToggle(st)}
                className="flex items-center gap-2.5 flex-1 text-left cursor-pointer group"
              >
                {st.is_completed ? (
                  <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <Square className="w-4 h-4 text-white/40 group-hover:text-purple-400 shrink-0" />
                )}
                <span className={`text-sm ${st.is_completed ? 'line-through text-white/50' : ''}`}>
                  {st.title}
                </span>
              </button>

              {canManage && (
                <button
                  type="button"
                  onClick={() => handleDeleteSubtask(st.id)}
                  className="p-1 text-white/30 hover:text-rose-400 rounded transition-colors"
                  title="Remove subtask"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}

          {subtasks.length === 0 && (
            <p className="text-xs text-white/40 py-2 text-center">No checklist items added yet.</p>
          )}
        </div>
      )}

      {canManage && (
        <form onSubmit={handleAddSubtask} className="flex gap-2 pt-2">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Add a step or subtask..."
            className="flex-1 px-3 py-1.5 bg-white/5 border border-white/10 rounded-xl text-white text-xs placeholder-white/30 focus:outline-none focus:border-purple-500"
          />
          <button
            type="submit"
            disabled={adding || !newTitle.trim()}
            className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white text-xs font-medium rounded-xl transition-colors disabled:opacity-50 flex items-center gap-1"
          >
            {adding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>Add</span>
          </button>
        </form>
      )}
    </div>
  );
}
