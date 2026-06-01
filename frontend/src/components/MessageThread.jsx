import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../api/client';
import { X, MessageSquare, CornerDownRight, Send } from 'lucide-react';

/**
 * MessageThread — Slide-in panel showing replies to a parent message.
 * Props:
 *   parentMessage  : the message object that was replied to
 *   currentUser    : current logged-in user object
 *   users          : full users array for resolving senders
 *   onClose        : () => void
 *   wsRef          : ref to WebSocket (for sending replies via WS)
 *   onNewReply     : (reply) => void   – called when a new reply arrives
 */
const MessageThread = ({ parentMessage, currentUser, users, onClose, wsRef, onNewReply }) => {
  const [replies,     setReplies]     = useState([]);
  const [newReply,    setNewReply]    = useState('');
  const [loading,     setLoading]     = useState(true);
  const [sending,     setSending]     = useState(false);
  const bottomRef = useRef(null);

  const getUser = (id) => users.find(u => u.id === id || String(u._id) === String(id)) || { name: 'Unknown', avatar: '?' };

  useEffect(() => {
    if (!parentMessage) return;
    setLoading(true);
    api.getThreadReplies(parentMessage.id || parentMessage._id)
      .then(data => { setReplies(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [parentMessage?.id, parentMessage?._id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [replies]);

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!newReply.trim() || sending) return;
    setSending(true);
    const content   = newReply.trim();
    const parentId  = parentMessage.id || parentMessage._id;
    setNewReply('');

    try {
      let reply;
      if (parentMessage.messageType === 'direct') {
        const receiverId = String(parentMessage.senderId) === String(currentUser?.id)
          ? parentMessage.receiverId
          : parentMessage.senderId;
        if (wsRef?.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'send_direct', receiverId, content, parentMessageId: parentId }));
          // Optimistic update
          reply = { _id: Date.now(), id: Date.now(), senderId: currentUser?.id, receiverId, content, parentMessageId: parentId, timestamp: new Date(), messageType: 'direct' };
        } else {
          reply = await api.sendMessage(receiverId, content, { parentMessageId: parentId });
        }
      } else {
        if (wsRef?.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'send_group', channelId: parentMessage.channelId, content, parentMessageId: parentId }));
          reply = { _id: Date.now(), id: Date.now(), senderId: currentUser?.id, channelId: parentMessage.channelId, content, parentMessageId: parentId, timestamp: new Date(), messageType: 'group' };
        } else {
          reply = await api.sendChannelMessage(parentMessage.channelId, content, { parentMessageId: parentId });
        }
      }
      setReplies(prev => [...prev, reply]);
      onNewReply?.(reply);
    } catch (err) {
      console.error('Reply error:', err);
    } finally {
      setSending(false);
    }
  };

  // Accept incoming WS replies for this thread
  useEffect(() => {
    if (!parentMessage) return;
    const pid = String(parentMessage.id || parentMessage._id);
    const handler = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if ((msg.type === 'new_direct_message' || msg.type === 'new_group_message') &&
            String(msg.data.parentMessageId) === pid) {
          setReplies(prev => {
            const exists = prev.some(r => String(r.id || r._id) === String(msg.data.id || msg.data._id));
            return exists ? prev : [...prev, msg.data];
          });
        }
      } catch {}
    };
    const ws = wsRef?.current;
    ws?.addEventListener('message', handler);
    return () => ws?.removeEventListener('message', handler);
  }, [parentMessage, wsRef]);

  if (!parentMessage) return null;

  const sender = getUser(parentMessage.senderId);

  return (
    <motion.div
      initial={{ x: 360, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 360, opacity: 0 }}
      transition={{ type: 'spring', damping: 28, stiffness: 280 }}
      style={{
        width: 340, flexShrink: 0, display: 'flex', flexDirection: 'column',
        borderLeft: '1px solid var(--border-primary)', background: 'var(--bg-secondary)',
        height: '100%', position: 'relative',
      }}
    >
      {/* Header */}
      <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-primary)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <MessageSquare size={16} style={{ color: 'var(--accent-primary)' }} />
          <span style={{ fontWeight: 700, fontSize: 'var(--font-sm)' }}>Thread</span>
          {replies.length > 0 && (
            <span style={{ background: 'var(--accent-primary)', color: '#fff', borderRadius: 999, padding: '1px 7px', fontSize: 11, fontWeight: 700 }}>
              {replies.length}
            </span>
          )}
        </div>
        <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', padding: 4, borderRadius: 6, display: 'flex', alignItems: 'center' }}>
          <X size={18} />
        </button>
      </div>

      {/* Parent Message */}
      <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-primary)', background: 'var(--bg-glass)' }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--accent-gradient)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#fff', fontSize: 12, flexShrink: 0 }}>
            {sender.avatar || sender.name?.[0]}
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 'var(--font-xs)', marginBottom: 2 }}>{sender.name}</div>
            <div style={{ fontSize: 'var(--font-sm)', color: 'var(--text-primary)', lineHeight: 1.5 }}>
              {parentMessage.content}
            </div>
            {parentMessage.attachmentUrl && (
              <a href={parentMessage.attachmentUrl} target="_blank" rel="noopener noreferrer"
                style={{ fontSize: 'var(--font-xs)', color: 'var(--accent-primary)', display: 'block', marginTop: 4 }}>
                📎 {parentMessage.attachmentName || 'Attachment'}
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Replies */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 20, opacity: 0.5 }}>
            <div className="spinner" style={{ width: 24, height: 24, margin: '0 auto' }} />
          </div>
        ) : replies.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 20, opacity: 0.5, fontSize: 'var(--font-sm)', color: 'var(--text-secondary)' }}>
            <CornerDownRight size={24} style={{ margin: '0 auto 8px', display: 'block' }} />
            No replies yet. Be the first!
          </div>
        ) : (
          replies.map((r, i) => {
            const rSender = getUser(r.senderId);
            const isMine  = String(r.senderId) === String(currentUser?.id);
            return (
              <div key={r.id || r._id || i} style={{ display: 'flex', gap: 8, flexDirection: isMine ? 'row-reverse' : 'row', alignItems: 'flex-start' }}>
                <div style={{ width: 28, height: 28, borderRadius: '50%', background: `hsl(${i*60+200},65%,55%)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#fff', fontSize: 11, flexShrink: 0 }}>
                  {rSender.avatar || rSender.name?.[0]}
                </div>
                <div style={{ maxWidth: '75%' }}>
                  <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginBottom: 2, textAlign: isMine ? 'right' : 'left' }}>
                    {isMine ? 'You' : rSender.name}
                  </div>
                  <div style={{
                    padding: '8px 12px', borderRadius: isMine ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                    background: isMine ? 'var(--accent-primary)' : 'var(--bg-card)',
                    color: isMine ? '#fff' : 'var(--text-primary)',
                    border: isMine ? 'none' : '1px solid var(--border-primary)',
                    fontSize: 'var(--font-sm)', lineHeight: 1.5, wordBreak: 'break-word',
                  }}>
                    {r.deleted ? <em style={{ opacity: 0.6 }}>This message was deleted</em> : r.content}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 2, textAlign: isMine ? 'right' : 'left' }}>
                    {new Date(r.timestamp || r.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Reply Input */}
      <div style={{ padding: '12px 16px', borderTop: '1px solid var(--border-primary)' }}>
        <form onSubmit={handleSendReply} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            type="text"
            value={newReply}
            onChange={e => setNewReply(e.target.value)}
            placeholder="Reply in thread…"
            style={{
              flex: 1, padding: '10px 14px', borderRadius: 'var(--radius-lg)',
              border: '1px solid var(--border-primary)', background: 'var(--bg-card)',
              color: 'var(--text-primary)', fontSize: 'var(--font-sm)', outline: 'none',
            }}
          />
          <button type="submit" disabled={!newReply.trim() || sending}
            style={{
              padding: '10px 14px', borderRadius: 'var(--radius-lg)', border: 'none',
              background: newReply.trim() ? 'var(--accent-primary)' : 'var(--bg-glass)',
              color: newReply.trim() ? '#fff' : 'var(--text-tertiary)',
              cursor: newReply.trim() ? 'pointer' : 'not-allowed', display: 'flex', alignItems: 'center', gap: 4,
              transition: 'all 0.2s',
            }}>
            <Send size={14} />
          </button>
        </form>
      </div>
    </motion.div>
  );
};

export default MessageThread;
