// ═══════════════════════════════════════════════════════
// Focus.jsx — Pomodoro Focus Timer Page
// ═══════════════════════════════════════════════════════
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, Pause, RotateCcw, CheckCircle2, Coffee, Zap, Volume2, VolumeX, ChevronDown } from 'lucide-react';
import { useTasks } from '../hooks/useQueries';
import { useToast } from '../context/ToastContext';

const MODES = {
  work:       { label: 'Focus',       duration: 25 * 60, color: '#6C5CE7', icon: <Zap size={16}/> },
  shortBreak: { label: 'Short Break', duration: 5 * 60,  color: '#00B894', icon: <Coffee size={16}/> },
  longBreak:  { label: 'Long Break',  duration: 15 * 60, color: '#0984E3', icon: <Coffee size={16}/> },
};

const RADIUS = 90;
const CIRC   = 2 * Math.PI * RADIUS;

// Simple Web Audio ambient tone generator
function createAmbientSound(ctx) {
  const osc  = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(40, ctx.currentTime);
  gain.gain.setValueAtTime(0.04, ctx.currentTime);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  return { osc, gain, stop: () => { gain.gain.setValueAtTime(0, ctx.currentTime); osc.stop(ctx.currentTime + 0.5); }};
}

const Focus = () => {
  const { showToast } = useToast();
  const { data: tasks = [] } = useTasks();

  const [mode, setMode]           = useState('work');
  const [timeLeft, setTimeLeft]   = useState(MODES.work.duration);
  const [running, setRunning]     = useState(false);
  const [sessions, setSessions]   = useState(0);
  const [totalFocus, setTotalFocus] = useState(0); // seconds
  const [selectedTask, setSelectedTask] = useState(null);
  const [soundOn, setSoundOn]     = useState(false);
  const [taskOpen, setTaskOpen]   = useState(false);

  const intervalRef  = useRef(null);
  const audioCtxRef  = useRef(null);
  const ambientRef   = useRef(null);
  const startTimeRef = useRef(null);
  const elapsedRef   = useRef(0);

  const activeTasks = Array.isArray(tasks)
    ? tasks.filter(t => t.status !== 'done')
    : [];

  const currentMode = MODES[mode];
  const progress    = timeLeft / currentMode.duration;
  const strokeDash  = CIRC * progress;

  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  const stopTimer = useCallback(() => {
    clearInterval(intervalRef.current);
    setRunning(false);
    if (ambientRef.current) { ambientRef.current.stop(); ambientRef.current = null; }
  }, []);

  const handleComplete = useCallback(() => {
    stopTimer();
    if (mode === 'work') {
      setSessions(s => s + 1);
      setTotalFocus(t => t + MODES.work.duration - timeLeft + MODES.work.duration);
      showToast('🎉 Focus session complete! Take a break.', 'success');
    } else {
      showToast('☕ Break over! Time to focus again.', 'info');
    }
    // browser notification
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('TaskFlow — ' + currentMode.label + ' Complete!', {
        body: mode === 'work' ? 'Great work! Time for a break.' : 'Break over, back to focus!',
        icon: '/favicon.ico',
      });
    }
  }, [mode, stopTimer, showToast, currentMode.label, timeLeft]);

  useEffect(() => {
    if (!running) return;
    intervalRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          handleComplete();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(intervalRef.current);
  }, [running, handleComplete]);

  const start = useCallback(() => {
    if (soundOn) {
      if (!audioCtxRef.current) audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
      ambientRef.current = createAmbientSound(audioCtxRef.current);
    }
    // Request notification permission
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
    setRunning(true);
  }, [soundOn]);

  const pause  = useCallback(() => { stopTimer(); setRunning(false); }, [stopTimer]);
  const reset  = useCallback(() => { stopTimer(); setTimeLeft(currentMode.duration); }, [stopTimer, currentMode.duration]);

  const switchMode = useCallback((m) => {
    stopTimer();
    setMode(m);
    setTimeLeft(MODES[m].duration);
  }, [stopTimer]);

  const toggleSound = useCallback(() => {
    if (soundOn && ambientRef.current) { ambientRef.current.stop(); ambientRef.current = null; }
    setSoundOn(s => !s);
  }, [soundOn]);

  const fmtTotal = (s) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
  };

  return (
    <motion.div
      className="focus-page"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }}
    >
      {/* Header */}
      <div className="page-header">
        <div>
          <h2>Focus Timer</h2>
          <p className="page-header-subtitle">Deep work with Pomodoro technique — stay in flow.</p>
        </div>
        <div className="flex gap-md items-center">
          <div className="focus-stat-pill">
            <Zap size={14} style={{ color: 'var(--accent-primary)' }}/>
            <span>{sessions} sessions today</span>
          </div>
          {totalFocus > 0 && (
            <div className="focus-stat-pill">
              <CheckCircle2 size={14} style={{ color: 'var(--success)' }}/>
              <span>{fmtTotal(totalFocus)} focused</span>
            </div>
          )}
        </div>
      </div>

      <div className="focus-layout">
        {/* Left: Timer */}
        <div className="focus-timer-card">
          {/* Mode Tabs */}
          <div className="focus-mode-tabs">
            {Object.entries(MODES).map(([key, m]) => (
              <button
                key={key}
                className={`focus-mode-tab ${mode === key ? 'active' : ''}`}
                style={mode === key ? { borderColor: m.color, color: m.color } : {}}
                onClick={() => switchMode(key)}
              >
                {m.icon} {m.label}
              </button>
            ))}
          </div>

          {/* Circular Timer */}
          <div className="focus-ring-wrapper">
            <svg className="focus-ring" viewBox="0 0 200 200">
              <circle cx="100" cy="100" r={RADIUS} className="focus-ring-bg" />
              <circle
                cx="100" cy="100" r={RADIUS}
                className="focus-ring-progress"
                stroke={currentMode.color}
                strokeDasharray={`${strokeDash} ${CIRC}`}
                strokeDashoffset={0}
                transform="rotate(-90 100 100)"
                style={{ transition: 'stroke-dasharray 1s linear' }}
              />
            </svg>
            <div className="focus-ring-center">
              <div className="focus-time" style={{ color: currentMode.color }}>{fmt(timeLeft)}</div>
              <div className="focus-mode-label">{currentMode.label}</div>
              {running && (
                <motion.div
                  className="focus-live-dot"
                  animate={{ opacity: [1, 0.3, 1] }}
                  transition={{ duration: 1.5, repeat: Infinity }}
                />
              )}
            </div>
          </div>

          {/* Controls */}
          <div className="focus-controls">
            <button className="focus-btn-icon" onClick={reset} title="Reset">
              <RotateCcw size={20} />
            </button>
            <motion.button
              className="focus-btn-primary"
              style={{ background: currentMode.color }}
              onClick={running ? pause : start}
              whileTap={{ scale: 0.95 }}
              whileHover={{ scale: 1.05 }}
            >
              {running ? <Pause size={28} /> : <Play size={28} style={{ marginLeft: 3 }} />}
            </motion.button>
            <button
              className={`focus-btn-icon ${soundOn ? 'active' : ''}`}
              onClick={toggleSound}
              title={soundOn ? 'Mute ambient' : 'Enable ambient sound'}
            >
              {soundOn ? <Volume2 size={20} /> : <VolumeX size={20} />}
            </button>
          </div>

          {/* Session progress dots */}
          <div className="focus-sessions">
            {[1,2,3,4].map(i => (
              <div key={i} className={`focus-session-dot ${i <= sessions % 4 ? 'filled' : ''}`}
                style={i <= sessions % 4 ? { background: currentMode.color } : {}} />
            ))}
            <span className="focus-sessions-label">
              {4 - (sessions % 4)} until long break
            </span>
          </div>
        </div>

        {/* Right: Task Picker + Stats */}
        <div className="focus-sidebar">
          {/* Task Picker */}
          <div className="focus-task-card">
            <div className="focus-task-header" onClick={() => setTaskOpen(o => !o)}>
              <span style={{ fontWeight: 700, fontSize: 'var(--font-sm)' }}>
                {selectedTask ? '🎯 Focusing on' : '📋 Pick a task'}
              </span>
              <ChevronDown size={16} style={{ transform: taskOpen ? 'rotate(180deg)' : '', transition: '0.2s' }} />
            </div>
            {selectedTask && !taskOpen && (
              <div className="focus-task-selected">
                <span className="badge badge-info">{selectedTask.status}</span>
                <span style={{ fontSize: 'var(--font-sm)', fontWeight: 600, marginTop: 4, display: 'block' }}>
                  {selectedTask.title}
                </span>
                {selectedTask.description && (
                  <span style={{ fontSize: 'var(--font-xs)', color: 'var(--text-tertiary)', display: 'block', marginTop: 4 }}>
                    {selectedTask.description.slice(0, 80)}…
                  </span>
                )}
              </div>
            )}
            <AnimatePresence>
              {taskOpen && (
                <motion.div
                  className="focus-task-list"
                  initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                >
                  {activeTasks.length === 0 ? (
                    <div style={{ padding: 'var(--space-lg)', color: 'var(--text-tertiary)', fontSize: 'var(--font-xs)', textAlign: 'center' }}>
                      No active tasks
                    </div>
                  ) : (
                    activeTasks.slice(0, 12).map(t => (
                      <div
                        key={t.id}
                        className={`focus-task-item ${selectedTask?.id === t.id ? 'active' : ''}`}
                        onClick={() => { setSelectedTask(t); setTaskOpen(false); }}
                      >
                        <div className={`focus-task-priority priority-${t.priority}`} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 'var(--font-sm)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.title}</div>
                          <div style={{ fontSize: 'var(--font-xs)', color: 'var(--text-tertiary)' }}>{t.status} · {t.priority}</div>
                        </div>
                        {selectedTask?.id === t.id && <CheckCircle2 size={14} style={{ color: 'var(--success)', flexShrink: 0 }}/>}
                      </div>
                    ))
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Stats Card */}
          <div className="focus-stats-card">
            <div style={{ fontWeight: 700, fontSize: 'var(--font-sm)', marginBottom: 'var(--space-lg)' }}>📊 Today's Stats</div>
            <div className="focus-stats-grid">
              <div className="focus-stat-item">
                <div className="focus-stat-value" style={{ color: 'var(--accent-primary)' }}>{sessions}</div>
                <div className="focus-stat-key">Sessions</div>
              </div>
              <div className="focus-stat-item">
                <div className="focus-stat-value" style={{ color: 'var(--success)' }}>{totalFocus > 0 ? fmtTotal(totalFocus) : '0m'}</div>
                <div className="focus-stat-key">Focus Time</div>
              </div>
              <div className="focus-stat-item">
                <div className="focus-stat-value" style={{ color: 'var(--warning)' }}>{Math.floor(sessions / 4)}</div>
                <div className="focus-stat-key">Cycles Done</div>
              </div>
              <div className="focus-stat-item">
                <div className="focus-stat-value" style={{ color: 'var(--info)' }}>{activeTasks.length}</div>
                <div className="focus-stat-key">Active Tasks</div>
              </div>
            </div>
          </div>

          {/* Tips */}
          <div className="focus-tips-card">
            <div style={{ fontWeight: 700, fontSize: 'var(--font-sm)', marginBottom: 'var(--space-md)', color: 'var(--accent-secondary)' }}>💡 Focus Tips</div>
            <ul style={{ paddingLeft: 'var(--space-lg)', fontSize: 'var(--font-xs)', color: 'var(--text-secondary)', lineHeight: 1.8 }}>
              <li>Close distracting tabs during focus sessions</li>
              <li>After 4 sessions, take a longer 15-min break</li>
              <li>Keep water nearby — hydration boosts focus</li>
              <li>One task at a time — resist multitasking</li>
            </ul>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default Focus;
