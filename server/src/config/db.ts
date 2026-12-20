import mongoose from 'mongoose'
import { env } from './env.js'

mongoose.set('strictQuery', true)

export async function connectDatabase(uri = env.mongoUri, { syncIndexes = true } = {}) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 })
  // Make sure the indexes declared on the models exist before serving requests.
  // Serverless hosts skip this on each cold start; `npm run seed` creates them instead.
  if (syncIndexes) await mongoose.syncIndexes()
  return mongoose.connection
}

export async function disconnectDatabase() {
  await mongoose.disconnect()
}
