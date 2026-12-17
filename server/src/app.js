import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import authRoutes from './routes/auth.js';
import walletRoutes from './routes/wallet.js';
import tradeRoutes from './routes/trades.js';
import marketRoutes from './routes/market.js';
import portfolioRoutes from './routes/portfolio.js';
import botRoutes from './routes/bot.js';
import { generalLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
export function createApp() {
 const app = express();
 app.set('trust proxy', 1); // we sit behind a hosting proxy; needed for correct client IPs in ratelimiting
 app.use(cors({ origin: env.CLIENT_ORIGIN }));
 app.use(express.json({ limit: '10kb' })); // tiny bodies only
 app.get('/health', (_req, res) => {
 const up = mongoose.connection.readyState === 1;
 res.status(up ? 200 : 503).json({ ok: up });
 });
 app.use('/api', generalLimiter);
 app.use('/api/auth', authRoutes);
 app.use('/api/wallet', walletRoutes);
 app.use('/api/trades', tradeRoutes);
 app.use('/api/market', marketRoutes);
 app.use('/api', portfolioRoutes);
 app.use('/api/bot', botRoutes);
 app.use(notFoundHandler);
 app.use(errorHandler);
 return app;
}