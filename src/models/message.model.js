// models/message.model.js
// Persists every chat message to MongoDB so history survives server restarts

const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    room: {
      type: String,
      required: true,
      index: true, // Index by room so we can fetch history quickly
    },
    username: {
      type: String,
      required: true,
      trim: true,
    },
    text: {
      type: String,
      required: [true, "Message cannot be empty"],
      maxlength: [1000, "Message too long"],
    },
    type: {
      type: String,
      enum: ["message", "join", "leave"], // Distinguish chat vs system events
      default: "message",
    },
  },
  {
    timestamps: true, // createdAt = message timestamp shown in UI
  }
);

module.exports = mongoose.model("Message", messageSchema);
