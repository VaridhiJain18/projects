/* The column of prices: one row for each, highest first. Rows are made once a round and then only updated,
   and the column never moves while someone is pointing at it, so a click always lands on the price it was aimed at. */
const Ladder = {
  box: $("#ladder"), rungs: new Map(), over: false, busy: 0, mid: 0,
  build(q, f) {
    this.rungs.clear(); this.f = f; this.step = q.step; this.over = false; this.busy = 0;
    const rows = [];
    for (let p = q.low; p <= q.high; p += q.step) {
      const el = document.createElement("div");
      el.className = "rung"; el.dataset.price = p;
      el.innerHTML = `<button type="button" class="b" tabindex="-1"><i></i><span></span></button><div class="p"><b></b><em></em></div><button type="button" class="a" tabindex="-1"><i></i><span></span></button>`;
      $("b", el).textContent = f(p);
      this.rungs.set(p, { el, b: $(".b", el), a: $(".a", el), hit: $("em", el), key: "" });
      rows.unshift(el);
    }
    this.box.replaceChildren(...rows);
    this.mid = q.low + Math.round((q.high - q.low) / q.step / 2) * q.step;
    this.centre(true);
  },
  show(m, last) {
    const bids = new Map(m.bids.map((l) => [+l[0], +l[1]])), asks = new Map(m.asks.map((l) => [+l[0], +l[1]])), most = Math.max(5, ...bids.values(), ...asks.values());
    const bid = m.bids.length ? +m.bids[0][0] : -Infinity, ask = m.asks.length ? +m.asks[0][0] : Infinity;
    const cell = (b, qty, own, word, p) => {
      b.classList.toggle("own", !!own); $("span", b).textContent = qty || ""; $("i", b).textContent = own ? (own === qty ? "yours" : `${own} yours`) : "";
      b.style.setProperty("--w", (85 * (qty || 0)) / most + "%");
      b.setAttribute("aria-label", own ? `Take back your ${word} at ${this.f(p)}` : `${word === "bid" ? "Bid" : "Ask"} at ${this.f(p)}${qty ? `, ${qty} there now` : ""}`);
    };
    for (const [p, r] of this.rungs) {
      const b = bids.get(p) || 0, a = asks.get(p) || 0, mb = m.bid && +m.bid[0] === p ? +m.bid[1] : 0, ma = m.ask && +m.ask[0] === p ? +m.ask[1] : 0, where = p >= ask ? "above" : p <= bid ? "below" : Number.isFinite(bid) && Number.isFinite(ask) ? "gap" : "";
      const key = [b, a, mb, ma, where, p === last, most].join();
      if (key === r.key) continue;
      r.key = key; r.el.className = `rung ${where} ${p === last ? "last" : ""}`;
      cell(r.b, b, mb, "bid", p); cell(r.a, a, ma, "ask", p);
    }
    const near = Number.isFinite(bid) && Number.isFinite(ask) ? (bid + ask) / 2 : last ?? (Number.isFinite(bid) ? bid : Number.isFinite(ask) ? ask : this.mid);
    this.mid = near;
    this.centre();
  },
  /* Show how many changed hands at a price. Trades in quick succession are added up. */
  flash(p, qty, side) {
    const r = this.rungs.get(p), now = performance.now();
    if (!r) return;
    r.sum = now - (r.when || -1e9) < 400 ? r.sum + qty : qty; r.when = now;
    r.hit.innerHTML = `${this.f(p)}<small>×${r.sum}</small>`; r.hit.className = side > 0 ? "" : "down"; void r.hit.offsetWidth; r.hit.classList.add("on");
  },
  /* Bring the market back to the middle, once it has drifted and nobody is using the column */
  centre(now) {
    const h = this.box.clientHeight;
    if (!this.rungs.size || !h) return;
    const row = [...this.rungs].reduce((a, b) => (Math.abs(b[0] - this.mid) < Math.abs(a[0] - this.mid) ? b : a))[1].el;
    const top = row.offsetTop - (h - row.offsetHeight) / 2;
    if (!now && (this.over || performance.now() - this.busy < 2500 || Math.abs(this.box.scrollTop - top) < h * .2)) return;
    this.glide(top, now || calm.matches ? 0 : 320);
    if (now || !this.box.contains(document.activeElement)) { for (const r of this.rungs.values()) r.b.tabIndex = -1; $(".b", row).tabIndex = 0; }
  },
  /* Move there in ms, ending exactly there even if the browser skips frames. Touching the column stops it. */
  glide(top, ms) {
    clearInterval(this.move);
    const from = this.box.scrollTop, began = performance.now();
    if (!ms) { this.box.scrollTop = top; return; }
    this.busy = began - 1500;
    this.move = setInterval(() => {
      const t = Math.min(1, (performance.now() - began) / ms);
      if (this.over) return clearInterval(this.move);
      this.box.scrollTop = from + (top - from) * (1 - (1 - t) ** 3);
      if (t === 1) clearInterval(this.move);
    }, 16);
  },
  use() { this.busy = performance.now(); clearInterval(this.move); },
};
