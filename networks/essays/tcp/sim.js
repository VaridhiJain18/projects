/* A small TCP model with no drawing code. Time is in simulated milliseconds.
   Simplified on purpose: one direction of data, a fixed window and timeout,
   and an immediate ACK for every segment that arrives. */
class TcpSim {
  constructor({ window = 5, fast = true, drops = [], segments = 8 } = {}) {
    Object.assign(this, { window, fast, drops, segments });
    this.mss = 1000;      // bytes per segment
    this.delay = 1000;    // one-way trip
    this.gap = 250;       // time to put one segment on the wire
    this.rto = 3500;      // timeout

    this.now = 0;
    this.queue = [];
    this.order = 0;
    this.packets = [];
    this.marks = [];      // moments worth labelling on the diagram
    this.linkFree = 0;

    this.base = 0;        // oldest segment not yet acknowledged
    this.next = 0;        // next segment never queued before
    this.sent = Array(segments).fill(false);
    this.dups = 0;
    this.timerId = 0;
    this.timerAt = null;

    this.got = Array(segments).fill(false);
    this.expected = 0;    // first segment the receiver is missing

    this.resent = 0;
    this.done = false;
    this.message = "Ready. Press play, then click a packet in flight to destroy it.";
    this.pump();
  }

  at(t, type, data) {
    this.queue.push({ t, type, data, n: this.order++ });
    this.queue.sort((a, b) => a.t - b.t || a.n - b.n);
  }

  /* Queue every segment the window allows. */
  pump() {
    while (this.next < this.segments && this.next < this.base + this.window) this.transmit(this.next++, false);
  }

  transmit(i, again) {
    const t = Math.max(this.now, this.linkFree);
    this.linkFree = t + this.gap;
    this.at(t, "launch", { i, again });
  }

  startTimer() {
    this.timerAt = this.now + this.rto;
    this.at(this.timerAt, "timer", ++this.timerId);
  }
  stopTimer() {
    this.timerAt = null;
    this.timerId++;
  }

  put(kind, value, again = false) {
    const p = { kind, value, again, t0: this.now, t1: this.now + this.delay, lostAt: null };
    const nth = this.packets.filter((q) => q.kind === kind).length;
    if (this.drops.some((d) => d.kind === kind && d.nth === nth)) p.lostAt = this.now + this.delay / 2;
    this.packets.push(p);
    this.at(p.t1, kind, p);
  }

  inFlight() {
    return this.packets.filter((p) => p.t0 <= this.now && this.now < p.t1 && (p.lostAt === null || p.lostAt > this.now));
  }

  drop(p) {
    p.lostAt = this.now;
    this.message = p.kind === "data"
      ? `You destroyed the segment with seq ${p.value}. Neither side knows yet.`
      : `You destroyed ACK ${p.value}. The sender will never see it.`;
  }

  advance(t) {
    while (this.queue.length && this.queue[0].t <= t) this.handle();
    if (!this.done) this.now = Math.max(this.now, t);
  }

  /* Jump to the next moment at which something happens. */
  step() {
    while (this.queue.length) {
      const before = this.message;
      this.handle();
      if (this.message !== before) return;
    }
  }

  handle() {
    const { t, type, data } = this.queue.shift();
    this.now = t;
    if (type === "launch") this.launch(data);
    else if (type === "timer") { if (data === this.timerId && this.timerAt !== null) this.timeout(); }
    else if (data.lostAt === null || data.lostAt >= t) type === "data" ? this.receive(data) : this.acked(data);
  }

  launch({ i, again }) {
    if (i < this.base) return;
    this.sent[i] = true;
    const seq = i * this.mss;
    this.put("data", seq, again);
    if (again) this.resent++;
    if (again || this.timerAt === null) this.startTimer();
    this.message = again
      ? `Sender sends seq ${seq} again.`
      : `Sender sends seq ${seq}, carrying bytes ${seq} to ${seq + this.mss - 1}.`;
  }

  timeout() {
    this.timerAt = null;
    this.dups = 0;
    const seq = this.base * this.mss;
    this.marks.push({ t: this.now, text: "timeout" });
    this.message = `Timeout. No ACK covered seq ${seq} in time, so the sender assumes it was lost.`;
    this.transmit(this.base, true);
  }

  receive(p) {
    const i = p.value / this.mss, old = this.expected, repeat = this.got[i];
    this.got[i] = true;
    while (this.got[this.expected]) this.expected++;
    const ack = this.expected * this.mss;
    if (repeat) this.message = `Seq ${p.value} arrives a second time. The receiver throws it away and repeats ACK ${ack}.`;
    else if (this.expected === old) this.message = `Seq ${p.value} arrives early. The receiver keeps it, but still asks for byte ${ack}.`;
    else if (this.expected > old + 1) this.message = `The gap is filled. The receiver jumps ahead to ACK ${ack}.`;
    else this.message = `Seq ${p.value} arrives in order. The receiver asks for byte ${ack} next.`;
    this.put("ack", ack);
  }

  acked(p) {
    const a = p.value / this.mss;
    if (a > this.base) {
      this.base = a;
      this.dups = 0;
      this.message = `ACK ${p.value} reaches the sender: everything before byte ${p.value} is safe.`;
      if (a === this.segments) {
        this.stopTimer();
        this.done = true;
        this.queue = [];
        this.message = `All ${(a * this.mss).toLocaleString("en")} bytes delivered in ${(this.now / 1000).toFixed(2)} s, with ${this.resent} segment${this.resent === 1 ? "" : "s"} sent again.`;
        return;
      }
      if (this.sent[a]) this.startTimer(); else this.stopTimer();
      this.pump();
    } else if (a === this.base && this.sent[a]) {
      this.dups++;
      this.message = `Duplicate ACK ${p.value} (number ${this.dups}). Something arrived, but not byte ${p.value}.`;
      if (this.fast && this.dups === 3) {
        this.marks.push({ t: this.now, text: "3 duplicates" });
        this.message = `Third duplicate ACK ${p.value}. The sender stops waiting and resends that segment now.`;
        this.transmit(this.base, true);
      }
    }
  }
}
