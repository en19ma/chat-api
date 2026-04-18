# 💬 Real-Time Chat API

A real-time chat backend built with **Node.js**, **WebSockets (ws)**, **Express**, and **MongoDB**.

## What This Demonstrates
- **WebSocket server** attached to the same port as Express (one server, two protocols)
- **In-memory room management** using `Map` and `Set` for O(1) lookups
- **Message persistence** — all messages saved to MongoDB, survive server restarts
- **Message history** — new joiners get the last 50 messages instantly
- **Cursor-based pagination** on message history REST endpoint
- Clean event-driven architecture with typed message events (`join`, `message`, `leave`)
- Graceful disconnect handling

## How It Works

```
Client A  ──ws──▶  WebSocket Server  ──broadcast──▶  Client B, C, D
                         │
                         ▼
                      MongoDB  (persists all messages)
```

## WebSocket Message Protocol

All messages are JSON. Send from client → server:

### Join a room
```json
{ "type": "join", "username": "albert", "room": "general" }
```

### Send a message
```json
{ "type": "message", "text": "Hello everyone!" }
```

### Leave a room
```json
{ "type": "leave" }
```

Server → client events: `connected`, `joined`, `history`, `message`, `join`, `leave`, `error`

## REST Endpoints

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/rooms` | List all rooms |
| POST | `/api/rooms` | Create a room |
| GET | `/api/rooms/:name/messages` | Fetch message history |
| DELETE | `/api/rooms/:name` | Delete room + messages |
| GET | `/health` | Health check |

## Setup

```bash
npm install
cp .env.example .env
# Fill in your MONGO_URI
npm run dev
```

## Testing with a WebSocket client

Use [Postman](https://www.postman.com/) (supports WebSocket) or [wscat](https://github.com/websockets/wscat):

```bash
# Install wscat
npm install -g wscat

# Connect
wscat -c ws://localhost:5000

# Then send JSON:
{"type":"join","username":"albert","room":"general"}
{"type":"message","text":"Hey, this is a real-time message!"}
```

## Folder Structure
```
src/
├── server.js                    # HTTP + WebSocket server boot
├── models/
│   ├── room.model.js            # Room schema
│   └── message.model.js         # Message schema
├── routes/
│   └── room.routes.js           # REST endpoints
└── utils/
    └── websocket.manager.js     # All WebSocket logic (core)
```
