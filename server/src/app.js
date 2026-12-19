
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';
import { existsSync } from 'fs';

import { env } from './config/env.js';
import authRoutes from './routes/auth.js';
import walletRoutes from './routes/wallet.js';
import tradeRoutes from './routes/trades.js';
import marketRoutes from './routes/market.js';
import portfolioRoutes from './routes/portfolio.js';
import botRoutes from './routes/bot.js';
import { generalLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

// Get current directory
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// React build folder
const clientDist = path.resolve(__dirname, '../../client/dist');

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(cors({ origin: env.CLIENT_ORIGIN }));
  app.use(express.json({ limit: '10kb' }));

  // Health check
  app.get('/health', (_req, res) => {
    const up = mongoose.connection.readyState === 1;
    res.status(up ? 200 : 503).json({ ok: up });
  });

  // API routes
  app.use('/api', generalLimiter);
  app.use('/api/auth', authRoutes);
  app.use('/api/wallet', walletRoutes);
  app.use('/api/trades', tradeRoutes);
  app.use('/api/market', marketRoutes);
  app.use('/api', portfolioRoutes);
  app.use('/api/bot', botRoutes);

  // Serve React frontend
  if (existsSync(clientDist)) {
    app.use(express.static(clientDist));

    app.get(/.*/, (req, res, next) => {
      if (req.path.startsWith('/api')) {
        return next();
      }

      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  // Error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
