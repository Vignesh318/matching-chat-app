// server.js
// Random 1-on-1 text chat matching server.
// Text-only by design (no video/audio relay) to keep the moderation
// surface small for this prototype. Includes:
//   - a self-attestation age gate (NOT real age verification — see README)
//   - a waiting queue that pairs two connected users
//   - a report button that logs the reported session to reports.log
//   - a basic block-on-report: once reported, that session is closed

const express = require("express");
const http = require("http");
const { WebSocketServer } = require("ws");
const path = require("path");
const fs = require("fs");

const app = express();
app.use(express.static(path.join(__dirname, "public")));

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

const REPORTS_LOG = path.join(__dirname, "reports.log");

// Waiting queue of sockets looking for a partner
let waitingQueue = [];

// Map of ws -> { partner, id, joinedAt }
const sessions = new Map();

function genId() {
  return Math.random().toString(36).slice(2, 10);
}

function logReport(entry) {
  const line = JSON.stringify({ ...entry, timestamp: new Date().toISOString() }) + "\n";
  fs.appendFile(REPORTS_LOG, line, (err) => {
    if (err) console.error("Failed to write report log:", err);
  });
}

function safeSend(ws, obj) {
  if (ws && ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(obj));
  }
}

function pairIfPossible() {
  // Remove any dead sockets from the queue first
  waitingQueue = waitingQueue.filter((ws) => ws.readyState === ws.OPEN);

  while (waitingQueue.length >= 2) {
    const a = waitingQueue.shift();
    const b = waitingQueue.shift();

    const sessionId = genId();
    sessions.set(a, { partner: b, id: sessionId, joinedAt: Date.now() });
    sessions.set(b, { partner: a, id: sessionId, joinedAt: Date.now() });

    safeSend(a, { type: "matched" });
    safeSend(b, { type: "matched" });
  }
}

function endSession(ws, { notifyPartner = true, reason = "left" } = {}) {
  const session = sessions.get(ws);
  if (!session) return;

  const { partner } = session;
  sessions.delete(ws);

  if (partner) {
    sessions.delete(partner);
    if (notifyPartner) {
      safeSend(partner, { type: "partner_left", reason });
    }
  }
}

wss.on("connection", (ws) => {
  ws.ageVerified = false;

  ws.on("message", (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    switch (msg.type) {
      case "age_confirm": {
        // Self-attestation only. See README for why this is a placeholder,
        // not real age verification.
        if (msg.confirmed === true) {
          ws.ageVerified = true;
          safeSend(ws, { type: "age_ok" });
        } else {
          safeSend(ws, { type: "age_rejected" });
          ws.close();
        }
        break;
      }

      case "find_partner": {
        if (!ws.ageVerified) {
          safeSend(ws, { type: "error", message: "Age confirmation required." });
          return;
        }
        // Avoid double-queueing
        if (!waitingQueue.includes(ws) && !sessions.has(ws)) {
          waitingQueue.push(ws);
          safeSend(ws, { type: "searching" });
          pairIfPossible();
        }
        break;
      }

      case "chat_message": {
        const session = sessions.get(ws);
        if (session && session.partner) {
          safeSend(session.partner, {
            type: "chat_message",
            text: String(msg.text || "").slice(0, 2000), // basic length cap
          });
        }
        break;
      }

      case "skip": {
        endSession(ws, { notifyPartner: true, reason: "skipped" });
        // Put this user back in queue if they want to keep chatting
        if (!waitingQueue.includes(ws)) {
          waitingQueue.push(ws);
          safeSend(ws, { type: "searching" });
          pairIfPossible();
        }
        break;
      }

      case "report": {
        const session = sessions.get(ws);
        logReport({
          sessionId: session ? session.id : null,
          reportedBy: "user_socket_" + (ws._socket ? ws._socket.remoteAddress : "unknown"),
          reason: msg.reason || "unspecified",
          messageSample: msg.messageSample || null,
        });
        safeSend(ws, { type: "report_received" });
        // End the session for both users immediately on report.
        endSession(ws, { notifyPartner: true, reason: "reported" });
        break;
      }

      default:
        break;
    }
  });

  ws.on("close", () => {
    waitingQueue = waitingQueue.filter((s) => s !== ws);
    endSession(ws, { notifyPartner: true, reason: "disconnected" });
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Random chat server listening on http://localhost:${PORT}`);
});
