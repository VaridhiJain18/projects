/* Speeds are in Mbps and the queue in megabits. The link's capacity is hidden until the end. */
const LONG = 45, QUEUE = 26, TOP = 120, UP = 34, DOWN = 34, STEP = 1 / 60;
const cv = $("#view"), c = cv.getContext("2d");
const ink = Object.fromEntries(["--pink", "--bad", "--mint", "--soft", "--line", "--mauve"].map((n) => { const i = document.createElement("i"); i.style.color = `var(${n})`; document.body.append(i); const v = getComputedStyle(i).color; i.remove(); return [n, v]; }));
let g = null, holding = false, raf = 0;

/* Other people come and go: capacity jumps to a new level every few seconds */
function weather(seed) {
  const rnd = seeded(seed), out = [];
  let level = 45;
  while (out.length < LONG / STEP) {
    const n = Math.round((4 + rnd() * 4.5) / STEP);
    for (let i = 0; i < n; i++) out.push(level);
    let next;
    do next = 22 + rnd() * 68; while (Math.abs(next - level) < 16);
    level = next;
  }
  return out;
}
const sender = () => ({ rate: 10, queue: 0, got: 0, lost: 0, frozen: 0, log: [] });
/* One tick of a sender going through the router. up: is it speeding up? */
function tick(s, cap, up, gain = UP, cut = DOWN) {
  if (s.frozen > 0) s.frozen -= STEP;
  else s.rate = Math.min(TOP, Math.max(2, s.rate + (up ? gain : -cut) * STEP));
  const out = s.queue > 0 ? cap : Math.min(cap, s.rate);
  s.queue = Math.max(0, s.queue + (s.rate - cap) * STEP);
  s.got += out * STEP;
  let burst = false;
  /* Overflow: the queue's worth of data must be sent again and more, or holding the button down all the time would win */
  if (s.queue > QUEUE) { s.queue = 0; s.got = Math.max(0, s.got - QUEUE * 1.5); s.rate /= 2; s.frozen = 1; s.lost++; burst = true; }
  s.log.push([s.rate, s.queue]);
  return burst;
}
/* TCP's rule: a little more all the time, and half after a loss */
function robot(caps) { const s = sender(); for (const cap of caps.slice(0, LONG / STEP)) tick(s, cap, true, 9); return s; }

function draw(reveal) {
  const W = 1160, H = 430, base = 300, X = (i) => (i / (LONG / STEP)) * (W - 90), Y = (v) => base - (v / TOP) * 280;
  c.clearRect(0, 0, W, H);
  const line = (pts, col, w, dash = []) => { c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash); c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); c.setLineDash([]); };
  line([[0, base], [W - 90, base]], ink["--line"], 2);
  const log = g?.me.log || [], thin = (f) => log.filter((_, i) => i % 4 === 0).map((v, i) => [X(i * 4), f(v)]);
  if (reveal) line(g.caps.slice(0, log.length).map((v, i) => [X(i), Y(v)]), ink["--mint"], 4, [10, 7]);
  if (log.length) {
    line(thin((v) => Y(v[0])), ink["--pink"], 5);
    /* Queue history along the bottom */
    c.fillStyle = ink["--bad"];
    log.forEach((v, i) => { if (i % 4 === 0) { const h = (v[1] / QUEUE) * 100; c.fillRect(X(i), H - 8 - h, X(4) + 1, h); } });
  }
  c.fillStyle = ink["--soft"]; c.font = "500 20px 'Instrument Sans', sans-serif";
  c.fillText("Queue", 6, H - 88);
  /* Queue now, as a tank on the right */
  const q = g?.me.queue || 0;
  c.strokeStyle = q > QUEUE * .7 ? ink["--bad"] : ink["--soft"]; c.lineWidth = 4; c.strokeRect(W - 64, 24, 52, H - 48);
  c.fillStyle = ink["--bad"]; const h = (q / QUEUE) * (H - 56); c.fillRect(W - 60, H - 28 - h, 44, h);
}
function frame(t) {
  if (!g) return;
  g.debt = Math.min(.1, g.debt + (t - (g.last || t)) / 1000); g.last = t;
  while (g.debt >= STEP && g.i < LONG / STEP) {
    g.debt -= STEP;
    const cap = g.caps[g.i++];
    if (tick(g.me, cap, holding)) say($("#say"), "Overflow! Lost packets must be sent again, and your speed is cut in half.", true);
    else if (g.me.frozen <= 0) {
      const q = g.me.queue / QUEUE;
      if (g.i % 20 === 0) say($("#say"), q > .65 ? "The queue is filling. Ease off!" : q > .03 ? "The link is full, and a little is waiting. Perfect." : "No queue. Is there room for more?", q > .65);
    }
  }
  $("#left").textContent = Math.ceil(LONG - g.i * STEP); $("#got").textContent = Math.round(g.me.got / 8) + " MB"; $("#lost").textContent = g.me.lost;
  draw();
  if (g.i >= LONG / STEP) return over();
  raf = requestAnimationFrame(frame);
}
function over() {
  const all = g.caps.slice(0, LONG / STEP).reduce((a, b) => a + b * STEP, 0), share = (s) => Math.round((100 * s.got) / all), mine = share(g.me), tcp = share(robot(g.caps));
  const b = best("pipe", mine);
  hold(false); ended = performance.now();
  draw(true);
  say($("#say"), `The dashed line is what the link could really take. You used ${mine}% of it, and TCP’s simple rule would have used ${tcp}%.`);
  $("#push").textContent = "Play again"; g.done = true;
  $("#left").textContent = 0;
  if (mine > tcp) celebrate($("#got"));
  $("#got").textContent = `${mine}%`;
  if (b.record) $("#say").textContent += " That’s your best so far."; else $("#say").textContent += ` Your best is ${b.best}%.`;
}
function start() {
  g = { me: sender(), caps: weather(Math.floor(Math.random() * 1e9)), i: 0, debt: 0, last: 0, done: false };
  holding = false;
  $("#push").disabled = false; $("#push").textContent = "Hold to speed up"; $("#push").focus({ preventScroll: true });
  $("#board").scrollIntoView({ block: "center", behavior: calm.matches ? "auto" : "smooth" });
  cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
}
function hold(on) { holding = on; $("#push").classList.toggle("on", on); }
let ended = 0;
const press = (on, e) => {
  if (!g) return;
  if (g.done) { if (on && !e?.repeat && performance.now() - ended > 700) start(); return; }
  hold(on);
};
$("#push").addEventListener("pointerdown", (e) => { e.preventDefault(); $("#push").setPointerCapture(e.pointerId); press(true, e); });
for (const t of ["pointerup", "pointercancel"]) $("#push").addEventListener(t, () => { if (g && !g.done) hold(false); });
$("#push").addEventListener("contextmenu", (e) => e.preventDefault());
addEventListener("keydown", (e) => { if (e.key === " " && g && (document.activeElement === $("#push") || document.activeElement === document.body)) { e.preventDefault(); if (!e.repeat) press(true, e); } });
addEventListener("keyup", (e) => { if (e.key === " " && g && !g.done) { e.preventDefault(); hold(false); } });
addEventListener("blur", () => { if (g && !g.done) hold(false); });
draw();
cover($("#cover"), "One button", "Hold the button, or the space bar, to speed up. Let go to slow down. Go too slowly and you waste the link. Go too fast and the router’s queue on the right overflows. The limit keeps changing.", [["Start", start]]);
