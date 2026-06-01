// ═══════════════════════════════════════════════════════
// CommandPalette — Global Cmd/Ctrl+K search & navigation
// ═══════════════════════════════════════════════════════
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, FolderKanban, CheckSquare, BarChart3,
  Users, MessageSquare, Calendar, Settings, CreditCard,
  Timer, Plus, Search, ArrowRight, Hash, Zap
} from 'lucide-react';
import { useTasks, useProjects } from '../hooks/useQueries';

const NAV_COMMANDS = [
  { id: 'nav-dashboard',  label: 'Go to Dashboard',  icon: <LayoutDashboard size={16}/>, path: '/dashboard',  category: 'Navigate' },
  { id: 'nav-projects',   label: 'Go to Projects',   icon: <FolderKanban size={16}/>,   path: '/projects',   category: 'Navigate' },
  { id: 'nav-tasks',      label: 'Go to Task Board', icon: <CheckSquare size={16}/>,    path: '/tasks',      category: 'Navigate' },
  { id: 'nav-analytics',  label: 'Go to Analytics',  icon: <BarChart3 size={16}/>,      path: '/analytics',  category: 'Navigate' },
  { id: 'nav-team',       label: 'Go to Team',       icon: <Users size={16}/>,          path: '/team',       category: 'Navigate' },

  { id: 'nav-calendar',   label: 'Go to Calendar',   icon: <Calendar size={16}/>,       path: '/calendar',   category: 'Navigate' },
  { id: 'nav-focus',      label: 'Open Focus Timer', icon: <Timer size={16}/>,          path: '/focus',      category: 'Navigate' },
  { id: 'nav-billing',    label: 'Go to Billing',    icon: <CreditCard size={16}/>,     path: '/billing',    category: 'Navigate' },
  { id: 'nav-settings',   label: 'Go to Settings',   icon: <Settings size={16}/>,       path: '/settings',   category: 'Navigate' },
];

function fuzzy(str, query) {
  if (!query) return true;
  const s = str.toLowerCase();
  const q = query.toLowerCase();
  let si = 0;
  for (let qi = 0; qi < q.length; qi++) {
    si = s.indexOf(q[qi], si);
    if (si === -1) return false;
    si++;
  }
  return true;
}

const CommandPalette = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const [query, setQuery]       = useState('');
  const [selected, setSelected] = useState(0);
  const inputRef  = useRef(null);
  const listRef   = useRef(null);

  const { data: tasks    = [] } = useTasks();
  const { data: projData = [] } = useProjects();
  const projects = Array.isArray(projData) ? projData : projData?.projects || [];

  const commands = useMemo(() => {
    const taskCmds = (Array.isArray(tasks) ? tasks : [])
      .filter(t => fuzzy(t.title || '', query))
      .slice(0, 5)
      .map(t => ({
        id: `task-${t.id}`,
        label: t.title,
        icon: <Hash size={16}/>,
        path: '/tasks',
        category: 'Tasks',
        meta: t.status,
      }));

    const projCmds = projects
      .filter(p => fuzzy(p.name || '', query))
      .slice(0, 4)
      .map(p => ({
        id: `proj-${p.id}`,
        label: p.name,
        icon: <FolderKanban size={16}/>,
        path: '/projects',
        category: 'Projects',
        meta: `${p.progress || 0}%`,
      }));

    const navCmds = NAV_COMMANDS.filter(c => fuzzy(c.label, query));

    return [...(query ? [] : []), ...navCmds, ...projCmds, ...taskCmds];
  }, [query, tasks, projects]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelected(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  useEffect(() => { setSelected(0); }, [query]);

  const execute = useCallback((cmd) => {
    if (!cmd) return;
    navigate(cmd.path);
    onClose();
  }, [navigate, onClose]);

  const handleKey = useCallback((e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSelected(s => Math.min(s + 1, commands.length - 1)); }
    if (e.key === 'ArrowUp')   { e.preventDefault(); setSelected(s => Math.max(s - 1, 0)); }
    if (e.key === 'Enter')     { e.preventDefault(); execute(commands[selected]); }
    if (e.key === 'Escape')    { onClose(); }
  }, [commands, selected, execute, onClose]);

  useEffect(() => {
    // Scroll selected item into view
    const el = listRef.current?.children[selected];
    el?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  const grouped = useMemo(() => {
    const cats = {};
    commands.forEach(c => {
      if (!cats[c.category]) cats[c.category] = [];
      cats[c.category].push(c);
    });
    return cats;
  }, [commands]);

  // Flat index map for selected tracking
  const flat = useMemo(() => commands, [commands]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            className="cmd-overlay"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            className="cmd-palette"
            initial={{ opacity: 0, scale: 0.95, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -20 }}
            transition={{ duration: 0.15 }}
          >
            {/* Search Input */}
            <div className="cmd-search">
              <Search size={18} className="cmd-search-icon" />
              <input
                ref={inputRef}
                className="cmd-input"
                placeholder="Type a command or search..."
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={handleKey}
                autoComplete="off"
                spellCheck={false}
              />
              <kbd className="cmd-esc-hint">ESC</kbd>
            </div>

            {/* Results */}
            <div className="cmd-results" ref={listRef}>
              {commands.length === 0 && (
                <div className="cmd-empty">
                  <Zap size={24} style={{ opacity: 0.3, marginBottom: 8 }} />
                  <div>No results for "{query}"</div>
                </div>
              )}
              {Object.entries(grouped).map(([category, cmds]) => (
                <div key={category} className="cmd-group">
                  <div className="cmd-group-label">{category}</div>
                  {cmds.map(cmd => {
                    const idx = flat.indexOf(cmd);
                    return (
                      <div
                        key={cmd.id}
                        className={`cmd-item ${idx === selected ? 'selected' : ''}`}
                        onMouseEnter={() => setSelected(idx)}
                        onClick={() => execute(cmd)}
                      >
                        <span className="cmd-item-icon">{cmd.icon}</span>
                        <span className="cmd-item-label">{cmd.label}</span>
                        {cmd.meta && <span className="cmd-item-meta">{cmd.meta}</span>}
                        <ArrowRight size={14} className="cmd-item-arrow" />
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="cmd-footer">
              <span><kbd>↑↓</kbd> navigate</span>
              <span><kbd>↵</kbd> select</span>
              <span><kbd>esc</kbd> close</span>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default CommandPalette;
