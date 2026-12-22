/* The pit: a live market on the answer to a question. The host's browser keeps the order book and runs the
   computer traders. Messages from the host:
     q      a new round, with your own card if it is a card round (only to you)
     hint   one more clue: on card rounds, the next middle card as it turns over
     trade  a trade, for all   book   prices, and your own position and orders
     r      the answer and the scores                         end    the final table
   Messages to the host: order { side, price, qty, rest } and cancel { side }. */
const LIMIT = 10; /* most contracts anyone can be up or down */

/* ---------- The host's side ---------- */
const host = {
  game: null, used: new Set(),
  traders() { return [...Table.people(), ...this.game.bots]; },
  start() {
    const bots = BOTS.slice(0, +$("#bots").value).map((name, i) => ({ id: "b" + i, name }));
    this.game = { kind: $("#kind").value, n: +$("#rounds").value, secs: +$("#secs").value, bots, i: -1, totals: {}, names: {}, timers: [], open: false };
    this.next();
  },
  later(fn, ms) { const g = this.game; g.timers.push(setTimeout(() => { if (this.game === g) fn(); }, ms)); },
  quiet() { for (const t of this.game.timers) clearTimeout(t); this.game.timers = []; this.game.pushing = false; },
  next() {
    const g = this.game;
    if (!g || g.open) return;
    this.quiet();
    if (++g.i >= g.n) return this.end();
    const all = this.traders(), q = g.q = makeQuestion(g.kind, Math.random, all.length, this.used), crowd = bell();
    g.book = new Book(LIMIT); g.open = true; g.began = performance.now(); g.clues = 0; g.last = null;
    g.cards = {}; g.seats = all;
    if (q.own) all.forEach((p, k) => { g.cards[p.id] = q.own[k]; });
    for (const b of g.bots) Object.assign(b, { crowd, err: bell(), card: g.cards[b.id] });
    for (const p of Table.people()) this.greet(p.id);
    /* On card rounds, only the card that turns over is sent, never one that is still face down */
    q.hints.forEach((_, k) => this.later(() => { g.clues++; Table.tell({ t: "hint", text: q.hints[k], ...(q.faces ? { face: q.faces[q.own.length + k] } : {}) }); }, (g.secs * 1000 * (k + 1)) / (q.hints.length + 1)));
    for (const b of g.bots) {
      const think = () => { this.bot(b); this.later(think, 800 + Math.random() * 2000); };
      this.later(think, 900 + Math.random() * 2600);
    }
    this.later(() => this.close(), g.secs * 1000);
    this.push();
  },
  /* Tell one player about the round, perhaps after it has begun */
  greet(id) {
    const g = this.game, q = g.q;
    Table.tell({ t: "q", i: g.i, n: g.n, secs: g.secs, left: g.secs - (performance.now() - g.began) / 1000, limit: LIMIT, last: g.last, card: g.cards[id] || 0, hints: q.hints.slice(0, g.clues), ...publicPart(q), ...cardsFor(q, g.seats, g.seats.findIndex((p) => p.id === id), g.clues) }, id);
  },
  joined(id) { if (this.game?.open) { this.greet(id); this.push(); } },
  left(id) { if (this.game && this.traders().length < 2) return this.end(); if (this.game?.open) { this.game.book.cancel(id); this.push(); } },
  hear(id, m) {
    const g = this.game;
    if (!g?.open || (m.side !== 1 && m.side !== -1)) return;
    if (m.t === "cancel") { g.book.cancel(id, m.side); this.push(); }
    if (m.t === "order" && Number.isFinite(m.price) && Number.isInteger(m.qty) && m.qty > 0) this.order(id, m.side, m.price, Math.min(m.qty, LIMIT), m.rest !== false);
  },
  snap(price) { const { low, high, step } = this.game.q; return Math.min(low + Math.floor((high - low) / step) * step, Math.max(low, low + Math.round((price - low) / step) * step)); },
  order(id, side, price, qty, rest) {
    const g = this.game, names = Object.fromEntries(this.traders().map((p) => [p.id, p.name]));
    for (const t of g.book.place(id, side, this.snap(price), qty, rest)) {
      g.last = t.price;
      Table.tell({ t: "trade", at: (performance.now() - g.began) / 1000, price: t.price, qty: t.qty, side: t.side, b: t.buyer, s: t.seller, buyer: names[t.buyer] || "Someone", seller: names[t.seller] || "Someone" });
    }
    this.push();
  },
  /* Send the prices, but not more than eight times a second */
  push() {
    const g = this.game;
    if (g.pushing) return;
    g.pushing = true;
    this.later(() => {
      g.pushing = false;
      if (!g.open) return;
      const bids = g.book.levels(1, 20), asks = g.book.levels(-1, 20), mine = (o) => (o ? [o.price, o.qty] : null);
      for (const { id } of Table.people()) Table.tell({ t: "book", bids, asks, ...g.book.account(id), bid: mine(g.book.waiting(id, 1)), ask: mine(g.book.waiting(id, -1)) }, id);
    }, 120);
  },
  bot(b) {
    const g = this.game, q = g.q, sure = g.clues / Math.max(1, q.hints.length);
    let guess = botGuess(q, b, sure, g.clues);
    /* Like people, they wonder whether the last trader knew something */
    if (g.last !== null) guess += (g.last - guess) * .2;
    /* and change their minds a little from one moment to the next, which keeps the market moving */
    guess += bell() * q.step * 3;
    const pos = g.book.account(b.id).pos, mid = guess - pos * q.step * .4, w = q.step * (q.kind === "cards" || q.kind === "live" ? 2 : 3) * (1.2 - .5 * sure);
    const ask = g.book.best(-1), bid = g.book.best(1), some = () => 1 + Math.floor(Math.random() * 2);
    if (ask && ask.id !== b.id && ask.price < mid - w * .4 && Math.random() < .7) return this.order(b.id, 1, ask.price, some(), false);
    if (bid && bid.id !== b.id && bid.price > mid + w * .4 && Math.random() < .7) return this.order(b.id, -1, bid.price, some(), false);
    if (mid - w >= q.low) this.order(b.id, 1, mid - w, some(), true); else g.book.cancel(b.id, 1);
    if (mid + w <= q.high) this.order(b.id, -1, mid + w, some(), true); else g.book.cancel(b.id, -1);
  },
  close() {
    const g = this.game;
    if (!g?.open) return;
    g.open = false; this.quiet();
    const q = g.q, gain = {};
    for (const { id } of this.traders()) { gain[id] = Math.round(g.book.worth(id, q.value) / q.step); g.totals[id] = (g.totals[id] || 0) + gain[id]; }
    /* With friends, the next round starts by itself */
    const wait = Table.room ? 15 : 0, rows = this.board(gain);
    for (const { id } of Table.people()) Table.tell({ t: "r", value: q.value, why: q.why, faces: q.faces || null, last: g.i === g.n - 1, wait, board: rows, ...g.book.account(id), gain: gain[id] }, id);
    if (wait) this.later(() => this.next(), wait * 1000);
  },
  board(gain = {}) {
    const g = this.game;
    for (const p of this.traders()) g.names[p.id] = p.name;
    return Object.keys(g.names).map((id) => ({ id, name: g.names[id], total: g.totals[id] || 0, gain: gain[id] || 0 })).sort((a, b) => b.total - a.total);
  },
  end() { const rows = this.board(); this.stop(); Table.tell({ t: "end", board: rows }); },
  stop() { if (this.game) { this.quiet(); this.game = null; } },
};

/* ---------- What each player sees ---------- */
const view = {
  q: null, pos: 0, cash: 0, trades: [], bids: [], asks: [], qty: 1, halt() { },
  f(p, digits) { return priceText(p, this.q, digits); },
  hear(m) {
    if (m.t === "q") this.open(m);
    else if (m.t === "end" && Array.isArray(m.board)) this.finish(m);
    else if (!this.q) return;
    else if (m.t === "hint") { if (this.q.kind === "cards") CardRow.next(+m.face); else this.clue(m.text); }
    else if (m.t === "trade") this.trade(m);
    else if (m.t === "book" && Array.isArray(m.bids) && Array.isArray(m.asks)) this.prices(m);
    else if (m.t === "r" && Array.isArray(m.board)) this.settle(m);
  },
  open(m) {
    this.halt();
    this.q = { ...m, low: +m.low, high: +m.high, step: +m.step, secs: +m.secs }; this.trades = []; this.bids = []; this.asks = []; this.answer = null;
    Table.show("round"); $("#desk").hidden = false; $("#settled").hidden = true;
    $("#at").textContent = `${+m.i + 1} of ${+m.n}`;
    if (m.i === 0) $("#score").textContent = 0;
    $("#qText").textContent = m.text;
    const cards = m.kind === "cards";
    $("#range").textContent = `Prices run from ${this.f(this.q.low)} to ${this.f(this.q.high)}. ${m.tip ? m.tip + " " : ""}${cards ? "Aces are 1, jacks 11, queens 12 and kings 13. A card you can’t see is worth 7 on average." : `Each ${num(this.q.step)} you are better off earns a chip.`}`;
    $("#hints").replaceChildren(); $("#hints").hidden = cards; $("#cards").hidden = !cards;
    if (cards) CardRow.deal($("#cards"), m);
    else for (const h of m.hints || []) this.clue(h);
    this.last = Number.isFinite(m.last) ? m.last : null; $("#lastPrice").textContent = this.last === null ? "–" : this.f(this.last); $("#news").textContent = ""; $("#stance").hidden = false;
    Ladder.build(this.q, (p) => this.f(p));
    this.prices({ bids: [], asks: [], pos: 0, cash: 0, bid: null, ask: null });
    $("#qText").focus({ preventScroll: true });
    if (m.i === 0) Table.focusOn($("#play"));
    this.halt = countdown($("#clock"), this.q.secs, { left: +m.left, tick: (s) => { $("#left").textContent = Math.ceil(s); } });
    this.draw();
  },
  clue(text, secret) { const li = document.createElement("li"); li.textContent = text; li.classList.toggle("secret", !!secret); $("#hints").append(li); },
  prices(m) {
    this.pos = +m.pos; this.cash = +m.cash; this.bids = m.bids; this.asks = m.asks;
    Ladder.show(m, this.last);
    const a = m.asks[0], b = m.bids[0];
    $("#spread").textContent = a && b ? `Spread ${num(a[0] - b[0])}` : "No spread yet";
    const now = (b, l, word) => { b.disabled = !l; b.dataset.price = l ? +l[0] : ""; $("b", b).textContent = word; $("span", b).textContent = l ? `at ${this.f(+l[0])}` : "nobody yet"; };
    now($("#buyNow"), m.asks[0], "Buy now"); now($("#sellNow"), m.bids[0], "Sell now");
    for (const [id, o, word] of [["#myBid", m.bid, "buy"], ["#myAsk", m.ask, "sell"]]) { $(id).hidden = !o; if (o) $("span", $(id)).textContent = `You’re offering to ${word} ${+o[1]} at ${this.f(+o[0])}`; }
    $("#pos").textContent = signed(this.pos); $("#pos").className = this.pos > 0 ? "up" : this.pos < 0 ? "down" : "";
    this.stance(); this.draw();
  },
  /* The position in plain words */
  stance() {
    const { pos, cash, q } = this, even = pos ? -cash / pos : 0, locked = Math.round(cash / q.step), box = $("#stance");
    /* With nothing held, say what the prices on offer mean */
    const a = this.asks[0], b = this.bids[0], hint = a && b ? ` Answer above ${this.f(+a[0])}? Buy now. Below ${this.f(+b[0])}? Sell now.`
      : a ? ` Answer above ${this.f(+a[0])}? Buy now.` : b ? ` Answer below ${this.f(+b[0])}? Sell now.` : " Nobody has named a price yet. Click beside a price to go first.";
    box.textContent = !pos
      ? (locked ? `Nothing held, ${signed(locked)} ${Math.abs(locked) === 1 ? "chip" : "chips"} so far.` : "You hold nothing yet.") + hint
      : pos > 0 ? `You’ve bought ${pos}. You gain if the answer is above ${this.f(even, 1)}.` : `You’ve sold ${-pos}. You gain if the answer is below ${this.f(even, 1)}.`;
    if (Math.abs(pos) >= q.limit) box.textContent += " That’s the limit.";
  },
  trade(m) {
    this.trades.push({ at: +m.at, price: +m.price, side: m.side });
    this.last = +m.price; $("#lastPrice").textContent = this.f(this.last);
    Ladder.flash(this.last, +m.qty, m.side);
    /* One line about it, which fades. Your own trades are not pushed out by other people's straight away. */
    const me = Table.me(), own = m.b === me || m.s === me, box = $("#news"), who = (n) => String(n).slice(0, 16), at = `${+m.qty} at ${this.f(this.last)}`;
    if (own || performance.now() - (this.told || 0) > 2500) {
      if (own) this.told = performance.now();
      box.textContent = m.b === me ? `You bought ${at} from ${who(m.seller)}` : m.s === me ? `You sold ${at} to ${who(m.buyer)}` : `${who(m.buyer)} bought ${at} from ${who(m.seller)}`;
      box.className = "news"; void box.offsetWidth; box.className = `news on ${own ? "own" : ""}`;
    }
    this.draw();
  },
  settle(m) {
    this.halt(); $("#left").textContent = 0;
    this.pos = +m.pos; this.cash = +m.cash; this.answer = +m.value;
    const mine = m.board.find((r) => r?.id === Table.me()), gain = +m.gain || 0;
    $("#desk").hidden = true; $("#settled").hidden = false; $("#stance").hidden = true;
    $("#answer").textContent = this.f(this.answer);
    if (this.q.kind === "cards") CardRow.all(m.faces);
    say($("#verdict"), !this.pos && !this.cash ? "You didn’t trade this round." : `${this.pos > 0 ? `You had bought ${this.pos}, breaking even at ${this.f(-this.cash / this.pos, 1)}.` : this.pos < 0 ? `You had sold ${-this.pos}, breaking even at ${this.f(-this.cash / this.pos, 1)}.` : "You ended holding nothing."} ${signed(gain)} ${Math.abs(gain) === 1 ? "chip" : "chips"}.`, gain < 0);
    $("#why").textContent = m.why || "";
    $("#score").textContent = num(+mine?.total || 0);
    scoreboard($("#live"), m.board);
    $("#next").hidden = !Table.boss(); $("#next").textContent = m.last ? "See the final table" : "Next round";
    if (Table.boss()) $("#next").focus({ preventScroll: true });
    if (gain > 0) celebrate($("#answer"));
    if (m.wait) this.halt = countdown($("#clock"), +m.wait, { tick: (s) => { $("#auto").textContent = m.last ? `Final table in ${Math.ceil(s)}` : `Next round in ${Math.ceil(s)}`; } }); else $("#auto").textContent = "";
    this.draw();
  },
  finish(m) {
    this.halt(); this.q = null;
    const mine = m.board.find((r) => r?.id === Table.me()), place = m.board.findIndex((r) => r?.id === Table.me()) + 1;
    finale(m.board, { text: mine ? `You finished with ${signed(+mine.total)} chips, number ${place} of ${m.board.length}.` : "", key: this.key });
  },
  /* Trades over time, the best prices now, and the answer once it is known */
  draw() {
    const cv = $("#chart"), q = this.q, w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !q) return;
    const d = Math.min(devicePixelRatio || 1, 2), c = cv.getContext("2d"), css = getComputedStyle(cv), tint = (n) => css.getPropertyValue(n).trim();
    if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h);
    const seen = [...this.trades.map((t) => t.price), ...this.bids.slice(0, 2).map((l) => l[0]), ...this.asks.slice(0, 2).map((l) => l[0])];
    if (this.answer !== null) seen.push(this.answer);
    let lo = seen.length ? Math.min(...seen) : q.low, hi = seen.length ? Math.max(...seen) : q.high;
    const least = (q.high - q.low) * .3, pad = Math.max((hi - lo) * .12, (least - (hi - lo)) / 2); lo -= pad; hi += pad;
    const gap = nice((hi - lo) / 5), y = (p) => h - 12 - ((p - lo) / (hi - lo)) * (h - 24), right = w - 64, x = (t) => 8 + Math.min(1, t / q.secs) * (right - 16);
    c.font = `600 13px ${tint("--body")}`; c.textBaseline = "middle"; c.lineWidth = 1;
    for (let p = Math.ceil(lo / gap) * gap; p <= hi; p += gap) { c.strokeStyle = tint("--line"); c.beginPath(); c.moveTo(0, y(p)); c.lineTo(right, y(p)); c.stroke(); c.fillStyle = tint("--soft"); c.fillText(this.f(p), right + 8, y(p)); }
    const level = (p, colour) => { c.strokeStyle = colour; c.lineWidth = 2; c.setLineDash([2, 5]); c.beginPath(); c.moveTo(0, y(p)); c.lineTo(right, y(p)); c.stroke(); c.setLineDash([]); };
    if (this.answer === null) { if (this.bids[0]) level(this.bids[0][0], tint("--mint")); if (this.asks[0]) level(this.asks[0][0], tint("--bad")); }
    c.strokeStyle = tint("--pink"); c.lineWidth = 2.5; c.lineJoin = "round"; c.beginPath();
    this.trades.forEach((t, i) => { if (i) c.lineTo(x(t.at), y(this.trades[i - 1].price)); c[i ? "lineTo" : "moveTo"](x(t.at), y(t.price)); }); c.stroke();
    for (const t of this.trades) { c.fillStyle = tint(t.side > 0 ? "--mint" : "--bad"); c.beginPath(); c.arc(x(t.at), y(t.price), 4.5, 0, 7); c.fill(); }
    if (this.answer !== null) {
      c.strokeStyle = c.fillStyle = tint("--ink"); c.lineWidth = 3; c.beginPath(); c.moveTo(0, y(this.answer)); c.lineTo(right, y(this.answer)); c.stroke();
      const text = `Answer ${this.f(this.answer)}`, tw = c.measureText(text).width + 18, ty = y(this.answer) > 34 ? y(this.answer) - 17 : y(this.answer) + 17;
      c.beginPath(); c.roundRect(8, ty - 12, tw, 24, 7); c.fill(); c.fillStyle = tint("--on-data"); c.fillText(text, 17, ty + 1);
    }
  },
};

/* ---------- Controls ---------- */
const send = (side, price, rest) => { if (Number.isFinite(price) && view.answer === null) Table.send({ t: "order", side, price, qty: view.qty, rest }); };
$("#buyNow").onclick = (e) => { const p = e.currentTarget.dataset.price; if (p) send(1, +p, false); };
$("#sellNow").onclick = (e) => { const p = e.currentTarget.dataset.price; if (p) send(-1, +p, false); };
let clicked = 0;
$("#ladder").onclick = (e) => {
  const b = e.target.closest("button"), side = b?.classList.contains("b") ? 1 : -1, now = performance.now(), quick = now - clicked < 500;
  if (!b) return;
  Ladder.use(); clicked = now;
  /* The second half of a double click must not take back the order the first half made */
  if (b.classList.contains("own")) { if (!quick) Table.send({ t: "cancel", side }); } else if (!quick || e.detail < 2) send(side, +b.parentElement.dataset.price, true);
};
$("#ladder").onkeydown = (e) => {
  const b = e.target.closest("button"), to = { ArrowUp: b?.parentElement.previousElementSibling, ArrowDown: b?.parentElement.nextElementSibling, ArrowLeft: b?.parentElement, ArrowRight: b?.parentElement }[e.key];
  if (!b || !to) return;
  e.preventDefault(); Ladder.use();
  const next = $(e.key === "ArrowLeft" ? ".b" : e.key === "ArrowRight" ? ".a" : b.classList.contains("b") ? ".b" : ".a", to);
  b.tabIndex = -1; next.tabIndex = 0; next.focus();
};
$("#ladder").onpointerenter = (e) => { Ladder.over = e.pointerType === "mouse"; };
$("#ladder").onpointerleave = () => { Ladder.over = false; };
for (const t of ["wheel", "touchstart", "touchmove"]) $("#ladder").addEventListener(t, () => Ladder.use(), { passive: true });
$("#centre").onclick = () => Ladder.centre(true);
$("#myBid button").onclick = () => Table.send({ t: "cancel", side: 1 });
$("#myAsk button").onclick = () => Table.send({ t: "cancel", side: -1 });
for (const b of $$("[data-qty]")) b.onclick = () => { view.qty = +b.dataset.qty; for (const o of $$("[data-qty]")) o.setAttribute("aria-pressed", o === b); };
$("#next").onclick = () => host.next();
$("#quit").onclick = () => Table.quit(() => host.end());
addEventListener("resize", () => view.draw());

$("#kind").innerHTML = Object.entries(KINDS).map(([k, t]) => `<option value="${k}">${t}</option>`).join("");
const bestSay = () => {
  view.key = `pit-${$("#kind").value}-${$("#rounds").value}`;
  const b = store.get("best-" + view.key, 0);
  $("#bestSay").textContent = b && Table.who === "solo" ? `Your best with these settings: ${num(b)}` : "";
};
for (const id of ["kind", "rounds"]) $("#" + id).onchange = bestSay;
Table.mount({
  game: "pit", max: 12, screens: ["setup", "round", "end"],
  start() { bestSay(); host.start(); },
  hear: (m) => view.hear(m), host: (id, m) => host.hear(id, m),
  joined: (id) => host.joined(id), left: (id) => host.left(id),
  stop() { host.stop(); view.halt(); view.q = null; },
});
bestSay();
