/* The toys on the TCP page. Each block is independent. */
const onResize = (el, draw) => new ResizeObserver(draw).observe(el.parentElement);
const size = (svg, h) => {
  const w = svg.parentElement.clientWidth - parseFloat(getComputedStyle(svg.parentElement).paddingLeft) * 2;
  svg.setAttribute("width", w);
  svg.setAttribute("height", h);
  return w;
};
const cross = (x, y) => `<path class="cross" d="M${x - 7} ${y - 7}l14 14m0-14l-14 14"/>`;

/* 1. A network without TCP */
{
  const svg = $("#raw"), word = "MEETATNOON", lane = 30;
  let letters = [], start = 0, frame = 0;

  const send = () => {
    const p = $("#loss").value / 100;
    letters = [...word].map((c) => ({ c, lost: Math.random() < p, stop: 0.3 + Math.random() * 0.4, time: 900 + Math.random() * 1500 }));
    start = performance.now();
    cancelAnimationFrame(frame);
    tick();
  };
  const tick = () => {
    const t = calm.matches ? 1e9 : performance.now() - start;
    draw(t);
    if (t < 2500) frame = requestAnimationFrame(tick);
  };
  const draw = (t) => {
    const w = size(svg, word.length * lane + 30), a = 22, b = w - 22;
    svg.innerHTML = `<text x="0" y="14">Sender</text><text x="${w}" y="14" text-anchor="end">Receiver</text>` + letters.map((l, i) => {
      const y = 38 + i * lane, f = Math.min(t / l.time, l.lost ? l.stop : 1), x = a + (b - a) * f;
      const gone = l.lost && f === l.stop;
      return `<path class="wire data${gone ? " lost" : ""}" d="M${a} ${y}H${x}"/>` + (gone ? cross(x, y)
        : `<rect class="pkt" x="${x - 13}" y="${y - 12}" width="26" height="24"/><text class="b on" x="${x}" y="${y + 5}" text-anchor="middle">${l.c}</text>`);
    }).join("");
    $("#rawOut").textContent = letters.filter((l) => !l.lost && l.time <= t).sort((p, q) => p.time - q.time).map((l) => l.c).join("") || "…";
  };
  const label = () => ($("#lossV").textContent = $("#loss").value + "%");
  $("#loss").oninput = () => { label(); send(); };
  $("#rawGo").onclick = send;
  label();
  send();
  onResize(svg, () => draw(calm.matches ? 1e9 : performance.now() - start));
}

/* 2. Sequence and ACK numbers */
{
  let pick = 1;
  const draw = () => {
    const total = +$("#size").value, mss = +$("#mss").value, n = Math.ceil(total / mss);
    pick = Math.min(pick, n - 1);
    $("#sizeV").textContent = total.toLocaleString("en") + " bytes";
    $("#mssV").textContent = mss.toLocaleString("en");
    const len = (i) => Math.min(mss, total - i * mss);
    const had = document.activeElement?.parentElement?.id === "bytes";
    $("#bytes").innerHTML = Array.from({ length: n }, (_, i) =>
      `<button style="flex:${len(i)} 1 0" data-i="${i}" aria-pressed="${i === pick}">${i * mss}</button>`).join("");
    if (had) $(`#bytes [data-i="${pick}"]`).focus();
    $("#fSeq").textContent = pick * mss;
    $("#fLen").textContent = len(pick);
    $("#fAck").textContent = pick * mss + len(pick);
  };
  $("#size").oninput = $("#mss").oninput = draw;
  $("#bytes").onclick = (e) => { if (e.target.dataset.i) { pick = +e.target.dataset.i; draw(); } };
  draw();
}

/* 3 and 5. Step-by-step exchanges: the handshake and the close */
function exchange(id, intro, getSteps) {
  const svg = $("#" + id), next = $(`#${id}Next`), back = $(`#${id}Back`);
  let at = 0;
  const draw = () => {
    const steps = getSteps(), gap = 78, w = size(svg, steps.length * gap + 50), a = 24, b = w - 24;
    let out = `<text class="b" x="${a - 16}" y="16">Client</text><text class="b" x="${b + 16}" y="16" text-anchor="end">Server</text>
      <path class="axis" d="M${a} 28V${steps.length * gap + 44}M${b} 28V${steps.length * gap + 44}"/>`;
    steps.slice(0, at).forEach((s, i) => {
      const y = 56 + i * gap, right = s.from === "client", x0 = right ? a : b, x1 = right ? b : a, d = right ? 1 : -1;
      const tilt = (Math.atan2(34, x1 - x0) * 180) / Math.PI - (right ? 0 : 180);
      out += `<path class="wire ${right ? "data" : "ack"}" d="M${x0} ${y}L${x1} ${y + 34}m${-11 * d} ${-7}l${11 * d} 7l${-12 * d} 5"/>
        <text class="${i === at - 1 ? "b" : ""}" transform="translate(${w / 2} ${y + 9}) rotate(${tilt})" text-anchor="middle">${s.label}</text>`;
    });
    svg.innerHTML = out;
    $(`#${id}Say`).textContent = at ? steps[at - 1].say : intro;
    back.disabled = at === 0;
    next.disabled = at === steps.length;
  };
  next.onclick = () => { at++; draw(); };
  back.onclick = () => { at--; draw(); };
  onResize(svg, draw);
  draw();
  return { restart() { at = 0; draw(); } };
}
{
  let x, y;
  const roll = () => { x = Math.floor(Math.random() * 9000) + 1000; y = Math.floor(Math.random() * 9000) + 1000; };
  roll();
  const shake = exchange("shake", "The client wants to connect. The server is listening.", () => [
    { from: "client", label: `SYN, seq ${x}`, say: `Client: “Let's talk. My numbering starts at ${x}.”` },
    { from: "server", label: `SYN-ACK, seq ${y}, ACK ${x + 1}`, say: `Server: “Got it, send me ${x + 1} next. My numbering starts at ${y}.”` },
    { from: "client", label: `ACK ${y + 1}`, say: `Client: “Got yours too, send me ${y + 1} next.” Both sides are connected.` },
  ]);
  $("#shakeNew").onclick = () => { roll(); shake.restart(); };

  exchange("close", "The connection is open, and the client has finished sending.", () => [
    { from: "client", label: "FIN", say: "Client: “I have nothing more to send.” It can still receive." },
    { from: "server", label: "ACK", say: "Server: “Understood.” The connection is now half closed." },
    { from: "server", label: "last data", say: "The server may still have data to finish sending, and the client still acknowledges it (not drawn)." },
    { from: "server", label: "FIN", say: "Server: “Now I have nothing more to send either.”" },
    { from: "client", label: "ACK", say: "Client: “Understood.” It waits a little before forgetting the connection, in case this ACK is lost and the server repeats its FIN." },
  ]);
}

/* 4. The loss lab */
{
  const scenarios = {
    none: [], data: [{ kind: "data", nth: 1 }], ack: [{ kind: "ack", nth: 1 }],
    two: [{ kind: "data", nth: 1 }, { kind: "data", nth: 2 }],
  };
  const names = { none: "No scripted loss", data: "One segment lost", ack: "One ACK lost", two: "Two segments lost" };
  const svg = $("#ladder"), box = $("#ladderBox"), scale = 0.078, top = 44;
  let sim, preset = "none", playing = false, last = 0, saved = false, byHand = 0, w = 0;
  const runs = [];
  const left = 84, yOf = (t) => top + t * scale;
  const spot = (p, t) => {
    const f = (t - p.t0) / (p.t1 - p.t0), a = left, b = w - left;
    return [p.kind === "data" ? a + (b - a) * f : b - (b - a) * f, yOf(t)];
  };

  const draw = () => {
    w = box.clientWidth;
    const h = Math.max(box.clientHeight - 4, yOf(sim.now) + 70);
    svg.setAttribute("width", w);
    svg.setAttribute("height", h);
    const a = left, b = w - left;
    let lines = "", tops = "";
    for (const p of sim.packets) {
      const gone = p.lostAt !== null && p.lostAt <= sim.now;
      const end = gone ? p.lostAt : Math.min(sim.now, p.t1);
      const [x0, y0] = spot(p, p.t0), [x1, y1] = spot(p, end);
      lines += `<path class="wire ${p.kind}${gone ? " lost" : ""}" d="M${x0} ${y0}L${x1} ${y1}"/>`;
      lines += p.kind === "data"
        ? `<text class="${p.again ? "b" : ""}" x="${a - 8}" y="${y0 + 5}" text-anchor="end">${p.again ? "again " : "seq "}${p.value}</text>`
        : `<text x="${b + 8}" y="${y0 + 5}">ACK ${p.value}</text>`;
      if (gone) {
        const age = (sim.now - p.lostAt) / 500;
        tops += cross(x1, y1);
        if (age < 1) tops += `<circle class="boom" cx="${x1}" cy="${y1}" r="${8 + age * 30}" opacity="${1 - age}"/>`;
      }
      else if (sim.now < p.t1) tops += p.kind === "data"
        ? `<rect class="pkt" x="${x1 - 15}" y="${y1 - 9}" width="30" height="18"/>`
        : `<rect class="ackpkt" x="${x1 - 12}" y="${y1 - 7}" width="24" height="14" rx="7"/>`;
    }
    for (const m of sim.marks) tops += `<circle cx="${a}" cy="${yOf(m.t)}" r="6" fill="var(--bad)"/><text class="b" x="${a + 12}" y="${yOf(m.t) + 5}" style="paint-order:stroke;stroke:var(--bg);stroke-width:5px">${m.text}</text>`;
    svg.innerHTML = `<text class="b" x="${a}" y="20" text-anchor="middle">Sender</text><text class="b" x="${b}" y="20" text-anchor="middle">Receiver</text>
      <path class="axis" d="M${a} 30V${h}M${b} 30V${h}"/>${lines}${tops}`;

    const slots = (cls) => Array.from({ length: sim.segments }, (_, i) => `<span class="${cls(i)}">${i * sim.mss}</span>`).join("");
    $("#sendSlots").innerHTML = slots((i) => (i < sim.base ? "ok" : sim.sent[i] ? "fly" : "") + (i >= sim.base && i < sim.base + sim.window ? " in" : ""));
    $("#recvSlots").innerHTML = slots((i) => (i < sim.expected ? "ok" : sim.got[i] ? "hold" : ""));
    $("#labSay").textContent = sim.message;
    $("#play").textContent = playing ? "Pause" : sim.done ? "Play again" : "Play";
    $("#stepB").disabled = sim.done;
    $("#dropB").disabled = !sim.inFlight().length;
    $("#winV").textContent = sim.window;
    $("#spdV").textContent = $("#spd").value + "×";
  };
  const follow = () => (box.scrollTop = Math.max(0, yOf(sim.now) + 70 - box.clientHeight));
  const finish = () => {
    playing = false;
    if (saved) return;
    saved = true;
    const extra = byHand ? `, ${byHand} destroyed by you` : "";
    runs.unshift(`${names[preset]}${extra}, window ${sim.window}, fast retransmit ${sim.fast ? "on" : "off"}: ${(sim.now / 1000).toFixed(2)} s`);
    runs.length = Math.min(runs.length, 5);
    $("#noRuns").hidden = true;
    $("#runs").innerHTML = runs.map((r) => `<li>${r}</li>`).join("");
  };
  const reset = (go = false) => {
    sim = new TcpSim({ window: +$("#win").value, fast: $("#fast").checked, drops: scenarios[preset] });
    saved = false;
    byHand = 0;
    box.scrollTop = 0;
    playing = false;
    if (go) start(); else draw();
  };
  const start = () => { playing = true; last = performance.now(); requestAnimationFrame(tick); draw(); };
  const tick = (t) => {
    if (!playing) return;
    sim.advance(sim.now + Math.max(0, Math.min(t - last, 100)) * $("#spd").value);
    last = t;
    if (sim.done) finish();
    draw();
    follow();
    if (playing) requestAnimationFrame(tick);
  };
  const destroy = (p) => { sim.drop(p); byHand++; draw(); };

  $("#play").onclick = () => {
    if (playing) { playing = false; draw(); } else if (sim.done) reset(true); else start();
  };
  $("#stepB").onclick = () => { playing = false; sim.step(); if (sim.done) finish(); draw(); follow(); };
  $("#dropB").onclick = () => { const p = sim.inFlight().at(-1); if (p) destroy(p); };
  $("#again").onclick = () => reset(false);
  $("#win").oninput = $("#fast").onchange = () => reset(false);
  $("#spd").oninput = draw;
  $("#presets").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    preset = b.dataset.p;
    for (const o of $$("#presets button")) o.setAttribute("aria-pressed", o === b);
    reset(true);
  };
  svg.addEventListener("pointerdown", (e) => {
    const r = svg.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const near = sim.inFlight().map((p) => { const [a, b] = spot(p, sim.now); return { p, d: Math.hypot(a - x, b - y) }; }).sort((a, b) => a.d - b.d)[0];
    if (near && near.d < 30) destroy(near.p);
  });
  reset();
  onResize(svg, draw);
}

/* 6. Timeout estimation, in the order given by RFC 6298 */
function estimate(samples, margin) {
  let avg = samples[0], spread = avg / 2;
  const rows = [{ rtt: avg, avg, limit: null }];
  for (const rtt of samples.slice(1)) {
    const limit = avg + margin * spread;
    spread = 0.75 * spread + 0.25 * Math.abs(rtt - avg);
    avg = 0.875 * avg + 0.125 * rtt;
    rows.push({ rtt, avg, limit, early: rtt > limit });
  }
  return rows;
}
{
  const svg = $("#rtt"), n = 61;
  const draw = () => {
    const jit = +$("#jit").value, margin = +$("#mar").value, rand = seeded(7);
    $("#jitV").textContent = "±" + jit + " ms";
    $("#marV").textContent = margin;
    const samples = Array.from({ length: n }, (_, i) => 130 + (rand() * 2 - 1) * jit + ($("#shift").checked && i > n / 2 ? 120 : 0));
    const rows = estimate(samples, margin), used = rows.slice(1);
    const h = 320, w = size(svg, h), l = 44, r = w - 70, b = h - 30;
    const max = Math.max(350, ...used.map((d) => Math.min(d.limit, 700)));
    const x = (i) => l + ((r - l) * i) / (n - 1), y = (v) => b - ((b - 14) * Math.min(v, max)) / max;
    const path = (key, from) => rows.slice(from).map((d, i) => `${i ? "L" : "M"}${x(i + from).toFixed(1)} ${y(d[key]).toFixed(1)}`).join("");
    const end = rows.at(-1), yl = y(end.limit), ya = y(end.avg), gap = Math.max(0, 18 - (ya - yl)) / 2;
    svg.innerHTML = [0, 100, 200, 300].map((v) => `<path d="M${l} ${y(v)}H${r}" stroke="var(--line)"/><text x="${l - 8}" y="${y(v) + 5}" text-anchor="end">${v}</text>`).join("")
      + `<text x="${l}" y="${h - 6}">Round trips over time (vertical scale in ms)</text>
      <path d="${path("avg", 0)}" fill="none" stroke="var(--ink)" stroke-width="2"/>
      <path d="${path("limit", 1)}" fill="none" stroke="var(--ack)" stroke-width="3" stroke-dasharray="7 5"/>`
      + rows.map((d, i) => d.early
        ? cross(x(i), y(d.rtt))
        : `<circle cx="${x(i)}" cy="${y(d.rtt)}" r="4.5" class="pkt"/>`).join("")
      + `<text class="b" x="${r + 8}" y="${yl + 5 - gap}">timeout</text><text x="${r + 8}" y="${ya + 5 + gap}">average</text>`;
    $("#fFalse").textContent = used.filter((d) => d.early).length;
    const ok = used.filter((d) => !d.early);
    $("#fWait").textContent = ok.length ? Math.round(ok.reduce((s, d) => s + d.limit - d.rtt, 0) / ok.length) + " ms" : "none";
  };
  $("#jit").oninput = $("#mar").oninput = $("#shift").onchange = draw;
  onResize(svg, draw);
  draw();
}
