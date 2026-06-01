import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MousePointer2 } from 'lucide-react';

const LiveCursors = ({ users }) => {
  return (
    <div className="live-cursors-container" style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 9999 }}>
      <AnimatePresence>
        {Object.entries(users).map(([userId, user]) => {
          if (user.x === undefined || user.y === undefined) return null;
          
          return (
            <motion.div
              key={userId}
              className="live-cursor"
              initial={{ opacity: 0, scale: 0 }}
              animate={{ 
                opacity: 1,
                scale: 1,
                x: user.x,
                y: user.y,
              }}
              exit={{ opacity: 0, scale: 0 }}
              transition={{ 
                type: 'spring', 
                damping: 25, 
                stiffness: 200, 
                mass: 0.8,
                x: { type: 'spring', damping: 35, stiffness: 250 },
                y: { type: 'spring', damping: 35, stiffness: 250 }
              }}
              style={{
                position: 'absolute',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: '2px',
                zIndex: 10000,
              }}
            >
              {/* Typing Halo */}
              {user.isTyping && (
                <motion.div
                  layoutId={`halo-${userId}`}
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: [0.8, 1.5, 0.8], opacity: [0.2, 0, 0.2] }}
                  transition={{ duration: 2, repeat: Infinity }}
                  style={{
                    position: 'absolute',
                    top: -10,
                    left: -10,
                    width: 40,
                    height: 40,
                    borderRadius: '50%',
                    background: user.color || '#6C5CE7',
                    filter: 'blur(8px)',
                  }}
                />
              )}

              <MousePointer2 
                size={20} 
                fill={user.color || '#6C5CE7'} 
                color="white" 
                style={{ filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.3))' }}
              />
              <motion.div 
                initial={{ y: 5, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                style={{
                  background: user.color || '#6C5CE7',
                  color: 'white',
                  padding: '3px 10px',
                  borderRadius: '6px',
                  fontSize: '11px',
                  fontWeight: '600',
                  whiteSpace: 'nowrap',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                  border: '1.5px solid rgba(255,255,255,0.2)',
                  backdropFilter: 'blur(4px)',
                }}
              >
                {user.name} {user.isTyping ? '...' : ''}
              </motion.div>
            </motion.div>

          );
        })}
      </AnimatePresence>
    </div>
  );
};

export default LiveCursors;
