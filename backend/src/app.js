const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const rfiRoutes = require('./routes/rfi');
const userRoutes = require('./routes/user');
const syncRoutes = require('./routes/sync');
const errorHandler = require('./middleware/errorHandler');
const { UPLOADS_ROOT } = require('./services/cloudinary');

const app = express();

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:3001')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(cors({ origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins }));
app.use(express.json());
app.use('/uploads', express.static(UPLOADS_ROOT));

app.get('/health', (req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1;
  res.status(databaseConnected ? 200 : 503).json({
    status: databaseConnected ? 'ok' : 'unavailable',
    database: databaseConnected ? 'connected' : 'disconnected',
  });
});

// API routes
app.use('/api/v1/rfis', rfiRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/sync', syncRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: 'Endpoint not found' });
});

// Error handler (must be last)
app.use(errorHandler);

module.exports = app;