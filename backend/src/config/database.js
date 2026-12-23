import mongoose from 'mongoose';
import { env } from './env.js';
export async function connectDatabase() {
  if (!env.mongoUri) {
    console.warn('[db] MONGODB_URI is unset; using the persistent local JSON development store.');
    return 'file';
  }
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 8000, maxPoolSize: 30 });
  console.info('[db] MongoDB connected');
  return 'mongo';
}
export async function disconnectDatabase() {
  if (mongoose.connection.readyState) await mongoose.disconnect();
}
