// app.js — client logic for the RandomChat prototype

const ageCheckbox = document.getElementById("ageCheckbox");
const rulesCheckbox = document.getElementById("rulesCheckbox");
const enterBtn = document.getElementById("enterBtn");

const gateEl = document.getElementById("gate");
const lobbyEl = document.getElementById("lobby");
const chatViewEl = document.getElementById("chatView");
const lobbyStatus = document.getElementById("lobbyStatus");
const findBtn = document.getElementById("findBtn");

const messagesEl = document.getElementById("messages");
const msgInput = document.getElementById("msgInput");
const sendBtn = document.getElementById("sendBtn");
const skipBtn = document.getElementById("skipBtn");
const reportBtn = document.getElementById("reportBtn");

let ws = null;
let connected = false;

function updateEnterBtn() {
  enterBtn.disabled = !(ageCheckbox.checked && rulesCheckbox.checked);
}
ageCheckbox.addEventListener("change", updateEnterBtn);
rulesCheckbox.addEventListener("change", updateEnterBtn);

function connectSocket() {
  const protocol = location.protocol === "https:" ? "wss" : "ws";
  ws = new WebSocket(`${protocol}://${location.host}`);

  ws.addEventListener("open", () => {
    ws.send(JSON.stringify({ type: "age_confirm", confirmed: true }));
  });

  ws.addEventListener("message", (event) => {
    const msg = JSON.parse(event.data);
    handleServerMessage(msg);
  });

  ws.addEventListener("close", () => {
    addSystemMessage("Disconnected from server.");
  });
}

function handleServerMessage(msg) {
  switch (msg.type) {
    case "age_ok":
      showLobby();
      break;
    case "age_rejected":
      alert("Age confirmation failed.");
      break;
    case "searching":
      lobbyStatus.textContent = "Looking for someone to chat with...";
      break;
    case "matched":
      showChat();
      addSystemMessage("You're connected with a stranger. Be respectful.");
      break;
    case "chat_message":
      addMessage(msg.text, "them");
      break;
    case "partner_left":
      addSystemMessage(
        msg.reason === "reported"
          ? "This chat was ended due to a report."
          : "Stranger has left the chat."
      );
      backToLobby();
      break;
    case "report_received":
      addSystemMessage("Report submitted. Ending this chat.");
      break;
    case "error":
      addSystemMessage("Error: " + msg.message);
      break;
    default:
      break;
  }
}

function showLobby() {
  gateEl.classList.add("hidden");
  lobbyEl.classList.remove("hidden");
  chatViewEl.classList.add("hidden");
}

function showChat() {
  lobbyEl.classList.add("hidden");
  chatViewEl.classList.remove("hidden");
  messagesEl.innerHTML = "";
  connected = true;
}

function backToLobby() {
  connected = false;
  chatViewEl.classList.add("hidden");
  lobbyEl.classList.remove("hidden");
  lobbyStatus.textContent = "";
}

function addMessage(text, who) {
  const div = document.createElement("div");
  div.className = "msg " + who;
  div.textContent = text;
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function addSystemMessage(text) {
  const div = document.createElement("div");
  div.className = "msg system";
  div.textContent = text;
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

enterBtn.addEventListener("click", () => {
  connectSocket();
});

findBtn.addEventListener("click", () => {
  ws.send(JSON.stringify({ type: "find_partner" }));
  lobbyStatus.textContent = "Looking for someone to chat with...";
});

sendBtn.addEventListener("click", sendMessage);
msgInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") sendMessage();
});

function sendMessage() {
  const text = msgInput.value.trim();
  if (!text || !connected) return;
  ws.send(JSON.stringify({ type: "chat_message", text }));
  addMessage(text, "me");
  msgInput.value = "";
}

skipBtn.addEventListener("click", () => {
  ws.send(JSON.stringify({ type: "skip" }));
  backToLobby();
  addSystemMessage("You skipped. Searching for a new match...");
  lobbyStatus.textContent = "Looking for someone to chat with...";
});

reportBtn.addEventListener("click", () => {
  const reason = prompt("What's the reason for this report? (e.g. harassment, inappropriate content, spam)");
  if (reason === null) return;
  const lastMessages = Array.from(messagesEl.querySelectorAll(".msg.them"))
    .slice(-3)
    .map((el) => el.textContent);
  ws.send(
    JSON.stringify({
      type: "report",
      reason: reason || "unspecified",
      messageSample: lastMessages,
    })
  );
});
