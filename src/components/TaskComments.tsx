'use client';

import React, { useState, useEffect } from 'react';
import { MessageSquare, Send, Loader2 } from 'lucide-react';

interface TaskCommentsProps {
  taskId: string;
}

export default function TaskComments({ taskId }: TaskCommentsProps) {
  const [comments, setComments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadComments();
  }, [taskId]);

  const loadComments = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/tasks/${taskId}/comments`);
      if (res.ok) {
        const data = await res.json();
        setComments(data.comments || []);
      }
    } catch (err) {
      console.error('Error loading comments:', err);
    } finally {
      setLoading(false);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;

    setSubmitting(true);
    try {
      const res = await fetch(`/api/tasks/${taskId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ comment: commentText.trim() }),
      });

      if (res.ok) {
        setCommentText('');
        loadComments();
      }
    } catch (err) {
      console.error('Failed to post comment:', err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl p-4 md:p-5 space-y-4">
      <div className="flex items-center gap-2">
        <MessageSquare className="w-5 h-5 text-purple-400" />
        <h3 className="font-semibold text-white text-base">Discussion & Feedback</h3>
        <span className="text-xs px-2 py-0.5 rounded-full bg-white/10 text-white/70">
          {comments.length}
        </span>
      </div>

      {loading ? (
        <div className="text-center py-4 text-white/40 text-xs">Loading discussion...</div>
      ) : comments.length === 0 ? (
        <p className="text-xs text-white/40 py-2 text-center">No comments yet. Start a discussion.</p>
      ) : (
        <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
          {comments.map((c) => {
            const author = c.profiles || {};
            const isSuperAdmin = author.role === 'SUPER_ADMIN';
            const dateStr = new Date(c.created_at).toLocaleString([], {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div key={c.id} className="bg-white/5 border border-white/10 rounded-xl p-3 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">{author.full_name || 'User'}</span>
                    {isSuperAdmin && (
                      <span className="px-1.5 py-0.2 rounded text-[10px] bg-purple-500/20 text-purple-300 border border-purple-500/30">
                        Admin
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-white/40">{dateStr}</span>
                </div>
                <p className="text-xs text-white/80 leading-relaxed whitespace-pre-wrap">{c.comment}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* New Comment Input */}
      <form onSubmit={handlePostComment} className="flex gap-2 pt-2">
        <input
          type="text"
          value={commentText}
          onChange={(e) => setCommentText(e.target.value)}
          placeholder="Write feedback, question, or updates..."
          className="flex-1 px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-xs placeholder-white/30 focus:outline-none focus:border-purple-500"
        />
        <button
          type="submit"
          disabled={submitting || !commentText.trim()}
          className="px-3 py-2 bg-purple-600 hover:bg-purple-500 text-white text-xs font-medium rounded-xl transition-colors disabled:opacity-50 flex items-center gap-1.5"
        >
          {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
}
