import { MongoClient } from "mongodb";
import { env } from "../config/env.js";

let client = null;
let db = null;

const status = {
  configured: false,
  connected: false,
  state: "not_configured",
  message: "MongoDB URI is not configured in environment variables.",
  dbName: env.mongo.dbName,
};

export async function initMongo() {
  await closeMongo();
  const { uri, dbName } = env.mongo;
  if (!uri) {
    status.configured = false;
    status.connected = false;
    status.state = "not_configured";
    status.message = "Set MONGODB_URI and MONGODB_DB in .env to enable MongoDB.";
    return status;
  }

  status.configured = true;
  status.dbName = dbName;

  try {
    client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 2000,
      connectTimeoutMS: 2000,
    });
    await client.connect();
    await client.db(dbName).command({ ping: 1 });
    db = client.db(dbName);
    status.connected = true;
    status.state = "connected";
    status.message = `Connected to MongoDB (${dbName}).`;
  } catch (err) {
    status.connected = false;
    status.state = "unavailable";
    status.message = `MongoDB connection failed: ${err.message}`;
    if (client) {
      await client.close().catch(() => {});
      client = null;
      db = null;
    }
  }
  return status;
}

export function getMongoDb() {
  return db;
}

export function getMongoStatus() {
  return { ...status };
}

export async function closeMongo() {
  if (client) {
    await client.close().catch(() => {});
    client = null;
    db = null;
  }
}
