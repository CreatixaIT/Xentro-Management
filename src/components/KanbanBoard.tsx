'use client';

import React, { useState } from 'react';
import { 
  CheckCircle2, 
  Clock, 
  Eye, 
  AlertCircle, 
  Folder, 
  Calendar, 
  ArrowRight, 
  ChevronRight,
  UserCheck
} from 'lucide-react';

interface KanbanBoardProps {
  tasks: any[];
  onSelectTask: (task: any) => void;
  onRefresh: () => void;
}

export default function KanbanBoard({ tasks, onSelectTask, onRefresh }: KanbanBoardProps) {
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [moving, setMoving] = useState<string | null>(null);

  // Group tasks into columns
  const getColumnTasks = (columnId: string) => {
    return tasks.filter(task => {
      const assignments = task.task_assignments || [];
      const hasReview = assignments.some((a: any) => a.status === 'REVIEW' || a.status === 'REVISION_REQUESTED');
      const hasInProgress = assignments.some((a: any) => a.status === 'IN_PROGRESS');
      const allCompleted = assignments.length > 0 && assignments.every((a: any) => a.status === 'COMPLETED');

      if (columnId === 'COMPLETED') {
        return task.status === 'COMPLETED' || allCompleted;
      }
      if (columnId === 'REVIEW') {
        return (task.status === 'REVIEW' || hasReview) && task.status !== 'COMPLETED' && !allCompleted;
      }
      if (columnId === 'IN_PROGRESS') {
        return (task.status === 'IN_PROGRESS' || hasInProgress) && !hasReview && task.status !== 'COMPLETED' && !allCompleted;
      }
      if (columnId === 'TODO') {
        return !hasInProgress && !hasReview && task.status !== 'COMPLETED' && !allCompleted;
      }
      return false;
    });
  };

  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    e.dataTransfer.setData('text/plain', taskId);
    setDraggedTaskId(taskId);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent, targetColumn: string) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain') || draggedTaskId;
    if (!taskId) return;

    setMoving(taskId);
    try {
      // If moving to COMPLETED or TODO or IN_PROGRESS
      await fetch(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: targetColumn === 'COMPLETED' ? 'COMPLETED' : targetColumn === 'TODO' ? 'TODO' : 'IN_PROGRESS'
        }),
      });
      onRefresh();
    } catch (err) {
      console.error('Failed to move task:', err);
    } finally {
      setMoving(null);
      setDraggedTaskId(null);
    }
  };

  const columns = [
    { id: 'TODO', title: 'To Do', color: 'border-purple-500/40 text-purple-300', icon: <Clock className="w-4 h-4" /> },
    { id: 'IN_PROGRESS', title: 'In Progress', color: 'border-amber-500/40 text-amber-300', icon: <Clock className="w-4 h-4 text-amber-400" /> },
    { id: 'REVIEW', title: 'Under Review', color: 'border-blue-500/40 text-blue-300', icon: <Eye className="w-4 h-4 text-blue-400" /> },
    { id: 'COMPLETED', title: 'Done', color: 'border-emerald-500/40 text-emerald-300', icon: <CheckCircle2 className="w-4 h-4 text-emerald-400" /> },
  ];

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'URGENT': return 'bg-rose-500/20 text-rose-400 border-rose-500/30';
      case 'HIGH': return 'bg-orange-500/20 text-orange-400 border-orange-500/30';
      case 'MEDIUM': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
      case 'LOW': return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
      default: return 'bg-white/10 text-white/70 border-white/20';
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
      {columns.map((col) => {
        const colTasks = getColumnTasks(col.id);
        return (
          <div
            key={col.id}
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, col.id)}
            className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-4 flex flex-col min-h-[500px]"
          >
            {/* Column Header */}
            <div className={`flex items-center justify-between pb-3 mb-3 border-b border-white/10 ${col.color}`}>
              <div className="flex items-center gap-2">
                {col.icon}
                <h3 className="font-bold text-white text-sm">{col.title}</h3>
              </div>
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-white/10 text-white">
                {colTasks.length}
              </span>
            </div>

            {/* Task Cards */}
            <div className="space-y-3 flex-1 overflow-y-auto">
              {colTasks.length === 0 ? (
                <div className="h-32 flex items-center justify-center text-xs text-white/30 border border-dashed border-white/10 rounded-xl">
                  Drop tasks here
                </div>
              ) : (
                colTasks.map((task: any) => {
                  const assignments = task.task_assignments || [];
                  const isCurrentMoving = moving === task.id;

                  return (
                    <div
                      key={task.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, task.id)}
                      onClick={() => onSelectTask(task)}
                      className={`bg-white/10 hover:bg-white/15 border border-white/15 hover:border-purple-500/40 rounded-xl p-3.5 cursor-grab active:cursor-grabbing transition-all duration-200 shadow-md ${
                        isCurrentMoving ? 'opacity-50 animate-pulse' : ''
                      }`}
                    >
                      {/* Project Tag & Priority */}
                      <div className="flex items-center justify-between gap-2 mb-2">
                        {task.projects?.name ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-purple-500/20 text-purple-300 border border-purple-500/30 truncate max-w-[140px]">
                            <Folder className="w-3 h-3 shrink-0" />
                            <span className="truncate">{task.projects.name}</span>
                          </span>
                        ) : (
                          <span className="text-[10px] text-white/40">General Task</span>
                        )}

                        <span className={`px-2 py-0.5 rounded text-[10px] font-medium border ${getPriorityColor(task.priority)}`}>
                          {task.priority}
                        </span>
                      </div>

                      {/* Task Title */}
                      <h4 className="font-semibold text-white text-sm line-clamp-2">{task.title}</h4>
                      {task.description && (
                        <p className="text-xs text-white/60 mt-1 line-clamp-2">{task.description}</p>
                      )}

                      {/* Due Date & Assignees */}
                      <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-white/10 text-[11px] text-white/50">
                        <div className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>{task.due_date || 'No date'}</span>
                        </div>

                        <div className="flex items-center gap-1">
                          {assignments.slice(0, 2).map((a: any) => (
                            <span
                              key={a.id}
                              className="px-1.5 py-0.5 rounded bg-white/10 text-white text-[10px] font-medium truncate max-w-[80px]"
                            >
                              {a.profiles?.full_name?.split(' ')[0] || 'User'}
                            </span>
                          ))}
                          {assignments.length > 2 && (
                            <span className="text-[10px] text-white/40">+{assignments.length - 2}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
