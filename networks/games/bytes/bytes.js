const FULL = 7, PER_LEVEL = 6;
const HINT = ["Click bits to turn them on. They add up.", "Bigger numbers now. Start from the left.", "New: a mask. /3 means the first three bits are 1 and the rest are 0.", "Masks from real addresses: /26 fills three whole bytes, then 2 more bits. You make the last byte.", "Everything mixed, and faster."];
let g = null, raf = 0, uid = 0;

/* A row: what to show, and the byte it stands for */
function make(level) {
  const mask = (n) => (256 - 2 ** (8 - n)) & 255;
  const kind = level < 2 ? 0 : level === 2 ? Math.random() < .5 : level === 3 ? 2 * (Math.random() < .6) : Math.floor(Math.random() * 3);
  let n, text, small = "";
  if (+kind === 1) { n = 1 + Math.floor(Math.random() * 7); text = "/" + n; small = "as a mask"; n = mask(n); }
  else if (+kind === 2) { const p = 25 + Math.floor(Math.random() * 6); text = "/" + p; small = "last byte"; n = mask(p - 24); }
  else {
    const on = level === 0 ? 1 + Math.floor(Math.random() * 2) : 2 + Math.floor(Math.random() * Math.min(5, 1 + level));
    n = shuffle([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, on).reduce((a, b) => a + 2 ** b, 0);
    text = String(n);
  }
  return { id: ++uid, n, text, small, bits: 0, kind: +kind };
}
const hud = () => { $("#score").textContent = g?.score ?? 0; $("#done").textContent = g?.done ?? 0; $("#level").textContent = (g?.level ?? 0) + 1; };
function add() {
  let row;
  do row = make(g.level); while (g.rows.some((r) => r.text === row.text));
  g.rows.push(row); g.wait = 0;
  const el = document.createElement("div");
  el.className = "line new"; el.dataset.id = row.id;
  el.innerHTML = `<b>${row.text}<small>${row.small}</small></b>${Array.from({ length: 8 }, (_, i) => `<button type="button" data-b="${7 - i}" aria-pressed="false" aria-label="${2 ** (7 - i)}">0</button>`).join("")}<em></em>`;
  row.el = el; $("#rows").append(el); paint(row);
  if (g.rows.length > FULL) over();
}
function paint(row) {
  for (const b of $$("button", row.el)) { const on = !!(row.bits & (1 << b.dataset.b)); b.setAttribute("aria-pressed", on); b.textContent = +on; }
  $("em", row.el).textContent = $("#sum").checked ? row.bits : "";
}
function clear(row) {
  const el = row.el;
  g.rows = g.rows.filter((r) => r !== row);
  g.done++; g.score += 10 + 2 * g.level + (row.kind ? 5 : 0);
  if (row.kind) say($("#say"), `${row.text} is ${row.n}.`);
  for (const b of $$("button", el)) b.disabled = true;
  el.classList.add("gone");
  setTimeout(() => { el.remove(); if (g && !g.rows.length) add(); }, calm.matches ? 120 : 380);
  if (g.done % PER_LEVEL === 0) { g.level++; say($("#say"), HINT[Math.min(g.level, HINT.length - 1)]); }
  hud();
}
$("#rows").onclick = (e) => {
  const b = e.target.closest("button"), row = g?.rows.find((r) => r.id === +e.target.closest(".line")?.dataset.id);
  if (!b || !row || g.paused) return;
  row.bits ^= 1 << b.dataset.b;
  paint(row);
  if (row.bits === row.n) clear(row);
};
function over() {
  cancelAnimationFrame(raf);
  const b = best("bytes", g.score);
  $("#pause").disabled = true;
  cover($("#cover"), b.record && g.score ? "New best!" : "The stack is full", `${g.score} points and ${g.done} bytes cleared. ${b.record ? "" : `Your best is ${b.best}.`}`, [["Play again", start]]);
  g = null;
}
function frame(t) {
  raf = requestAnimationFrame(frame);
  if (!g) return;
  const dt = Math.min(100, t - (g.last || t)) / 1000; g.last = t;
  if (g.paused || $("#slow").checked) return;
  g.wait += dt;
  /* Seconds between rows: 9 at first, down to 3.5 */
  if (g.wait > Math.max(3.5, 9 - g.level * .9)) add();
}
function start() {
  $("#rows").replaceChildren();
  g = { rows: [], score: 0, done: 0, level: 0, wait: 0, paused: false, last: 0 };
  hud(); say($("#say"), HINT[0]); add(); add();
  $("#pause").disabled = false; $("#pause").textContent = "Pause";
  $("#board").scrollIntoView({ block: "center", behavior: calm.matches ? "auto" : "smooth" });
  cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
}
function pause(on) {
  if (!g || g.paused === on) return;
  g.paused = on; $("#pause").textContent = on ? "Go on" : "Pause";
  if (on) cover($("#cover"), "Paused", "No peeking at the rows.", [["Go on", () => pause(false)]]); else $("#cover").hidden = true;
}
$("#pause").onclick = () => pause(!g.paused);
$("#sum").onchange = () => { for (const r of g?.rows || []) paint(r); };
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(true); });
hud();
cover($("#cover"), "Eight bits, one number", "Each bit is worth the number above it. Turn on the ones that add up to the number on the left. A new row arrives every few seconds, and eight rows is one too many.", [["Start", start]]);
