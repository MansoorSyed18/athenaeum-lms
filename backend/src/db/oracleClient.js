import oracledb from "oracledb";
import { env } from "../config/env.js";

oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;

let pool = null;
const status = {
  configured: false,
  connected: false,
  state: "not_configured",
  message: "Oracle credentials are not configured in environment variables.",
  connectString: null,
};

export async function initOracle() {
  await closeOracle();
  const { user, password, connectString } = env.oracle;
  if (!user || !password || !connectString) {
    status.configured = false;
    status.connected = false;
    status.state = "not_configured";
    status.message =
      "Set ORACLE_USER, ORACLE_PASSWORD, and ORACLE_CONNECT_STRING in .env to enable Oracle Database.";
    return status;
  }

  status.configured = true;
  status.connectString = connectString;

  try {
    pool = await oracledb.createPool({
      user,
      password,
      connectString,
      poolMin: 1,
      poolMax: 4,
      poolIncrement: 1,
      connectTimeout: 3,
    });
    const conn = await pool.getConnection();
    await conn.execute("SELECT 1 FROM DUAL");
    await conn.close();
    status.connected = true;
    status.state = "connected";
    status.message = `Connected to Oracle Database (${connectString}) in Thin Mode.`;
  } catch (err) {
    status.connected = false;
    status.state = "unavailable";
    status.message = `Oracle connection failed: ${err.message}`;
    if (pool) {
      await pool.close(0).catch(() => {});
      pool = null;
    }
  }
  return status;
}

export function getOraclePool() {
  return pool;
}

export function getOracleStatus() {
  return { ...status };
}

export async function closeOracle() {
  if (pool) {
    await pool.close(0).catch(() => {});
    pool = null;
  }
}
