const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const http = require('http');
const { Server } = require('socket.io');
const Y = require('yjs');
require('dotenv').config({ path: '../../.env' });

const Project = require('./models/Project');

const app = express();
const PORT = process.env.PROJECT_SERVICE_PORT || 3002;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/taskflow';

app.use(cors());
app.use(express.json());

const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost';
let channel = null;

async function connectRabbitMQ() {
  try {
    const amqp = require('amqplib');
    const connection = await amqp.connect(RABBITMQ_URL);
    channel = await connection.createChannel();
    await channel.assertExchange('taskflow_events', 'topic', { durable: true });
    console.log('✅ Project Service connected to RabbitMQ');
  } catch (err) {
    console.warn('⚠️  RabbitMQ unavailable — will use HTTP fallback for events:', err.message);
  }
}
connectRabbitMQ();

// ─── MongoDB Connection ─────────────────────────────────
mongoose.connect(MONGODB_URI)
  .then(() => {
    console.log('✅ Project Service connected to MongoDB');
    seedProjects();
  })
  .catch(err => console.error('❌ Project Service MongoDB Error:', err));

async function seedProjects() {
  try {
    const count = await Project.countDocuments();
    if (count === 0) {
      const defaultProjects = [
        { name: 'TaskFlow Platform', description: 'Core platform development with microservices architecture', status: 'active', priority: 'high', progress: 72, members: ['1', '2', '3', '4'], createdBy: '1', color: '#6C5CE7', deadline: '2024-06-30', tags: ['platform', 'backend', 'frontend'] },
        { name: 'Mobile App v2', description: 'Second version of the mobile application with new UI', status: 'active', priority: 'high', progress: 45, members: ['2', '5'], createdBy: '2', color: '#00B894', deadline: '2024-08-15', tags: ['mobile', 'react-native'] },
        { name: 'Analytics Dashboard', description: 'Real-time analytics and reporting dashboard', status: 'active', priority: 'medium', progress: 88, members: ['1', '3'], createdBy: '1', color: '#E17055', deadline: '2024-05-30', tags: ['analytics', 'charts', 'data'] },
        { name: 'API Documentation', description: 'Comprehensive API docs with interactive examples', status: 'completed', priority: 'low', progress: 100, members: ['3', '4'], createdBy: '3', color: '#FDCB6E', deadline: '2024-03-15', tags: ['docs', 'api'] },
        { name: 'Security Audit', description: 'Complete security review and penetration testing', status: 'planning', priority: 'critical', progress: 15, members: ['1', '2', '3', '4', '5'], createdBy: '1', color: '#E84393', deadline: '2024-07-01', tags: ['security', 'audit'] },
        { name: 'CI/CD Pipeline', description: 'Automated deployment pipeline with Docker and K8s', status: 'active', priority: 'medium', progress: 60, members: ['1', '4'], createdBy: '1', color: '#0984E3', deadline: '2024-05-15', tags: ['devops', 'docker'] },
      ];
      await Project.insertMany(defaultProjects);
      console.log('🌱 Seeded default projects');
    }
  } catch (err) {
    console.error('❌ Project Seeding Error:', err);
  }
}

// ─── Health ─────────────────────────────────────────────
app.get('/health', (req, res) => res.json({ service: 'project-service', status: 'healthy', timestamp: new Date().toISOString() }));

// ─── Get All Projects ───────────────────────────────────
app.get('/', async (req, res) => {
  try {
    const { status, priority, search } = req.query;
    let query = {};
    if (status) query.status = status;
    if (priority) query.priority = priority;
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }
    const projects = await Project.find(query);
    res.json(projects.map(p => ({ ...p.toObject(), id: p._id })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Get Project by ID ──────────────────────────────────
app.get('/:id', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ ...project.toObject(), id: project._id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const NOTIFICATION_SERVICE_HOST = process.env.NOTIFICATION_SERVICE_HOST || '127.0.0.1';
const NOTIFICATION_SERVICE_URL = `http://${NOTIFICATION_SERVICE_HOST}:${process.env.NOTIFICATION_SERVICE_PORT || 3005}`;

async function sendNotification(userId, type, title, message) {
  try {
    await fetch(NOTIFICATION_SERVICE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, type, title, message })
    });
  } catch (err) {
    console.error('⚠️ Failed to send notification:', err.message);
  }
}

const PAYMENT_SERVICE_HOST = process.env.PAYMENT_SERVICE_HOST || '127.0.0.1';
const PAYMENT_SERVICE_URL = `http://${PAYMENT_SERVICE_HOST}:${process.env.PAYMENT_SERVICE_PORT || 3007}`;

async function getUserPlan(userId) {
  try {
    const resp = await fetch(`${PAYMENT_SERVICE_URL}/status/${userId}`);
    const sub = await resp.json();
    return sub.plan || 'Free';
  } catch (err) {
    return 'Free';
  }
}

// ─── Create Project ─────────────────────────────────────
app.post('/', async (req, res) => {
  try {
    const { name, description, priority, deadline, color, tags } = req.body;
    const userId = req.headers['x-user-id'] || '1';
    
    if (!name) return res.status(400).json({ error: 'Name is required' });

    // Plan Enforcement
    const plan = await getUserPlan(userId);
    if (plan === 'Free') {
      const userProjects = await Project.countDocuments({ createdBy: userId });
      if (userProjects >= 3) {
        return res.status(403).json({ 
          error: 'Free plan limit reached (3 projects). Upgrade to Pro for unlimited projects! 🚀',
          code: 'PLAN_LIMIT_REACHED'
        });
      }
    }

    const project = await Project.create({
      name, description: description || '',
      priority: priority || 'medium',
      members: [userId],
      createdBy: userId,
      color: color || '#6C5CE7',
      deadline: deadline || '',
      tags: tags || [],
      activity: [{ userId, action: 'created', details: `Project created` }],
    });
    
    // Trigger Notification
    sendNotification(userId, 'project_created', 'Project Created', `You successfully created the project "${name}"`);
    
    res.status(201).json({ ...project.toObject(), id: project._id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Update Project ─────────────────────────────────────
app.put('/:id', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'] || '1';
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    
    Object.assign(project, req.body);
    project.activity.push({ userId, action: 'updated', details: 'Project details updated' });
    await project.save();
    
    const updated = { ...project.toObject(), id: project._id };
    io.emit('project-updated', updated); // Broadcast to all for ticker sync
    res.json(updated);

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const TASK_SERVICE_HOST = process.env.TASK_SERVICE_HOST || '127.0.0.1';
const TASK_SERVICE_URL = `http://${TASK_SERVICE_HOST}:${process.env.TASK_SERVICE_PORT || 3003}`;

// ─── Delete Project ─────────────────────────────────────
app.delete('/:id', async (req, res) => {
  try {
    const project = await Project.findByIdAndDelete(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    
    // Cascade delete tasks via RabbitMQ
    try {
      if (channel) {
        channel.publish(
          'taskflow_events',
          'project.deleted',
          Buffer.from(JSON.stringify({ projectId: req.params.id }))
        );
      } else {
        // Fallback
        await fetch(`${TASK_SERVICE_URL}/project/${req.params.id}`, { method: 'DELETE' });
      }
    } catch (err) {
      console.error('⚠️ Failed to delete project tasks via RabbitMQ:', err.message);
    }

    res.json({ message: 'Project deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Get Project Stats ──────────────────────────────────
app.get('/stats/overview', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'];
    const query = userId ? { createdBy: userId } : {};
    const projects = await Project.find(query);
    res.json({
      total: projects.length,
      active: projects.filter(p => p.status === 'active').length,
      completed: projects.filter(p => p.status === 'completed').length,
      planning: projects.filter(p => p.status === 'planning').length,
      avgProgress: projects.length ? Math.round(projects.reduce((sum, p) => sum + (p.progress || 0), 0) / projects.length) : 0,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Project Members ────────────────────────────────────
app.get('/:id/members', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json(project.members);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/:id/members', async (req, res) => {
  try {
    const { userId: newMemberId } = req.body;
    const currentUserId = req.headers['x-user-id'] || '1';
    if (!newMemberId) return res.status(400).json({ error: 'Member userId is required' });

    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });

    // Plan Enforcement for Members
    const plan = await getUserPlan(currentUserId);
    if (plan === 'Free' && project.members.length >= 5) {
      return res.status(403).json({ error: 'Free plan limit reached (5 members per project). Upgrade to Team for more! 🤝' });
    }
    if (plan === 'Starter' && project.members.length >= 10) {
      return res.status(403).json({ error: 'Starter plan limit reached (10 members per project). Upgrade to Team for more! 🤝' });
    }
    if (plan === 'Team' && project.members.length >= 20) {
      return res.status(403).json({ error: 'Team plan limit reached (20 members per project). Upgrade to Business for more! 🤝' });
    }

    if (!project.members.includes(newMemberId)) {
      project.members.push(newMemberId);
      project.activity.push({ userId: currentUserId, action: 'member_added', details: `Added member ${newMemberId}` });
      await project.save();
      sendNotification(newMemberId, 'project_invite', 'Added to Project', `You were added to the project "${project.name}"`);
    }
    
    res.json({ members: project.members });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/:id/members/:userId', async (req, res) => {
  try {
    const currentUserId = req.headers['x-user-id'] || '1';
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });

    project.members = project.members.filter(m => String(m) !== String(req.params.userId));
    project.activity.push({ userId: currentUserId, action: 'member_removed', details: `Removed member ${req.params.userId}` });
    await project.save();
    
    res.json({ members: project.members });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Activity Feed ──────────────────────────────────────
app.get('/:id/activity', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id).select('activity');
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json(project.activity.sort((a, b) => b.timestamp - a.timestamp));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Socket.io Setup (must come before routes that use `io`) ─────────────
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Real-time Collaboration (Socket.io + Yjs)
const docs = new Map(); // roomId -> { ydoc, lastSave }

io.on('connection', async (socket) => {
  const { projectId, userId, userName } = socket.handshake.query;
  
  if (!projectId) {
    socket.disconnect();
    return;
  }

  // Ensure doc exists for this project
  if (!docs.has(projectId)) {
    const ydoc = new Y.Doc();
    
    // Load from DB if exists
    try {
      const project = await Project.findById(projectId);
      if (project && project.collaborationState) {
        Y.applyUpdate(ydoc, project.collaborationState);
        console.log(`📥 Loaded persistent Yjs state for project ${projectId}`);
      }
    } catch (err) {
      console.error(`❌ Failed to load Yjs state for ${projectId}:`, err);
    }
    
    docs.set(projectId, { ydoc, lastSave: Date.now() });
  }

  const { ydoc } = docs.get(projectId);

  socket.join(projectId);
  console.log(`👤 User ${userId} (${userName}) joined project ${projectId}`);

  // Send current state to the new user
  const currentState = Y.encodeStateAsUpdate(ydoc);
  socket.emit('y-update', Array.from(currentState));

  socket.on('awareness-update', (data) => {
    socket.to(projectId).emit('awareness-update', {
      userId,
      userName,
      ...data
    });
  });

  socket.on('awareness-typing', (data) => {
    socket.to(projectId).emit('awareness-typing', {
      userId,
      ...data
    });
  });

  // Handle Yjs sync
  socket.on('y-update', async (update) => {
    try {
      const updateUint8 = new Uint8Array(update);
      Y.applyUpdate(ydoc, updateUint8);
      socket.to(projectId).emit('y-update', update);

      // Periodically persist to DB (every 5 seconds)
      const docEntry = docs.get(projectId);
      if (Date.now() - docEntry.lastSave > 5000) {
        docEntry.lastSave = Date.now();
        const fullState = Y.encodeStateAsUpdate(ydoc);
        await Project.findByIdAndUpdate(projectId, { collaborationState: Buffer.from(fullState) });
        console.log(`💾 Persisted Yjs state for project ${projectId}`);
      }
    } catch (err) {
      console.error('Yjs Update Error:', err);
    }
  });

  socket.on('disconnect', () => {
    console.log(`👤 User ${userId} left project ${projectId}`);
    socket.to(projectId).emit('user-left', userId);
  });
});

// ─── Start ──────────────────────────────────────────────
server.listen(PORT, () => {
  console.log(`📁 Project Service (Real-time) running on port ${PORT}`);
});
