import { env } from "../config/env.js";
import { getMongoStatus, initMongo } from "../db/mongoClient.js";
import { getOracleStatus, initOracle } from "../db/oracleClient.js";
import { AppError } from "./errors.js";
import { LocalRepository } from "./localRepository.js";
import { MongoRepository } from "./mongoRepository.js";
import { OracleRepository } from "./oracleRepository.js";

const localRepo = new LocalRepository();
const oracleRepo = new OracleRepository();
const mongoRepo = new MongoRepository();

let activeProvider = "local-fallback";
let initializationNote = "";

export async function initializeRepositories() {
  if (localRepo.storePath !== env.paths.localStoreFile) {
    localRepo.storePath = env.paths.localStoreFile;
    localRepo.loadOrSeed();
  }

  const requestedMode = (process.env.DB_MODE || env.dbMode || "auto").toLowerCase();
  const [oracleStatus, mongoStatus] = await Promise.all([initOracle(), initMongo()]);

  if (requestedMode === "oracle") {
    if (oracleStatus.connected) {
      activeProvider = "oracle";
      initializationNote = "Running against live Oracle Database.";
    } else {
      activeProvider = "unavailable";
      initializationNote = `DB_MODE=oracle requested, but Oracle Database is unavailable: ${oracleStatus.message}`;
    }
  } else if (requestedMode === "mongodb") {
    if (mongoStatus.connected) {
      activeProvider = "mongodb";
      initializationNote = "Running against live MongoDB (LibraryDB).";
    } else {
      activeProvider = "unavailable";
      initializationNote = `DB_MODE=mongodb requested, but MongoDB is unavailable: ${mongoStatus.message}`;
    }
  } else if (requestedMode === "local") {
    activeProvider = "local-fallback";
    initializationNote = "Running with persistent local JSON development fallback (DB_MODE=local).";
  } else {
    // auto mode: prefer connected Oracle, then connected MongoDB.
    // Never silently switch to JSON if a real database was configured in .env and failed.
    const anyConfigured = oracleStatus.configured || mongoStatus.configured;

    if (oracleStatus.connected) {
      activeProvider = "oracle";
      initializationNote = "Auto-selected connected Oracle Database.";
    } else if (mongoStatus.connected) {
      activeProvider = "mongodb";
      initializationNote = "Auto-selected connected MongoDB (LibraryDB).";
    } else if (anyConfigured) {
      activeProvider = "unavailable";
      initializationNote =
        "A real database is configured in .env but unreachable. Refusing silent JSON fallback.";
    } else {
      activeProvider = "local-fallback";
      initializationNote =
        "Neither Oracle nor MongoDB is configured. Running with persistent local JSON development fallback.";
    }
  }

  return getSystemStatus();
}

export function setActiveProvider(provider) {
  const normalized = String(provider || "").toLowerCase();
  if (normalized === "oracle") {
    const o = getOracleStatus();
    if (!o.connected) throw new AppError(`Cannot switch to Oracle: ${o.message}`, 503);
    activeProvider = "oracle";
    initializationNote = "Switched active runtime provider to Oracle Database.";
    return getSystemStatus();
  }
  if (normalized === "mongodb") {
    const m = getMongoStatus();
    if (!m.connected) throw new AppError(`Cannot switch to MongoDB: ${m.message}`, 503);
    activeProvider = "mongodb";
    initializationNote = "Switched active runtime provider to MongoDB (LibraryDB).";
    return getSystemStatus();
  }
  if (normalized === "local" || normalized === "local-fallback") {
    activeProvider = "local-fallback";
    initializationNote = "Switched active runtime provider to local JSON development fallback.";
    return getSystemStatus();
  }
  throw new AppError(`Unsupported database provider "${provider}".`, 400);
}

export function resolveProvider(requested = null) {
  if (requested) {
    const reqNorm = String(requested).toLowerCase();
    if (reqNorm === "oracle") {
      const o = getOracleStatus();
      if (!o.connected) throw new AppError(`Oracle Database is not connected: ${o.message}`, 503);
      return { provider: "oracle", repo: oracleRepo };
    }
    if (reqNorm === "mongodb") {
      const m = getMongoStatus();
      if (!m.connected) throw new AppError(`MongoDB is not connected: ${m.message}`, 503);
      return { provider: "mongodb", repo: mongoRepo };
    }
    if (reqNorm === "local" || reqNorm === "local-fallback") {
      return { provider: "local-fallback", repo: localRepo };
    }
    throw new AppError(`Unsupported database provider "${requested}".`, 400);
  }

  if (activeProvider === "oracle") return { provider: "oracle", repo: oracleRepo };
  if (activeProvider === "mongodb") return { provider: "mongodb", repo: mongoRepo };
  if (activeProvider === "local-fallback") return { provider: "local-fallback", repo: localRepo };

  throw new AppError(
    initializationNote || "Configured database is unavailable. Check database connection settings.",
    503
  );
}

export function getRepository(requested = null) {
  return resolveProvider(requested).repo;
}

export function getSystemStatus() {
  return {
    activeProvider,
    requestedMode: (process.env.DB_MODE || env.dbMode || "auto").toLowerCase(),
    note: initializationNote,
    oracle: getOracleStatus(),
    mongodb: getMongoStatus(),
    policy: env.policy,
  };
}
