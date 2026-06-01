const express = require('express');
const cors    = require('cors');
const { createProxyMiddleware } = require('http-proxy-middleware');
const rateLimit = require('express-rate-limit');
const jwt     = require('jsonwebtoken');
const morgan  = require('morgan');
require('dotenv').config({ path: '../.env' });

const app  = express();
const PORT = process.env.GATEWAY_PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'taskflow-pro-super-secret-key-2024';

// ─── Middleware ─────────────────────────────────────────
app.use(cors({ origin: '*', credentials: true }));
app.use(morgan(':method :url :status :response-time ms'));

// ─── Rate Limiting ──────────────────────────────────────
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10000,
  message: { error: 'Too many requests, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});
// app.use(limiter);

// ─── Role-Based Access Control Map ─────────────────────
// Format: { method_routePrefix: [allowedRoles] }
// '*' means any authenticated user
const RBAC = {
  'DELETE_/api/projects': ['Admin', 'Manager'],
  'DELETE_/api/tasks':    ['Admin', 'Manager', 'Developer'],
  'POST_/api/projects':   ['Admin', 'Manager', 'Developer'],
  'PUT_/api/projects':    ['Admin', 'Manager', 'Developer'],
  'PUT_/api/users':       ['Admin'],           // only admin can edit any user
  'GET_/api/analytics/financials': ['Admin'],  // financials: admin only
  'GET_/api/payments/status':     ['*'],       // users can see their own status
  'GET_/api/payments/config':     ['*'],
  'POST_/api/payments/create-order': ['*'],
  'POST_/api/payments/verify-payment': ['*'],
  'GET_/api/payments/transactions':    ['Admin'],
  'GET_/api/payments':    ['Admin'],
  'DELETE_/api/users':    ['Admin'],
};

// ─── JWT Auth + RBAC Middleware ─────────────────────────
const authMiddleware = (req, res, next) => {
  const publicPaths = ['/users/login', '/users/register', '/health', '/api/health'];
  if (publicPaths.some(p => req.path.startsWith(p)) || req.path.includes('socket.io')) return next();

  const token = req.headers.authorization?.split(' ')[1] || req.query.token;
  if (!token) return res.status(401).json({ error: 'No token provided' });

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.headers['x-user-id']    = decoded.id;
    req.headers['x-user-email'] = decoded.email;
    req.headers['x-user-role']  = decoded.role;

    // ── RBAC Check ──────────────────────────────────────
    const routeKey = `${req.method}_${req.path.replace(/\/[a-f0-9]{24}.*/i, '').replace(/\/\d+.*/i, '')}`;
    // Try exact route key, then prefix match
    const rbacEntry = RBAC[routeKey] || 
      Object.entries(RBAC).find(([k]) => {
        const [m, p] = k.split('_');
        // req.path still has /api/service/... prefix at auth stage (before proxy)
        return m === req.method && req.path.startsWith(p);
      })?.[1];

    if (rbacEntry && !rbacEntry.includes('*')) {
      if (!rbacEntry.includes(decoded.role)) {
        return res.status(403).json({ 
          error: `Access denied. Required role: ${rbacEntry.join(' or ')}. Your role: ${decoded.role}` 
        });
      }
    }

    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};
app.use('/api', authMiddleware);

// ─── Service Registry ───────────────────────────────────
const services = {
  users:         `http://${process.env.USER_SERVICE_HOST || '127.0.0.1'}:${process.env.USER_SERVICE_PORT || 3001}`,
  projects:      `http://${process.env.PROJECT_SERVICE_HOST || '127.0.0.1'}:${process.env.PROJECT_SERVICE_PORT || 3002}`,
  tasks:         `http://${process.env.TASK_SERVICE_HOST || '127.0.0.1'}:${process.env.TASK_SERVICE_PORT || 3003}`,
  analytics:     `http://${process.env.ANALYTICS_SERVICE_HOST || '127.0.0.1'}:${process.env.ANALYTICS_SERVICE_PORT || 3004}`,
  notifications: `http://${process.env.NOTIFICATION_SERVICE_HOST || '127.0.0.1'}:${process.env.NOTIFICATION_SERVICE_PORT || 3005}`,
    // Removed messages service
  payments:      `http://${process.env.PAYMENT_SERVICE_HOST || '127.0.0.1'}:${process.env.PAYMENT_SERVICE_PORT || 3007}`,
};

// ─── Health Check ───────────────────────────────────────
app.get('/api/health', async (req, res) => {
  const serviceNames = Object.keys(services);
  const checkPromises = serviceNames.map(async (name) => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);
      const resp = await fetch(`${services[name]}/health`, { signal: controller.signal });
      clearTimeout(timeoutId);
      return [name, resp.ok ? 'healthy' : 'unhealthy'];
    } catch (err) {
      return [name, err.name === 'AbortError' ? 'timeout' : 'unreachable'];
    }
  });

  const results = await Promise.all(checkPromises);
  const checks = Object.fromEntries(results);
  
  res.json({ 
    gateway: 'healthy', 
    services: checks, 
    timestamp: new Date().toISOString() 
  });
});

// ─── Proxy Options ──────────────────────────────────────
const proxyOptions = (name, target) => ({
  target,
  changeOrigin: true,
  ws: true,
  pathRewrite: (path) => path.replace(/^\/api\/[^/]+/, ''),
  onError: (err, req, res) => {
    console.error(`[${name}] Proxy error: ${err.message}`);
    if (res.status) res.status(502).json({ error: 'Service unavailable', service: name });
  },
});

// ─── Create Proxy Instances ─────────────────────────────
const proxies = {
  users:         createProxyMiddleware(proxyOptions('users', services.users)),
  projects:      createProxyMiddleware(proxyOptions('projects', services.projects)),
  tasks:         createProxyMiddleware(proxyOptions('tasks', services.tasks)),
  analytics:     createProxyMiddleware(proxyOptions('analytics', services.analytics)),
  notifications: createProxyMiddleware(proxyOptions('notifications', services.notifications)),
    // Removed messages proxy
  payments:      createProxyMiddleware(proxyOptions('payments', services.payments)),
};

// ─── Proxy Routes ───────────────────────────────────────
app.use('/api/users',         proxies.users);
app.use('/api/projects',      proxies.projects);
app.use('/api/tasks',         proxies.tasks);
app.use('/api/analytics',     proxies.analytics);
app.use('/api/notifications', proxies.notifications);
// Removed messages route
app.use('/api/payments',      proxies.payments);

// ─── Start ──────────────────────────────────────────────
const server = app.listen(PORT, () => {
  console.log(`\n🔀 ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`   API Gateway (RBAC + JWT) running on port ${PORT}`);
  console.log(`   Routes:`);
  Object.entries(services).forEach(([name, url]) => {
    console.log(`     /api/${name} → ${url}`);
  });
  console.log(`🔀 ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);
});

// ─── WebSocket Upgrade Handler ──────────────────────────
server.on('upgrade', (req, socket, head) => {
  const pathname = new URL(req.url, `http://${req.headers.host}`).pathname;
  console.log(`📡 WS Upgrade request: ${pathname}`);

  if (pathname.startsWith('/api/notifications')) {
    req.url = req.url.replace(/^\/api\/notifications/, '');
    proxies.notifications.upgrade(req, socket, head);

  } else if (pathname.startsWith('/api/tasks')) {
    req.url = req.url.replace(/^\/api\/tasks/, '');
    proxies.tasks.upgrade(req, socket, head);
  } else if (pathname.startsWith('/api/projects')) {
    req.url = req.url.replace(/^\/api\/projects/, '');
    proxies.projects.upgrade(req, socket, head);
  } else {
    console.log(`⚠️  WS Upgrade rejected: ${pathname}`);
    socket.destroy();
  }
});

