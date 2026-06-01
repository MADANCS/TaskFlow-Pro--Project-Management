const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const cors = require('cors');
const mongoose = require('mongoose');
const Redis = require('ioredis');
require('dotenv').config({ path: '../../.env' });
const User = require('./models/User');

const app = express();
const PORT = process.env.USER_SERVICE_PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'taskflow-pro-super-secret-key-2024';
const REFRESH_TOKEN_SECRET = process.env.REFRESH_TOKEN_SECRET || 'taskflow-pro-refresh-super-secret-key-2024';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/taskflow';
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

// ─── Redis Setup ──────────────────────────────────────────
const redis = new Redis(REDIS_URL, {
  maxRetriesPerRequest: 3,
  retryStrategy: (times) => {
    if (times > 3) return null;
    return Math.min(times * 200, 2000);
  }
});
redis.on('connect', () => console.log('🚀 User Service connected to Redis'));
redis.on('error', (err) => {
  if (err.code === 'ECONNREFUSED') {
    console.warn('⚠️  Redis unavailable — session rotation and theft detection disabled.');
  } else {
    console.error('❌ Redis Error:', err);
  }
});

app.use(cors());
app.use(express.json());

mongoose.connect(MONGODB_URI)
  .then(() => { console.log('✅ User Service connected to MongoDB'); seedUsers(); })
  .catch(err => console.error('❌ MongoDB Connection Error:', err));

async function seedUsers() {
  try {
    const count = await User.countDocuments();
    if (count === 0) {
      const defaultUsers = [
        { name: 'Alex Morgan', email: 'alex@taskflow.io', password: await bcrypt.hash('password123', 10), role: 'Admin', avatar: 'AM', bio: 'Platform architect & team lead', department: 'Engineering', skills: ['Node.js', 'System Design', 'Leadership'] },
        { name: 'Sarah Chen', email: 'sarah@taskflow.io', password: await bcrypt.hash('password123', 10), role: 'Manager', avatar: 'SC', bio: 'Project manager driving delivery excellence', department: 'Product', skills: ['Agile', 'Scrum', 'Roadmapping'] },
        { name: 'James Wilson', email: 'james@taskflow.io', password: await bcrypt.hash('password123', 10), role: 'Developer', avatar: 'JW', bio: 'Full-stack developer & open-source enthusiast', department: 'Engineering', skills: ['React', 'TypeScript', 'PostgreSQL'] },
        { name: 'Emily Davis', email: 'emily@taskflow.io', password: await bcrypt.hash('password123', 10), role: 'Developer', avatar: 'ED', bio: 'Backend engineer specializing in microservices', department: 'Engineering', skills: ['Go', 'Docker', 'Kubernetes'] },
        { name: 'Michael Kim', email: 'michael@taskflow.io', password: await bcrypt.hash('password123', 10), role: 'Designer', avatar: 'MK', bio: 'UX/UI designer creating beautiful experiences', department: 'Design', skills: ['Figma', 'Design Systems', 'Prototyping'] },
      ];
      await User.insertMany(defaultUsers);
      console.log('🌱 Seeded default users');
    }
  } catch (err) { console.error('❌ Seeding Error:', err); }
}

function safeUser(user) {
  const obj = user.toObject ? user.toObject() : { ...user };
  delete obj.password; delete obj.refreshToken;
  return { ...obj, id: obj._id };
}

async function issueTokens(user) {
  const token = jwt.sign({ id: user._id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '15m' });
  const refreshToken = jwt.sign({ id: user._id }, REFRESH_TOKEN_SECRET, { expiresIn: '7d' });
  
  // Store the active refresh token in Redis (7 days TTL) - Optional in dev
  try {
    await redis.set(`refreshToken:${user._id}`, refreshToken, 'EX', 7 * 24 * 60 * 60);
  } catch (err) {
    // Silently ignore in dev if Redis is down
  }
  
  return { token, refreshToken };
}

// ─── Health ─────────────────────────────────────────────
app.get('/health', (req, res) => res.json({ service: 'user-service', status: 'healthy', redis: redis.status, timestamp: new Date().toISOString() }));

// ─── Register ───────────────────────────────────────────
app.post('/register', async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'All fields required' });
    if (await User.findOne({ email })) return res.status(409).json({ error: 'Email already exists' });
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      name, email, password: hashedPassword,
      role: role || 'Developer',
      avatar: name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2),
    });
    const { token, refreshToken } = await issueTokens(user);
    res.status(201).json({ token, refreshToken, user: safeUser(user) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── Login ──────────────────────────────────────────────
app.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const { token, refreshToken } = await issueTokens(user);
    user.lastSeen     = new Date();
    user.isOnline     = true;
    await user.save();
    res.json({ token, refreshToken, user: safeUser(user) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── Refresh Token (with Rotation & Theft Detection) ────
app.post('/refresh-token', async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(401).json({ error: 'Refresh token required' });

    jwt.verify(refreshToken, REFRESH_TOKEN_SECRET, async (err, decoded) => {
      if (err) return res.status(403).json({ error: 'Refresh token invalid or expired' });
      
      const userId = decoded.id;
      let storedToken = null;
      try {
        storedToken = await redis.get(`refreshToken:${userId}`);
      } catch (err) {
        // If Redis is down, we skip theft detection but still allow refresh if JWT is valid
        console.warn('⚠️ Skipping token theft detection (Redis down)');
        storedToken = refreshToken; 
      }

      // 🚨 TOKEN THEFT DETECTION 🚨
      // If the token is valid but doesn't match the one in Redis, it has been used before!
      if (storedToken && refreshToken !== storedToken) {
        console.warn(`⚠️  REUSE DETECTED for user ${userId}. Revoking all sessions.`);
        try { await redis.del(`refreshToken:${userId}`); } catch {}
        return res.status(403).json({ error: 'Security alert: Token reuse detected. Please login again.' });
      }

      // Token is valid and matches. Rotate it!
      const user = await User.findById(userId);
      if (!user) return res.status(404).json({ error: 'User no longer exists' });

      const tokens = await issueTokens(user);
      res.json({ token: tokens.token, refreshToken: tokens.refreshToken });
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
});


// ─── Logout ─────────────────────────────────────────────
app.post('/logout', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    if (userId) {
      try { await redis.del(`refreshToken:${userId}`); } catch {}
      await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen: new Date() });
    }
    res.json({ message: 'Logged out' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});


// ─── Get Current User ───────────────────────────────────
app.get('/me', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const user = await User.findById(userId).select('-password -refreshToken');
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ ...user.toObject(), id: user._id });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── Get All Users ──────────────────────────────────────
app.get('/', async (req, res) => {
  try {
    const users = await User.find().select('-password -refreshToken');
    res.json(users.map(u => ({ ...u.toObject(), id: u._id })));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── Search Users ────────────────────────────────────────
app.get('/search', async (req, res) => {
  try {
    const { q, role } = req.query;
    let query = {};
    if (q) query.$or = [
      { name: { $regex: q, $options: 'i' } },
      { email: { $regex: q, $options: 'i' } },
      { bio: { $regex: q, $options: 'i' } },
      { skills: { $in: [new RegExp(q, 'i')] } },
    ];
    if (role) query.role = role;
    const users = await User.find(query).select('-password -refreshToken').limit(20);
    res.json(users.map(u => ({ ...u.toObject(), id: u._id })));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── Update User ─────────────────────────────────────────
app.put('/:id', async (req, res) => {
  try {
    const { name, role, avatar, bio, department, skills } = req.body;
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { name, role, avatar, bio, department, skills },
      { new: true, runValidators: true }
    ).select('-password -refreshToken');
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ ...user.toObject(), id: user._id });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── Update Online Status ────────────────────────────────
app.put('/:id/status', async (req, res) => {
  try {
    const { isOnline } = req.body;
    const update = { isOnline: !!isOnline };
    if (!isOnline) update.lastSeen = new Date();
    const user = await User.findByIdAndUpdate(req.params.id, update, { new: true }).select('-password -refreshToken');
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ ...user.toObject(), id: user._id });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── Change Password ─────────────────────────────────────
app.put('/:id/change-password', async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) return res.status(400).json({ error: 'Both passwords required' });
    if (newPassword.length < 6) return res.status(400).json({ error: 'New password must be at least 6 characters' });
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (!(await bcrypt.compare(currentPassword, user.password))) return res.status(401).json({ error: 'Current password incorrect' });
    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();
    res.json({ message: 'Password changed successfully' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── Delete User ─────────────────────────────────────────
app.delete('/:id', async (req, res) => {
  try {
    const requestingRole = req.headers['x-user-role'];
    if (requestingRole !== 'Admin') return res.status(403).json({ error: 'Only admins can delete users' });
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'User deleted' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.listen(PORT, () => { console.log(`👤 User Service running on port ${PORT}`); });
