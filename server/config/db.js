import mongoose from 'mongoose';
import { env } from './env.js';

const DATABASE_STATES = Object.freeze({
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
});

let listenersAttached = false;

const attachConnectionListeners = () => {
  if (listenersAttached) {
    return;
  }

  mongoose.connection.on('connected', () => {
    console.log(
      `[db] MongoDB connected (host: ${mongoose.connection.host}, db: ${mongoose.connection.name})`
    );
  });

  mongoose.connection.on('error', (err) => {
    console.error('[db] MongoDB connection error:', err.message);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[db] MongoDB disconnected');
  });

  listenersAttached = true;
};

/**
 * Connect to MongoDB using Mongoose and validate connection configuration.
 * @param {string} [uri=env.mongodbUri] - MongoDB connection URI.
 * @param {import('mongoose').ConnectOptions} [options={}] - Optional Mongoose connect overrides.
 * @returns {Promise<import('mongoose').Connection>} Active Mongoose connection.
 */
export const connectDatabase = async (uri = env.mongodbUri, options = {}) => {
  if (!uri || !uri.trim()) {
    throw new Error(
      'Missing required environment variable: MONGODB_URI. Configure it in server/.env before starting the server.'
    );
  }

  attachConnectionListeners();

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      ...options,
    });
    return mongoose.connection;
  } catch (err) {
    throw new Error(`MongoDB connection failed: ${err.message}`);
  }
};

/**
 * Gracefully close the active MongoDB connection.
 */
export const disconnectDatabase = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
};

/**
 * Return non-sensitive database readiness metadata.
 */
export const getDatabaseStatus = () => {
  const { readyState, host, name } = mongoose.connection;
  return {
    status: DATABASE_STATES[readyState] || 'unknown',
    readyState,
    host: host || null,
    name: name || null,
  };
};
