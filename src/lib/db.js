import mongoose from 'mongoose';
import { config } from '../config/index.js';
import { logger } from './logger.js';

export async function connectDatabase() {
  mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));
  mongoose.connection.on('reconnected', () => logger.info('MongoDB reconnected'));

  await mongoose.connect(config.mongo.uri, { serverSelectionTimeoutMS: 10_000 });
  logger.info('Connected to MongoDB');
}

export function isDatabaseReady() {
  return mongoose.connection.readyState === mongoose.ConnectionStates.connected;
}

export function disconnectDatabase() {
  return mongoose.disconnect();
}
