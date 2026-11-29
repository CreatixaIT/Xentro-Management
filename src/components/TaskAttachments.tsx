'use client';

import React, { useState, useEffect } from 'react';
import { Paperclip, Upload, Download, FileText, Image as ImageIcon, Trash2, Loader2 } from 'lucide-react';

interface TaskAttachmentsProps {
  taskId: string;
  assignmentId?: string;
  canUpload?: boolean;
}

export default function TaskAttachments({ taskId, assignmentId, canUpload = true }: TaskAttachmentsProps) {
  const [attachments, setAttachments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadAttachments();
  }, [taskId]);

  const loadAttachments = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/tasks/${taskId}/attachments`);
      if (res.ok) {
        const data = await res.json();
        setAttachments(data.attachments || []);
      }
    } catch (err) {
      console.error('Error loading attachments:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 10MB limit
    if (file.size > 10 * 1024 * 1024) {
      setError('File size must be under 10MB');
      return;
    }

    setUploading(true);
    setError('');

    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64Data = reader.result as string;

        const res = await fetch(`/api/tasks/${taskId}/attachments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            file_name: file.name,
            file_data: base64Data,
            file_type: file.type,
            file_size: file.size,
            assignment_id: assignmentId || null,
          }),
        });

        if (res.ok) {
          loadAttachments();
        } else {
          const errData = await res.json();
          setError(errData.error || 'Failed to upload attachment');
        }
        setUploading(false);
      };

      reader.readAsDataURL(file);
    } catch (err: any) {
      setError(err.message || 'Error reading file');
      setUploading(false);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl p-4 md:p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Paperclip className="w-5 h-5 text-purple-400" />
          <h3 className="font-semibold text-white text-base">Deliverables & Attachments</h3>
          <span className="text-xs px-2 py-0.5 rounded-full bg-white/10 text-white/70">
            {attachments.length}
          </span>
        </div>

        {canUpload && (
          <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-medium transition-colors">
            {uploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            <span>{uploading ? 'Uploading...' : 'Upload File'}</span>
            <input
              type="file"
              disabled={uploading}
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        )}
      </div>

      {error && (
        <div className="p-2.5 bg-rose-500/20 border border-rose-500/30 rounded-xl text-rose-300 text-xs">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-center py-4 text-white/40 text-xs">Loading attachments...</div>
      ) : attachments.length === 0 ? (
        <p className="text-xs text-white/40 py-3 text-center">No deliverables or files attached yet.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {attachments.map(att => {
            const isImage = att.file_type?.startsWith('image/');
            return (
              <div
                key={att.id}
                className="bg-white/5 border border-white/10 rounded-xl p-3 flex items-center justify-between gap-3 hover:border-white/20 transition-all"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="p-2 rounded-lg bg-purple-500/20 text-purple-300 shrink-0">
                    {isImage ? <ImageIcon className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-white truncate">{att.file_name}</p>
                    <span className="text-[10px] text-white/40 block mt-0.5">
                      {formatFileSize(att.file_size)} • {att.profiles?.full_name || 'User'}
                    </span>
                  </div>
                </div>

                {att.download_url && (
                  <a
                    href={att.download_url}
                    target="_blank"
                    rel="noreferrer"
                    download={att.file_name}
                    className="p-1.5 text-white/60 hover:text-purple-300 hover:bg-white/10 rounded-lg transition-colors shrink-0"
                    title="Download / View"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
