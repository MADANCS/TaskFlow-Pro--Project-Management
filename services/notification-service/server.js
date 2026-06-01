const express = require('express');
const cors    = require('cors');
const http    = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
require('dotenv').config({ path: '../../.env' });

const Notification = require('./models/Notification');

const app  = express();
const PORT = process.env.NOTIFICATION_SERVICE_PORT || 3005;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/taskflow';

app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io     = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] },
  path: '/socket.io'
});

// ─── MongoDB Connection ─────────────────────────────────
mongoose.connect(MONGODB_URI)
  .then(() => {
    console.log('✅ Notification Service connected to MongoDB');
    seedNotifications();
  })
  .catch(err => console.error('❌ Notification Service MongoDB Error:', err));

// ... seedNotifications already exists

const clients = new Map(); // userId -> socketId

// ─── Socket.io Handler ───────────────────────────────────
io.on('connection', (socket) => {
  const userId = socket.handshake.query.userId || 'anon';
  clients.set(userId, socket.id);
  console.log(`🔔 Socket connected: User ${userId} (${clients.size} total)`);

  socket.on('disconnect', () => {
    clients.delete(userId);
    console.log(`🔔 Socket disconnected: User ${userId}`);
  });
});

function broadcastToUser(userId, event, data) {
  const socketId = clients.get(String(userId));
  if (socketId) io.to(socketId).emit(event, data);
}

// ─── Health ─────────────────────────────────────────────
app.get('/health', (req, res) => res.json({
  service: 'notification-service', status: 'healthy',
  wsClients: clients.size, timestamp: new Date().toISOString()
}));

// ─── Get Notifications ──────────────────────────────────
app.get('/', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'] || '1';
    const notifications = await Notification.find({ userId }).sort({ createdAt: -1 });
    const unreadCount   = await Notification.countDocuments({ userId, read: false });
    res.json({ notifications: notifications.map(n => ({ ...n.toObject(), id: n._id })), unreadCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Create Notification (Cross-Service) ────────────────
app.post('/', async (req, res) => {
  try {
    const { userId, type, title, message } = req.body;
    const notification = await Notification.create({
      userId: userId || '1', type: type || 'info', title, message, read: false
    });
    const notifObj = { ...notification.toObject(), id: notification._id };
    broadcastToUser(String(notification.userId), 'new_notification', notifObj);
    res.status(201).json(notifObj);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Global Activity Feed (Cross-Service) ───────────────
app.post('/activity', async (req, res) => {
  try {
    const { actor, verb, target, iconType } = req.body;
    const activity = {
      id: Math.random().toString(36).substr(2, 9),
      actor: actor || 'System',
      verb: verb || 'performed an action',
      target: target || '',
      iconType: iconType || 'activity',
      timestamp: new Date().toISOString()
    };
    
    // Broadcast to EVERYONE connected
    io.emit('global-activity', activity);
    console.log(`📡 Broadcast Activity: ${actor} ${verb} ${target}`);
    
    res.status(201).json(activity);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Mark ALL Read ──────────────────────────────────────
app.put('/read-all', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'] || '1';
    await Notification.updateMany({ userId }, { read: true });
    res.json({ message: 'All marked as read' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Clear All Notifications ────────────────────────────
app.delete('/clear', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'] || '1';
    await Notification.deleteMany({ userId });
    res.json({ message: 'All notifications cleared' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Mark Single as Read ────────────────────────────────
app.put('/:id/read', async (req, res) => {
  try {
    const notif = await Notification.findByIdAndUpdate(req.params.id, { read: true }, { new: true });
    if (!notif) return res.status(404).json({ error: 'Not found' });
    res.json({ ...notif.toObject(), id: notif._id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

async function seedNotifications() {
  try {
    const count = await Notification.countDocuments();
    if (count === 0) {
      await Notification.create({
        userId: '1', type: 'welcome', title: 'Welcome to TaskFlow!', message: 'Explore your real-time collaborative workspace.', read: false
      });
      console.log('🌱 Seeded default notifications');
    }
  } catch (err) { console.error('❌ Notification Seeding Error:', err); }
}

// ─── Start ──────────────────────────────────────────────
server.listen(PORT, () => {
  console.log(`🔔 Notification Service (Socket.io) running on port ${PORT}`);
});

