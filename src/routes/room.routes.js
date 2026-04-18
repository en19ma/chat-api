// routes/room.routes.js
// REST endpoints for creating rooms and fetching message history
// (WebSocket handles real-time messaging, REST handles setup and history)

const express = require("express");
const router = express.Router();
const Room = require("../models/room.model");
const Message = require("../models/message.model");

// GET /api/rooms — list all rooms
router.get("/", async (req, res, next) => {
  try {
    const rooms = await Room.find().sort({ createdAt: -1 });
    res.json({ rooms });
  } catch (err) {
    next(err);
  }
});

// POST /api/rooms — create a new room
router.post("/", async (req, res, next) => {
  try {
    const { name, description } = req.body;
    if (!name) return res.status(400).json({ message: "Room name is required." });

    const room = await Room.create({ name: name.toLowerCase().replace(/\s+/g, "-"), description });
    res.status(201).json({ message: "Room created.", room });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: "A room with that name already exists." });
    }
    next(err);
  }
});

// GET /api/rooms/:name/messages — fetch message history for a room
router.get("/:name/messages", async (req, res, next) => {
  try {
    const { name } = req.params;
    const limit = Math.min(parseInt(req.query.limit) || 50, 100); // Max 100
    const before = req.query.before; // For cursor-based pagination

    const query = { room: name };
    if (before) query.createdAt = { $lt: new Date(before) };

    const messages = await Message.find(query)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    res.json({ messages: messages.reverse(), count: messages.length });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/rooms/:name — delete a room and all its messages
router.delete("/:name", async (req, res, next) => {
  try {
    const { name } = req.params;
    await Room.findOneAndDelete({ name });
    await Message.deleteMany({ room: name });
    res.json({ message: `Room '${name}' and all its messages deleted.` });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
