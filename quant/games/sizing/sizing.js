/* Size your bet. Everyone sees the same bet and the same luck. The only choice is how much to risk.
   The host's browser deals the bets and keeps the purses. */
const START = 1000, LOAN = 100;

/* ---------- The bets ---------- */
const roll = () => 1 + Math.floor(Math.random() * 6);
const choose = (n, k) => { let c = 1; for (let i = 0; i < k; i++) c = (c * (n - i)) / (i + 1); return c; };
/* Each gives the words, the true chance of winning, how to see it, and a way to play it out: [won, what happened] */
const GAMES = [
  () => { const k = 5 + Math.floor(Math.random() * 6), ways = Array.from({ length: 36 }, (_, i) => Math.floor(i / 6) + (i % 6) + 2).filter((s) => s >= k).length; return { text: `Roll two dice. You win if they add up to ${k} or more.`, p: ways / 36, how: `${ways} of the 36 rolls win`, play: () => { const a = roll(), b = roll(); return [a + b >= k, `The dice showed ${a} and ${b}, so ${a + b}.`]; } }; },
  () => { const p = 5 * (3 + Math.floor(Math.random() * 14)); return { text: `Spin a wheel. ${p}% of it is green, and you win on green.`, p: p / 100, how: "as the wheel says", play: () => { const won = Math.random() * 100 < p; return [won, won ? "It stopped on green." : "It stopped on grey."]; } }; },
  () => { const n = 3 + Math.floor(Math.random() * 3), k = 2 + Math.floor(Math.random() * (n - 2)); let w = 0; for (let i = k; i <= n; i++) w += choose(n, i); return { text: `Flip ${n} coins. You win with ${k} or more heads.`, p: w / 2 ** n, how: `${w} of the ${2 ** n} results win`, play: () => { const h = Array.from({ length: n }, () => Math.random() < .5).filter(Boolean).length; return [h >= k, `There ${h === 1 ? "was 1 head" : `were ${h} heads`}.`]; } }; },
  () => { const m = 2 + Math.floor(Math.random() * 4); return { text: `Roll a die ${m} times. You win if you see at least one six.`, p: 1 - (5 / 6) ** m, how: `1 − (5/6) to the power ${m}`, play: () => { const r = Array.from({ length: m }, roll); return [r.includes(6), `The rolls were ${r.join(", ")}.`]; } }; },
  () => { const [what, n, test] = [["a heart", 13, (s) => s === "♥"], ["red", 26, (s) => "♥♦".includes(s)], ["a picture card: jack, queen or king", 12, (s, r) => "JQK".includes(r)], ["anything but a spade", 39, (s) => s !== "♠"], ["an ace or a picture card", 16, (s, r) => "AJQK".includes(r)]][Math.floor(Math.random() * 5)]; return { text: `Draw one card from a full deck. You win if it’s ${what}.`, p: n / 52, how: `${n} of the 52 cards win`, play: () => { const s = pickOne([..."♥♦♠♣"]), r = pickOne(["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"]); return [test(s, r), `The card was ${r}${s}.`]; } }; },
];
function makeBet() {
  let g;
  do g = pickOne(GAMES)(); while (g.p < .12 || g.p > .86);
  /* About one bet in four is a bad one */
  const edge = Math.random() < .25 ? -.05 - Math.random() * .25 : .06 + Math.random() * .4;
  g.b = Math.max(.1, Math.round(((1 + edge) / g.p - 1) * 10) / 10);
  g.edge = g.p * (g.b + 1) - 1;
  g.best = Math.max(0, g.edge / g.b);
  return g;
}
const STYLES = [
  { id: "b0", name: "The formula", pick: (g) => g.best },
  { id: "b1", name: "Bold Bo", pick: (g) => (g.b >= 1 ? .5 : .6) },
  { id: "b2", name: "Careful Cam", pick: () => .05 },
];

/* ---------- The host's side ---------- */
const host = {
  game: null,
  players() { return [...Table.people(), ...STYLES]; },
  start() { this.game = { n: +$("#rounds").value, secs: +$("#secs").value, i: -1, bank: {}, names: {}, broke: {}, open: false }; this.next(); },
  next() {
    const g = this.game;
    if (!g || g.open) return;
    clearTimeout(g.timer);
    if (++g.i >= g.n) return this.end();
    g.bet = makeBet(); g.got = new Map(); g.open = true;
    for (const p of this.players()) g.bank[p.id] ??= START;
    g.asked = Table.people().map((p) => p.id);
    Table.tell({ t: "bet", i: g.i, n: g.n, secs: g.secs, text: g.bet.text, b: g.bet.b, banks: g.bank });
    if (g.secs) g.timer = setTimeout(() => this.close(), g.secs * 1000 + 400);
    this.count();
  },
  hear(id, m) {
    const g = this.game;
    if (!g?.open || m.t !== "size" || !Number.isInteger(m.f) || m.f < 0 || m.f > 100 || !g.asked.includes(id) || g.got.has(id)) return;
    g.got.set(id, m.f / 100); this.count();
  },
  count() {
    const g = this.game;
    if (!g?.open) return;
    const left = Table.people().filter((p) => g.asked.includes(p.id) && !g.got.has(p.id));
    Table.tell({ t: "count", names: left.map((p) => p.name) });
    if (!left.length) this.close();
  },
  close() {
    const g = this.game;
    if (!g?.open) return;
    g.open = false; clearTimeout(g.timer);
    const [won, what] = g.bet.play(), gain = {}, size = {};
    for (const p of this.players()) {
      if (!(p.id in g.bank)) continue;
      const f = size[p.id] = p.pick ? p.pick(g.bet) : g.got.get(p.id) || 0, stake = Math.round(g.bank[p.id] * f);
      gain[p.id] = won ? Math.round(stake * g.bet.b) : -stake; g.bank[p.id] += gain[p.id];
      if (g.bank[p.id] < 10) { g.bank[p.id] = LOAN; g.broke[p.id] = (g.broke[p.id] || 0) + 1; gain[p.id] = NaN; }
    }
    const wait = Table.room ? 12 : 0, { p, b, edge, best: f, how } = g.bet;
    Table.tell({ t: "r", won, what, p, b, edge, best: f, how, size, last: g.i === g.n - 1, wait, board: this.board(gain) });
    if (wait) g.timer = setTimeout(() => { if (this.game === g) this.next(); }, wait * 1000);
  },
  board(gain = {}) {
    const g = this.game;
    for (const p of this.players()) g.names[p.id] = p.name;
    /* null means the purse ran out and was refilled */
    return Object.keys(g.names).filter((id) => id in g.bank).map((id) => ({ id, name: g.names[id], total: g.bank[id], gain: id in gain && Number.isNaN(gain[id]) ? null : gain[id] || 0 })).sort((a, b) => b.total - a.total);
  },
  end() { const rows = this.board(), broke = this.game.broke; this.stop(); Table.tell({ t: "end", board: rows, broke }); },
  stop() { if (this.game) { clearTimeout(this.game.timer); this.game = null; } },
};

/* ---------- What each player sees ---------- */
const view = {
  q: null, bank: START, log: [], past: [], halt() { },
  hear(m) {
    if (m.t === "bet") this.open(m);
    else if (m.t === "end" && Array.isArray(m.board)) this.finish(m);
    else if (!this.q) return;
    else if (m.t === "count" && Array.isArray(m.names)) { const wait = this.sent && !this.q.done && m.names.length; $("#waiting").textContent = wait ? `Waiting for ${m.names.slice(0, 12).map((n) => String(n).slice(0, 16)).join(", ")}.` : ""; $("#skip").hidden = !(wait && Table.boss() && Table.room); }
    else if (m.t === "r" && Array.isArray(m.board)) this.settle(m);
  },
  open(m) {
    this.halt();
    this.q = { ...m, b: +m.b }; this.sent = false;
    if (m.i === 0) { this.log = []; this.past = []; }
    this.bank = +m.banks?.[Table.me()] || START;
    if (!this.past.length) this.past.push({ ...m.banks });
    Table.show("round"); $("#desk").hidden = false; $("#settled").hidden = true;
    $("#at").textContent = `${+m.i + 1} of ${+m.n}`; $("#score").textContent = num(this.bank);
    $("#qText").textContent = m.text;
    $("#pays").textContent = `Win, and you gain ${num(this.q.b, 1)} for every 1 you bet. Lose, and your bet is gone.`;
    $("#size").value = 0; $("#size").disabled = $("#go").disabled = false;
    for (const b of $$("[data-f]")) b.disabled = false;
    this.show(); $("#waiting").textContent = ""; $("#skip").hidden = true;
    $("#qText").focus({ preventScroll: true });
    if (m.i === 0) Table.focusOn($("#play"));
    $("#clock").hidden = !m.secs;
    if (m.secs) this.halt = countdown($("#clock"), +m.secs);
    this.draw();
  },
  show() {
    const f = +$("#size").value, stake = Math.round((this.bank * f) / 100);
    $("#sizeSay").textContent = f + "%"; $("#size").setAttribute("aria-valuetext", `${f}%`);
    $("#ifWin").textContent = num(this.bank + Math.round(stake * this.q.b)); $("#ifLose").textContent = num(this.bank - stake);
    $("#go").textContent = f ? `Bet ${num(stake)}` : "Skip this one";
  },
  go() { if (this.sent || !this.q || this.q.done) return; this.sent = true; $("#size").disabled = $("#go").disabled = true; for (const b of $$("[data-f]")) b.disabled = true; Table.send({ t: "size", f: +$("#size").value }); },
  settle(m) {
    this.halt(); this.q.done = true; $("#waiting").textContent = ""; $("#skip").hidden = true;
    const me = Table.me(), mine = m.board.find((r) => r?.id === me), f = +m.size?.[me] || 0, ideal = +m.best;
    this.log.push({ f, best: ideal });
    this.past.push(Object.fromEntries(m.board.map((r) => [r.id, +r.total])));
    $("#desk").hidden = true; $("#settled").hidden = false;
    $("#result").textContent = m.won ? "Win" : "Lose"; $("#result").className = m.won ? "up" : "down";
    $("#what").textContent = m.what;
    const gain = mine?.gain;
    say($("#verdict"), gain === null ? `You went broke. A friend lends you ${LOAN} to carry on.` : !f ? "You sat this one out." : `You bet ${Math.round(f * 100)}% of your purse. ${signed(+gain)}.`, gain === null || gain < 0);
    const edge = +m.edge;
    $("#maths").textContent = `The chance of winning was ${num(m.p * 100, 1)}% (${m.how}). On average, each 1 you bet ${edge >= 0 ? "gains" : "loses"} ${num(Math.abs(edge), 2)}. ${ideal > 0 ? `The formula bets that edge divided by the payout: ${num(edge, 2)} ÷ ${num(+m.b, 1)} = ${Math.round(ideal * 100)}% of the purse.` : "With the odds against you, the right size is nothing."}`;
    this.bank = +mine?.total || 0; $("#score").textContent = num(this.bank);
    scoreboard($("#live"), m.board, { note: () => "broke, starts again at " + LOAN });
    $("#next").hidden = !Table.boss(); $("#next").textContent = m.last ? "See the final table" : "Next bet";
    if (Table.boss()) $("#next").focus({ preventScroll: true });
    if (gain > 0) celebrate($("#result"));
    $("#clock").hidden = !m.wait;
    if (m.wait) this.halt = countdown($("#clock"), +m.wait, { tick: (s) => { $("#auto").textContent = `${m.last ? "Final table" : "Next bet"} in ${Math.ceil(s)}`; } }); else $("#auto").textContent = "";
    this.draw();
  },
  finish(m) {
    this.halt(); this.q = null;
    const mine = m.board.find((r) => r?.id === Table.me()), good = this.log.filter((l) => l.best > 0), off = good.length ? good.reduce((a, l) => a + l.f - l.best, 0) / good.length : 0, bad = this.log.filter((l) => !l.best && l.f > 0).length, broke = m.broke?.[Table.me()] || 0;
    const parts = [];
    if (good.length) parts.push(Math.abs(off) < .05 ? "On good bets, your sizes were close to the formula’s." : off > 0 ? `On good bets, you risked ${Math.round(off * 100)} points more of your purse than the formula did.` : `On good bets, you risked ${Math.round(-off * 100)} points less of your purse than the formula did.`);
    if (bad) parts.push(`You took ${bad} ${bad === 1 ? "bet" : "bets"} with the odds against you.`);
    if (broke) parts.push(`You went broke ${broke === 1 ? "once" : `${broke} times`}.`);
    finale(m.board, { text: mine ? `You turned ${num(START)} into ${num(+mine.total)}. ${parts.join(" ")}` : "", key: +mine?.total > START ? this.key : "" });
  },
  /* Every purse so far. Equal steps up are equal multiples, so doubling looks the same from 100 or 1,000. */
  draw() {
    const cv = $("#chart"), w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !this.past.length) return;
    const d = Math.min(devicePixelRatio || 1, 2), c = cv.getContext("2d"), css = getComputedStyle(cv), tint = (n) => css.getPropertyValue(n).trim();
    cv.width = Math.round(w * d); cv.height = Math.round(h * d); c.setTransform(d, 0, 0, d, 0, 0);
    const all = this.past.flatMap((r) => Object.values(r)).map((v) => Math.log(Math.max(1, v))), lo = Math.min(...all, Math.log(700)) - .15, hi = Math.max(...all, Math.log(1500)) + .15;
    const right = w - 92, x = (i) => 10 + (i / Math.max(1, +this.q?.n || this.past.length - 1)) * (right - 20), y = (v) => h - 14 - ((Math.log(Math.max(1, v)) - lo) / (hi - lo)) * (h - 28);
    c.font = `600 13px ${tint("--body")}`; c.textBaseline = "middle";
    for (const v of [10, 100, 300, 1000, 3000, 10000, 100000, 1e6]) if (Math.log(v) > lo && Math.log(v) < hi) { c.strokeStyle = tint("--line"); c.lineWidth = 1; c.beginPath(); c.moveTo(0, y(v)); c.lineTo(right, y(v)); c.stroke(); c.fillStyle = tint("--soft"); c.fillText(num(v), right + 8, y(v)); }
    const me = Table.me(), ids = [...new Set(this.past.flatMap(Object.keys))].sort((a, b) => (a === me) - (b === me) || (a === "b0") - (b === "b0"));
    for (const id of ids) {
      c.strokeStyle = tint(id === me ? "--pink" : id === "b0" ? "--mint" : "--soft"); c.globalAlpha = id === me || id === "b0" ? 1 : .4; c.lineWidth = id === me ? 4 : 2.5; c.lineJoin = "round"; c.beginPath();
      let on = false;
      this.past.forEach((r, i) => { if (!(id in r)) return; c[on ? "lineTo" : "moveTo"](x(i), y(r[id])); on = true; }); c.stroke();
      const last = this.past.length - 1; if (id in this.past[last]) { c.fillStyle = c.strokeStyle; c.beginPath(); c.arc(x(last), y(this.past[last][id]), id === me ? 6 : 4, 0, 7); c.fill(); }
    }
    c.globalAlpha = 1;
  },
};

/* ---------- Controls ---------- */
$("#size").oninput = () => view.show();
for (const b of $$("[data-f]")) b.onclick = () => { $("#size").value = b.dataset.f; view.show(); };
$("#go").onclick = () => view.go();
$("#skip").onclick = () => host.close();
$("#next").onclick = () => host.next();
$("#quit").onclick = () => Table.quit(() => host.end());
addEventListener("resize", () => view.draw());
const bestSay = () => {
  view.key = `sizing-${$("#rounds").value}`;
  const b = store.get("best-" + view.key, 0);
  $("#bestSay").textContent = b && Table.who === "solo" ? `Your best with this many bets: ${num(b)}` : "";
};
$("#rounds").onchange = bestSay;
Table.mount({
  game: "sizing", max: 12, screens: ["setup", "round", "end"],
  start() { bestSay(); host.start(); },
  hear: (m) => view.hear(m), host: (id, m) => host.hear(id, m),
  left: () => host.count(),
  stop() { host.stop(); view.halt(); view.q = null; },
});
bestSay();
