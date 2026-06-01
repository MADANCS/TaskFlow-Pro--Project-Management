import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Keyboard, X } from 'lucide-react';

const SHORTCUTS = [
  { keys: ['G', 'D'],   label: 'Go to Dashboard',  action: '/dashboard'  },
  { keys: ['G', 'T'],   label: 'Go to Tasks',       action: '/tasks'      },
  { keys: ['G', 'P'],   label: 'Go to Projects',    action: '/projects'   },
  { keys: ['G', 'A'],   label: 'Go to Analytics',   action: '/analytics'  },
  { keys: ['G', 'C'],   label: 'Go to Calendar',    action: '/calendar'   },
  { keys: ['G', 'F'],   label: 'Go to Focus Timer', action: '/focus'      },
  { keys: ['G', 'M'],   label: 'Go to Team',        action: '/team'       },
  { keys: ['G', 'B'],   label: 'Go to Billing',     action: '/billing'    },
  { keys: ['?'],        label: 'Show keyboard shortcuts', action: 'modal' },
  { keys: ['Esc'],      label: 'Close any panel / modal', action: 'esc'  },
];

const Kbd = ({ children }) => (
  <kbd style={{
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    background: 'var(--bg-glass-strong)', border: '1px solid var(--border-hover)',
    borderRadius: 5, padding: '2px 8px', fontSize: 11, fontFamily: 'monospace',
    fontWeight: 700, color: 'var(--text-secondary)', minWidth: 28,
    boxShadow: '0 2px 0 var(--border-hover)'
  }}>
    {children}
  </kbd>
);

const KeyboardShortcuts = () => {
  const navigate  = useNavigate();
  const [open,    setOpen]  = useState(false);
  const [pending, setPending] = useState(null); // for two-key sequences like G+D

  const handleKey = useCallback((e) => {
    // Ignore if typing in an input / textarea / contenteditable
    const tag = document.activeElement?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || document.activeElement?.isContentEditable) return;

    const key = e.key.toUpperCase();

    if (key === '?' || e.key === '?') { setOpen(o => !o); return; }
    if (e.key === 'Escape') { setOpen(false); setPending(null); return; }

    if (pending === 'G') {
      const routeMap = {
        D: '/dashboard', T: '/tasks', P: '/projects',
        A: '/analytics', C: '/calendar', F: '/focus',
        M: '/team',      B: '/billing'
      };
      if (routeMap[key]) {
        navigate(routeMap[key]);
        setPending(null);
        return;
      }
      setPending(null);
    }

    if (key === 'G') { setPending('G'); setTimeout(() => setPending(null), 1500); }
  }, [pending, navigate]);

  useEffect(() => {
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [handleKey]);

  return (
    <>
      {/* Floating trigger button */}
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          position: 'fixed', bottom: 24, right: 24, zIndex: 100,
          width: 44, height: 44, borderRadius: '50%',
          background: 'var(--bg-glass-strong)', border: '1px solid var(--border-hover)',
          color: 'var(--text-secondary)', display: 'flex', alignItems: 'center',
          justifyContent: 'center', cursor: 'pointer', boxShadow: 'var(--shadow-md)',
          transition: 'all var(--transition-fast)'
        }}
        title="Keyboard shortcuts (?)"
        className="btn-icon-sm"
      >
        <Keyboard size={18} />
      </button>

      {/* Pending indicator */}
      <AnimatePresence>
        {pending && (
          <motion.div
            key="pending"
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
            style={{
              position: 'fixed', bottom: 76, right: 24, zIndex: 101,
              background: 'var(--bg-glass-strong)', border: '1px solid var(--border-hover)',
              borderRadius: 'var(--radius-md)', padding: '6px 14px',
              fontSize: 13, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8,
              boxShadow: 'var(--shadow-md)'
            }}
          >
            <Kbd>{pending}</Kbd>
            <span style={{ color: 'var(--text-tertiary)' }}>then press a key...</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal */}
      <AnimatePresence>
        {open && (
          <>
            <motion.div key="backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 300, backdropFilter: 'blur(4px)' }}
            />
            <motion.div key="modal" initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 20 }}
              style={{
                position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
                zIndex: 301, background: 'var(--bg-card)', border: '1px solid var(--border-hover)',
                borderRadius: 'var(--radius-xl)', padding: 'var(--space-2xl)',
                width: 480, maxWidth: '95vw', boxShadow: 'var(--shadow-xl)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-xl)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
                  <Keyboard size={20} style={{ color: 'var(--accent-primary)' }} />
                  <span style={{ fontWeight: 700, fontSize: 'var(--font-lg)' }}>Keyboard Shortcuts</span>
                </div>
                <button className="btn-icon-sm" onClick={() => setOpen(false)}><X size={18} /></button>
              </div>

              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 'var(--space-md)' }}>
                Navigation
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
                {SHORTCUTS.map((s, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 'var(--space-sm) var(--space-md)', borderRadius: 'var(--radius-md)', background: 'var(--bg-glass)' }}>
                    <span style={{ fontSize: 'var(--font-sm)', color: 'var(--text-secondary)' }}>{s.label}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      {s.keys.map((k, j) => (
                        <React.Fragment key={j}>
                          <Kbd>{k}</Kbd>
                          {j < s.keys.length - 1 && <span style={{ fontSize: 10, color: 'var(--text-tertiary)', margin: '0 2px' }}>then</span>}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ marginTop: 'var(--space-xl)', padding: 'var(--space-md)', background: 'rgba(108,92,231,0.08)', borderRadius: 'var(--radius-md)', fontSize: 'var(--font-xs)', color: 'var(--text-tertiary)', textAlign: 'center' }}>
                Press <Kbd>?</Kbd> anywhere to toggle this panel
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

export default KeyboardShortcuts;
