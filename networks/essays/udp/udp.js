/* UDP and ports essay. */
const say = (el, text, warn) => { $(el).textContent = text; $(el).classList.toggle("warn", !!warn); };

/* ---------- One datagram, built from what you type ---------- */
const SRC = [192, 0, 2, 10], DST = [198, 51, 100, 7], FROM = 50001, TO = 53;
/* The real UDP checksum: 16-bit pieces of the addresses, header and data, added with the carry wrapped round */
function checksum(data) {
  const len = 8 + data.length, bytes = [...SRC, ...DST, 0, 17, len >> 8, len & 255, FROM >> 8, FROM & 255, TO >> 8, TO & 255, len >> 8, len & 255, 0, 0, ...data];
  let sum = 0;
  for (let i = 0; i < bytes.length; i += 2) {
    sum += (bytes[i] << 8) | (bytes[i + 1] || 0);
    sum = (sum & 0xffff) + (sum >> 16);
  }
  return (~sum & 0xffff) || 0xffff;
}
const PARTS = [
  ["Source port", "Which program sent this. A reply goes back to this number."],
  ["Destination port", "Which program should get it. 53 is where DNS servers listen."],
  ["Length", "How many bytes there are in all, counting the 8 of the header."],
  ["Checksum", "A sum over the whole message, written here in hexadecimal. It changes with every letter you type."],
  ["Your message", "Delivered whole or not at all. UDP never joins two messages together, and never hands over half of one."],
];
const dgram = $("#dgram");
PARTS.forEach(([title, why], i) => {
  const b = document.createElement("button");
  b.type = "button";
  b.innerHTML = `${title}<b></b>`;
  if (i === 4) b.className = "data";
  b.onclick = () => { $$("button", dgram).forEach((o) => o.setAttribute("aria-pressed", o === b)); $("#partSay").textContent = why; };
  dgram.append(b);
});
function drawDatagram() {
  const text = $("#text").value, data = new TextEncoder().encode(text), n = data.length;
  const values = [FROM, TO, 8 + n, checksum(data).toString(16).padStart(4, "0"), text || "(empty)"];
  $$("b", dgram).forEach((b, i) => { b.textContent = values[i]; });
  $("#udpB").style.width = (8 / (8 + n)) * 100 + "%";
  $("#tcpB").style.width = (20 / (20 + n)) * 100 + "%";
  $("#share").textContent = `For this ${n}-byte message, the header is ${Math.round((8 / (8 + n)) * 100)}% of what UDP sends, and ${Math.round((20 / (20 + n)) * 100)}% of what TCP would.`;
}
$("#text").addEventListener("input", drawDatagram);
drawDatagram();
$("button", dgram).click();

/* ---------- Sockets: UDP sorts by port, TCP by all four numbers ---------- */
const SERVER = "198.51.100.7";
const SENDERS = [
  { name: "Laptop, tab 1", ip: "192.0.2.10", port: 50001, c: "var(--l-tr)" },
  { name: "Laptop, tab 2", ip: "192.0.2.10", port: 50002, c: "var(--mint)" },
  { name: "Phone", ip: "203.0.113.5", port: 50001, c: "var(--l-link)" },
];
let proto = "udp", boxes = {};
$("#senders").innerHTML = SENDERS.map((s, i) => `<button type="button" data-from="${i}" style="--pink:${s.c}">${s.name}</button>`).join("");
const portNo = () => (proto === "udp" ? 53 : 443);
function drawLabel(s, to) {
  const all = proto === "tcp", b = (v, used) => `<b class="${used ? "used" : ""}">${v}</b>`;
  $("#label").innerHTML = s ? `<span>From ${b(s.ip, all)} port ${b(s.port, all)}</span><span>To ${b(SERVER, all)} port ${b(to, true)}</span>` : `<span class="small" style="margin:0">The label on the next message shows up here.</span>`;
}
function drawSockets(hit) {
  const card = (key, title, text) => `<div class="socket ${hit === key ? "hit" : ""}"><h3>${title}</h3><p>${text}</p><div class="mails">${(boxes[key] || []).map((m, i, l) => `<span class="${hit === key && i === l.length - 1 ? "new" : ""}" style="--who:${m.c}">${m.name}</span>`).join("")}</div></div>`;
  $("#sockets").innerHTML = proto === "udp"
    ? card("53", "Port 53", "Takes everything sent to port 53, from anyone.")
    : card("wait", "Port 443, welcome desk", "Waits for new connections.") + Object.keys(boxes).map((k) => card(k, "Port 443, conversation", `Only for ${k}.`)).join("");
}
function portsStart() {
  boxes = {};
  $$("[data-proto]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.proto === proto));
  drawLabel(); drawSockets();
  say("#portSay", proto === "udp" ? "Send one from each device." : "Send one from each device, then send again.");
}
$$("[data-proto]").forEach((b) => b.addEventListener("click", () => { proto = b.dataset.proto; portsStart(); }));
$$("[data-from]").forEach((b) => b.addEventListener("click", () => {
  const s = SENDERS[b.dataset.from], key = proto === "udp" ? "53" : `${s.ip} port ${s.port}`, fresh = !boxes[key];
  const box = boxes[key] ||= [];
  box.push(s);
  if (box.length > 9) box.shift();
  const others = new Set(box).size;
  drawLabel(s, portNo()); drawSockets(key);
  if (proto === "udp") say("#portSay", others > 1 ? "Same port, same socket, whoever sent it. The program reads the sender’s address to know where to reply." : "UDP looked at one number only, the destination port.");
  else if (!fresh) say("#portSay", "All four numbers match a conversation that is already open, so it goes there.");
  else if (Object.keys(boxes).length === 3) say("#portSay", "Three conversations, three sockets. Tab 1 and the phone both use port 50001, but their addresses differ.");
  else say("#portSay", "A new combination of four numbers. After a handshake, it gets a socket of its own.");
}));
$("#wrong").addEventListener("click", () => {
  drawLabel(SENDERS[0], 9999); drawSockets();
  say("#portSay", proto === "udp"
    ? "No socket is tied to port 9999. The message is thrown away, and the server may send back a note: “port unreachable”."
    : "Nobody is listening on port 9999. The server answers with a reset, which means “no connection here”.", true);
});
$("#portReset").addEventListener("click", portsStart);
portsStart();

/* ---------- Checksum with 8-bit pieces ---------- */
const bits = (n) => n.toString(2).padStart(8, "0");
const add = (...ns) => ns.reduce((a, b) => { const s = a + b; return (s & 255) + (s >> 8); }, 0);
const NAMES = ["Data 1", "Data 2", "Checksum"];
let words, flips;
function drawSum() {
  const got = words.map((w, i) => w ^ flips[i]), total = add(...got), changed = flips.some(Boolean), count = flips.reduce((n, f) => n + bits(f).split("1").length - 1, 0);
  $("#adder").innerHTML = got.map((w, i) => `<div class="word"><span>${NAMES[i]}</span>${[...bits(w)].map((v, k) => { const off = flips[i] & (128 >> k); return `<button type="button" data-w="${i}" data-k="${k}" class="${off ? "flipped" : ""}" aria-label="${NAMES[i]}, bit ${k + 1}: ${v}${off ? ", flipped" : ""}">${v}</button>`; }).join("")}</div>`).join("")
    + `<div class="word total"><span>Sum</span>${[...bits(total)].map((v) => `<b class="${v === "0" ? "zero" : ""}">${v}</b>`).join("")}</div>`;
  if (!changed) say("#sumSay", "All 1s, so nothing looks wrong. The message is delivered.");
  else if (total !== 255) say("#sumSay", "Not all 1s. Something was damaged, so the message is thrown away.", true);
  else say("#sumSay", `${count} bits were flipped, yet the sum is still all 1s. The damage cancelled out, and bad data gets through.`, true);
}
function newSum() {
  /* Both pieces need a column where they differ, so that there is a way to fool the sum */
  do { words = [0, 0].map(() => 1 + Math.floor(Math.random() * 254)); } while (words[0] === words[1]);
  words.push(~add(...words) & 255);
  flips = [0, 0, 0];
  drawSum();
}
$("#adder").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  flips[b.dataset.w] ^= 128 >> b.dataset.k;
  drawSum();
  $(`[data-w="${b.dataset.w}"][data-k="${b.dataset.k}"]`).focus();
});
$("#fool").addEventListener("click", () => {
  /* Swap a 1 and a 0 in the same column: the total stays the same */
  const differ = words[0] ^ words[1], cols = [...Array(8).keys()].filter((k) => differ & (128 >> k)), k = cols[Math.floor(Math.random() * cols.length)];
  flips = [128 >> k, 128 >> k, 0];
  drawSum();
});
$("#sumNew").addEventListener("click", newSum);
$("#sumReset").addEventListener("click", () => { flips = [0, 0, 0]; drawSum(); });
newSum();

/* ---------- A live call, or a file, with the same losses ---------- */
const N = 50, SLICE = 20, BUFFER = 40, NOTICE = 60;
let kind = "voice", seed = 64, callRun = 0;
/* For each slice: how many times it is lost before getting through. A slider move keeps the same draws. */
function losses(p) {
  const rnd = seeded(seed);
  return Array.from({ length: N }, () => { const draws = Array.from({ length: 6 }, rnd); let k = 0; while (k < 6 && draws[k] < p) k++; return k; });
}
function plan() {
  const p = +$("#loss").value / 100, d = +$("#delay").value, lost = losses(p), t0 = d + BUFFER;
  const udp = lost.map((k, i) => ({ at: i * SLICE, kind: k ? "gap" : "ok" }));
  const tcp = [];
  let ready = 0, play = t0 - SLICE, pauses = 0;
  lost.forEach((k, i) => {
    /* In order: a slice is handed over only after all those before it */
    ready = Math.max(ready, i * SLICE + d + k * (NOTICE + 2 * d));
    const due = play + SLICE;
    play = Math.max(due, ready);
    if (play > due) { pauses++; tcp.push({ at: due - t0, wide: play - due, kind: "gap" }); }
    tcp.push({ at: play - t0, kind: k ? "again" : "ok" });
  });
  return { lost: lost.filter(Boolean).length, udp, tcp, pauses, late: play - t0 - (N - 1) * SLICE };
}
const FILL = { ok: "var(--pink)", again: "var(--mint)", gap: "var(--bad)" };
$("#lanes").innerHTML = ["UDP", "TCP"].map((n) => `<div class="lane"><div class="lane-head"><span>${n}</span><b></b></div><svg viewBox="0 0 1000 54" preserveAspectRatio="none" aria-hidden="true"></svg></div>`).join("");
const many = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
function call(animate) {
  const id = ++callRun, r = plan(), end = N * SLICE + r.late, voice = kind === "voice";
  $("#lossV").textContent = $("#loss").value + "%";
  $("#delayV").textContent = $("#delay").value + " ms";
  $("#gapKey").textContent = voice ? "Silence" : "Missing, or waiting";
  $$("[data-kind]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.kind === kind));
  const svgs = $$("#lanes svg"), px = 1000 / end;
  [r.udp, r.tcp].forEach((row, j) => {
    svgs[j].innerHTML = `<clipPath id="cut${j}"><rect width="1000" height="54"/></clipPath><g clip-path="url(#cut${j})">` + row.map((s, i) => {
      /* Bars of varying height, like a voice; a file is all one height */
      const h = s.kind === "gap" ? 8 : voice ? 16 + 30 * Math.abs(Math.sin(i * .55) * Math.cos(i * .17)) : 34;
      return `<rect x="${s.at * px + 1}" y="${27 - h / 2}" width="${Math.max(1, (s.wide || SLICE) * px - 2)}" height="${h}" rx="3" fill="${FILL[s.kind]}"/>`;
    }).join("") + "</g>";
  });
  const heads = $$("#lanes .lane-head b");
  heads[0].textContent = r.lost ? (voice ? many(r.lost, "tiny gap") : many(r.lost, "piece") + " missing") : "Complete";
  heads[1].textContent = r.late ? (voice ? `${r.late} ms behind` : `Complete, ${r.late} ms later`) : voice ? "On time" : "Complete";
  const finish = () => {
    if (!r.lost) say("#callSay", "Nothing was lost, so there is nothing to choose between. Raise the loss.");
    else if (!voice) say("#callSay", `A file with ${many(r.lost, "hole")} is usually useless. TCP’s copy is complete${r.late ? ", and a short wait is a fair price" : ""}.`);
    else if (!r.late) say("#callSay", "The replacements arrived just in time, so TCP kept up. Raise the travel time and see how long that lasts.");
    else say("#callSay", `With UDP you miss ${many(r.lost * SLICE, "millisecond")} of sound, in tiny gaps that apps can smooth over. With TCP the voice froze ${r.pauses === 1 ? "once" : r.pauses + " times"}, and now runs ${r.late} ms late${r.late >= 200 ? ". You would start talking over each other" : ""}.`);
  };
  if (!animate || calm.matches) { finish(); return; }
  $("#callSay").textContent = "";
  const start = performance.now();
  (function frame(now) {
    if (id !== callRun) return;
    const t = Math.min(1, Math.max(0, (now - start) / 3500));
    $$("#lanes clipPath rect").forEach((c) => c.setAttribute("width", t * 1000));
    if (t < 1) requestAnimationFrame(frame); else finish();
  })(start);
}
$$("[data-kind]").forEach((b) => b.addEventListener("click", () => { kind = b.dataset.kind; call(true); }));
$("#callGo").addEventListener("click", () => call(true));
$("#callNew").addEventListener("click", () => { seed++; call(true); });
for (const k of ["loss", "delay"]) $("#" + k).addEventListener("input", () => call(false));
call(false);

/* ---------- Which one would you use? ---------- */
const PICKS = [
  ["A video call", "UDP", "Late sound and pictures are useless, so calls usually skip what is lost."],
  ["Downloading an app", "TCP", "One missing byte can break it. Waiting a little longer is fine."],
  ["A DNS lookup", "UDP", "One short question, one short answer. Setting up a connection would take longer than asking."],
  ["Sending an email", "TCP", "Every word must arrive, and a second’s delay goes unnoticed."],
  ["Player positions in a fast game", "UDP", "By the time an old position is sent again, a newer one is already on its way."],
];
let found = 0;
PICKS.forEach(([name, answer, why]) => {
  const row = document.createElement("div");
  row.className = "pick"; row.setAttribute("role", "group"); row.setAttribute("aria-label", name);
  row.innerHTML = `<span>${name}</span><button type="button">UDP</button><button type="button">TCP</button>`;
  row.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const ok = b.textContent === answer;
    b.classList.add(ok ? "right" : "wrong");
    if (ok) { found++; $$("button", row).forEach((o) => { o.disabled = true; }); celebrate(b); }
    say("#pickSay", (ok ? `${answer}. ` : "Think again. ") + (ok ? why : "What hurts more here, a missing piece or a late one?") + (ok && found === PICKS.length ? " That’s all of them." : ""), !ok);
  });
  $("#picks").append(row);
});
