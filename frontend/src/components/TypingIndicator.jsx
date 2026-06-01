import React from 'react';

const TypingIndicator = ({ users = [] }) => {
  if (!users || users.length === 0) return null;

  const label = users.length === 1
    ? `${users[0]} is typing`
    : `${users.slice(0, 2).join(', ')} are typing`;

  return (
    <div className="typing-indicator" aria-live="polite" aria-label={label}>
      <span className="typing-dots">
        <span></span>
        <span></span>
        <span></span>
      </span>
      <span className="typing-label">{label}…</span>

      <style>{`
        .typing-indicator {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 6px 12px;
          color: var(--text-tertiary);
          font-size: var(--font-xs);
          animation: fadeIn 0.2s ease;
        }
        .typing-dots {
          display: flex;
          gap: 3px;
          align-items: center;
        }
        .typing-dots span {
          width: 6px;
          height: 6px;
          background: var(--accent-primary);
          border-radius: 50%;
          animation: bounce 1.2s infinite ease-in-out;
        }
        .typing-dots span:nth-child(2) { animation-delay: 0.2s; }
        .typing-dots span:nth-child(3) { animation-delay: 0.4s; }
        @keyframes bounce {
          0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; }
          40%            { transform: scale(1);   opacity: 1; }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(4px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
};

export default TypingIndicator;
