/* Ethernet and link layer essay. */
const say = (el, text, warn) => { $(el).textContent = text; $(el).classList.toggle("warn", !!warn); };

/* ---------- Hop by hop ---------- */
const STOPS = ["Laptop", "Router A", "Router B", "Server"];
const HOPS = [["10", "A1"], ["A2", "B1"], ["B2", "70"]];
const HOP_SAY = [
  "Hop 1. The frame is addressed to Router A, though the packet inside is meant for the server.",
  "Hop 2. Router A opened the frame, read the IP address, and packed the packet into a new frame for Router B.",
  "Hop 3. The last frame is addressed to the server itself. Three frames, one packet.",
];
let hop = 0;
$("#path").innerHTML = STOPS.map((s) => `<span>${s}</span>`).join("<i></i>");
function drawHop(moved) {
  $$("#path span").forEach((s, i) => s.classList.toggle("on", i === hop || i === hop + 1));
  $$("#path i").forEach((s, i) => s.classList.toggle("on", i === hop));
  ["#fromMac", "#toMac"].forEach((id, i) => {
    const b = $(id);
    b.textContent = "00:00:5E:00:53:" + HOPS[hop][i];
    b.classList.remove("new");
    if (moved) { void b.offsetWidth; b.classList.add("new"); }
  });
  $("#hopSay").textContent = HOP_SAY[hop];
  $("#hop").textContent = hop === 2 ? "Start again" : "Next hop";
}
$("#hop").addEventListener("click", () => { hop = (hop + 1) % 3; drawHop(true); });
drawHop();

/* ---------- A small network, used by two toys ---------- */
const HOSTS = [
  { name: "Laptop", ip: 10, mac: "53:10" }, { name: "Phone", ip: 20, mac: "53:20" },
  { name: "Printer", ip: 30, mac: "53:30" }, { name: "Router", ip: 1, mac: "53:01" },
];
function makeLan(box, tag, sub) {
  box.innerHTML = `<div class="hub">Switch</div>` + HOSTS.map(() => `<div class="wire"></div>`).join("")
    + HOSTS.map((h, i) => `<${tag} class="host"${tag === "button" ? ' type="button"' : ""} data-i="${i}"><b>${h.name}</b>${sub(h, i)}<em></em></${tag}>`).join("");
  const hosts = $$(".host", box), wires = $$(".wire", box);
  let run = 0;
  const lan = {
    hosts,
    /* A new run cancels whatever the last one was still doing */
    begin() { $$(".mote", box).forEach((m) => m.remove()); hosts.forEach((h) => lan.note(h.dataset.i)); return ++run; },
    live: (id) => id === run,
    note(i, text = "", dull) { const em = $("em", hosts[i]); em.textContent = text; em.classList.toggle("no", !!dull); },
    /* Move a frame along the wires, up from a device or down to one or more */
    move(list, up, c) {
      if (calm.matches) return Promise.resolve();
      const o = box.getBoundingClientRect();
      const motes = list.map((i) => {
        const w = wires[i].getBoundingClientRect(), x = w.left + w.width / 2 - o.left, top = w.top - o.top - 10, low = w.bottom - o.top + 12;
        const m = document.createElement("i");
        m.className = "mote"; m.style.setProperty("--c", c);
        box.append(m);
        const at = (y) => ({ transform: `translate(${x}px, ${y}px)` });
        m.animate(up ? [at(low), at(top)] : [at(top), at(low)], { duration: 520, easing: "ease-in-out", fill: "both" });
        return m;
      });
      return new Promise((done) => setTimeout(() => { motes.forEach((m) => m.remove()); done(); }, 560));
    },
  };
  return lan;
}

/* ---------- ARP: ask everyone, the owner answers ---------- */
const arpLan = makeLan($("#arpLan"), "div", (h) => `<span>IP .${h.ip}</span><span>MAC ${h.mac}</span>`);
let notes = new Set();
const drawNotes = () => { $("#arpTable").innerHTML = [...notes].map((i) => `<li>192.168.1.${HOSTS[i].ip} is at ${HOSTS[i].mac}</li>`).join("") || `<li class="none">Nothing yet</li>`; };
$("#arpTo").addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const i = +b.dataset.to, t = HOSTS[i], far = "far" in b.dataset, id = arpLan.begin();
  const lead = far ? "The website is not on this network, so the packet goes to the router. " : "";
  if (!notes.has(i)) {
    say("#arpSay", `${lead}“Who has 192.168.1.${t.ip}?” The question goes to everyone.`);
    await arpLan.move([0], true, "var(--pink)");
    if (!arpLan.live(id)) return;
    await arpLan.move([1, 2, 3], false, "var(--pink)");
    if (!arpLan.live(id)) return;
    for (const k of [1, 2, 3]) arpLan.note(k, k === i ? "That’s me" : "Not me", k !== i);
    await arpLan.move([i], true, "var(--mint)");
    if (!arpLan.live(id)) return;
    await arpLan.move([0], false, "var(--mint)");
    if (!arpLan.live(id)) return;
    notes.add(i); drawNotes();
    say("#arpSay", `The ${t.name.toLowerCase()} answered, only to you: “That’s me, I’m at ${t.mac}.” Now your data can go.`);
  } else say("#arpSay", `${lead}You already know the ${t.name.toLowerCase()} is at ${t.mac}, so there is nothing to ask.`);
  await arpLan.move([0], true, "var(--blush)");
  if (!arpLan.live(id)) return;
  await arpLan.move([i], false, "var(--blush)");
  if (arpLan.live(id)) arpLan.note(i, far ? "On its way" : "Delivered");
});
$("#arpReset").addEventListener("click", () => { arpLan.begin(); notes.clear(); drawNotes(); say("#arpSay", "All notes gone. The next send starts with a question again."); });
drawNotes();
say("#arpSay", "Pick something to send to. Then send to it a second time.");

/* ---------- A switch that learns ---------- */
const swLan = makeLan($("#swLan"), "button", (h, i) => `<span>Port ${i + 1}</span><span>MAC ${h.mac}</span>`);
let learnt = new Set(), sender = null, copies = 0, frames = 0;
function drawSwitch() {
  $("#swTable").innerHTML = [...learnt].map((i) => `<li>${HOSTS[i].mac} is on port ${i + 1}</li>`).join("") || `<li class="none">Nothing yet</li>`;
  $("#swCount").textContent = frames ? `${frames} sent, ${copies} delivered to somebody` : "";
  swLan.hosts.forEach((h, i) => h.classList.toggle("from", i === sender));
}
$("#swLan").addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const i = +b.dataset.i;
  if (sender === null) { swLan.begin(); sender = i; drawSwitch(); swLan.note(i, "Sending"); return say("#swSay", `From the ${HOSTS[i].name.toLowerCase()}. Now click who should get it.`); }
  if (sender === i) { sender = null; swLan.begin(); drawSwitch(); return say("#swSay", "Never mind, then. Click a device to send."); }
  const from = sender, a = HOSTS[from], z = HOSTS[i], id = swLan.begin(), news = !learnt.has(from), known = learnt.has(i);
  const out = known ? [i] : [0, 1, 2, 3].filter((k) => k !== from);
  sender = null; learnt.add(from); frames++; copies += out.length;
  await swLan.move([from], true, "var(--pink)");
  drawSwitch();
  const lesson = news ? `It came in on port ${from + 1}, so that is where the ${a.name.toLowerCase()} is. ` : "";
  say("#swSay", lesson + (known ? `The switch knows the ${z.name.toLowerCase()} is on port ${i + 1}, so only that port gets it.` : `The switch doesn’t know where the ${z.name.toLowerCase()} is yet, so it sends a copy out of every other port.`));
  if (!swLan.live(id)) return;
  await swLan.move(out, false, "var(--pink)");
  if (!swLan.live(id)) return;
  for (const k of out) swLan.note(k, k === i ? "Got it" : "Ignored", k !== i);
  if (learnt.size === 4) $("#swSay").textContent += " It now knows all four.";
});
$("#swReset").addEventListener("click", () => { swLan.begin(); learnt.clear(); sender = null; copies = frames = 0; drawSwitch(); say("#swSay", "The table is empty again. Click a device to send."); });
drawSwitch();
say("#swSay", "Try laptop to printer, then printer to laptop.");

/* ---------- Sharing one channel ----------
   manners 0: talk whenever you like. 1: listen first. 2: listen, and stop at once on a clash. */
const LAST = 10, SHOWN = 150, TICKS = 20000;
const MANNERS = ["Just talk (ALOHA)", "Listen before talking (CSMA)", "Listen, and stop when you clash (CSMA/CD)"];
function channel(manners, n, p, seed) {
  const rnd = seeded(seed), dev = Array.from({ length: n }, () => ({ now: null, wait: 0, hits: 0 })), shown = [];
  let good = 0;
  for (let t = 0; t < TICKS; t++) {
    const busy = dev.some((d) => d.now);
    dev.forEach((d, row) => {
      if (d.now) return;
      if (d.wait > 0) { d.wait--; return; }
      if (manners && busy) return;
      if (rnd() < p) { d.now = { row, start: t, end: t, bad: false }; if (t < SHOWN) shown.push(d.now); }
    });
    const talking = dev.filter((d) => d.now);
    for (const d of talking) {
      const f = d.now;
      f.end = t + 1;
      if (talking.length > 1) f.bad = true;
      if (f.bad && manners === 2) { d.hits = Math.min(d.hits + 1, 10); d.wait = Math.floor(rnd() * 2 ** d.hits); d.now = null; }
      else if (f.end - f.start === LAST) { if (!f.bad) { good += LAST; d.hits = 0; } d.now = null; }
    }
  }
  return { useful: good / TICKS, shown };
}
let shareSeed = 11;
$("#lanes").innerHTML = MANNERS.map((m) => `<div class="lane"><div class="lane-head"><span>${m}</span><b></b></div><svg preserveAspectRatio="none" aria-hidden="true"></svg></div>`).join("");
function share(animate) {
  const n = +$("#dev").value, p = +$("#eager").value / 100, H = n * 11 + 6;
  $("#devV").textContent = n;
  $("#eagerV").textContent = $("#eager").value + "% each tick";
  const all = MANNERS.map((_, m) => channel(m, n, p, shareSeed));
  all.forEach((r, i) => {
    const lane = $$("#lanes .lane")[i], svg = $("svg", lane), px = 1000 / SHOWN;
    $("b", lane).textContent = Math.round(r.useful * 100) + "% useful";
    svg.setAttribute("viewBox", `0 0 1000 ${H}`);
    svg.style.height = H + "px";
    svg.innerHTML = r.shown.map((f) => `<rect x="${f.start * px}" y="${f.row * 11 + 4}" width="${(f.end - f.start) * px - 1.5}" height="9" rx="2" fill="var(--${f.bad ? "bad" : "mint"})"/>`).join("");
    if (animate && !calm.matches) svg.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0)" }], { duration: 2600, easing: "linear" });
  });
  const [a, b, c] = all.map((r) => Math.round(r.useful * 100));
  say("#shareSay", b - a <= 5 ? "At this level there is little talking, so manners hardly matter yet. Turn up the eagerness."
    : c - b <= 5 ? `Listening first lifts the channel from ${a}% to ${b}%. Clashes are still rare, so stopping early adds little.`
    : `Listening first lifts the channel from ${a}% to ${b}%. Stopping early lifts it to ${c}%, because a clash no longer wastes a whole message.`);
}
for (const k of ["dev", "eager"]) $("#" + k).addEventListener("input", () => share(false));
$("#shareGo").addEventListener("click", () => { shareSeed++; share(true); });
share(false);

/* ---------- CRC: division with XOR ---------- */
const GEN = "10011", R = GEN.length - 1, K = 6, LEN = K + R;
function divide(bits) {
  const a = [...bits].map(Number), lines = [bits];
  for (let i = 0; i + R < a.length; i++) {
    if (!a[i]) continue;
    lines.push(" ".repeat(i) + GEN);
    [...GEN].forEach((g, k) => { a[i + k] ^= +g; });
    lines.push("-".repeat(a.length), a.join(""));
  }
  return { rest: a.slice(-R).join(""), work: lines.join("\n") };
}
let data = [1, 0, 1, 1, 0, 1], flips = Array(LEN).fill(0);
function drawCrc() {
  const sender = divide(data.join("") + "0".repeat(R)), sent = [...data, ...sender.rest].map(Number);
  const got = sent.map((v, i) => v ^ flips[i]), receiver = divide(got.join("")), count = flips.filter(Boolean).length, caught = receiver.rest.includes("1");
  $("#dataBits").innerHTML = sent.map((v, i) => i < K ? `<button type="button" data-d="${i}" aria-label="Data bit ${i + 1}: ${v}">${v}</button>` : `<b class="c" title="CRC bit">${v}</b>`).join("");
  $("#gotBits").innerHTML = got.map((v, i) => `<button type="button" data-g="${i}" class="${i < K ? "" : "c"} ${flips[i] ? "flipped" : ""}" aria-label="Received bit ${i + 1}: ${v}${flips[i] ? ", flipped" : ""}">${v}</button>`).join("");
  $("#divA").textContent = sender.work + "\n\nRemainder " + sender.rest;
  $("#divB").textContent = receiver.work + "\n\nRemainder " + receiver.rest;
  const judge = (el, sees) => { $(el).textContent = sees ? "Damaged" : "Looks fine"; $(el).classList.toggle("bad", count ? !sees : false); };
  judge("#parity", count % 2 === 1); judge("#crcV", caught);
  if (!count) say("#crcSay", "The division leaves 0000, so the frame is accepted. Now flip something.");
  else if (caught && count % 2) say("#crcSay", `${count} ${count === 1 ? "bit" : "bits"} flipped. Both checks see it. The CRC’s remainder is ${receiver.rest}.`);
  else if (caught) say("#crcSay", `${count} bits flipped. Parity counts an even number and is fooled. The CRC’s remainder is ${receiver.rest}, so the frame is dropped.`);
  else say("#crcSay", `This exact pattern divides evenly by ${GEN}, so the CRC is fooled. ${count % 2 ? "Parity would have seen this one." : "So is parity."} Longer CRCs make this very rare.`, true);
}
for (const [id, key] of [["#dataBits", "d"], ["#gotBits", "g"]]) $(id).addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const i = +b.dataset[key];
  if (key === "d") data[i] ^= 1; else flips[i] ^= 1;
  drawCrc();
  $(`[data-${key}="${i}"]`, $(id)).focus();
});
$$("[data-flip]").forEach((b) => b.addEventListener("click", () => {
  const how = b.dataset.flip, any = (n) => Math.floor(Math.random() * n);
  flips = Array(LEN).fill(0);
  if (how === "2") { const i = any(LEN); flips[i] = flips[(i + 1 + any(LEN - 1)) % LEN] = 1; }
  /* A burst starts and ends with a flip; what is between may or may not be flipped */
  if (how === "burst") { const i = any(LEN - 3); flips[i] = flips[i + 3] = 1; flips[i + 1] = any(2); flips[i + 2] = any(2); }
  if (how === "fool") { const i = any(K); [...GEN].forEach((g, k) => { flips[i + k] = +g; }); }
  drawCrc();
}));
drawCrc();
