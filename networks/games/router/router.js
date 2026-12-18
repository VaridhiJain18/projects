/* Be the router. Addresses are private ones, so none belongs to a real site.
   A route is [first numbers, how many of them count, exit]; a /16 fixes two numbers, a /24 three, /0 none. */
const DIRS = { N: ["North", "↑"], E: ["East", "→"], S: ["South", "↓"], W: ["West", "←"] };
const KEYS = { ArrowUp: "N", ArrowRight: "E", ArrowDown: "S", ArrowLeft: "W", " ": "drop" };
const QUEUE = 6, MAX_LOST = 5;

const MIXED = [[[10, 1], 2, "N"], [[10, 1, 7], 3, "E"], [[10, 2], 2, "S"], [[], 0, "W"]];
const LEVELS = [
  { name: "Match the start", every: 3000, goal: 12, routes: [[[10, 1], 2, "N"], [[10, 2], 2, "E"], [[10, 3], 2, "S"], [[10, 4], 2, "W"]],
    rule: "Each exit leads to one network. /16 means the first two numbers must match, so 10.3.8.20 goes to 10.3.0.0/16." },
  { name: "Look closer", every: 3000, goal: 14, routes: [[[10, 1, 4], 3, "N"], [[10, 1, 5], 3, "E"], [[10, 2, 4], 3, "S"], [[10, 2, 5], 3, "W"]],
    rule: "Smaller networks now. /24 means the first three numbers must match. The last number is just which device." },
  { name: "Longest match wins", every: 3000, goal: 15, routes: [[[10, 1], 2, "N"], [[10, 1, 7], 3, "E"], [[10, 2], 2, "S"], [[10, 2, 9], 3, "W"]],
    rule: "Some packets match two exits. 10.1.7.31 fits both 10.1.0.0/16 and 10.1.7.0/24. The more specific one, the /24, wins." },
  { name: "Everything else", every: 2700, goal: 15, routes: MIXED,
    rule: "You cannot list the whole internet. 0.0.0.0/0 matches every address, but it is the least specific. Use it when nothing else fits." },
  { name: "Out of time", every: 2600, goal: 16, routes: MIXED, ttl: true,
    rule: "Every router lowers a packet's TTL by one. If it arrives with TTL 1, it hits zero here. Drop it, whatever its address." },
  { name: "Rush hour", every: 2500, goal: Infinity, routes: MIXED, ttl: true, faults: true,
    rule: "Everything at once, faster and faster. Links break too: a broken exit hands its networks to another one. How long can you last?" },
];

/* ---------- Saved progress (optional: the game works without it) ---------- */
const KEY = "be-the-router";
let saved = { won: [], best: 0 };
try { saved = Object.assign(saved, JSON.parse(localStorage.getItem(KEY))); } catch { /* private mode or old data */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* not saved, still playable */ } };

/* ---------- State ---------- */
let level = 0, state = "ready";  // ready, playing, paused, over
let routes, queue, score, streak, sent, lost, wait, every, down, handled, relaxed, last = 0;
const roll = (n) => Math.floor(Math.random() * n);
const stage = $("#stage"), cover = $("#cover"), message = $("#msg"), pkt = $("#pkt");
const exits = Object.fromEntries($$(".exit").map((b) => [b.dataset.x, b]));
const name = ([nums, len]) => [0, 1, 2, 3].map((i) => i < len ? nums[i] : 0).join(".") + "/" + len * 8;
const fits = (addr, [nums]) => nums.every((n, i) => addr[i] === n);
const matches = (addr) => routes.filter((r) => fits(addr, r)).sort((a, b) => b[1] - a[1]);

function makePacket() {
  const [nums, len] = routes[roll(routes.length)];
  const start = len ? nums : [[172, 16 + roll(16)], [192, 168], [10, 20 + roll(200)]][roll(3)];
  const addr = [0, 1, 2, 3].map((i) => i < start.length ? start[i] : 1 + roll(i === 2 ? 12 : 250));
  return { addr, ttl: LEVELS[level].ttl ? (Math.random() < .22 ? 1 : 2 + roll(60)) : null };
}

/* ---------- Drawing ---------- */
const face = (p) => `${p.addr.join(".")}${p.ttl === null ? "" : `<small>TTL ${p.ttl}</small>`}`;
function drawExits() {
  for (const [d, b] of Object.entries(exits)) {
    const mine = routes.filter((r) => r[2] === d);
    b.innerHTML = `<em>${DIRS[d][1]} ${DIRS[d][0]}</em>` + (down === d ? "<b>Link down</b>" : mine.map((r) => `<b>${name(r)}</b>`).join(""));
    b.classList.toggle("down", down === d);
    b.disabled = state !== "playing" || down === d;
    $(`[data-w="${d}"]`).classList.toggle("down", down === d);
  }
}
function draw() {
  const L = LEVELS[level], now = queue[0];
  $("#score").textContent = score;
  $("#streak").textContent = streak + (bonus() > 1 ? ` ×${bonus()}` : "");
  $("#done").textContent = L.goal === Infinity ? sent : `${sent}/${L.goal}`;
  $("#lives").innerHTML = Array.from({ length: MAX_LOST }, (_, i) => `<i class="${i < lost ? "gone" : ""}"></i>`).join("");
  $("#lives").setAttribute("aria-label", `${lost} of ${MAX_LOST} lost`);
  $("#queue").innerHTML = Array.from({ length: QUEUE }, (_, i) => { const p = queue[i + 1]; return p ? `<i class="full">${p.addr.join(".")}</i>` : "<i></i>"; }).join("");
  $("#queue").classList.toggle("tight", queue.length > QUEUE - 1);
  pkt.className = "pkt" + (!now ? " none" : now.ttl === 1 ? " old" : "");
  pkt.innerHTML = now ? face(now) : "Waiting for a packet";
  $("#drop").hidden = !L.ttl;
  $("#drop").disabled = state !== "playing";
  $("#pause").disabled = state !== "playing" && state !== "paused";
  $("#pause").textContent = state === "paused" ? "Resume" : "Pause";
  stage.classList.toggle("playing", state === "playing");
}
function drawLevels() {
  $("#levels").innerHTML = LEVELS.map((L, i) => `<button type="button" data-i="${i}" aria-pressed="${i === level}" class="${saved.won.includes(i) ? "won" : ""}">${i + 1}. ${L.name}</button>`).join("");
  $("#levels").scrollLeft = $("#levels").children[level].offsetLeft - $("#levels").offsetLeft - 20;
}
function tell(text, warn) { message.textContent = text; message.classList.toggle("warn", !!warn); }
function card(html) { $(".card", cover).innerHTML = html; cover.hidden = false; }
function flash(el, cls, ms) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); }

/* The packet flies to the exit, or falls off the table */
function fly(packet, to) {
  if (calm.matches) return;
  const box = stage.getBoundingClientRect(), a = pkt.getBoundingClientRect(), ghost = pkt.cloneNode(true);
  ghost.removeAttribute("id");
  ghost.className = "pkt fly" + (packet.ttl === 1 ? " old" : "");
  ghost.innerHTML = face(packet);
  ghost.style.cssText = `left:${a.left - box.left - stage.clientLeft}px;top:${a.top - box.top - stage.clientTop}px;width:${a.width}px`;
  stage.append(ghost);
  let end = "translate(0, 150px) rotate(14deg) scale(.5)";
  if (to) { const b = exits[to].getBoundingClientRect(); end = `translate(${b.left + b.width / 2 - a.left - a.width / 2}px, ${b.top + b.height / 2 - a.top - a.height / 2}px) scale(.3)`; }
  ghost.animate([{ transform: "none", opacity: 1 }, { transform: end, opacity: to ? .7 : 0 }], { duration: 330, easing: "cubic-bezier(.4,0,.7,1)" }).onfinish = () => ghost.remove();
}

/* ---------- Rules ---------- */
const bonus = () => Math.min(4, 1 + Math.floor(streak / 5));
function act(choice) {
  if (state !== "playing" || !queue.length) return;
  if (choice === "drop" && !LEVELS[level].ttl) return;
  if (choice !== "drop" && choice === down) return tell(`The ${DIRS[down][0]} link is down. Find its networks at another exit.`, true);
  const p = queue.shift(), found = matches(p.addr), best = found[0], right = p.ttl === 1 ? "drop" : best[2];
  fly(p, choice === "drop" ? null : choice);
  if (choice === right) {
    streak++;
    score += 10 * bonus();
    sent++;
    if (choice !== "drop") flash(exits[choice], "right", 220);
    tell(streak % 5 === 0 && streak <= 15 ? `${streak} in a row. Points ×${bonus()}.` : choice === "drop" ? "Dropped, as it should be." : `${p.addr.join(".")} matches ${name(best)}.`);
  } else {
    const to = DIRS[best[2]][0];
    let why;
    if (right === "drop") why = `${p.addr.join(".")} had TTL 1. It hits zero here, so it had to be dropped.`;
    else if (choice === "drop") why = `TTL ${p.ttl} still has hops left. It should have gone ${to}.`;
    else if (found.some((r) => r[2] === choice)) why = `${p.addr.join(".")} does match ${name(found.find((r) => r[2] === choice))}, but ${name(best)} is more specific. ${to} was right.`;
    else why = `${p.addr.join(".")} matches ${name(best)}, so ${to} was right.`;
    if (right !== "drop") flash(exits[right], "hint", 900);
    lose(why);
  }
  handled++;
  if (state === "playing" && LEVELS[level].faults && handled >= 8 && choice === right) { handled = 0; toggleFault(); }  // after a right answer, so it never hides an explanation
  if (state === "playing" && sent >= LEVELS[level].goal) finish(true);
  if (state === "playing" && $("#calmMode").checked) fill();
  draw();
}
function lose(why) {
  lost++;
  streak = 0;
  tell(why, true);
  flash(stage, "shake", 350);
  if (lost >= MAX_LOST) finish(false, why);
}
function toggleFault() {
  const home = LEVELS[level].routes;
  if (down) {
    tell(`The ${DIRS[down][0]} link is back.`);
    down = null;
    routes = home;
  } else {
    down = "NESW"[roll(4)];
    const others = [..."NESW"].filter((d) => d !== down), spare = others[roll(3)];
    routes = home.map(([n, l, d]) => [n, l, d === down ? spare : d]);
    tell(`The ${DIRS[down][0]} link is down. Its network now goes ${DIRS[spare][0]}.`, true);
  }
  drawExits();
}
function arrive() {
  if (queue.length > QUEUE) lose("The queue was full, so the newest packet was lost.");
  else queue.push(makePacket());
}
function fill() { while (queue.length < 3) queue.push(makePacket()); }

/* ---------- Rounds ---------- */
function prepare(i) {
  level = i;
  state = "ready";
  const L = LEVELS[i];
  routes = L.routes; queue = []; score = streak = sent = lost = handled = 0; down = null; every = L.every; wait = 0;
  drawLevels(); drawExits(); draw(); tell("");
  card(`<h2>${L.name}</h2><p>${L.rule}</p><p class="small">${L.goal === Infinity ? `Keep going until you lose ${MAX_LOST}. ${saved.best ? `Your best score is ${saved.best}.` : ""}` : `Get ${L.goal} right. You can lose ${MAX_LOST - 1}.`}</p><div class="row"><button type="button" class="main" data-go="start">Start</button></div>`);
}
function start() {
  state = "playing";
  cover.hidden = true;
  relaxed = $("#calmMode").checked;
  if (relaxed) fill(); else arrive();
  drawExits(); draw();
  stage.focus({ preventScroll: true });
  last = performance.now();
  requestAnimationFrame(tick);
}
function tick(now) {
  if (state !== "playing") return;
  const dt = Math.min(100, Math.max(0, now - last));
  last = now;
  if (!$("#calmMode").checked) {
    wait += dt;
    /* An idle router gets its next packet sooner */
    if (wait >= (queue.length ? every : Math.min(every, 500))) {
      wait = 0;
      every = Math.max(LEVELS[level].goal === Infinity ? 850 : 1500, every * .975);
      arrive();
      draw();
    }
  }
  requestAnimationFrame(tick);
}
function pause() {
  if (state === "playing") {
    state = "paused";
    card(`<h2>Paused</h2><div class="row"><button type="button" class="main" data-go="resume">Resume</button><button type="button" data-go="again">Start over</button></div>`);
  } else if (state === "paused") {
    state = "playing";
    cover.hidden = true;
    stage.focus({ preventScroll: true });
    last = performance.now();
    requestAnimationFrame(tick);
  }
  drawExits(); draw();
}
function finish(won, why) {
  state = "over";
  const L = LEVELS[level], endless = L.goal === Infinity, record = endless && !relaxed && score > saved.best;
  if (record) saved.best = score;
  if (won && !saved.won.includes(level)) saved.won.push(level);
  save();
  drawLevels(); drawExits();
  const tally = `${sent} right, ${lost} lost, ${score} points.`;
  card(won ? `<h2>Level cleared</h2><p>${tally}</p><div class="row"><button type="button" class="main" data-go="next">Next: ${LEVELS[level + 1].name}</button><button type="button" data-go="again">Play again</button></div>`
    : `<h2>${record ? "New best" : endless ? "Rush hour over" : "Too many lost"}</h2><p>${tally}${relaxed && endless ? " Best scores only count with the rush on." : endless && !record ? ` Your best is ${saved.best}.` : ""}</p><p class="small">The last one: ${why}</p><div class="row"><button type="button" class="main" data-go="again">Try again</button></div>`);
  if (won || record) celebrate($("h2", cover));
  $("[data-go]", cover).focus({ preventScroll: true });
}

/* ---------- Controls ---------- */
cover.addEventListener("click", (e) => {
  const go = e.target.closest("[data-go]")?.dataset.go;
  if (go === "start") start();
  if (go === "resume") pause();
  if (go === "again") { prepare(level); start(); }
  if (go === "next") prepare(level + 1);
});
$("#levels").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) prepare(+b.dataset.i); });
for (const [d, b] of Object.entries(exits)) b.addEventListener("click", () => act(d));
$("#drop").addEventListener("click", () => act("drop"));
$("#pause").addEventListener("click", pause);
$("#calmMode").addEventListener("change", () => { if (state === "playing") { if ($("#calmMode").checked) { relaxed = true; fill(); } draw(); stage.focus({ preventScroll: true }); } });
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key.toLowerCase() === "p" && (state === "playing" || state === "paused")) return pause();
  /* Leave Space alone on the checkbox and on Pause, so the page stays usable from the keyboard */
  if (state !== "playing" || !(e.key in KEYS) || (e.key === " " && e.target.matches("button, input, a"))) return;
  e.preventDefault();
  if (!e.repeat) act(KEYS[e.key]);
});
document.addEventListener("visibilitychange", () => { if (document.hidden && state === "playing") pause(); });

prepare([0, 1, 2, 3, 4].find((i) => !saved.won.includes(i)) ?? 5);
