const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const streamRoutes = require('./routes/stream');

const app = express();

const allowedOrigins = process.env.CORS_ALLOWED_ORIGINS
  ? process.env.CORS_ALLOWED_ORIGINS.split(',')
  : [];

app.use(helmet());
app.use(cors({
  origin: allowedOrigins.length > 0
    ? (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error('Not allowed by CORS'));
        }
      }
    : false,
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-user-id'],
}));
app.use(express.json({ limit: '1mb' }));

// Rotas da API
app.use('/api/stream', streamRoutes);

// Exportando para a Vercel (Serverless)
module.exports = app;
