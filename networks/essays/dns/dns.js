/* DNS essay. Names use the reserved example domains; addresses come from the documentation ranges. */

/* ---------- The parts of a name ---------- */
const PARTS = [
  ["www.bbc.co.uk", "One computer, or one service, inside bbc.co.uk. The BBC's own DNS servers know its address. This is the answer we want."],
  ["bbc.co.uk", "A name registered by one organisation. From here down, the BBC decides what exists."],
  ["co.uk", "A shared ending for companies in the UK. Its servers know who runs each name below it, such as bbc.co.uk."],
  ["uk", "A top-level domain, like .com or .org. Its servers know who runs the names that end in .uk."],
  ["The root", "Every name really ends in a dot that we leave out. The root servers know one thing: who runs each ending, such as .uk or .com."],
];
const partButtons = $$("#name button");
function showPart(i) {
  partButtons.forEach((b, k) => b.setAttribute("aria-pressed", k >= i));
  $("#partName").textContent = PARTS[i][0];
  $("#partSay").textContent = PARTS[i][1];
}
partButtons.forEach((b, i) => b.addEventListener("click", () => showPart(i)));
showPart(4);

/* ---------- Follow a lookup ---------- */
const HOUR = 1, DAY = 24;
const ADDRESS = { "www.example.com": "192.0.2.10", "mail.example.com": "192.0.2.25", "www.example.org": "198.51.100.7" };
const ROUND_TRIP = { resolver: 5, root: 20, tld: 30, owner: 90 };  // milliseconds
const ICON = {
  laptop: "M-11-8H11V6H-11ZM-16 11H16",
  resolver: "M-4-4a8 8 0 1 0 .1 0M2 5l9 8",
  server: "M-11-11H11V-2H-11ZM-11 2H11V11H-11ZM-6-6.5H-5M-6 6.5H-5",
};
let hour = 0, memory = new Map(), run = 0, place;

const ending = (name) => name.split(".").pop();
const owner = (name) => name.split(".").slice(-2).join(".");
const remembered = (key) => memory.has(key) && memory.get(key).until > hour;

/* Which questions are needed, given what the resolver still remembers */
function plan(name) {
  const tld = ending(name), dom = owner(name), steps = [], q = `Where is <b>${name}</b>?`;
  steps.push({ from: "laptop", to: "resolver", text: `Laptop to resolver: ${q}` });
  if (!remembered(name)) {
    if (!remembered(dom)) {
      if (!remembered("." + tld)) {
        steps.push({ from: "resolver", to: "root", text: `Resolver to root: ${q}` });
        steps.push({ from: "root", to: "resolver", text: `Root: I don't know, but ask the <b>.${tld}</b> server.`, learn: ["." + tld, "who runs ." + tld, 2 * DAY] });
      }
      steps.push({ from: "resolver", to: "tld", text: `Resolver to .${tld}: ${q}` });
      steps.push({ from: "tld", to: "resolver", text: `.${tld}: I don't know, but ask the <b>${dom}</b> server.`, learn: [dom, "who runs " + dom, 2 * DAY] });
    }
    steps.push({ from: "resolver", to: "owner", text: `Resolver to ${dom}: ${q}` });
    steps.push({ from: "owner", to: "resolver", text: `${dom}: it is at <b>${ADDRESS[name]}</b>.`, learn: [name, ADDRESS[name], HOUR] });
  }
  steps.push({ from: "resolver", to: "laptop", text: `Resolver to laptop: <b>${ADDRESS[name]}</b>.` });
  return steps;
}

function drawMap(name) {
  const phone = innerWidth <= 800, W = phone ? 340 : 600, H = 340, x = phone ? [44, 150, 282] : [70, 270, 500];
  place = { laptop: [x[0], 170], resolver: [x[1], 170], root: [x[2], 46], tld: [x[2], 156], owner: [x[2], 266] };
  const label = { laptop: ["Laptop", "you"], resolver: ["Resolver", "the helper"], root: ["Root", "knows every ending"], tld: ["." + ending(name), "knows every name in it"], owner: [owner(name), "knows the address"] };
  if (phone) Object.assign(label, { root: ["Root", "knows endings"], tld: ["." + ending(name), "knows its names"] });
  const svg = $("#map");
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.innerHTML = ["laptop", "root", "tld", "owner"].map((k) => `<line class="wire" data-k="${k}" x1="${place[k][0]}" y1="${place[k][1]}" x2="${place.resolver[0]}" y2="${place.resolver[1]}"/>`).join("") +
    Object.entries(place).map(([k, [px, py]]) => `<g transform="translate(${px} ${py})"><circle class="node" data-k="${k}" r="27"/><path class="icon" d="${ICON[k] || ICON.server}"/><text class="b" y="44" text-anchor="middle">${label[k][0]}</text><text class="dim" y="60" text-anchor="middle">${label[k][1]}</text></g>`).join("") +
    `<circle class="ask-dot" r="10" visibility="hidden"/>`;
}

function drawCache() {
  $("#clock").textContent = hour ? `${hour} ${hour === 1 ? "hour" : "hours"} since the start` : "Just started";
  const rows = [...memory].filter(([key]) => remembered(key));
  const left = (h) => `forgets in ${h} ${h === 1 ? "hour" : "hours"}`;
  $("#cache").innerHTML = rows.map(([key, m]) => `<li style="--left:${(m.until - hour) / m.ttl}"><span><b>${key}</b> ${m.what}</span><span class="small">${left(m.until - hour)}</span></li>`).join("") || `<li class="none">Nothing yet.</li>`;
}

function travel(step, id) {
  return new Promise((done) => {
    const [ax, ay] = place[step.from], [bx, by] = place[step.to], dot = $(".ask-dot");
    const reply = step.from !== "laptop" && !(step.from === "resolver" && step.to !== "laptop");
    const far = step.from === "resolver" ? step.to : step.from;
    dot.classList.toggle("reply", reply);
    $$(".wire").forEach((w) => w.classList.toggle("on", w.dataset.k === far));
    $$(".node").forEach((n) => n.classList.toggle("on", n.dataset.k === step.from));
    const item = document.createElement("li");
    item.innerHTML = step.text;
    item.className = reply ? "reply" : "";
    $("#log").append(item);
    const length = calm.matches ? 0 : 900, start = performance.now();
    (function frame(now) {
      if (id !== run) return;
      const t = length ? Math.min(1, Math.max(0, (now - start) / length)) : 1, e = t * t * (3 - 2 * t);
      dot.setAttribute("visibility", "visible");
      dot.setAttribute("cx", ax + (bx - ax) * e);
      dot.setAttribute("cy", ay + (by - ay) * e);
      if (t < 1) requestAnimationFrame(frame);
      else { $$(".node").forEach((n) => n.classList.toggle("on", n.dataset.k === step.to)); setTimeout(done, length ? 350 : 0); }
    })(start);
  });
}

async function lookup(name) {
  const id = ++run, steps = plan(name);
  drawMap(name);
  $("#log").innerHTML = "";
  $("#cost").textContent = "Looking it up…";
  $$("#names button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.n === name));
  let ms = 0;
  for (const step of steps) {
    await travel(step, id);
    if (id !== run) return;
    if (step.to === "resolver") ms += ROUND_TRIP[step.from === "laptop" ? "resolver" : step.from];
    if (step.learn) {
      const [key, what, ttl] = step.learn;
      memory.set(key, { what, ttl, until: hour + ttl });
      drawCache();
    }
  }
  const asked = steps.length / 2 - 1;
  $("#cost").textContent = asked === 0 ? `Found in ${ms} ms. The resolver already knew, so it asked nobody.`
    : `Found in ${ms} ms. The resolver had to ask ${asked} ${asked === 1 ? "server" : "servers"}.`;
}

/* Changing the memory mid-lookup stops that lookup, so the picture never disagrees with the list */
function rest(message) {
  run++;
  drawMap($("#names [aria-pressed=true]")?.dataset.n || "www.example.com");
  $("#log").innerHTML = `<li style="list-style:none;margin-left:-1.6em" class="small">The conversation will appear here.</li>`;
  $("#cost").textContent = message;
  drawCache();
}
$("#names").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) lookup(b.dataset.n); });
$$("[data-h]").forEach((b) => b.addEventListener("click", () => {
  hour += +b.dataset.h;
  rest("Time has passed. Look up a name again and see what is still remembered.");
}));
$("#forget").addEventListener("click", () => { memory.clear(); hour = 0; rest("All forgotten. The next lookup starts from the root."); });
rest("Pick a name to look up.");

/* ---------- TTL: a day of visits, one a minute ---------- */
const TTLS = [[5, "5 minutes"], [30, "30 minutes"], [60, "1 hour"], [180, "3 hours"], [360, "6 hours"], [1440, "24 hours"]];
const MOVE = 13 * 60 + 7, MINUTES = 1440;
function drawDay() {
  const [ttl, label] = TTLS[$("#ttlR").value];
  const fresh = Math.min(MINUTES, Math.ceil(MOVE / ttl) * ttl), asks = Math.ceil(MINUTES / ttl), lost = fresh - MOVE;
  $("#ttlV").textContent = label;
  $("#ttlR").setAttribute("aria-valuetext", label);
  $("#asks").textContent = asks;
  $("#lost").textContent = lost;
  const phone = innerWidth <= 800, W = phone ? 340 : 1000, pad = 8, x = (m) => pad + (m / MINUTES) * (W - 2 * pad);
  const bar = (from, to, colour) => to > from ? `<rect x="${x(from)}" y="34" width="${x(to) - x(from)}" height="46" fill="${colour}"/>` : "";
  let ticks = "", hours = "";
  for (let m = 0; m < MINUTES; m += ttl) ticks += `M${x(m).toFixed(1)} 84v10`;
  for (let h = 0; h <= 24; h += phone ? 6 : 3) hours += `<text class="dim" x="${x(h * 60)}" y="116" text-anchor="${h === 0 ? "start" : h === 24 ? "end" : "middle"}">${String(h).padStart(2, "0")}:00</text>`;
  $("#day").setAttribute("viewBox", `0 0 ${W} 124`);
  $("#day").innerHTML = bar(0, MOVE, "var(--pink)") + bar(MOVE, fresh, "var(--bad)") + bar(fresh, MINUTES, "var(--mint)") +
    `<path d="${ticks}" stroke="var(--blush)" stroke-width="1.5"/><path d="M${x(MOVE)} 24V84" stroke="var(--ink)" stroke-width="3"/><text class="b" x="${x(MOVE)}" y="16" text-anchor="middle">You move at 13:07</text>${hours}`;
  $("#ttlSay").textContent = ttl <= 30 ? "Changes spread fast, but the resolver keeps coming back to ask. Each small mark is one question."
    : ttl >= 360 ? "Almost no questions, but the old address lingers for hours after the move."
    : "A middle ground. Each small mark under the bar is one question to your server.";
}
$("#ttlR").addEventListener("input", drawDay);
drawDay();

/* ---------- Records ---------- */
const RECORDS = {
  A: ["www.example.com", "192.0.2.10", "A, for address: the IPv4 address of a name. This is what a browser wants most of the time."],
  AAAA: ["www.example.com", "2001:db8::10", "The same, for IPv6. An IPv6 address is four times as long, hence four As."],
  CNAME: ["shop.example.com", "www.example.com", "CNAME, for canonical name: “this is a nickname, look up that name instead”. Change the address once and every nickname follows."],
  MX: ["example.com", "10 mail.example.com", "MX, for mail exchange: where to deliver email for this domain. The number is a priority, and the lowest is tried first."],
  NS: ["example.com", "ns1.example.com\nns2.example.com", "NS, for name server: who is in charge of this name. This is the “ask them instead” answer from the lookup above."],
};
const types = $("#types");
types.innerHTML = Object.keys(RECORDS).map((k) => `<button type="button" data-k="${k}">${k}</button>`).join("");
function showRecord(k) {
  const [name, value, say] = RECORDS[k];
  $$("button", types).forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === k));
  $("#q").textContent = `${name}\ntype ${k}`;
  $("#a").textContent = value;
  $("#recSay").textContent = say;
}
types.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) showRecord(b.dataset.k); });
showRecord("A");

/* Redraw when crossing between the phone and desktop layouts */
matchMedia("(max-width: 800px)").addEventListener("change", () => { rest("Pick a name to look up."); drawDay(); });
