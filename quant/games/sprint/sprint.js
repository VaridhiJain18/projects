/* Sum sprint. Everyone works through the same list of sums, made from the same seed, so only the seed is sent.
   Players send each answer to the host, whose browser checks it and keeps the score. */
const LEVELS = {
  warm: ["Warm-up: plus and minus", [
    (r) => { const a = r(3, 49), b = r(3, 49); return [`${a} + ${b}`, a + b]; },
    (r) => { const a = r(3, 49), b = r(3, 49); return [`${a + b} − ${b}`, a]; },
  ]],
  normal: ["Classic: all four", [
    (r) => { const a = r(2, 99), b = r(2, 99); return [`${a} + ${b}`, a + b]; },
    (r) => { const a = r(2, 99), b = r(2, 99); return [`${a + b} − ${b}`, a]; },
    (r) => { const a = r(2, 12), b = r(3, 99); return [`${a} × ${b}`, a * b]; },
    (r) => { const a = r(2, 12), b = r(3, 99); return [`${a * b} ÷ ${a}`, b]; },
  ]],
  trader: ["Trading desk: percentages, decimals, squares", [
    (r) => { const a = r(12, 49), b = r(11, 29); return [`${a} × ${b}`, a * b]; },
    (r) => { const p = 5 * r(1, 19), n = 20 * r(2, 30); return [`${p}% of ${n}`, (p * n) / 100]; },
    (r) => { const a = r(111, 999), b = r(111, 999), [x, y] = a > b ? [a, b] : [b, a]; return [`${x} − ${y}`, x - y]; },
    (r) => { const n = r(13, 35); return [`${n}²`, n * n]; },
    (r) => { const a = r(11, 99) / 10, b = r(3, 12); return [`${a} × ${b}`, Math.round(a * b * 10) / 10]; },
    (r) => { const [t, d] = [[1, 4], [3, 4], [1, 8], [3, 8], [5, 8], [2, 5], [4, 5], [1, 20], [3, 20]][r(0, 8)]; return [`${t}/${d} as a decimal`, t / d]; },
    (r) => { const bid = r(200, 900) / 10, w = 2 * r(1, 12) / 10; return [`Halfway from ${bid.toFixed(1)} to ${(bid + w).toFixed(1)}`, Math.round((bid + w / 2) * 10) / 10]; },
  ]],
};
const PACE = { none: null, steady: ["Steady Sam", 4.5], quick: ["Quick Quinn", 2.8], wild: ["Lightning Lu", 1.6] };
/* A list of sums that never ends, the same for everyone with the same seed */
function sums(level, seed) {
  const rnd = seeded(seed), r = (a, b) => a + Math.floor(rnd() * (b - a + 1)), list = [];
  return (k) => { while (list.length <= k) { let s; do s = LEVELS[level][1][r(0, LEVELS[level][1].length - 1)](r); while (s[0] === list.at(-1)?.[0]); list.push(s); } return list[k]; };
}
const READY = 3; /* seconds to get ready */

/* ---------- The host's side ---------- */
const host = {
  game: null,
  start() {
    const level = $("#level").value, seed = Math.floor(Math.random() * 1e9), secs = +$("#secs").value, rival = PACE[$("#rival").value];
    const g = this.game = { level, seed, secs, sum: sums(level, seed), began: performance.now() + READY * 1000, at: {}, score: {}, names: {}, rival, timers: [] };
    Table.tell({ t: "go", level, seed, secs, ready: READY, left: secs });
    g.timers.push(setTimeout(() => this.end(), (READY + secs) * 1000 + 500));
    if (rival) {
      const step = () => { g.timers.push(setTimeout(() => { if (this.game !== g || performance.now() - g.began > secs * 1000) return; g.score.b0 = (g.score.b0 || 0) + 1; this.live(); step(); }, rival[1] * 1000 * (.6 + Math.random() * .8))); };
      g.timers.push(setTimeout(step, READY * 1000));
    }
    this.live();
  },
  joined(id) { const g = this.game, gone = g && (performance.now() - g.began) / 1000; if (g && g.secs - gone > 5) { Table.tell({ t: "go", level: g.level, seed: g.seed, secs: g.secs, ready: Math.max(0, -gone), left: Math.min(g.secs, g.secs - gone) }, id); this.live(); } },
  hear(id, m) {
    const g = this.game;
    if (!g || performance.now() < g.began - 300) return;
    const at = g.at[id] || 0;
    if (m.k !== at) return;
    if (m.t === "a" && Math.abs(m.v - g.sum(at)[1]) < 1e-9) { g.at[id] = at + 1; g.score[id] = (g.score[id] || 0) + 1; this.live(); }
    if (m.t === "skip") { g.at[id] = at + 1; g.score[id] = (g.score[id] || 0) - 1; this.live(); }
  },
  live() {
    const g = this.game;
    if (g.waiting) return;
    g.waiting = true;
    g.timers.push(setTimeout(() => { g.waiting = false; if (this.game === g) Table.tell({ t: "live", board: this.board() }); }, 150));
  },
  board() {
    const g = this.game, all = [...Table.people(), ...(g.rival ? [{ id: "b0", name: g.rival[0] }] : [])];
    for (const p of all) g.names[p.id] = p.name;
    return Object.keys(g.names).map((id) => ({ id, name: g.names[id], total: g.score[id] || 0 })).sort((a, b) => b.total - a.total);
  },
  end() { if (!this.game) return; const rows = this.board(); this.stop(); Table.tell({ t: "end", board: rows }); },
  stop() { for (const t of this.game?.timers || []) clearTimeout(t); this.game = null; },
};

/* ---------- What each player sees ---------- */
const view = {
  sum: null, k: 0, log: [], halt() { },
  hear(m) {
    if (m.t === "go" && LEVELS[m.level]) this.go(m);
    else if (m.t === "live" && Array.isArray(m.board) && this.sum) { $("#score").textContent = num(+m.board.find((r) => r?.id === Table.me())?.total || 0); if (m.board.length > 1) scoreboard($("#live"), m.board, { gains: false }); else $("#live").replaceChildren(); }
    else if (m.t === "end" && Array.isArray(m.board)) this.finish(m);
  },
  go(m) {
    this.halt(); clearInterval(this.count);
    this.sum = sums(m.level, +m.seed); this.k = 0; this.log = []; this.on = false;
    Table.show("round"); $("#score").textContent = 0; $("#left").textContent = +m.secs; $("#live").replaceChildren();
    const input = $("#input"); input.value = ""; input.disabled = $("#pass").disabled = true;
    let s = Math.ceil(+m.ready);
    const begin = () => { this.on = true; input.disabled = $("#pass").disabled = false; input.focus({ preventScroll: true }); this.ask(); this.halt = countdown($("#clock"), +m.secs, { left: +m.left, tick: (x) => { $("#left").textContent = Math.ceil(x); if (!x) { this.on = false; input.disabled = $("#pass").disabled = true; } } }); };
    Table.focusOn($("#play"));
    if (!s) return begin();
    $("#sum").textContent = s;
    this.count = setInterval(() => { if (--s > 0) $("#sum").textContent = s; else { clearInterval(this.count); begin(); } }, 1000);
  },
  ask() { $("#sum").textContent = this.sum(this.k)[0]; $("#input").value = ""; this.asked = performance.now(); },
  type() {
    if (!this.on) return;
    const text = $("#input").value.trim().replace(",", "."), v = text === "" ? NaN : +text, [q, a] = this.sum(this.k);
    if (Math.abs(v - a) > 1e-9 || !Number.isFinite(v)) return;
    this.log.push({ q, a, s: (performance.now() - this.asked) / 1000 });
    Table.send({ t: "a", k: this.k++, v });
    $("#card").classList.remove("hit"); void $("#card").offsetWidth; $("#card").classList.add("hit");
    this.ask();
  },
  pass() { if (!this.on) return; const [q, a] = this.sum(this.k); this.log.push({ q, a, s: Infinity }); Table.send({ t: "skip", k: this.k++ }); this.ask(); $("#input").focus({ preventScroll: true }); },
  stop() { this.halt(); clearInterval(this.count); this.sum = null; this.on = false; },
  finish(m) {
    const done = this.log.filter((l) => Number.isFinite(l.s)), avg = done.reduce((a, l) => a + l.s, 0) / done.length, mine = m.board.find((r) => r?.id === Table.me());
    this.stop();
    finale(m.board, { text: mine ? `You scored ${num(+mine.total)}.${done.length ? ` Each answer took about ${num(avg, 1)} seconds.` : ""}` : "", key: this.key });
    const slow = [...this.log].sort((a, b) => b.s - a.s).slice(0, 4);
    $("#slowBox").hidden = !slow.length;
    $("#slow").replaceChildren(...slow.map((l) => { const li = document.createElement("li"), b = document.createElement("b"); b.textContent = `${l.q}${/as a|Half/.test(l.q) ? ":" : " ="} ${num(l.a, 3)}`; li.append(b, Number.isFinite(l.s) ? `${num(l.s, 1)} s` : "skipped"); return li; }));
  },
};

/* ---------- Controls ---------- */
$("#input").oninput = () => view.type();
$("#form").onsubmit = (e) => { e.preventDefault(); view.type(); };
$("#pass").onclick = () => view.pass();
$("#quit").onclick = () => Table.quit(() => host.end());
$("#level").innerHTML = Object.entries(LEVELS).map(([k, [t]]) => `<option value="${k}"${k === "normal" ? " selected" : ""}>${t}</option>`).join("");
const bestSay = () => {
  view.key = `sprint-${$("#level").value}-${$("#secs").value}`;
  const b = store.get("best-" + view.key, 0);
  $("#bestSay").textContent = b && Table.who === "solo" ? `Your best with these settings: ${num(b)}` : "";
};
for (const id of ["level", "secs"]) $("#" + id).onchange = bestSay;
Table.mount({
  game: "sprint", max: 12, screens: ["setup", "round", "end"],
  start() { bestSay(); host.start(); },
  hear: (m) => view.hear(m), host: (id, m) => host.hear(id, m),
  joined: (id) => host.joined(id),
  stop() { host.stop(); view.stop(); },
});
bestSay();
