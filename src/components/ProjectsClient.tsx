'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Folder, Users, Clock, CheckCircle2, AlertCircle, ChevronRight, Search, Calendar } from 'lucide-react';

export default function ProjectsClient() {
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    loadProjects();
  }, [statusFilter]);

  const loadProjects = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.append('status', statusFilter);
      if (search) params.append('search', search);

      const res = await fetch(`/api/projects?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setProjects(data.projects || []);
      }
    } catch (err) {
      console.error('Error loading projects:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadProjects();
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

  return (
    <div className="space-y-6 pb-20 md:pb-6">
      {/* Header */}
      <div className="bg-white/10 backdrop-blur-xl rounded-2xl shadow-xl border border-white/20 p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-purple-500/20 border border-purple-500/30 rounded-xl text-purple-400">
            <Folder className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">Assigned Projects</h1>
            <p className="text-white/60 text-sm mt-0.5">Explore projects you are involved in and track milestone deliverables</p>
          </div>
        </div>
      </div>

      {/* Filter and Search */}
      <div className="bg-white/10 backdrop-blur-xl rounded-2xl border border-white/20 p-4">
        <div className="flex flex-col md:flex-row gap-3">
          <form onSubmit={handleSearch} className="flex-1 relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
            <input
              type="text"
              placeholder="Search your projects..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-xl text-white placeholder-white/40 text-sm focus:outline-none focus:border-purple-500/50"
            />
          </form>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by project status"
            className="px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-purple-500/50 [&>option]:bg-gray-900"
          >
            <option value="all">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="ON_HOLD">On Hold</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </div>
      </div>

      {/* Projects List */}
      {loading ? (
        <div className="text-center py-16 text-white/50">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-purple-400 mb-3" />
          <p>Loading projects...</p>
        </div>
      ) : projects.length === 0 ? (
        <div className="bg-white/10 backdrop-blur-xl rounded-2xl border border-white/20 p-12 text-center">
          <Folder className="w-12 h-12 text-white/30 mx-auto mb-3" />
          <h3 className="text-lg font-semibold text-white">No projects assigned yet</h3>
          <p className="text-white/50 text-sm mt-1 max-w-sm mx-auto">
            You will see projects here once your supervisor or admin assigns you to a project team.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((project) => {
            const progress = project.progress ?? 0;
            const taskSummary = project.task_summary || { total: 0, completed: 0 };
            return (
              <div
                key={project.id}
                className="bg-white/10 backdrop-blur-xl rounded-2xl border border-white/20 p-5 hover:border-purple-500/40 transition-all duration-200 flex flex-col justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                      {project.category || 'GENERAL'}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${getStatusColor(project.status)}`}>
                      {project.status}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${getPriorityColor(project.priority)}`}>
                      {project.priority}
                    </span>
                  </div>

                  <Link href={`/projects/${project.id}`} className="group block">
                    <h3 className="text-xl font-bold text-white group-hover:text-purple-300 transition-colors">
                      {project.name}
                    </h3>
                    <p className="text-sm text-white/60 mt-1 line-clamp-2">
                      {project.description || 'No description available.'}
                    </p>
                  </Link>

                  <div className="grid grid-cols-2 gap-3 mt-4 text-xs text-white/70 bg-white/5 rounded-xl p-3 border border-white/10">
                    <div>
                      <span className="text-white/40 block">Project Lead:</span>
                      <span className="font-medium text-white truncate block mt-0.5">
                        {project.lead?.full_name || 'Assigned Manager'}
                      </span>
                    </div>
                    <div>
                      <span className="text-white/40 block">Due Date:</span>
                      <span className="font-medium text-white block mt-0.5">
                        {project.end_date || 'No deadline'}
                      </span>
                    </div>
                    <div>
                      <span className="text-white/40 block">Tasks Completed:</span>
                      <span className="font-medium text-white block mt-0.5">
                        {taskSummary.completed} / {taskSummary.total} done
                      </span>
                    </div>
                    <div>
                      <span className="text-white/40 block">Team:</span>
                      <span className="font-medium text-purple-300 block mt-0.5">
                        {project.member_count || 1} members
                      </span>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs text-white/70 mb-1.5">
                      <span>Progress</span>
                      <span className="font-bold text-white">{progress}%</span>
                    </div>
                    <div className="w-full bg-white/10 rounded-full h-2.5 overflow-hidden">
                      <div
                        className="bg-gradient-to-r from-purple-500 to-indigo-400 h-2.5 rounded-full transition-all duration-500"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-white/10 flex items-center justify-end">
                  <Link
                    href={`/projects/${project.id}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-medium transition-colors"
                  >
                    <span>View Project Hub</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
