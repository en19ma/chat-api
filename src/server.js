// server.js — Chat API entry point
// Key idea: we create ONE HTTP server and attach BOTH Express and WebSocket to it.
// This means REST and WebSockets share the same port.

const http = require("http");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const roomRoutes = require("./routes/room.routes");
const { initWebSocket } = require("./utils/websocket.manager");

const app = express();

// ─── Middleware ───────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ─── REST Routes ─────────────────────────────────────────────
app.use("/api/rooms", roomRoutes);

app.get("/health", (req, res) =>
  res.json({ status: "ok", uptime: process.uptime() })
);

// ─── Error handler ────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.statusCode || 500).json({ message: err.message || "Server error" });
});

// ─── Create HTTP server (wraps Express) ──────────────────────
// We need a raw http.Server so we can attach WebSocket to the same port
const server = http.createServer(app);

// ─── Attach WebSocket server ──────────────────────────────────
initWebSocket(server);

// ─── Connect to MongoDB, then start ──────────────────────────
const PORT = process.env.PORT || 5000;

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("✅ Connected to MongoDB");
    server.listen(PORT, () => {
      console.log(`🚀 Chat API running on port ${PORT}`);
      console.log(`   REST: http://localhost:${PORT}/api/rooms`);
      console.log(`   WebSocket: ws://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("❌ MongoDB connection failed:", err.message);
    process.exit(1);
  });
