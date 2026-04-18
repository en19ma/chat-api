// models/room.model.js
// A chat room that users can join

const mongoose = require("mongoose");

const roomSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Room name is required"],
      unique: true,
      trim: true,
      maxlength: [50, "Room name cannot exceed 50 characters"],
    },
    description: {
      type: String,
      default: "",
      maxlength: [200, "Description cannot exceed 200 characters"],
    },
    // Track who is currently connected to this room in real time
    // (populated/cleared by WebSocket events, not persisted long-term)
    activeUsers: [{ type: String }],
  },
  { timestamps: true }
);

module.exports = mongoose.model("Room", roomSchema);
