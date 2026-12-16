
import authRoutes from './routes/auth.js';
import walletRoutes from './routes/wallet.js';
import { generalLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import mongoose from 'mongoose';
import express from 'express';
import cors from 'cors';
import marketRoutes from "./routes/market.js"
import tradeRoutes from "./routes/trades.js"
import portfolioRoutes from './routes/portfolio.js';
import botRoutes from './routes/bot.js';
export function createApp() {
  const app = express();

  // Middlewares
  app.use(cors());
  app.use(express.json());

  // Home route
  app.get('/', (req, res) => {
    res.json({ message: 'TradeLab API chal rahi hai' });
  });

  // Health route
  app.get('/health', (req, res) => {
    const up = mongoose.connection.readyState === 1;

    res.status(up ? 200 : 503).json({ ok: up });
  });

  // Rate limiter
  app.use('/api', generalLimiter);

  // Auth routes
  app.use('/api/auth', authRoutes);
  app.use('/api/wallet', walletRoutes);
  app.use('/api/market', marketRoutes);
  app.use("/api/trades", tradeRoutes);
  app.use('/api', portfolioRoutes);
  app.use('/api/bot', botRoutes)


  // Error handlers (always at the end)
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
