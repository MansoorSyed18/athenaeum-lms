import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { closeMongo } from "./db/mongoClient.js";
import { closeOracle } from "./db/oracleClient.js";
import { initializeRepositories } from "./repositories/index.js";

async function start() {
  const status = await initializeRepositories();
  const app = createApp();

  const server = app.listen(env.port, () => {
    console.log(`\nLibrary Management System API running on http://localhost:${env.port}`);
    console.log(`Active Data Provider : ${status.activeProvider}`);
    console.log(`Oracle Status        : ${status.oracle.state} (${status.oracle.message})`);
    console.log(`MongoDB Status       : ${status.mongodb.state} (${status.mongodb.message})`);
    if (status.note) {
      console.log(`Note                 : ${status.note}`);
    }
  });

  const shutdown = async () => {
    server.close(async () => {
      await Promise.all([closeOracle(), closeMongo()]);
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
