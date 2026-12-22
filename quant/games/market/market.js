/* Make me a market. Each round has three steps, all run by the host's browser:
     width   everyone says how narrow a spread they would dare to quote. The narrowest makes the market.
     quote   the maker puts that spread somewhere on the line: they buy at the low end and sell at the high end.
     trade   everyone else must buy or sell, 1 to 3 contracts.
   Then the answer is shown and everyone is paid. What the others gain, the maker loses, and the other way round. */

/* ---------- The host's side ---------- */
const host = {
  game: null, used: new Set(),
  traders() { return [...Table.people(), ...this.game.bots]; },
  name(id) { return this.traders().find((p) => p.id === id)?.name || "Someone"; },
  start() {
    const bots = BOTS.slice(0, +$("#bots").value).map((name, i) => ({ id: "b" + i, name }));
    this.game = { kind: $("#kind").value, n: +$("#rounds").value, secs: +$("#secs").value, bots, i: -1, totals: {}, names: {}, timers: [], phase: "" };
    this.next();
  },
  later(fn, ms) { const g = this.game; g.timers.push(setTimeout(() => { if (this.game === g) fn(); }, ms)); },
  quiet() { for (const t of this.game.timers) clearTimeout(t); this.game.timers = []; },
  /* Wait for an answer from each of these people, or until time is up */
  ask(phase, ids, done) {
    const g = this.game;
    this.quiet();
    Object.assign(g, { phase, ids, done, got: new Map() });
    if (g.secs) this.later(() => this.hurry(), g.secs * 1000 + 400);
    this.count();
  },
  count() {
    const g = this.game;
    if (!g?.done) return;
    const here = g.ids.filter((id) => g.bots.some((b) => b.id === id) || Table.people().some((p) => p.id === id)), left = here.filter((id) => !g.got.has(id));
    Table.tell({ t: "count", left: left.length, names: left.map((id) => this.name(id)).slice(0, 12) });
    if (!left.length) this.hurry();
  },
  /* Nobody left to trade with: show the table as it stands */
  left() { if (this.game && this.traders().length < 2) this.end(); else this.count(); },
  hurry() { const g = this.game, done = g?.done; if (!done) return; g.done = null; this.quiet(); done.call(this); },
  answer(id, value) { const g = this.game; if (!g.done || !g.ids.includes(id) || g.got.has(id)) return; g.got.set(id, value); this.count(); },
  hear(id, m) {
    const g = this.game;
    if (!g?.done || m.t !== g.phase) return;
    if (m.t === "width" && Number.isInteger(m.w) && m.w >= 1 && m.w <= g.most) this.answer(id, m.w);
    if (m.t === "quote" && Number.isFinite(m.bid)) this.answer(id, m.bid);
    if (m.t === "trade" && (m.side === 1 || m.side === -1) && [1, 2, 3].includes(m.qty)) this.answer(id, { side: m.side, qty: m.qty });
  },
  next() {
    const g = this.game;
    if (!g || g.done) return;
    if (++g.i >= g.n) return this.end();
    const all = this.traders(), q = g.q = makeQuestion(g.kind, Math.random, all.length, this.used), crowd = bell();
    g.most = Math.round(((q.high - q.low) / q.step) * .35);
    g.playing = all.map((p) => p.id); g.cards = {};
    if (q.own) all.forEach((p, k) => { g.cards[p.id] = q.own[k]; });
    for (const b of g.bots) { Object.assign(b, { crowd, err: bell(), card: g.cards[b.id] }); b.guess = botGuess(q, b, .35, q.kind === "cards" ? 1 : 0); }
    for (const p of Table.people()) Table.tell({ t: "q", i: g.i, n: g.n, secs: g.secs, most: g.most, ...publicPart(q), ...cardsFor(q, all, all.findIndex((x) => x.id === p.id), 1) }, p.id);
    this.ask("width", g.playing, this.pickMaker);
    for (const b of g.bots) this.later(() => this.answer(b.id, Math.max(1, Math.round(g.most * (.15 + Math.random() * .45)))), 900 + Math.random() * 2500);
  },
  pickMaker() {
    const g = this.game;
    let said = shuffle([...g.got]).filter(([id]) => this.traders().some((p) => p.id === id)).sort((a, b) => a[1] - b[1]);
    if (!said.length) said = [[pickOne(this.traders()).id, Math.round(g.most * .6)]];
    [g.maker, g.w] = said[0];
    Table.tell({ t: "maker", id: g.maker, name: this.name(g.maker), w: g.w, said: said.slice(0, 16).map(([id, w]) => ({ name: this.name(id), w })) });
    this.ask("quote", [g.maker], this.showPrices);
    const b = g.bots.find((x) => x.id === g.maker);
    if (b) this.later(() => this.answer(b.id, b.guess - (g.w * g.q.step) / 2), 2600);
  },
  showPrices() {
    const g = this.game, { low, high, step } = g.q, w = g.w * step, want = g.got.get(g.maker) ?? (low + high - w) / 2;
    g.bid = Math.min(low + Math.floor((high - w - low) / step) * step, Math.max(low, low + Math.round((want - low) / step) * step)); g.ask_ = g.bid + w;
    Table.tell({ t: "prices", bid: g.bid, ask: g.ask_ });
    this.ask("trade", g.playing.filter((id) => id !== g.maker), this.settle);
    for (const b of g.bots) if (b.id !== g.maker) this.later(() => {
      const off = b.guess - (g.bid + g.ask_) / 2, far = Math.abs(off) / w;
      this.answer(b.id, { side: off > 0 ? 1 : -1, qty: far < .35 ? 1 : far < .8 ? 2 : 3 });
    }, 1200 + Math.random() * 2600);
  },
  settle() {
    const g = this.game, { value, step, why } = g.q, gain = {}, trades = [];
    g.phase = "done"; gain[g.maker] = 0;
    for (const id of g.ids) {
      if (!this.traders().some((p) => p.id === id)) continue;
      /* Nobody may sit out, or there would be no reason to quote a narrow spread. Too slow means one at random. */
      const late = !g.got.has(id), { side, qty } = g.got.get(id) || { side: Math.random() < .5 ? 1 : -1, qty: 1 };
      gain[id] = Math.round((qty * (side > 0 ? value - g.ask_ : g.bid - value)) / step);
      gain[g.maker] -= gain[id];
      trades.push({ id, name: this.name(id), side, qty, late, gain: gain[id] });
    }
    for (const id in gain) g.totals[id] = (g.totals[id] || 0) + gain[id];
    const wait = Table.room ? 15 : 0;
    Table.tell({ t: "r", value, why, faces: g.q.faces || null, trades, last: g.i === g.n - 1, wait, board: this.board(gain) });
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
  q: null, halt() { }, made: 0,
  f(p, d) { return priceText(p, this.q, d); },
  x(p) { return (100 * (p - this.q.low)) / (this.q.high - this.q.low) + "%"; },
  panel(id) { for (const s of $$("#desk > div")) s.hidden = s.id !== id; $("#desk").hidden = false; $("#settled").hidden = true; },
  step(text, warn) { say($("#step"), text, warn); },
  clock() { this.halt(); $("#clock").hidden = !this.q.secs; if (this.q.secs) this.halt = countdown($("#clock"), this.q.secs); },
  hear(m) {
    if (m.t === "q") this.open(m);
    else if (m.t === "end" && Array.isArray(m.board)) this.finish(m);
    else if (!this.q) { if (m.t === "maker" || m.t === "prices") { Table.show("setup"); Table.lobby.status("A round is being played. You’ll join the next one."); } }
    else if (m.t === "count") { $("#waiting").textContent = this.sent && m.left > 0 && Array.isArray(m.names) ? `Waiting for ${m.names.map((n) => String(n).slice(0, 16)).join(", ")}.` : ""; $("#skip").hidden = !(this.sent && Table.boss() && m.left > 0 && Table.room); }
    else if (m.t === "maker") this.maker(m);
    else if (m.t === "prices") this.prices(m);
    else if (m.t === "r" && Array.isArray(m.board)) this.settle(m);
  },
  open(m) {
    this.q = { ...m, low: +m.low, high: +m.high, step: +m.step, most: +m.most, secs: +m.secs }; this.fresh();
    if (m.i === 0) { this.made = 0; $("#score").textContent = 0; }
    Table.show("round"); this.panel("widthBox");
    $("#at").textContent = `${+m.i + 1} of ${+m.n}`; $("#maker").textContent = "–";
    $("#qText").textContent = m.text;
    const cards = m.kind === "cards";
    $("#range").textContent = `Somewhere from ${this.f(this.q.low)} to ${this.f(this.q.high)}. ${m.tip ? m.tip + " " : ""}${cards ? "Aces are 1, jacks 11, queens 12 and kings 13. A card you can’t see is worth 7 on average." : `Each ${num(this.q.step)} is worth a chip.`}`;
    $("#cards").hidden = !cards;
    if (cards) CardRow.deal($("#cards"), m);
    $("#lowEnd").textContent = this.f(this.q.low); $("#highEnd").textContent = this.f(this.q.high);
    $("#pins").replaceChildren(); $("#band").hidden = true;
    Object.assign($("#width"), { min: 1, max: this.q.most, value: Math.round(this.q.most * .6) });
    this.showWidth();
    this.step("Step 1 of 3. Choose a spread: the gap between the price you’d buy at and the price you’d sell at. The smallest spread makes the market.");
    $("#waiting").textContent = ""; $("#skip").hidden = true;
    $("#qText").focus({ preventScroll: true });
    if (m.i === 0) Table.focusOn($("#play"));
    this.clock();
  },
  showWidth() { const w = +$("#width").value * this.q.step; $("#widthSay").textContent = num(w); $("#width").setAttribute("aria-valuetext", num(w)); },
  send(m) { if (this.sent) return; this.sent = true; for (const b of $$("#desk > div button, #desk > div input")) b.disabled = true; Table.send(m); },
  fresh() { this.sent = false; for (const b of $$("#desk > div button, #desk > div input")) b.disabled = false; $("#waiting").textContent = ""; $("#skip").hidden = true; },
  maker(m) {
    this.fresh();
    this.w = +m.w * this.q.step; this.mine = m.id === Table.me(); if (this.mine) this.made++;
    const name = String(m.name).slice(0, 16);
    $("#maker").textContent = this.mine ? "You" : name;
    const li = (Array.isArray(m.said) ? m.said : []).map((s) => { const el = document.createElement("li"); el.textContent = `${String(s.name).slice(0, 16)}: ${num(+s.w * this.q.step)}`; return el; });
    $("#said").replaceChildren(...li);
    if (this.mine) {
      Object.assign($("#place"), { min: this.q.low, max: this.q.high - this.w, step: this.q.step, value: (this.q.low + this.q.high - this.w) / 2 });
      this.panel("quoteBox"); this.step("Step 2 of 3. Yours was the smallest, so you make the market. Slide your spread to where you think the answer is."); this.showQuote();
    } else { this.panel("waitBox"); this.step(`Step 2 of 3. ${name} quoted the smallest spread, ${num(this.w)}, and is placing it on the line.`); }
    this.clock();
  },
  drawBand(bid, ask) { const b = $("#band"); b.hidden = false; b.style.left = this.x(bid); b.style.width = `calc(${this.x(ask)} - ${this.x(bid)})`; $("#bandBid").textContent = this.f(bid); $("#bandAsk").textContent = this.f(ask);
    /* Centre the two prices over the band, but keep them on the line at either end */
    const line = b.parentElement.clientWidth, p = $("p", b), half = p.offsetWidth / 2, mid = line * ((bid + ask) / 2 - this.q.low) / (this.q.high - this.q.low);
    p.style.translate = `${Math.min(line - half, Math.max(half, mid)) - mid - half}px 0`; },
  showQuote() { const bid = +$("#place").value; $("#quoteSay").textContent = `You buy at ${this.f(bid)} and sell at ${this.f(bid + this.w)}.`; this.drawBand(bid, bid + this.w); },
  prices(m) {
    this.fresh(); this.bid = +m.bid; this.ask = +m.ask;
    this.drawBand(this.bid, this.ask);
    if (this.mine) { this.panel("waitBox"); $("#said").replaceChildren(); this.step("Step 3 of 3. Your prices are up. Everyone else must now buy from you or sell to you."); }
    else { this.panel("tradeBox"); $("#sellAt").textContent = `at ${this.f(this.bid)}`; $("#buyAt").textContent = `at ${this.f(this.ask)}`; this.step(`Step 3 of 3. You must trade. Think the answer is above ${this.f(this.ask)}? Buy. Below ${this.f(this.bid)}? Sell.`); }
    this.clock();
  },
  settle(m) {
    this.halt(); this.sent = false; $("#waiting").textContent = ""; $("#skip").hidden = true;
    const me = Table.me(), mine = m.board.find((r) => r?.id === me), gain = +mine?.gain || 0, t = m.trades.find((x) => x?.id === me), value = +m.value;
    $("#desk").hidden = true; $("#settled").hidden = false;
    this.step("");
    $("#answer").textContent = this.f(value); $("#why").textContent = m.why || "";
    if (this.q.kind === "cards") CardRow.all(m.faces);
    const chips = `${signed(gain)} ${Math.abs(gain) === 1 ? "chip" : "chips"}.`;
    say($("#verdict"), this.mine ? `You made the market. ${chips}` : t ? `${t.late ? "Too slow, so you were given a trade at random. " : ""}You ${t.side > 0 ? `bought ${+t.qty} at ${this.f(this.ask)}` : `sold ${+t.qty} at ${this.f(this.bid)}`}. ${chips}` : "", gain < 0);
    $("#score").textContent = num(+mine?.total || 0);
    const pin = document.createElement("i"); pin.className = "pin"; pin.style.left = this.x(value); pin.textContent = this.f(value); $("#pins").replaceChildren(pin);
    $("#trades").replaceChildren(...m.trades.slice(0, 16).map((x) => { const li = document.createElement("li"), b = document.createElement("b"); b.className = x.side > 0 ? "up" : "down"; b.textContent = x.side > 0 ? `bought ${+x.qty}` : `sold ${+x.qty}`; li.append(`${String(x.name).slice(0, 16)} `, b); return li; }));
    scoreboard($("#live"), m.board);
    $("#next").hidden = !Table.boss(); $("#next").textContent = m.last ? "See the final table" : "Next round";
    if (Table.boss()) $("#next").focus({ preventScroll: true });
    if (gain > 0) celebrate($("#answer"));
    $("#clock").hidden = !m.wait;
    if (m.wait) this.halt = countdown($("#clock"), +m.wait, { tick: (s) => { $("#auto").textContent = `${m.last ? "Final table" : "Next round"} in ${Math.ceil(s)}`; } }); else $("#auto").textContent = "";
  },
  finish(m) {
    this.halt(); this.q = null;
    const mine = m.board.find((r) => r?.id === Table.me());
    finale(m.board, { text: mine ? `You finished with ${signed(+mine.total)} chips. You made the market ${this.made === 1 ? "once" : `${this.made} times`}.` : "", key: this.key });
  },
};

/* ---------- Controls ---------- */
$("#width").oninput = () => view.showWidth();
$("#widthGo").onclick = () => view.send({ t: "width", w: +$("#width").value });
$("#place").oninput = () => view.showQuote();
$("#quoteGo").onclick = () => view.send({ t: "quote", bid: +$("#place").value });
let qty = 1;
for (const b of $$("[data-qty]")) b.onclick = () => { qty = +b.dataset.qty; for (const o of $$("[data-qty]")) o.setAttribute("aria-pressed", o === b); };
$("#sell").onclick = () => view.send({ t: "trade", side: -1, qty });
$("#buy").onclick = () => view.send({ t: "trade", side: 1, qty });
$("#skip").onclick = () => host.hurry();
$("#next").onclick = () => host.next();
$("#quit").onclick = () => Table.quit(() => host.end());

$("#kind").innerHTML = Object.entries(KINDS).map(([k, t]) => `<option value="${k}">${t}</option>`).join("");
const bestSay = () => {
  view.key = `market-${$("#kind").value}-${$("#rounds").value}`;
  const b = store.get("best-" + view.key, 0);
  $("#bestSay").textContent = b && Table.who === "solo" ? `Your best with these settings: ${num(b)}` : "";
};
for (const id of ["kind", "rounds"]) $("#" + id).onchange = bestSay;
Table.mount({
  game: "market", max: 10, screens: ["setup", "round", "end"],
  start() { bestSay(); host.start(); },
  hear: (m) => view.hear(m), host: (id, m) => host.hear(id, m),
  left: () => host.left(),
  stop() { host.stop(); view.halt(); view.q = null; },
});
bestSay();
