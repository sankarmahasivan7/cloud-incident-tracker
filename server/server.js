import http from 'node:http';
import app from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env, validateServerConfig } from './config/env.js';

const server = http.createServer(app);
server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;

const shutdown = async (signal) => {
  console.log(`[server] Received ${signal}, shutting down gracefully...`);
  try {
    if (server.listening) {
      await new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
    await disconnectDatabase();
    process.exit(0);
  } catch (err) {
    console.error('[server] Error during shutdown:', err.message);
    process.exit(1);
  }
};

server.on('error', async (err) => {
  console.error(`[server] HTTP server error (${err.code || 'UNKNOWN'}):`, err.message);
  await disconnectDatabase().catch(() => {});
  process.exit(1);
});

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

const startServer = async () => {
  try {
    validateServerConfig();
    await connectDatabase();
    server.listen(env.port, () => {
      console.log(
        `[server] Cloud Incident Tracker API listening on http://localhost:${env.port} (${env.nodeEnv})`
      );
    });
  } catch (err) {
    console.error('[server] Startup aborted:', err.message);
    process.exit(1);
  }
};

startServer();
