import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AtSign } from 'lucide-react';

/**
 * MentionAutocomplete
 * Props:
 *   query   : string after "@" trigger
 *   users   : full users array
 *   onSelect: (user) => void
 *   onClose : () => void
 */
const MentionAutocomplete = ({ query, users, onSelect, onClose }) => {
  const [cursor, setCursor] = useState(0);
  const listRef = useRef(null);

  const filtered = users
    .filter(u => !query || u.name.toLowerCase().includes(query.toLowerCase()))
    .slice(0, 8);

  useEffect(() => { setCursor(0); }, [query]);

  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'ArrowDown')  { e.preventDefault(); setCursor(c => Math.min(c + 1, filtered.length - 1)); }
      if (e.key === 'ArrowUp')    { e.preventDefault(); setCursor(c => Math.max(c - 1, 0)); }
      if (e.key === 'Enter')      { e.preventDefault(); if (filtered[cursor]) onSelect(filtered[cursor]); }
      if (e.key === 'Escape')     { onClose(); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [filtered, cursor, onSelect, onClose]);

  // Scroll highlighted item into view
  useEffect(() => {
    const el = listRef.current?.children[cursor];
    el?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);

  if (filtered.length === 0) return null;

  const ROLE_COLORS = { Admin: '#e84393', Manager: '#fdcb6e', Developer: '#6c5ce7', Designer: '#00b894', Member: '#0984e3' };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 8, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.97 }}
        transition={{ duration: 0.12 }}
        style={{
          position: 'absolute', bottom: '100%', left: 0, right: 0, zIndex: 200,
          background: 'var(--bg-card)', border: '1px solid var(--border-primary)',
          borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-lg)',
          overflow: 'hidden', marginBottom: 6,
        }}
      >
        <div style={{ padding: '6px 12px', borderBottom: '1px solid var(--border-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
          <AtSign size={12} style={{ color: 'var(--accent-primary)' }} />
          <span style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600 }}>Mention someone</span>
        </div>
        <div ref={listRef} style={{ maxHeight: 220, overflowY: 'auto' }}>
          {filtered.map((user, i) => (
            <div key={user.id || user._id}
              onClick={() => onSelect(user)}
              onMouseEnter={() => setCursor(i)}
              style={{
                display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', cursor: 'pointer',
                background: i === cursor ? 'var(--bg-glass)' : 'transparent',
                borderLeft: i === cursor ? '3px solid var(--accent-primary)' : '3px solid transparent',
                transition: 'all 0.1s',
              }}
            >
              <div style={{
                width: 30, height: 30, borderRadius: '50%',
                background: `hsl(${i * 60 + 200},65%,55%)`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontWeight: 700, color: '#fff', fontSize: 11, flexShrink: 0,
              }}>
                {user.avatar || user.name?.[0]}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 'var(--font-sm)', color: 'var(--text-primary)' }}>{user.name}</div>
                <div style={{ fontSize: 10, color: ROLE_COLORS[user.role] || 'var(--text-tertiary)' }}>{user.role}</div>
              </div>
              {i === cursor && (
                <span style={{ fontSize: 10, color: 'var(--text-tertiary)', flexShrink: 0 }}>↵ select</span>
              )}
            </div>
          ))}
        </div>
      </motion.div>
    </AnimatePresence>
  );
};

export default MentionAutocomplete;
