const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const http = require('http');
const { Server } = require('socket.io');
const Y = require('yjs');
require('dotenv').config({ path: '../../.env' });
const Task = require('./models/Task');

const app = express();
const PORT = process.env.TASK_SERVICE_PORT || 3003;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/taskflow';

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
  const { roomId, userId, userName } = socket.handshake.query;
  
  if (!roomId) {
    console.log('⚠️ Rejecting connection: No roomId provided in query', socket.handshake.query);
    socket.disconnect();
    return;
  }

  // Ensure doc exists for this room/board
  if (!docs.has(roomId)) {
    const ydoc = new Y.Doc();
    
    // For tasks, the roomId is often 'global-tasks' or similar.
    // If it's a specific task, we'd load that. 
    // Here we use it for task descriptions indexed by task ID within the doc.
    
    docs.set(roomId, { ydoc, lastSave: Date.now() });
  }

  const { ydoc } = docs.get(roomId);

  socket.join(roomId);
  console.log(`👤 User ${userId} (${userName}) joined task board ${roomId}`);

  // Send current state to new user
  const currentState = Y.encodeStateAsUpdate(ydoc);
  socket.emit('y-update', Array.from(currentState));

  socket.on('awareness-update', (data) => {
    socket.to(roomId).emit('awareness-update', {
      userId,
      userName,
      ...data
    });
  });

  socket.on('awareness-typing', (data) => {
    socket.to(roomId).emit('awareness-typing', {
      userId,
      ...data
    });
  });

  socket.on('y-update', (update) => {
    try {
      const updateUint8 = new Uint8Array(update);
      Y.applyUpdate(ydoc, updateUint8);
      socket.to(roomId).emit('y-update', update);
      // For tasks, since it's global, we might not persist the WHOLE global doc 
      // but individual tasks. For this demo, we'll keep it in-memory or 
      // you could persist the global-tasks doc to a special "Settings" collection.
    } catch (err) {
      console.error('Task Yjs Update Error:', err);
    }
  });

  // Task-specific sync events (like drag & drop)
  socket.on('task-move', (data) => {
    socket.to(roomId).emit('task-move', data);
  });

  socket.on('disconnect', () => {
    console.log(`👤 User ${userId} left task board ${roomId}`);
    socket.to(roomId).emit('user-left', userId);
  });
});



app.use(cors());
app.use(express.json());

const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost';

async function connectRabbitMQ() {
  try {
    const amqp = require('amqplib');
    const connection = await amqp.connect(RABBITMQ_URL);
    const channel = await connection.createChannel();
    await channel.assertExchange('taskflow_events', 'topic', { durable: true });
    const q = await channel.assertQueue('task_service_queue', { exclusive: false });
    
    await channel.bindQueue(q.queue, 'taskflow_events', 'project.deleted');
    
    channel.consume(q.queue, async (msg) => {
      if (msg !== null) {
        try {
          const content = JSON.parse(msg.content.toString());
          if (content.projectId) {
            await Task.deleteMany({ projectId: content.projectId });
            console.log(`✅ Deleted tasks for project ${content.projectId} via RabbitMQ`);
          }
          channel.ack(msg);
        } catch (err) {
          console.error('Failed to process message:', err);
          channel.nack(msg);
        }
      }
    });
    console.log('✅ Task Service connected to RabbitMQ');
  } catch (err) {
    console.warn('⚠️  RabbitMQ unavailable — task cascade deletes will use HTTP fallback:', err.message);
  }
}
connectRabbitMQ();

// ─── MongoDB Connection ─────────────────────────────────
mongoose.connect(MONGODB_URI)
  .then(() => {
    console.log('✅ Task Service connected to MongoDB');
    seedTasks();
  })
  .catch(err => console.error('❌ Task Service MongoDB Error:', err));

async function seedTasks() {
  try {
    const count = await Task.countDocuments();
    if (count === 0) {
      const defaultTasks = [
        { title: 'Implement JWT Authentication', description: 'Add JWT-based auth to API Gateway with refresh tokens', status: 'done', priority: 'high', projectId: '1', assignee: '1', reporter: '2', tags: ['backend', 'security'], dueDate: '2024-02-15' },
        { title: 'Design Dashboard UI', description: 'Create mockups and implement the main dashboard layout', status: 'done', priority: 'high', projectId: '1', assignee: '5', reporter: '2', tags: ['frontend', 'design'], dueDate: '2024-02-20' },
        { title: 'Setup CI/CD Pipeline', description: 'Configure GitHub Actions for automated testing and deployment', status: 'in-progress', priority: 'medium', projectId: '6', assignee: '4', reporter: '1', tags: ['devops'], dueDate: '2024-03-20' },
        { title: 'Create Analytics Charts', description: 'Implement interactive charts using Canvas API for analytics dashboard', status: 'in-progress', priority: 'high', projectId: '3', assignee: '3', reporter: '1', tags: ['frontend', 'analytics'], dueDate: '2024-03-25' },
        { title: 'Mobile App Login Screen', description: 'Design and implement the login screen for mobile app', status: 'in-progress', priority: 'medium', projectId: '2', assignee: '5', reporter: '2', tags: ['mobile', 'design'], dueDate: '2024-03-30' },
        { title: 'API Rate Limiting', description: 'Implement rate limiting middleware in the API gateway', status: 'review', priority: 'high', projectId: '1', assignee: '1', reporter: '2', tags: ['backend', 'security'], dueDate: '2024-03-22' },
        { title: 'Database Migration Scripts', description: 'Create migration scripts for PostgreSQL schema updates', status: 'todo', priority: 'medium', projectId: '1', assignee: '4', reporter: '1', tags: ['backend', 'database'], dueDate: '2024-04-01' },
      ];
      await Task.insertMany(defaultTasks);
      console.log('🌱 Seeded default tasks');
    }
  } catch (err) {
    console.error('❌ Task Seeding Error:', err);
  }
}

// ─── Health ─────────────────────────────────────────────
app.get('/health', (req, res) => res.json({ service: 'task-service', status: 'healthy', timestamp: new Date().toISOString() }));

// ─── Get All Tasks ──────────────────────────────────────
app.get('/', async (req, res) => {
  try {
    const { status, priority, projectId, assignee, search } = req.query;
    let query = {};
    if (status) query.status = status;
    if (priority) query.priority = priority;
    if (projectId) query.projectId = projectId;
    if (assignee) query.assignee = assignee;
    if (search) query.title = { $regex: search, $options: 'i' };
    
    const tasks = await Task.find(query);
    res.json(tasks.map(t => ({ ...t.toObject(), id: t._id })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Get Task by ID ─────────────────────────────────────
app.get('/:id', async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ error: 'Task not found' });
    res.json({ ...task.toObject(), id: task._id });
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

// ─── Create Task ────────────────────────────────────────
app.post('/', async (req, res) => {
  try {
    const { title, description, priority, projectId, assignee, dueDate, tags } = req.body;
    const reporterId = req.headers['x-user-id'] || '1';
    
    if (!title) return res.status(400).json({ error: 'Title is required' });
    const targetAssignee = assignee || reporterId;
    const pid = projectId || '1';

    // Plan Enforcement
    const plan = await getUserPlan(reporterId);
    if (plan === 'Free') {
      const projectTasks = await Task.countDocuments({ projectId: pid });
      if (projectTasks >= 10) {
        return res.status(403).json({ 
          error: 'Free plan limit reached (10 tasks per project). Upgrade to Pro for unlimited tasks! 🚀',
          code: 'PLAN_LIMIT_REACHED'
        });
      }
    }
    
    const task = await Task.create({
      title, description: description || '', status: 'todo',
      priority: priority || 'medium', projectId: pid,
      assignee: targetAssignee,
      reporter: reporterId, tags: tags || [],
      dueDate: dueDate || '', comments: [],
      subtasks: [], activity: [{ userId: reporterId, action: 'created', details: 'Task created' }],
    });

    // ─── Broadcast Global Activity ───────────────────────
    try {
      const NOTIF_HOST = process.env.NOTIFICATION_SERVICE_HOST || '127.0.0.1';
      const NOTIF_URL = `http://${NOTIF_HOST}:${process.env.NOTIFICATION_SERVICE_PORT || 3005}/activity`;
      await fetch(NOTIF_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actor: req.headers['x-user-name'] || 'Team Member',
          verb: 'created a new task',
          target: title,
          iconType: 'task'
        })
      });
    } catch {}

    // Notify Assignee

    if (targetAssignee !== reporterId) {
      sendNotification(targetAssignee, 'task_assigned', 'New Task Assigned', `You have been assigned the task "${title}"`);
    }

    res.status(201).json({ ...task.toObject(), id: task._id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Update Task ────────────────────────────────────────
app.put('/:id', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'] || '1';
    const oldTask = await Task.findById(req.params.id);
    if (!oldTask) return res.status(404).json({ error: 'Task not found' });
    
    const task = await Task.findByIdAndUpdate(req.params.id, req.body, { new: true });

    task.activity.push({ userId, action: 'updated', details: 'Task updated' });
    await task.save();

    // Notify Reporter if task is completed
    if (task.status === 'done' && oldTask.status !== 'done') {
      sendNotification(task.reporter, 'task_completed', 'Task Completed', `The task "${task.title}" has been marked as completed.`);
    }

    res.json({ ...task.toObject(), id: task._id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Delete Task ────────────────────────────────────────
app.delete('/:id', async (req, res) => {
  try {
    const task = await Task.findByIdAndDelete(req.params.id);
    if (!task) return res.status(404).json({ error: 'Task not found' });
    res.json({ message: 'Task deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Delete Tasks by Project ────────────────────────────
app.delete('/project/:projectId', async (req, res) => {
  try {
    const result = await Task.deleteMany({ projectId: req.params.projectId });
    res.json({ message: `Deleted ${result.deletedCount} tasks for project ${req.params.projectId}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Add Comment ────────────────────────────────────────
app.post('/:id/comments', async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ error: 'Task not found' });
    
    const userId = req.headers['x-user-id'] || '1';
    const comment = { userId, text: req.body.text };
    task.comments.push(comment);
    await task.save();

    // Notify Assignee that someone commented
    if (task.assignee !== userId) {
      sendNotification(task.assignee, 'task_comment', 'New Comment', `There's a new comment on your task "${task.title}"`);
    }
    
    res.status(201).json(task.comments[task.comments.length - 1]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Kanban Grouping ────────────────────────────────────
app.get('/kanban/:projectId', async (req, res) => {
  try {
    const tasks = await Task.find({ projectId: req.params.projectId });
    const kanban = {
      todo: tasks.filter(t => t.status === 'todo').map(t => ({ ...t.toObject(), id: t._id })),
      'in-progress': tasks.filter(t => t.status === 'in-progress').map(t => ({ ...t.toObject(), id: t._id })),
      review: tasks.filter(t => t.status === 'review').map(t => ({ ...t.toObject(), id: t._id })),
      done: tasks.filter(t => t.status === 'done').map(t => ({ ...t.toObject(), id: t._id }))
    };
    res.json(kanban);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Quick Assign ───────────────────────────────────────
app.put('/:id/assign', async (req, res) => {
  try {
    const { assignee } = req.body;
    const userId = req.headers['x-user-id'] || '1';
    if (!assignee) return res.status(400).json({ error: 'Assignee is required' });

    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ error: 'Task not found' });

    task.assignee = assignee;
    task.activity.push({ userId, action: 'reassigned', details: `Assigned to ${assignee}` });
    await task.save();

    if (assignee !== userId) {
      sendNotification(assignee, 'task_assigned', 'Task Reassigned', `You have been assigned the task "${task.title}"`);
    }

    res.json({ ...task.toObject(), id: task._id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Subtasks ───────────────────────────────────────────
app.post('/:id/subtasks', async (req, res) => {
  try {
    const { title } = req.body;
    const userId = req.headers['x-user-id'] || '1';
    if (!title) return res.status(400).json({ error: 'Title is required' });

    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ error: 'Task not found' });

    task.subtasks.push({ title, done: false });
    task.activity.push({ userId, action: 'subtask_added', details: `Added subtask "${title}"` });
    await task.save();

    res.status(201).json(task.subtasks[task.subtasks.length - 1]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/:id/subtasks/:subtaskId', async (req, res) => {
  try {
    const { done } = req.body;
    const userId = req.headers['x-user-id'] || '1';
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ error: 'Task not found' });

    const subtask = task.subtasks.id(req.params.subtaskId);
    if (!subtask) return res.status(404).json({ error: 'Subtask not found' });

    subtask.done = !!done;
    task.activity.push({ userId, action: 'subtask_updated', details: `Updated subtask "${subtask.title}" to ${done ? 'done' : 'not done'}` });
    await task.save();

    res.json(subtask);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Task Stats ─────────────────────────────────────────
app.get('/stats/overview', async (req, res) => {
  try {
    const tasks = await Task.find();
    res.json({
      total: tasks.length,
      todo: tasks.filter(t => t.status === 'todo').length,
      inProgress: tasks.filter(t => t.status === 'in-progress').length,
      review: tasks.filter(t => t.status === 'review').length,
      done: tasks.filter(t => t.status === 'done').length,
      critical: tasks.filter(t => t.priority === 'critical').length,
      high: tasks.filter(t => t.priority === 'high').length,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── AI Magic Assistant ──────────────────────────────────
app.post('/magic/suggest', async (req, res) => {
  try {
    const { title } = req.body;
    const userId = req.headers['x-user-id'] || '1';
    if (!title) return res.status(400).json({ error: 'Title is required for magic suggest' });

    // Fetch Plan to determine AI "power"
    const plan = await getUserPlan(userId);

    // Simulate "Thinking Time" - longer for complex plans
    const thinkingTime = plan === 'Free' ? 500 : plan === 'Pro' ? 1200 : 2000;
    await new Promise(resolve => setTimeout(resolve, thinkingTime));

    const t = title.toLowerCase();
    let suggestion = {
      description: `Auto-generated task: ${title}\n\n• Initial research\n• Implementation\n• Testing`,
      tags: ['ai-suggested'],
      priority: 'medium',
      subtasks: []
    };

    if (plan === 'Free') {
      suggestion.description = `[Standard AI] ${title}\n\nTasks generated by Basic AI Assistant. Upgrade for deep analysis.`;
    } else {
      // Advanced Logic for Pro/Enterprise
      if (t.includes('ui') || t.includes('design') || t.includes('frontend')) {
        suggestion.description = `### ✨ Advanced UI/UX Recommendation for "${title}"\n\n**Overview:**\nImplementation of high-fidelity components with focus on accessibility (WCAG 2.1) and smooth state transitions.\n\n**Technical Roadmap:**\n1. Component architecture definition (Atomic Design)\n2. State management integration (React/Redux/Zustand)\n3. Responsive breakpoint validation\n4. Performance profiling (Lighthouse check)`;
        suggestion.tags = ['frontend', 'premium-ai', 'ux-focus'];
        suggestion.subtasks = [
          { title: 'Create Atomic Component structure', done: false },
          { title: 'Implement dark/light theme tokens', done: false },
          { title: 'Run accessibility audit (a11y)', done: false }
        ];
      } else if (t.includes('backend') || t.includes('api') || t.includes('security')) {
        suggestion.description = `### 🛡️ Secure Backend Strategy for "${title}"\n\n**Overview:**\nDevelopment of a highly scalable, idempotent API endpoint with layered security protocols.\n\n**Technical Roadmap:**\n1. Request validation (Zod/Joi)\n2. Authentication & RBAC implementation\n3. Database optimization (Indexing/Caching)\n4. Integration of audit logs & error tracking`;
        suggestion.tags = ['backend', 'security-audit', 'microservices'];
        suggestion.priority = 'high';
        suggestion.subtasks = [
          { title: 'Define strict Zod schema', done: false },
          { title: 'Implement HMAC/JWT verification', done: false },
          { title: 'Setup Redis caching layer', done: false }
        ];
      } else {
        suggestion.description = `### 🧠 Intelligent Breakdown for "${title}"\n\n**Overview:**\nA comprehensive project-wide task generated by TaskFlow Pro's Advanced AI.\n\n**Steps:**\n• Detailed requirements gathering\n• Cross-functional stakeholder review\n• Incremental development cycles\n• Post-deployment monitoring`;
      }
    }

    res.json(suggestion);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Start ──────────────────────────────────────────────
server.listen(PORT, () => {
  console.log(`✅ Task Service (Real-time) running on port ${PORT}`);
});

