/* IP and routing essay. Addresses come from the documentation and private ranges. */
const phone = matchMedia("(max-width: 800px)");
const toBits = (octets) => octets.flatMap((o) => [...o.toString(2).padStart(8, "0")].map(Number));
const toText = (bits) => [0, 8, 16, 24].map((i) => parseInt(bits.slice(i, i + 8).join(""), 2)).join(".");
const say = (el, text, warn) => { el.textContent = text; el.classList.toggle("warn", !!warn); };

/* ---------- An address, bit by bit ---------- */
let address = toBits([203, 0, 113, 42]);
$("#bits").innerHTML = [0, 1, 2, 3].map((o) => `<div class="octet"><b></b>${[0, 1, 2, 3, 4, 5, 6, 7].map((b) => `<button type="button" data-b="${o * 8 + b}"></button>`).join("")}</div>`).join("");
const bitButtons = $$("#bits button");
function drawAddress(flipped) {
  const pre = +$("#pre").value, parts = toText(address).split(".");
  bitButtons.forEach((b, i) => {
    b.textContent = address[i];
    b.classList.toggle("n", i < pre);
    b.setAttribute("aria-label", `Bit ${i + 1}, ${i < pre ? "network" : "device"} part, ${address[i]}`);
  });
  $$(".octet > b").forEach((b, i) => b.textContent = parts[i]);
  $("#preV").textContent = `/${pre}`;
  $("#addr").textContent = `${parts.join(".")}/${pre}`;
  const first = toText(address.map((v, i) => i < pre ? v : 0)), last = toText(address.map((v, i) => i < pre ? v : 1)), size = 2 ** (32 - pre);
  const lead = flipped === undefined ? "" : flipped < pre ? "That was a network bit, so you are on a different network now. " : "That was a device bit: same network, different device. ";
  $("#addrSay").textContent = `${lead}This network runs from ${first} to ${last}: ${size.toLocaleString("en")} addresses.`;
}
$("#bits").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (b) { address[b.dataset.b] ^= 1; drawAddress(+b.dataset.b); }
});
$("#pre").addEventListener("input", () => drawAddress());
drawAddress();

/* ---------- Longest prefix match ---------- */
const HEADS = [[203, 0, 113], [198, 51, 100], [192, 0, 2]];
const TABLE = [
  [[203, 0, 113, 0], 24, "North"],
  [[203, 0, 113, 128], 25, "East"],
  [[203, 0, 113, 192], 26, "South"],
  [[0, 0, 0, 0], 0, "West"],
];
let head = 0;
$("#heads").innerHTML = HEADS.map((h, i) => `<button type="button" data-i="${i}">${h.join(".")}.x</button>`).join("");
function drawTable() {
  const dest = [...HEADS[head], +$("#last").value], bits = toBits(dest);
  $("#lastV").textContent = dest[3];
  $$("#heads button").forEach((b, i) => b.setAttribute("aria-pressed", i === head));
  const rows = TABLE.map(([net, len, out]) => {
    const want = toBits(net), cells = want.map((v, i) => i >= len ? "" : v === bits[i] ? "y" : "x");
    return { name: `${net.join(".")}/${len}`, len, out, want, cells, hit: !cells.includes("x") };
  });
  const win = rows.filter((r) => r.hit).reduce((a, b) => b.len > a.len ? b : a);
  $("#table").innerHTML = `<div class="entry packet"><b>${dest.join(".")}</b><div class="cells" aria-hidden="true">${bits.map((v) => `<i>${v}</i>`).join("")}</div><span>The packet</span></div>` +
    rows.map((r) => `<div class="entry ${r === win ? "win" : r.hit ? "" : "miss"}"><b>${r.name}</b><div class="cells" aria-hidden="true">${r.cells.map((c, i) => `<i class="${c}">${c ? r.want[i] : ""}</i>`).join("")}</div><span>${r === win ? "Go " + r.out.toLowerCase() : r.hit ? "Matches too" : "No match"}</span></div>`).join("");
  const hits = rows.filter((r) => r.hit).length;
  $("#fwdSay").textContent = win.len === 0 ? "Nothing specific matches, so the packet takes the default, /0, which matches everything. It goes west."
    : `${hits} entries match. The longest is /${win.len}, so the packet goes ${win.out.toLowerCase()}.`;
}
$("#heads").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { head = +b.dataset.i; drawTable(); } });
$("#last").addEventListener("input", drawTable);
drawTable();

/* ---------- Distance vector: how far is Home? ---------- */
const INF = 16;
const NAMES = ["Home", "A", "B", "C", "D", "E"];
const LINKS = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [2, 4]];
let dist, via, cut, rounds, timer, changed, heard;

const linked = (v) => LINKS.flatMap(([a, b], i) => cut.has(i) ? [] : a === v ? [b] : b === v ? [a] : []);
function homeReachable(v) {
  const seen = new Set([v]), queue = [v];
  for (const at of queue) for (const n of linked(at)) if (!seen.has(n)) { seen.add(n); queue.push(n); }
  return seen.has(0);
}
/* Everyone asks at the same moment, so everyone hears last round's answers */
function exchange() {
  const old = [...dist];
  changed = new Set();
  for (let v = 1; v < NAMES.length; v++) {
    let best = INF, from = null;
    for (const n of linked(v)) {
      const d = old[n] + 1;
      if (d < best || (d === best && d < INF && n === via[v])) { best = d; from = n; }
    }
    if (best !== dist[v]) changed.add(v);
    if (best < INF) heard.add(v);
    dist[v] = best;
    via[v] = from;
  }
  if (changed.size) rounds++;
}
function drawGossip() {
  const small = phone.matches, W = small ? 340 : 640, H = 350;
  const at = small ? [[42, 165], [112, 60], [228, 60], [298, 165], [228, 270], [112, 270]] : [[70, 165], [220, 60], [420, 60], [570, 165], [420, 270], [220, 270]];
  const svg = $("#gossip"), focus = document.activeElement?.dataset?.l;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.innerHTML = LINKS.map(([a, b], i) => {
    const used = via[a] === b || via[b] === a, line = `x1="${at[a][0]}" y1="${at[a][1]}" x2="${at[b][0]}" y2="${at[b][1]}"`;
    return `<g class="link ${cut.has(i) ? "cut" : used ? "used" : ""}" data-l="${i}" role="button" tabindex="0" aria-label="${cut.has(i) ? "Mend" : "Cut"} the link ${NAMES[a]} to ${NAMES[b]}"><line class="wire" ${line}/><line class="hit" ${line}/></g>`;
  }).join("") + at.map(([x, y], v) => `<circle class="router ${v === 0 ? "home" : ""} ${changed.has(v) ? "new" : ""} ${v && dist[v] >= INF ? "lost" : ""}" cx="${x}" cy="${y}" r="27"/><text class="dist ${v === 0 ? "on" : ""}" x="${x}" y="${y + 9}" text-anchor="middle">${dist[v] >= INF ? (heard.has(v) || !homeReachable(v) ? "16" : "?") : dist[v]}</text><text class="b" x="${x}" y="${y + 46}" text-anchor="middle">${NAMES[v]}</text>`).join("");
  if (focus) $(`[data-l="${focus}"]`, svg)?.focus();
}
function step() {
  exchange();
  drawGossip();
  const out = $("#learnSay"), stranded = [1, 2, 3, 4, 5].filter((v) => !homeReachable(v));
  if (!changed.size) {
    stop();
    say(out, stranded.length ? `Settled after ${rounds} rounds. 16 means “unreachable”, so ${stranded.length === 5 ? "they have all" : "the stranded routers have"} finally given up.`
      : `Settled after ${rounds} ${rounds === 1 ? "round" : "rounds"}. The bright links show which way each router would send.`);
  } else if (stranded.some((v) => dist[v] < INF)) {
    say(out, `Round ${rounds}. Home cannot be reached, but ${stranded.length > 1 ? "routers still trust each other's old answers" : "the news is still spreading"}, so the numbers climb.`, true);
  } else say(out, `Round ${rounds}. ${[...changed].map((v) => NAMES[v]).join(", ")} changed ${changed.size === 1 ? "its" : "their"} mind.`);
  return changed.size > 0;
}
function stop() { clearInterval(timer); timer = null; }
function learnReset() {
  stop();
  dist = [0, INF, INF, INF, INF, INF]; via = Array(6).fill(null); cut = new Set(); changed = new Set(); heard = new Set([0]); rounds = 0;
  drawGossip();
  say($("#learnSay"), "Home knows it is 0 hops from itself. Nobody else knows anything yet.");
}
$("#round").addEventListener("click", () => { stop(); step(); });
$("#settle").addEventListener("click", () => {
  stop();
  if (calm.matches) { while (step()); return; }
  if (step()) timer = setInterval(step, 650);
});
$("#learnReset").addEventListener("click", learnReset);
function toggleLink(el) {
  stop();
  const i = +el.dataset.l, [a, b] = LINKS[i], mend = cut.has(i);
  mend ? cut.delete(i) : cut.add(i);
  changed = new Set();
  rounds = 0;
  /* Only the two ends notice at first */
  if (!mend) for (const [v, n] of [[a, b], [b, a]]) if (v && via[v] === n) { dist[v] = INF; via[v] = null; changed.add(v); }
  drawGossip();
  const name = `${NAMES[a]} to ${NAMES[b]}`;
  say($("#learnSay"), mend ? `The link ${name} is back. Run some rounds.` : changed.size ? `The link ${name} is cut. Only ${[...changed].map((v) => NAMES[v]).join(" and ")} has noticed. Run some rounds.` : `The link ${name} is cut, but nobody was using it to reach Home.`, !mend && changed.size);
}
$("#gossip").addEventListener("click", (e) => { const g = e.target.closest(".link"); if (g) toggleLink(g); });
$("#gossip").addEventListener("keydown", (e) => {
  const g = e.target.closest(".link");
  if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); toggleLink(g); }
});
learnReset();

/* ---------- Traceroute ---------- */
const HOPS = [["You", ""], ["Home router", "192.168.1.1"], ["Your provider", "198.51.100.1"], ["Big carrier", "203.0.113.5"], ["Their provider", "203.0.113.90"], ["Server", "192.0.2.10"]];
let ttl, traceRun = 0, spot;
function drawPath() {
  const small = phone.matches, W = small ? 340 : 1000, H = small ? 400 : 150;
  spot = HOPS.map((_, i) => small ? [34, 30 + i * 68] : [70 + i * 172, 56]);
  const svg = $("#path"), end = spot.at(-1);
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.innerHTML = `<line class="road" x1="${spot[0][0]}" y1="${spot[0][1]}" x2="${end[0]}" y2="${end[1]}"/>` +
    HOPS.map(([name, ip], i) => {
      const [x, y] = spot[i], seen = i < ttl, shown = seen ? ip : i ? "?" : "";
      return `<circle class="hop ${seen ? "seen" : ""}" cx="${x}" cy="${y}" r="24"/>` + (small
        ? `<text class="b" x="${x + 40}" y="${y - 2}">${name}</text><text class="dim" x="${x + 40}" y="${y + 17}">${shown}</text>`
        : `<text class="b" x="${x}" y="${y + 50}" text-anchor="middle">${name}</text><text class="dim" x="${x}" y="${y + 70}" text-anchor="middle">${shown}</text>`);
    }).join("") + `<g id="pk" visibility="hidden"><circle class="pk" r="16"/><text class="pn" y="6" text-anchor="middle"></text></g>`;
  $("#traceGo").textContent = ttl < HOPS.length ? `Send with TTL ${ttl}` : "Path complete";
  $("#traceGo").disabled = ttl >= HOPS.length;
}
function traceReset() {
  traceRun++;
  ttl = 1;
  drawPath();
  $("#found").innerHTML = "";
  say($("#traceSay"), "Nothing is known about the path yet.");
}
function glide(a, b, label, kind, id) {
  return new Promise((done) => {
    const g = $("#pk"), [ax, ay] = spot[a], [bx, by] = spot[b], length = calm.matches ? 0 : 420 * Math.max(1, Math.abs(a - b) * .6), start = performance.now();
    $("circle", g).setAttribute("class", "pk " + kind);
    $("text", g).textContent = label;
    g.setAttribute("visibility", "visible");
    (function frame(now) {
      if (id !== traceRun) return;
      const t = length ? Math.min(1, Math.max(0, (now - start) / length)) : 1;
      g.setAttribute("transform", `translate(${ax + (bx - ax) * t} ${ay + (by - ay) * t})`);
      if (t < 1) requestAnimationFrame(frame); else setTimeout(done, length ? 160 : 0);
    })(start);
  });
}
$("#traceGo").addEventListener("click", async () => {
  const id = ++traceRun, sent = ttl, server = sent === HOPS.length - 1;
  $("#traceGo").disabled = true;
  say($("#traceSay"), `A packet leaves with TTL ${sent}.`);
  for (let i = 0; i < sent; i++) {
    await glide(i, i + 1, sent - i, "", id);
    if (id !== traceRun) return;
  }
  const [name, ip] = HOPS[sent];
  say($("#traceSay"), server ? "It reached the server, which answers." : `${name} lowers the TTL to 0, drops the packet and reports back.`, !server);
  await glide(sent, 0, server ? "✓" : "0", server ? "ok" : "back", id);
  if (id !== traceRun) return;
  $("#found").insertAdjacentHTML("beforeend", `<li>${name}, ${ip}</li>`);
  ttl++;
  drawPath();
  say($("#traceSay"), server ? "Five packets, and the whole path is on the table." : `That is hop ${sent}. Now send one that lives a little longer.`);
});
$("#traceReset").addEventListener("click", traceReset);
traceReset();

/* ---------- NAT ---------- */
const PUBLIC = "203.0.113.7", SERVER = "198.51.100.9:443";
const DEVICES = [["Laptop", "192.168.1.10"], ["Phone", "192.168.1.11"], ["TV", "192.168.1.12"]];
let notes = [];
function show(t1, p1, t2, p2) { $("#t1").textContent = t1; $("#p1").textContent = p1; $("#t2").textContent = t2; $("#p2").textContent = p2; }
const packet = (from, to) => `From ${from}\nTo   ${to}`;
function drawNotes() {
  $("#notes").innerHTML = notes.map((n, i) => `<li><span>Port <b>${n.port}</b> belongs to <b>${n.inside}</b> (${n.name})</span><button type="button" data-r="${i}">Server replies</button></li>`).join("") || `<li class="none">Nothing written down yet.</li>`;
}
$("#devices").addEventListener("click", (e) => {
  const b = e.target.closest("[data-d]");
  if (!b) return;
  const [name, ip] = DEVICES[b.dataset.d];
  let note = notes.find((n) => n.name === name), fresh = !note;
  if (fresh) notes.push(note = { name, inside: `${ip}:5000`, port: 40001 + notes.length });
  show(`Leaving the ${name === "TV" ? name : name.toLowerCase()}`, packet(note.inside, SERVER), "After the router", packet(`${PUBLIC}:${note.port}`, SERVER));
  drawNotes();
  say($("#natSay"), fresh ? `The router puts its own address on the packet, picks port ${note.port}, and writes down who it was for.` : `Already in the notes, so it uses port ${note.port} again.`);
});
$("#notes").addEventListener("click", (e) => {
  const b = e.target.closest("[data-r]");
  if (!b) return;
  const n = notes[b.dataset.r];
  show("Arriving from outside", packet(SERVER, `${PUBLIC}:${n.port}`), "After the router", packet(SERVER, n.inside));
  say($("#natSay"), `Port ${n.port} is in the notes, so the reply goes to ${n.inside}, the ${n.name === "TV" ? n.name : n.name.toLowerCase()}.`);
});
$("#stranger").addEventListener("click", () => {
  show("Arriving from outside", packet("192.0.2.66:1234", `${PUBLIC}:8080`), "After the router", "Dropped");
  say($("#natSay"), "Nobody inside started this, so port 8080 is not in the notes. The router has no idea who it is for, and drops it.", true);
});
show("Inside your home", "Pick a device.", "Outside", `The world only sees\n${PUBLIC}`);
drawNotes();
say($("#natSay"), "Three devices, one public address.");

phone.addEventListener("change", () => { drawGossip(); traceReset(); });
