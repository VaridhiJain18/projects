/* Reliable delivery: a stop-and-wait builder, a playground, and a trip across the globe. */
const BITS = [1, 0, 1, 1, 0, 1];
const D = 600;      // one-way delay, ms
const T = 1600;     // timer, longer than a round trip
const GAP = 350;    // time between sends when nobody replies
const AFTER = 120;  // pause between a reply and the next send

/* One run of the protocol. feat switches rules on; fault(kind, i, attempt) says what the channel does. */
function run(feat, fault) {
  const arrows = [], notes = [], timers = [], got = [];
  let t = 0, lastSeq = null, stuck = false, gaveUp = false;
  for (let i = 0; i < BITS.length && !stuck; i++) {
    const seq = i % 2, tag = feat.seq ? ` #${seq}` : "";
    for (let a = 0; ; a++) {
      if (a > 15) { stuck = gaveUp = true; break; }
      const df = fault("data", i, a), ta = t + D;
      arrows.push({ dir: 1, t0: t, fate: df, kind: "data", label: `${BITS[i]}${tag}` });
      let reply = null;
      if (df === "garble" && feat.check) {
        notes.push({ side: 1, t: ta, text: "damaged: dropped", cls: "bad" });
        reply = "NAK";
      } else if (df !== "lost") {
        const bit = df === "garble" ? 1 - BITS[i] : BITS[i];
        if (feat.seq && lastSeq === seq) {
          notes.push({ side: 1, t: ta, text: "repeat: dropped", cls: "good" });
        } else {
          const dup = got.some((g) => g.i === i), wrong = bit !== BITS[i];
          got.push({ bit, i, t: ta, dup, wrong });
          lastSeq = seq;
          notes.push({ side: 1, t: ta, text: dup ? `kept ${bit} again` : wrong ? `kept ${bit}, wrong!` : `kept ${bit}`, cls: dup || wrong ? "bad" : "" });
        }
        reply = "ACK";
      }
      if (!feat.reply) { t += GAP; break; }
      if (reply) {
        const rf = fault("reply", i, a), tb = ta + D;
        arrows.push({ dir: -1, t0: ta, fate: rf, kind: reply === "ACK" ? "ack" : "nak", label: reply + tag });
        if (rf === "ok") {
          notes.push({ side: 0, t: tb, text: reply === "ACK" ? "ACK: next bit" : "NAK: send again", cls: reply === "ACK" ? "good" : "" });
          t = tb + AFTER;
          if (reply === "ACK") break;
          continue;
        }
        if (rf === "garble") {
          notes.push({ side: 0, t: tb, text: "reply damaged: send again", cls: "bad" });
          t = tb + AFTER;
          continue;
        }
      }
      if (feat.timer) {
        timers.push({ t0: t, t1: t + T });
        notes.push({ side: 0, t: t + T, text: "timer ran out: send again", cls: "bad" });
        t += T;
        continue;
      }
      notes.push({ side: 0, t: t + 2 * D + 200, text: "waiting… forever", cls: "bad" });
      t += 2 * D + 200;
      stuck = true;
      break;
    }
  }
  return { arrows, notes, timers, got, stuck, gaveUp, end: t };
}

function verdict(r) {
  if (r.gaveUp) return ["warn", "Too much trouble: the sender gave up after many tries. Turn the chances down."];
  if (r.stuck) return ["warn", "Stuck. The sender is still waiting for a reply that will never come."];
  const bits = r.got.map((g) => g.bit);
  if (bits.join("") === BITS.join("")) return ["ok", "Every bit arrived once, in order, unharmed."];
  if (r.got.some((g) => g.dup)) return ["warn", `A bit was kept twice. The receiver has ${bits.length} bits, not 6, and cannot tell which one is extra.`];
  if (r.got.some((g) => g.wrong)) return ["warn", "A bit arrived flipped, and nobody noticed."];
  const miss = BITS.findIndex((_, i) => !r.got.some((g) => g.i === i));
  return ["warn", `Bit ${miss + 1} never arrived, and the sender has no idea.`];
}

/* Draws a run as a ladder diagram, growing over time */
function Ladder(root) {
  const box = $(".ladder-box", root), svg = $(".ladder", root), sent = $(".sent", root), gotEl = $(".got", root), out = $(".verdict", root);
  let r = null, shown = 0, frame = 0;
  sent.innerHTML = BITS.map((b) => `<span>${b}</span>`).join("");
  const K = .1, TOP = 46;
  const y = (t) => TOP + t * K;
  const draw = () => {
    if (!r) return;
    const w = Math.max(300, box.clientWidth), xs = Math.min(110, w * .2), xr = w - xs;
    const h = y(r.end + 2 * D) + 30;
    svg.setAttribute("width", w); svg.setAttribute("height", h);
    const now = shown;
    let s = `<text class="b" x="${xs}" y="22" text-anchor="middle">Sender</text><text class="b" x="${xr}" y="22" text-anchor="middle">Receiver</text>
      <path class="axis" d="M${xs} ${TOP - 10}V${h - 10}M${xr} ${TOP - 10}V${h - 10}"/>`;
    for (const tm of r.timers) {
      if (tm.t0 > now) continue;
      const e = Math.min(tm.t1, now);
      s += `<path class="clock" d="M${xs - 14} ${y(tm.t0)}V${y(e)}"/>`;
      if (now >= tm.t1) s += `<circle cx="${xs - 14}" cy="${y(tm.t1)}" r="7" fill="var(--bad)"/>`;
    }
    let labels = "";
    for (const m of r.arrows) {
      if (m.t0 > now) continue;
      const from = m.dir > 0 ? xs : xr, to = m.dir > 0 ? xr : xs;
      const stop = m.fate === "lost" ? m.t0 + D * .5 : m.t0 + D;
      const e = Math.min(stop, now), f = (e - m.t0) / D;
      const x2 = from + (to - from) * f;
      s += `<path class="msg ${m.kind} ${m.fate === "garble" ? "garble" : ""}" d="M${from} ${y(m.t0)}L${x2} ${y(e)}"/>`;
      if (m.fate === "lost" && now >= stop) s += `<path class="cross" d="M${x2 - 8} ${y(e) - 8}l16 16m0-16l-16 16"/>`;
      if (f >= .5) {
        const lx = from + (to - from) * .5, ly = y(m.t0 + D * .5) - 7;
        labels += `<text class="lbl b" x="${lx}" y="${ly}" text-anchor="middle" style="fill:${m.fate === "garble" ? "var(--bad)" : m.kind === "data" ? "var(--data)" : "var(--ack)"}">${m.fate === "garble" ? "?" : m.label}</text>`;
      }
    }
    for (const n of r.notes) {
      if (n.t > now) continue;
      const x = n.side ? xr - 10 : xs + 10;
      labels += `<text class="lbl note ${n.cls}" x="${x}" y="${y(n.t) + 18}" text-anchor="${n.side ? "end" : "start"}">${n.text}</text>`;
    }
    svg.innerHTML = s + labels;
    gotEl.innerHTML = r.got.filter((g) => g.t <= now).map((g) => `<span class="${g.dup ? "dup" : g.wrong ? "wrong" : ""}">${g.bit}</span>`).join("");
  };
  const play = (feat, fault) => {
    r = run(feat, fault);
    cancelAnimationFrame(frame);
    out.textContent = ""; out.className = "verdict";
    const total = r.end + 2 * D, finish = () => { const [c, text] = verdict(r); out.className = "verdict " + c; out.textContent = text; };
    if (calm.matches) { shown = total; draw(); finish(); return; }
    const speed = Math.max(2.2, total / 5000), start = performance.now();
    box.scrollTop = 0;
    const tick = (t) => {
      shown = Math.max(0, t - start) * speed;
      draw();
      const target = y(shown) - box.clientHeight * .6;
      if (target > box.scrollTop) box.scrollTop = target;
      if (shown < total) frame = requestAnimationFrame(tick); else finish();
    };
    frame = requestAnimationFrame(tick);
  };
  new ResizeObserver(draw).observe(box);
  return { play };
}

/* The builder: five steps, each adds one rule */
const STAGES = [
  { name: "Just send", feat: {},
    rule: "Send each bit, and hope.",
    why: "On a perfect wire this is all you need. But noise can flip a bit, and the receiver has no way to know.",
    scen: [["No trouble", []], ["Noise flips bit 2", [["data", 1, 0, "garble"]]]] },
  { name: "Add a check", feat: { check: 1 },
    rule: "Send a check with each bit, so damage shows.",
    why: "Like the parity bit on the link layer page. The receiver now spots a damaged bit and throws it away. But then that bit is simply missing, and the sender never finds out.",
    scen: [["No trouble", []], ["Noise flips bit 2", [["data", 1, 0, "garble"]]]] },
  { name: "Add replies", feat: { check: 1, reply: 1 },
    rule: "Reply to every bit: ACK for “got it”, NAK for “damaged, send again”.",
    why: "Damaged bits now get sent again. But replies cross the same noisy wire. When a reply is damaged, the sender plays safe and sends again, and the receiver cannot tell a resend from a new bit.",
    scen: [["Noise flips bit 2", [["data", 1, 0, "garble"]]], ["Noise damages reply 2", [["reply", 1, 0, "garble"]]]] },
  { name: "Number them", feat: { check: 1, reply: 1, seq: 1 },
    rule: "Label the bits #0, #1, #0, #1…",
    why: "A resend carries the same label as the original, so the receiver spots the repeat and drops it. But if a bit vanishes completely, no reply comes back at all, and the sender waits forever.",
    scen: [["Noise damages reply 2", [["reply", 1, 0, "garble"]]], ["Bit 2 is lost", [["data", 1, 0, "lost"]]]] },
  { name: "Add a timer", feat: { check: 1, reply: 1, seq: 1, timer: 1 },
    rule: "Start a timer with every send. No reply in time? Send again.",
    why: "Now flips, losses and repeats are all repaired. These four rules make a complete reliable protocol, called stop-and-wait.",
    scen: [["Bit 2 is lost", [["data", 1, 0, "lost"]]], ["Reply 2 is lost", [["reply", 1, 0, "lost"]]], ["Both go wrong", [["data", 1, 0, "lost"], ["reply", 3, 0, "garble"], ["data", 4, 0, "garble"]]]] },
];
if ($("#builder")) {
  const lad = Ladder($("#builder"));
  let stage = 0;
  const scripted = (list) => (k, i, a) => (list.find(([kk, ii, aa]) => kk === k && ii === i && aa === a) || [, , , "ok"])[3];
  const pickScen = (n) => {
    $$("#scen button").forEach((b, j) => b.setAttribute("aria-pressed", j === n));
    lad.play(STAGES[stage].feat, scripted(STAGES[stage].scen[n][1]));
  };
  const setStage = (n) => {
    stage = n;
    const st = STAGES[n];
    $$("#stages button").forEach((b, j) => b.setAttribute("aria-pressed", j === n));
    $("#rule").textContent = st.rule;
    $("#ruleWhy").textContent = st.why;
    $("#scen").innerHTML = st.scen.map(([name], j) => `<button type="button" data-s="${j}">${name}</button>`).join("");
    pickScen(st.scen.length - 1);
  };
  $("#stages").innerHTML = STAGES.map((s, j) => `<button type="button" data-st="${j}"><b>${j + 1}</b>${s.name}</button>`).join("");
  $("#stages").addEventListener("click", (e) => { const b = e.target.closest("[data-st]"); if (b) setStage(+b.dataset.st); });
  $("#scen").addEventListener("click", (e) => { const b = e.target.closest("[data-s]"); if (b) pickScen(+b.dataset.s); });
  for (const a of $$(".climb [data-stage]")) a.addEventListener("click", () => setStage(+a.dataset.stage));
  setStage(0);
}

/* Playground: random trouble */
if ($("#playground")) {
  const lad = Ladder($("#playground"));
  let seed = 7;
  const label = () => { $("#flipV").textContent = $("#flip").value + "%"; $("#lossV").textContent = $("#loss").value + "%"; };
  const go = () => {
    label();
    const feat = {};
    for (const c of $$("#playground [data-f]")) if (c.checked) feat[c.dataset.f] = 1;
    const rand = seeded(seed++), flip = $("#flip").value / 100, loss = $("#loss").value / 100;
    lad.play(feat, () => { const x = rand(); return x < loss ? "lost" : x < loss + flip ? "garble" : "ok"; });
  };
  $("#flip").oninput = $("#loss").oninput = label;
  $("#playGo").onclick = go;
  for (const c of $$("#playground [data-f]")) c.onchange = go;
  go();
}

/* Faster: one at a time against many in flight */
if ($("#slow")) {
  const W = 320, H = 200, xs = 40, xr = 280;
  const pic = (count, gap) => {
    let s = `<text class="b" x="${xs}" y="16" text-anchor="middle">Sender</text><text class="b" x="${xr}" y="16" text-anchor="middle">Receiver</text><path class="axis" d="M${xs} 26V${H}M${xr} 26V${H}"/>`;
    for (let i = 0; i < count; i++) {
      const t = 30 + i * gap;
      s += `<path class="msg data" d="M${xs} ${t}L${xr} ${t + 60}"/><path class="msg ack" d="M${xr} ${t + 60}L${xs} ${t + 120}"/>`;
    }
    return s;
  };
  for (const [id, n, g] of [["slow", 2, 125], ["fast", 6, 14]]) {
    const svg = $("#" + id);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = pic(n, g);
  }
}

/* The globe: Singapore to London, with a drop at Marseille */
if ($("#earth")) {
  const svg = $("#earth"), S = 460, R = 250, C = S / 2;
  svg.setAttribute("viewBox", `0 0 ${S} ${S}`);
  const cities = [["Singapore", 103.8, 1.35], ["Mumbai", 72.9, 19.1], ["Marseille", 5.4, 43.3], ["London", -0.1, 51.5]];
  // Where each city's label sits: x offset, y offset, anchor
  const PLACE = [[0, 30, "middle"], [14, 5, "start"], [-14, 18, "end"], [0, -16, "middle"]];
  const rad = Math.PI / 180;
  const vec = (lon, lat) => [Math.cos(lat * rad) * Math.cos(lon * rad), Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad)];
  const slerp = (a, b, f) => {
    const d = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])), s = Math.sin(d);
    return a.map((v, k) => (Math.sin((1 - f) * d) * v + Math.sin(f * d) * b[k]) / s);
  };
  let lon0 = 52, lat0 = 28;
  const proj = (v) => {
    const lon = Math.atan2(v[1], v[0]), lat = Math.asin(v[2]), l0 = lon0 * rad, p0 = lat0 * rad;
    const cosc = Math.sin(p0) * Math.sin(lat) + Math.cos(p0) * Math.cos(lat) * Math.cos(lon - l0);
    return [C + R * Math.cos(lat) * Math.sin(lon - l0), C - R * (Math.cos(p0) * Math.sin(lat) - Math.sin(p0) * Math.cos(lat) * Math.cos(lon - l0)), cosc > 0];
  };
  const line = (pts) => {
    let d = "", pen = false;
    for (const v of pts) { const [x, y, vis] = proj(v); if (vis) { d += `${pen ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`; pen = true; } else pen = false; }
    return d;
  };
  const V = cities.map(([, lon, lat]) => vec(lon, lat));
  const hop = (a, b) => Array.from({ length: 41 }, (_, k) => slerp(V[a], V[b], k / 40));

  const STEPS = [
    "<b>Singapore sends</b> a packet to London. The first link carries it to Mumbai and checks it: no damage. A mint ring marks each checked hop.",
    "<b>Mumbai's router forwards it</b> to Marseille. That link checks its hop too.",
    "<b>Marseille's router is overloaded.</b> Its queue is full, so it drops the packet. Routers keep no copy, and nobody tells Singapore.",
    "<b>Singapore hears nothing.</b> Its timer runs out, so it sends the same packet again, with the same number.",
    "<b>The resend gets through.</b> Every hop is checked, and London has the packet.",
    "<b>London sends an ACK</b> back the same way, and Singapore stops its timer.",
    "<b>Delivered.</b> Links checked single hops and routers forwarded. Only the two ends recovered the loss: that is the end-to-end idea.",
  ];
  $("#trip").innerHTML = STEPS.map((s) => `<li>${s}</li>`).join("");
  // Script: [step, duration, what moves]
  const SCRIPT = [
    [0, 1300, { kind: "data", from: 0, to: 1 }], [1, 1700, { kind: "data", from: 1, to: 2 }], [2, 1800, { drop: 2 }],
    [3, 2200, { wait: 0 }], [4, 1100, { kind: "data", from: 0, to: 1 }], [4, 1300, { kind: "data", from: 1, to: 2 }],
    [4, 1100, { kind: "data", from: 2, to: 3 }], [5, 900, { kind: "ack", from: 3, to: 2 }], [5, 1100, { kind: "ack", from: 2, to: 1 }],
    [5, 1000, { kind: "ack", from: 1, to: 0 }], [6, 1e9, {}],
  ];
  let tripStart = -1, lastStep = -1;
  const grat = [];
  for (let lon = -180; lon < 180; lon += 30) grat.push(Array.from({ length: 61 }, (_, k) => vec(lon, -90 + k * 3)));
  for (let lat = -60; lat <= 60; lat += 30) grat.push(Array.from({ length: 121 }, (_, k) => vec(-180 + k * 3, lat)));
  const route = [...hop(0, 1), ...hop(1, 2), ...hop(2, 3)];

  const draw = (now) => {
    let step = -1, act = {}, f = 0, done = new Set();
    if (tripStart >= 0) {
      let t = now - tripStart;
      for (const [st, dur, a] of SCRIPT) {
        if (t < dur) { step = st; act = a; f = t / dur; break; }
        t -= dur;
        if (a.kind === "data") done.add(a.to);
        if (a.drop !== undefined) done.add("drop");
        if (a.wait !== undefined) done.clear();
      }
    }
    if (step !== lastStep) { $$("#trip li").forEach((li, j) => li.classList.toggle("on", j === step)); lastStep = step; }
    let s = `<defs><radialGradient id="sea" cx="38%" cy="32%"><stop offset="0" stop-color="var(--mauve)"/><stop offset="1" stop-color="var(--bg)"/></radialGradient></defs>
      <circle cx="${C}" cy="${C}" r="${R}" fill="url(#sea)" stroke="var(--pink)" stroke-opacity=".5"/>`;
    s += `<path d="${grat.map(line).join("")}" fill="none" stroke="var(--line)" stroke-width="1"/>`;
    s += `<path d="${line(route)}" fill="none" stroke="var(--blush)" stroke-opacity=".35" stroke-width="2" stroke-dasharray="4 5"/>`;
    cities.forEach(([name], k) => {
      const [x, y, vis] = proj(V[k]);
      if (!vis) return;
      const [dx, dy, anchor] = PLACE[k];
      s += `<circle cx="${x}" cy="${y}" r="${k === 0 || k === 3 ? 7 : 5}" fill="${k === 0 || k === 3 ? "var(--pink)" : "var(--ink)"}"/>
        <text class="lbl b" x="${x + dx}" y="${y + dy}" text-anchor="${anchor}">${name}</text>`;
      if (done.has(k) && k !== 0) s += `<circle cx="${x}" cy="${y}" r="12" fill="none" stroke="var(--ack)" stroke-width="2.5"/>`;
    });
    if (act.kind) {
      const pts = hop(act.from, act.to), done2 = pts.slice(0, Math.max(2, Math.round(f * 40) + 1));
      const [x, y] = proj(slerp(V[act.from], V[act.to], f));
      const col = act.kind === "data" ? "var(--data)" : "var(--ack)";
      s += `<path d="${line(done2)}" fill="none" stroke="${col}" stroke-width="3"/><circle cx="${x}" cy="${y}" r="8" fill="${col}" stroke="var(--on-data)" stroke-width="2"/>`;
    }
    if (act.drop !== undefined || done.has("drop") && step === 3) {
      const [x, y] = proj(V[2]);
      s += `<path class="cross" d="M${x - 12} ${y - 12}l24 24m0-24l-24 24"/>`;
      if (act.drop !== undefined) s += `<circle class="boom" cx="${x}" cy="${y}" r="${10 + f * 30}" fill="none" stroke="var(--bad)" stroke-width="3" opacity="${1 - f}"/>`;
    }
    if (act.wait !== undefined) {
      const [x, y] = proj(V[0]), L = 2 * Math.PI * 18;
      s += `<circle cx="${x}" cy="${y}" r="18" fill="none" stroke="var(--line)" stroke-width="4"/>
        <circle cx="${x}" cy="${y}" r="18" fill="none" stroke="var(--bad)" stroke-width="4" stroke-dasharray="${L * f} ${L}" transform="rotate(-90 ${x} ${y})"/>`;
    }
    svg.innerHTML = s;
  };
  let visible = false, frame = 0;
  const loop = (now) => {
    if (!calm.matches) lon0 = 52 + 4 * Math.sin(now / 5000);
    draw(now);
    frame = visible ? requestAnimationFrame(loop) : 0;
  };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !frame) frame = requestAnimationFrame(loop); }).observe(svg);
  $("#tripGo").onclick = () => {
    $("#tripGo").textContent = "Play again";
    if (calm.matches) {
      // No motion: show every step at once
      $$("#trip li").forEach((li) => li.classList.add("on"));
      return;
    }
    tripStart = performance.now();
  };
  draw(0);
}
