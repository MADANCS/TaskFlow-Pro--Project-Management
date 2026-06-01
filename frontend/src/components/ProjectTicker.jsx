// ═══════════════════════════════════════════════════════
// ProjectTicker — Horizontal scrolling project progress bar
// ═══════════════════════════════════════════════════════
import React from 'react';
import { useProjectTicker } from '../hooks/useProjectTicker';
import { FolderKanban } from 'lucide-react';

const ProjectTicker = () => {
  const { projects, loading } = useProjectTicker();

  if (loading || projects.length === 0) return null;

  // Duplicate for seamless scroll loop
  const doubled = [...projects, ...projects];

  return (
    <div className="project-ticker">
      <div className="project-ticker-label">
        <FolderKanban size={13} />
        <span>Projects</span>
      </div>
      <div className="project-ticker-track">
        <div className="project-ticker-content">
          {doubled.map((p, i) => (
            <div key={`${p.id}-${i}`} className="project-ticker-item">
              <div
                className="project-ticker-dot"
                style={{ background: p.color || 'var(--accent-primary)' }}
              />
              <span className="project-ticker-name">{p.name}</span>
              <div className="project-ticker-bar">
                <div
                  className="project-ticker-fill"
                  style={{
                    width: `${p.progress || 0}%`,
                    background: p.color || 'var(--accent-primary)',
                  }}
                />
              </div>
              <span className="project-ticker-pct">{p.progress || 0}%</span>
              <div className="project-ticker-sep" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ProjectTicker;
