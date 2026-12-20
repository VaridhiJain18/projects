/* An order book. Everyone may have one bid and one ask waiting. A new order first trades with the best
   waiting order that it agrees with, at that order's price, and whatever is left over waits its turn:
   best price first, then whoever came first. side is 1 to buy and -1 to sell. */
class Book {
  constructor(limit) { this.limit = limit; this.orders = []; this.accounts = new Map(); this.count = 0; }
  account(id) { if (!this.accounts.has(id)) this.accounts.set(id, { pos: 0, cash: 0 }); return this.accounts.get(id); }
  waiting(id, side) { return this.orders.find((o) => o.id === id && o.side === side); }
  best(side) { return this.orders.filter((o) => o.side === side).sort((a, b) => (b.price - a.price) * side || a.n - b.n)[0]; }
  /* How many more this person may buy or sell before reaching the limit */
  space(id, side) { return this.limit - side * this.account(id).pos; }
  cancel(id, side) { this.orders = this.orders.filter((o) => o.id !== id || (side && o.side !== side)); }
  trim(id) {
    for (const o of this.orders) if (o.id === id) o.qty = Math.min(o.qty, this.space(id, o.side));
    this.orders = this.orders.filter((o) => o.qty > 0);
  }
  /* Returns the trades that happened. With rest = false, anything that can't trade right now is dropped. */
  place(id, side, price, qty, rest = true) {
    if (rest) this.cancel(id, side);
    /* Nobody trades with themselves: a new order replaces an old one that it would meet */
    const own = this.waiting(id, -side);
    if (own && (price - own.price) * side >= 0) this.cancel(id, -side);
    qty = Math.min(qty, this.space(id, side));
    const trades = [], a = this.account(id);
    while (qty > 0) {
      const o = this.best(-side);
      if (!o || (price - o.price) * side < 0) break;
      const n = Math.min(qty, o.qty), b = this.account(o.id);
      a.pos += side * n; a.cash -= side * n * o.price;
      b.pos -= side * n; b.cash += side * n * o.price;
      qty -= n; o.qty -= n;
      trades.push({ buyer: side > 0 ? id : o.id, seller: side > 0 ? o.id : id, price: o.price, qty: n, side });
      this.trim(o.id);
    }
    if (rest && qty > 0) this.orders.push({ id, side, price, qty, n: this.count++ });
    this.trim(id);
    return trades;
  }
  /* [[price, quantity], ...], best first */
  levels(side, most = 5) {
    const at = new Map();
    for (const o of this.orders) if (o.side === side) at.set(o.price, (at.get(o.price) || 0) + o.qty);
    return [...at].sort((a, b) => (b[0] - a[0]) * side).slice(0, most);
  }
  /* What an account is worth if each contract pays this much */
  worth(id, value) { const a = this.account(id); return a.cash + a.pos * value; }
}
