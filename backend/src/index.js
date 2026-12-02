import dotenv from "dotenv";
import connectDB from "./db/index.js";
import { app } from "./app.js";

dotenv.config({
  path: "./.env",
});

// Cache the DB connection promise across warm serverless invocations
let dbPromise = null;

async function ensureDBConnected() {
  if (!dbPromise) {
    dbPromise = connectDB().catch((err) => {
      dbPromise = null; // Reset so the next request can retry
      throw err;
    });
  }
  return dbPromise;
}

// Local development: start the server normally
if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 5000;
  ensureDBConnected()
    .then(() => {
      const server = app.listen(PORT, () => {
        console.log(`Server is running on port: ${PORT}`);
      });
      server.on("error", (error) => {
        console.error("SERVER ERROR:", error);
        process.exit(1);
      });
    })
    .catch((error) => {
      console.error("MONGO DB CONNECTION FAILED:", error);
    });
}

// Vercel serverless handler: wait for DB, then pass request to Express
export default async function handler(req, res) {
  try {
    await ensureDBConnected();
    return app(req, res);
  } catch (error) {
    console.error("Serverless handler error:", error);
    return res.status(500).json({
      success: false,
      message: "Database connection failed",
    });
  }
}
