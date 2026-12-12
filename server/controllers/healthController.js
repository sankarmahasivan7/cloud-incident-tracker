import { getDatabaseStatus } from '../config/db.js';
import { env } from '../config/env.js';

/**
 * Return API and database readiness metadata without exposing sensitive details.
 */
export const getHealth = (_req, res) => {
  const db = getDatabaseStatus();
  const isConnected = db.readyState === 1;

  res.status(200).json({
    success: true,
    status: isConnected ? 'ok' : 'degraded',
    service: 'cloud-incident-tracker-api',
    environment: env.nodeEnv,
    database: {
      status: db.status,
      ...(env.nodeEnv !== 'production' ? { name: db.name } : {}),
    },
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
  });
};
