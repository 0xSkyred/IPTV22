const express = require('express');
const cors = require('cors');
const streamRoutes = require('./routes/stream');

const app = express();

app.use(cors());
app.use(express.json());

// Rotas da API
app.use('/api/stream', streamRoutes);

// Global error handler - catches unhandled errors in route handlers
app.use((err, req, res, next) => {
  console.error(`[ERROR] ${req.method} ${req.path}:`, err.message, err.stack);
  res.status(err.status || 500).json({
    error: 'Erro interno do servidor.',
    ...(process.env.NODE_ENV !== 'production' && { details: err.message }),
  });
});

// Log unhandled rejections and uncaught exceptions
process.on('unhandledRejection', (reason, promise) => {
  console.error('[UNHANDLED REJECTION]', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[UNCAUGHT EXCEPTION]', err.message, err.stack);
  process.exit(1);
});

// Exportando para a Vercel (Serverless)
module.exports = app;
