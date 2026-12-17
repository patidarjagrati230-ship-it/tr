import http from 'node:http';
import { Server } from 'socket.io';
import { env, isTrue } from './config/env.js';
import { connectDb, disconnectDb } from './config/db.js';
import { createApp } from './app.js';
import { startMarketCache, snapshotForClients } from './services/marketCache.js';
import { startPriceCollector } from './services/priceCollector.js';
import { startWorker } from './services/worker.js';
import { startScheduler } from './services/scheduler.js';
import { handlers } from './services/handlers.js';
await connectDb();
const app = createApp();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: env.CLIENT_ORIGIN } });
// 1. Ticks (from the collector, directly or via Redis) fill the in-memory cache.
await startMarketCache();
// 2. Push the latest prices to every connected browser once per second.
// One broadcast per second, not one per tick: the browser cannot use more anyway.
setInterval(() => io.emit('prices', snapshotForClients()), 1000);
// 3. Background roles. Flip them off with env flags to run them in separate processes.
const stops = [];
if (isTrue(env.RUN_COLLECTOR)) stops.push(startPriceCollector());
if (isTrue(env.RUN_WORKERS)) {
 stops.push(startWorker(handlers));
 stops.push(startScheduler());
}
server.listen(env.PORT, () => console.log(`[server] listening on :${env.PORT}`));
// Graceful shutdown: stop taking work, close connections, exit.
async function shutdown(signal) {
 console.log(`[server] ${signal} received, shutting down`);
 stops.forEach((stop) => stop?.());
 io.close();
 server.close();
 await disconnectDb();
 process.exit(0);
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));