# RandomChat — Prototype

A working random 1-on-1 **text chat** matching app: two strangers connect,
chat, can skip to a new match, or report each other. Built and tested
(see Testing section) as a starting point — **not a production-ready
product**. Read the "What's real vs. placeholder" section before
showing this to real users.

## Run it locally

```bash
npm install
node server.js
```

Then open `http://localhost:3000` in two different browser tabs (or two
browsers/devices on the same network, using your machine's local IP
instead of `localhost`) to simulate two users matching.

## What's actually implemented

- WebSocket-based matching queue (first-come-first-served pairing)
- Text-only chat relay between matched pairs (no video/audio — this was
  a deliberate scope decision to keep moderation surface smaller)
- "Skip" — ends current match, re-queues you for a new one
- "Report" — logs the report (session id, reason, timestamp) to
  `reports.log` and immediately ends the chat for both users
- Basic age-gate checkbox and community-guidelines checkbox before entry

## What's a placeholder, not production-ready

Be direct with yourself about these before any real launch:

- **Age verification is self-attestation only** (a checkbox). This does
  not verify anyone's actual age. Real products in this space typically
  need document-based or third-party ID verification (e.g. Persona,
  Veriff, Yoti) to meet legal requirements in most jurisdictions.
- **No content moderation** on message text. There's no profanity
  filter, no abuse detection, no CSAM-related scanning (less relevant
  for text-only chat but still relevant for shared links/images if you
  add those later). Text-based harassment/grooming detection would need
  a real moderation pipeline before this could be used by the public.
- **No persistent user accounts, bans, or IP-based blocking.** A
  reported user is disconnected from their *current* session but can
  reconnect immediately as a "new" anonymous user. Real moderation needs
  persistent identity or device fingerprinting to make bans mean
  anything.
- **`reports.log` is a flat local file**, not reviewed by anyone. In a
  real product this needs to feed a human moderation queue with alerting
  for severe cases.
- **No rate limiting** on messages or reconnects — someone could spam
  the matching queue or flood messages. Add rate limiting before any
  public deployment.
- **No HTTPS/WSS setup** here — this runs on plain HTTP/WS for local
  testing. Deploy behind HTTPS in production (most hosting platforms
  handle this automatically, e.g. via a reverse proxy).

## Suggested next steps, in order

1. Add a real moderation pipeline before adding video/images (start
   with text — e.g. an LLM-based or keyword-based abuse classifier on
   messages, escalating to human review).
2. Add real age verification if you intend this for anyone who might
   be a minor to encounter, or restrict signup with proper legal review.
3. Add persistent lightweight identity (even just a device/session
   token that survives reconnects) so bans/reports have teeth.
4. Only after 1–3 are solid, consider adding WebRTC video — this
   introduces a much bigger moderation surface (livestreamed content
   can't be pre-scanned the way text can).
5. Talk to a lawyer about your jurisdiction's requirements before any
   public launch — this category (stranger-matching platforms) has
   specific legal obligations in many countries.

## Testing performed

- Verified server starts and serves the static frontend (HTTP 200).
- Simulated two WebSocket clients (`ws` library) confirming: age
  confirmation flow, matching queue pairing, bidirectional message
  relay.
- Simulated the report flow: confirmed report is logged to
  `reports.log` with session id/reason/timestamp, and that both users
  in the reported session get disconnected.
