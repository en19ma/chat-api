// utils/websocket.manager.js
// The brain of the chat system — manages all WebSocket connections,
// rooms, and message broadcasting

const { WebSocketServer } = require("ws");
const Message = require("../models/message.model");
const Room = require("../models/room.model");

// ─── In-memory store of active connections ───────────────────
// Map structure: roomName → Set of WebSocket clients
// e.g. { "general": Set([ws1, ws2, ws3]), "random": Set([ws1]) }
const rooms = new Map();

// Map of ws → { username, room } so we know who is who on disconnect
const clients = new Map();


// ─── Broadcast to everyone in a room ─────────────────────────
const broadcast = (room, payload, excludeWs = null) => {
  if (!rooms.has(room)) return;

  const message = JSON.stringify(payload);

  rooms.get(room).forEach((client) => {
    // ws.readyState === 1 means OPEN — skip closed/closing connections
    if (client !== excludeWs && client.readyState === 1) {
      client.send(message);
    }
  });
};


// ─── Send a message to one client ────────────────────────────
const sendTo = (ws, payload) => {
  if (ws.readyState === 1) {
    ws.send(JSON.stringify(payload));
  }
};


// ─── Handle a client joining a room ──────────────────────────
const handleJoin = async (ws, { username, room }) => {
  if (!username || !room) {
    return sendTo(ws, { type: "error", message: "username and room are required to join." });
  }

  // If client was already in a room, clean up first
  if (clients.has(ws)) {
    handleLeave(ws);
  }

  // Create room in memory if it doesn't exist yet
  if (!rooms.has(room)) {
    rooms.set(room, new Set());
  }

  rooms.get(room).add(ws);
  clients.set(ws, { username, room });

  // Track active user in DB (best-effort, not critical)
  await Room.findOneAndUpdate(
    { name: room },
    { $addToSet: { activeUsers: username } },
    { upsert: true, new: true }
  ).catch(() => {});

  // Send last 50 messages as history to the joining client
  const history = await Message.find({ room })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  sendTo(ws, { type: "history", messages: history.reverse() });

  // Tell everyone else this user joined
  const joinMsg = { type: "join", username, room, timestamp: new Date() };
  broadcast(room, joinMsg, ws);

  // Save the join event to DB
  await Message.create({ room, username, text: `${username} joined the room`, type: "join" });

  // Confirm to the joining client
  sendTo(ws, { type: "joined", room, username, onlineCount: rooms.get(room).size });
};


// ─── Handle an incoming chat message ─────────────────────────
const handleMessage = async (ws, { text }) => {
  const clientInfo = clients.get(ws);
  if (!clientInfo) {
    return sendTo(ws, { type: "error", message: "You must join a room first." });
  }

  const { username, room } = clientInfo;

  if (!text || text.trim().length === 0) {
    return sendTo(ws, { type: "error", message: "Message cannot be empty." });
  }

  if (text.length > 1000) {
    return sendTo(ws, { type: "error", message: "Message too long (max 1000 chars)." });
  }

  // Persist to MongoDB
  const saved = await Message.create({ room, username, text: text.trim() });

  // Broadcast to everyone in the room (including sender so they get the DB timestamp)
  broadcast(room, {
    type: "message",
    id: saved._id,
    username,
    room,
    text: saved.text,
    timestamp: saved.createdAt,
  });
};


// ─── Handle a client leaving / disconnecting ──────────────────
const handleLeave = async (ws) => {
  const clientInfo = clients.get(ws);
  if (!clientInfo) return;

  const { username, room } = clientInfo;

  // Remove from in-memory room
  if (rooms.has(room)) {
    rooms.get(room).delete(ws);
    if (rooms.get(room).size === 0) {
      rooms.delete(room); // Clean up empty rooms from memory
    }
  }

  clients.delete(ws);

  // Remove from active users in DB
  await Room.findOneAndUpdate(
    { name: room },
    { $pull: { activeUsers: username } }
  ).catch(() => {});

  // Notify remaining users
  broadcast(room, { type: "leave", username, room, timestamp: new Date() });

  // Persist leave event
  await Message.create({ room, username, text: `${username} left the room`, type: "leave" });
};


// ─── Initialize WebSocket Server ─────────────────────────────
const initWebSocket = (server) => {
  // Attach WebSocket server to the existing HTTP server (same port!)
  const wss = new WebSocketServer({ server });

  wss.on("connection", (ws, req) => {
    console.log(`🔌 New WebSocket connection from ${req.socket.remoteAddress}`);

    // Handle incoming messages from this client
    ws.on("message", async (raw) => {
      try {
        const data = JSON.parse(raw); // All messages are JSON

        // Route by message type — like a mini event system
        switch (data.type) {
          case "join":
            await handleJoin(ws, data);
            break;
          case "message":
            await handleMessage(ws, data);
            break;
          case "leave":
            await handleLeave(ws);
            break;
          default:
            sendTo(ws, { type: "error", message: `Unknown message type: ${data.type}` });
        }
      } catch (err) {
        // JSON parse failed or DB error
        sendTo(ws, { type: "error", message: "Invalid message format. Send JSON." });
      }
    });

    // Clean up when client disconnects (tab closed, network drop, etc.)
    ws.on("close", () => {
      handleLeave(ws);
      console.log("🔌 Client disconnected");
    });

    ws.on("error", (err) => {
      console.error("WebSocket error:", err.message);
    });

    // Send a welcome ping so client knows connection is live
    sendTo(ws, { type: "connected", message: "Connected to Chat API. Send a join event to enter a room." });
  });

  console.log("✅ WebSocket server initialized");
  return wss;
};

module.exports = { initWebSocket };
