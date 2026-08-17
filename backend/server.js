const http    = require('http');
const express = require('express');
const cors    = require('cors');
const { Server } = require('socket.io');
require('dotenv').config();

const pool       = require('./config/database');
const apiRoutes  = require('./routes/api');
const socketAuth = require('./middleware/socketAuth');

// ─── Express app ──────────────────────────────────────────────
const app  = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: process.env.CLIENT_ORIGIN || '*',
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ─── HTTP server (wraps Express so Socket.IO can share the port) ──
const httpServer = http.createServer(app);

// ─── Socket.IO ────────────────────────────────────────────────
const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_ORIGIN || '*',
    methods: ['GET', 'POST'],
    credentials: true,
  },
  transports: ['websocket', 'polling'],
});

// Authenticate every WS connection
io.use(socketAuth);

io.on('connection', (socket) => {
  const { user } = socket;
  const role = user?.roles?.[0] || 'unknown';
  console.info(`[WS] ✅ Connected  uid=${user?.id} (${role})  socket=${socket.id}`);

  // Join a role-specific room so we can target broadcasts precisely
  socket.join(`role:${role}`);
  // Also join a personal room (for future direct messages)
  socket.join(`user:${user?.id}`);

  socket.on('disconnect', (reason) => {
    console.info(`[WS] ❌ Disconnected  uid=${user?.id}  reason=${reason}`);
  });
});

// ─── Export io so route handlers can emit events ──────────────
// We do this BEFORE requiring routes so the reference is available
// via require('./server').io inside route files that need it.
module.exports.io = io;

// ─── Dashboard snapshot broadcast (every 30 s) ────────────────
setInterval(async () => {
  try {
    const [stats, saturation] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*) FILTER (WHERE DATE(arrival_time) = CURRENT_DATE)           AS today_patients,
          COUNT(*) FILTER (WHERE departure_time IS NULL AND status != 'discharged') AS active_visits,
          COUNT(*) FILTER (WHERE status NOT IN ('discharged','transferred','deceased') AND departure_time IS NULL) AS in_progress
        FROM emergency_visits
      `),
      pool.query(`
        SELECT z.name, z.capacity,
               COUNT(ev.id) FILTER (WHERE ev.departure_time IS NULL) AS current
        FROM zones z LEFT JOIN emergency_visits ev ON ev.zone_id = z.id
        GROUP BY z.id ORDER BY z.id
      `),
    ]);

    io.emit('dashboard:snapshot', {
      timestamp:  new Date().toISOString(),
      visits:     stats.rows[0],
      saturation: saturation.rows,
    });
  } catch (err) {
    // Non-fatal — just skip this tick
    console.warn('[WS] Snapshot error:', err.message);
  }
}, 30_000);

// ─── Express routes ───────────────────────────────────────────
app.get('/', (_req, res) => {
  res.json({
    message: 'Welcome to PICU API – Plateforme Intelligente de Coordination des Urgences',
    version: '1.0.0',
    socket: 'active',
  });
});

// Database health check
app.get('/health', async (_req, res) => {
  try {
    const result = await pool.query('SELECT NOW()');
    res.json({ status: 'healthy', database: 'connected', timestamp: result.rows[0].now });
  } catch (error) {
    res.status(500).json({ status: 'unhealthy', database: 'disconnected', error: error.message });
  }
});

// Debug console
app.get('/debug', async (_req, res) => {
  const debugInfo = {
    timestamp: new Date().toISOString(),
    server: {
      uptime: process.uptime(),
      memory: {
        used:  Math.round(process.memoryUsage().heapUsed / 1024 / 1024) + ' MB',
        total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024) + ' MB',
        rss:   Math.round(process.memoryUsage().rss      / 1024 / 1024) + ' MB',
      },
      platform:    process.platform,
      nodeVersion: process.version,
      environment: process.env.NODE_ENV || 'development',
    },
    socketio: {
      connected_clients: io.engine.clientsCount,
    },
    database: {
      host:     process.env.DB_HOST || 'localhost',
      port:     process.env.DB_PORT || 5432,
      database: process.env.DB_NAME || 'urgence',
      user:     process.env.DB_USER || 'basir',
      status:   'checking…',
    },
    api: {
      endpoints: [
        'GET /',
        'GET /health',
        'GET /debug',
        'GET /debug/db-status',
        'GET /debug/db-pool',
        'GET /api/*',
        'WS  / (Socket.IO)',
      ],
    },
  };

  try {
    const start  = Date.now();
    const result = await pool.query('SELECT NOW()');
    debugInfo.database.status       = 'connected';
    debugInfo.database.responseTime = (Date.now() - start) + 'ms';
    debugInfo.database.dbTimestamp  = result.rows[0].now;
    debugInfo.database.pool = {
      totalCount:   pool.totalCount,
      idleCount:    pool.idleCount,
      waitingCount: pool.waitingCount,
    };
  } catch (error) {
    debugInfo.database.status = 'disconnected';
    debugInfo.database.error  = error.message;
  }

  res.json(debugInfo);
});

// Database status endpoint
app.get('/debug/db-status', async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        version()            AS postgres_version,
        current_database()   AS database_name,
        current_user         AS current_user,
        inet_server_addr()   AS server_ip,
        inet_server_port()   AS server_port
    `);
    res.json({ status: 'connected', connectionDetails: result.rows[0], timestamp: new Date().toISOString() });
  } catch (error) {
    res.status(500).json({ status: 'disconnected', error: error.message, timestamp: new Date().toISOString() });
  }
});

// Database pool status endpoint
app.get('/debug/db-pool', async (_req, res) => {
  try {
    const poolStats = {
      totalCount:   pool.totalCount,
      idleCount:    pool.idleCount,
      waitingCount: pool.waitingCount,
      maxClient:    pool.options.max || 10,
      minClient:    pool.options.min || 2,
    };
    const start = Date.now();
    await pool.query('SELECT 1');
    res.json({
      status: 'healthy',
      pool:   poolStats,
      testQuery: { responseTime: (Date.now() - start) + 'ms', success: true },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({ status: 'error', error: error.message, timestamp: new Date().toISOString() });
  }
});

// API routes
app.use('/api', apiRoutes);

// 404 and error handlers (must be after all routes)
const { notFound, errorHandler } = require('./middleware/errorHandler');
app.use(notFound);
app.use(errorHandler);

// ─── Start server ─────────────────────────────────────────────
httpServer.listen(PORT, () => {
  console.log(`✅ PICU Server   → http://localhost:${PORT}`);
  console.log(`🔗 API base      → http://localhost:${PORT}/api`);
  console.log(`❤️  Health        → http://localhost:${PORT}/health`);
  console.log(`🔌 Socket.IO     → ws://localhost:${PORT}`);
});
