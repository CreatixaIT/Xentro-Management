'use client';

import React, { useState, useEffect } from 'react';
import { Play, Square, Clock, Check, Loader2 } from 'lucide-react';

interface TaskTimerProps {
  assignmentId: string;
  onTimeLogged: (hoursLogged: number) => void;
}

export default function TaskTimer({ assignmentId, onTimeLogged }: TaskTimerProps) {
  const [isRunning, setIsRunning] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [logging, setLogging] = useState(false);
  const [showLogSuccess, setShowLogSuccess] = useState(false);

  // Restore saved timer state from localStorage
  useEffect(() => {
    const savedStart = localStorage.getItem(`timer_start_${assignmentId}`);
    if (savedStart) {
      const elapsed = Math.floor((Date.now() - parseInt(savedStart, 10)) / 1000);
      setSeconds(elapsed);
      setIsRunning(true);
    }
  }, [assignmentId]);

  // Interval loop
  useEffect(() => {
    let interval: any = null;
    if (isRunning) {
      interval = setInterval(() => {
        setSeconds(prev => prev + 1);
      }, 1000);
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [isRunning]);

  const handleStart = () => {
    localStorage.setItem(`timer_start_${assignmentId}`, Date.now().toString());
    setIsRunning(true);
  };

  const handleStopAndLog = async () => {
    setIsRunning(false);
    localStorage.removeItem(`timer_start_${assignmentId}`);

    if (seconds < 30) {
      // Under 30 seconds, don't log a fractional hour
      setSeconds(0);
      return;
    }

    const hoursSpent = Math.max(0.1, parseFloat((seconds / 3600).toFixed(2)));
    setLogging(true);

    try {
      // 1. Post to daily updates
      await fetch(`/api/task-assignments/${assignmentId}/updates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          update_date: new Date().toISOString().split('T')[0],
          work_description: `Automated timer session: ${formatTime(seconds)} (${hoursSpent} hrs)`,
          hours_spent: hoursSpent,
          blockers: '',
        }),
      });

      // 2. Fetch current assignment actual_hours and add
      const assignRes = await fetch(`/api/task-assignments/${assignmentId}`);
      if (assignRes.ok) {
        const assignData = await assignRes.json();
        const currentHours = Number(assignData.assignment?.actual_hours || 0);
        await fetch(`/api/task-assignments/${assignmentId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            actual_hours: currentHours + hoursSpent,
          }),
        });
      }

      onTimeLogged(hoursSpent);
      setShowLogSuccess(true);
      setTimeout(() => setShowLogSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to log timer hours:', err);
    } finally {
      setLogging(false);
      setSeconds(0);
    }
  };

  const formatTime = (totalSecs: number) => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className={`p-2.5 rounded-xl ${isRunning ? 'bg-amber-500/20 text-amber-300 animate-pulse' : 'bg-white/10 text-white/60'}`}>
          <Clock className="w-5 h-5" />
        </div>
        <div>
          <span className="text-[11px] font-medium text-white/50 block">Live Work Timer</span>
          <span className={`text-xl font-mono font-bold ${isRunning ? 'text-amber-300' : 'text-white'}`}>
            {formatTime(seconds)}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {showLogSuccess && (
          <span className="text-xs text-emerald-400 flex items-center gap-1">
            <Check className="w-3.5 h-3.5" /> Logged!
          </span>
        )}

        {!isRunning ? (
          <button
            type="button"
            onClick={handleStart}
            className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/30 transition-all cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Start Timer</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleStopAndLog}
            disabled={logging}
            className="flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-rose-600/30 transition-all cursor-pointer disabled:opacity-50"
          >
            {logging ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Square className="w-3.5 h-3.5 fill-current" />}
            <span>Stop & Log Time</span>
          </button>
        )}
      </div>
    </div>
  );
}
