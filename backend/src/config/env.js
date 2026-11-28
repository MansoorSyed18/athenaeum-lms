import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "../../..");

// Load root .env if present, then backend/.env as fallback
dotenv.config({ path: path.join(projectRoot, ".env") });
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  corsOrigin: process.env.CORS_ORIGIN || "http://localhost:5173",
  dbMode: (process.env.DB_MODE || "auto").toLowerCase(),
  oracle: {
    get user() {
      return process.env.ORACLE_USER || "";
    },
    get password() {
      return process.env.ORACLE_PASSWORD || "";
    },
    get connectString() {
      return process.env.ORACLE_CONNECT_STRING || "";
    },
  },
  mongo: {
    get uri() {
      return process.env.MONGODB_URI || "";
    },
    get dbName() {
      return process.env.MONGODB_DB || "LibraryDB";
    },
  },
  policy: {
    loanPeriodDays: Number(process.env.LOAN_PERIOD_DAYS) || 14,
    dailyFineAmount: Number(process.env.DAILY_FINE_AMOUNT) || 2.0,
  },
  paths: {
    projectRoot,
    oracleDir: path.join(projectRoot, "database", "oracle"),
    mongoDir: path.join(projectRoot, "database", "mongodb"),
    localStoreFile: path.resolve(__dirname, "../../data/library_store.json"),
  },
};
