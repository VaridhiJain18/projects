const say = (el, text, warn) => { el.textContent = text; el.classList.toggle("warn", !!warn); };

/* 1. Sharing in rounds. In one round, every computer may upload one piece and receive one piece. */
{
  const svg = $("#ring"), PEOPLE = 6, PIECES = 4;
  let way = "cs", have, round, moves;
  const spot = (i) => (i < 0 ? [210, 165] : [210 + Math.cos((i / PEOPLE) * Math.PI * 2 - Math.PI / 2) * 150, 165 + Math.sin((i / PEOPLE) * Math.PI * 2 - Math.PI / 2) * 125]);
  const reset = () => { have = Array.from({ length: PEOPLE }, () => new Set()); round = 0; moves = []; draw(); };
  const done = () => have.every((h) => h.size === PIECES);
  const step = () => {
    moves = [];
    const count = (p) => have.filter((h) => h.has(p)).length;
    const before = have.map((h) => new Set(h)), senders = way === "cs" ? [-1] : [-1, ...have.keys()], busy = new Set();
    for (const s of senders) {
      let best = null;
      for (let to = 0; to < PEOPLE; to++) if (to !== s && !busy.has(to)) for (let p = 0; p < PIECES; p++) {
        if (have[to].has(p) || (s >= 0 && !before[s].has(p))) continue;
        /* Rarest piece first, then whoever has least */
        const cost = way === "cs" ? to * 10 + p : count(p) * 10 + have[to].size;
        if (!best || cost < best.cost) best = { cost, s, to, p };
      }
      if (best) { moves.push(best); have[best.to].add(best.p); busy.add(best.to); }
    }
    round++;
  };
  const draw = () => {
    const lines = moves.map((m) => { const [a, b] = spot(m.s), [c, d] = spot(m.to); return `<path class="go" d="M${a} ${b}L${c} ${d}"/>`; }).join("");
    const people = [-1, ...have.keys()].map((i) => {
      const [x, y] = spot(i), full = i < 0 || have[i].size === PIECES;
      const sq = Array.from({ length: PIECES }, (_, p) => `<rect class="pc ${i < 0 || have[i].has(p) ? "has" : ""} ${moves.some((m) => m.to === i && m.p === p) ? "new" : ""}" x="${x - 31 + p * 16}" y="${y + 2}" width="13" height="13" rx="3"/>`).join("");
      return `<rect class="who ${i < 0 ? "src" : ""} ${full && i >= 0 ? "full" : ""}" x="${x - 42}" y="${y - 25}" width="84" height="50" rx="12"/><text x="${x}" y="${y - 7}">${i < 0 ? "Source" : "Person " + (i + 1)}</text>${sq}`;
    }).join("");
    svg.innerHTML = lines + people;
    for (const b of $$("[data-way]")) b.setAttribute("aria-pressed", b.dataset.way === way);
    $("#ringGo").disabled = $("#ringAll").disabled = done();
    $("#ringSay").textContent = !round ? (way === "cs" ? "Only the source uploads, one piece per round." : "Anyone with a piece can pass it on, one per round.")
      : done() ? (way === "cs" ? `Done in ${round} rounds: 6 people × 4 pieces, all sent by one computer.` : `Done in ${round} rounds. Most pieces came from other people, not the source.`)
      : `Round ${round}: ${moves.length} ${moves.length === 1 ? "piece" : "pieces"} moved at once.`;
  };
  $("#ringGo").onclick = () => { step(); draw(); };
  $("#ringAll").onclick = () => { while (!done()) step(); draw(); };
  $("#ringReset").onclick = reset;
  for (const b of $$("[data-way]")) b.onclick = () => { way = b.dataset.way; reset(); };
  reset();
}

/* 2. Best possible time to give a file to n people */
{
  const F = 8000, DOWN = 100; /* megabits, Mbps */
  const inputs = ["n", "us", "up"].map((id) => $("#" + id));
  const cs = (n, us) => Math.max((n * F) / us, F / DOWN);
  const p2p = (n, us, up) => Math.max(F / us, F / DOWN, (n * F) / (us + n * up));
  const time = (s) => (s < 90 ? `${Math.round(s)} seconds` : s < 5400 ? `${Math.round(s / 60)} minutes` : `${(s / 3600).toFixed(1)} hours`);
  const draw = () => {
    const [n, us, up] = inputs.map((i) => +i.value);
    $("#nV").textContent = n; $("#usV").textContent = us + " Mbps"; $("#upV").textContent = up + " Mbps";
    const top = cs(100, us) * 1.08, X = (v) => 20 + (v / 100) * 660, Y = (t) => 260 - (t / top) * 235;
    const line = (f) => "M" + Array.from({ length: 100 }, (_, i) => `${X(i + 1).toFixed(1)} ${Y(f(i + 1)).toFixed(1)}`).join("L");
    const a = cs(n, us), b = p2p(n, us, up);
    $("#plot").innerHTML = `<path class="axis" d="M20 260H680"/><path d="${line((v) => cs(v, us))}" stroke="var(--bad)"/><path d="${line((v) => p2p(v, us, up))}" stroke="var(--mint)"/>
      <path class="axis" d="M${X(n)} 20V260" stroke-dasharray="4 5"/><circle cx="${X(n)}" cy="${Y(a)}" r="7" fill="var(--bad)"/><circle cx="${X(n)}" cy="${Y(b)}" r="7" fill="var(--mint)"/>
      <text x="20" y="286" class="start">1 person</text><text x="680" y="286" class="end">100 people</text><text x="24" y="22" class="start">Longer wait</text>`;
    const ratio = a / b;
    say($("#speedSay"), ratio < 1.05 ? `Both take about ${time(a)}. ${up ? "With a crowd this small, sharing doesn’t help yet." : "Nobody is sharing, so there is nothing to gain."}` : `Client-server takes ${time(a)}. Peer-to-peer takes ${time(b)}, ${ratio < 10 ? ratio.toFixed(1) : Math.round(ratio)} times faster.`, ratio < 1.05);
  };
  for (const i of inputs) i.oninput = draw;
  draw();
}

/* 3. Pick pieces while people keep leaving */
{
  const N = 6, NAMES = ["Ana", "Ben", "Chloe", "Dev", "Emi"];
  let crowd, mine, over;
  /* A crowd where every piece exists, one of them only once */
  const make = (rnd = Math.random) => {
    const c = NAMES.map((name) => ({ name, has: new Set(), here: true })), rare = Math.floor(rnd() * N);
    for (let p = 0; p < N; p++) {
      const owners = c.map((m) => [rnd(), m]).sort((a, b) => a[0] - b[0]).slice(0, p === rare ? 1 : 2 + Math.floor(rnd() * 3));
      for (const [, m] of owners) m.has.add(p);
    }
    return c;
  };
  const copies = (c, p) => c.filter((m) => m.here && m.has.has(p)).length;
  /* After each turn one person may go, but never the last two */
  const leave = (c, rnd = Math.random) => {
    const here = c.filter((m) => m.here);
    if (here.length < 3 || rnd() > .35) return null;
    const who = here[Math.floor(rnd() * here.length)];
    who.here = false;
    return who;
  };
  const lost = (c, got) => Array.from({ length: N }, (_, p) => p).filter((p) => !got.has(p) && !copies(c, p));

  const draw = () => {
    const box = $("#swarmBox");
    box.innerHTML = crowd.map((m, i) => `<div class="mate ${m.here ? "" : "gone"}"><span>${m.name}</span>${Array.from({ length: N }, (_, p) => (m.has.has(p) ? `<button type="button" data-m="${i}" data-p="${p}" ${!m.here || mine.has(p) || over ? "disabled" : ""} aria-label="Take piece ${p + 1} from ${m.name}">${p + 1}</button>` : "<i></i>")).join("")}</div>`).join("")
      + `<div class="mate you"><b>You</b>${Array.from({ length: N }, (_, p) => (mine.has(p) ? `<i class="mine">${p + 1}</i>` : "<i></i>")).join("")}</div>`;
    $("#rare").textContent = "Copies left: " + Array.from({ length: N }, (_, p) => `piece ${p + 1}: ${copies(crowd, p)}`).join(", ");
  };
  const fresh = () => { crowd = make(); mine = new Set(); over = false; draw(); say($("#swarmSay"), "Pick a piece to start."); };
  $("#swarmBox").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const p = +b.dataset.p, from = crowd[b.dataset.m].name;
    mine.add(p);
    if (mine.size === N) { over = true; draw(); say($("#swarmSay"), "You have the whole file. Now you can be a source for others."); celebrate($("#swarmBox .you")); return; }
    const who = leave(crowd), gone = lost(crowd, mine);
    over = gone.length > 0;
    draw();
    say($("#swarmSay"), over ? `${who.name} left with the only copy of piece ${gone[0] + 1}. You can’t finish this file.` : who ? `You took piece ${p + 1} from ${from}. Then ${who.name} went home.` : `You took piece ${p + 1} from ${from}. Nobody left.`, over);
  };
  $("#swarmNew").onclick = fresh;
  $("#trial").onclick = () => {
    const play = (rarest) => {
      let wins = 0;
      const rnd = seeded(7);
      for (let g = 0; g < 1000; g++) {
        const c = make(rnd), got = new Set();
        while (got.size < N && !lost(c, got).length) {
          const open = Array.from({ length: N }, (_, p) => p).filter((p) => !got.has(p));
          got.add(rarest ? open.reduce((a, b) => (copies(c, b) < copies(c, a) ? b : a)) : open[Math.floor(rnd() * open.length)]);
          if (got.size < N) leave(c, rnd);
        }
        wins += got.size === N;
      }
      return Math.round(wins / 10);
    };
    say($("#swarmSay"), `Picking at random finishes the file ${play(false)}% of the time. Picking the rarest piece first finishes ${play(true)}%.`);
  };
  fresh();
}

/* 4. Getting through two home routers */
{
  const STEPS = [
    ["Ana wants to reach Ben directly. But Ben’s laptop only has a private address, 192.168.1.5, which means nothing outside his home.", []],
    ["She could try his router’s public address. The router didn’t expect this, doesn’t know which device it is for, and drops it.", [["a", "b", 1]]],
    ["So both first send a message to a meeting server, which anyone can reach. Their routers make a note: replies to this are welcome.", [["a", "s"], ["b", "s"]]],
    ["The server sees the public address and port that each message came from, and tells each of them the other’s.", [["s", "a"], ["s", "b"]]],
    ["Now both send to each other at the same moment. Each router sees its own laptop writing to the other side, and notes that replies are welcome.", [["a", "b"], ["b", "a"]]],
    ["To each router, the other’s message looks like a reply. Both let it in. Ana and Ben are connected, and the server can step aside.", [["a", "b"], ["b", "a"]]],
    ["Some routers use a different port for every destination, and this trick fails. Then a relay server has to pass the data along after all.", [["a", "b", 1], ["b", "a", 1]]],
  ];
  let n = 0;
  const PATH = { ab: "M190 178H446", ba: "M450 202H194", as: "M158 138 280 62", bs: "M482 138 360 62", sa: "M262 52 140 136", sb: "M378 52 500 136" };
  const box = (x, y, w, t, sub, hot) => `<rect x="${x}" y="${y}" width="${w}" height="52" rx="12" class="${hot ? "hot" : ""}"/><text x="${x + w / 2}" y="${y + 23}">${t}</text><text class="sub" x="${x + w / 2}" y="${y + 41}">${sub}</text>`;
  const draw = () => {
    const [text, moves] = STEPS[n], on = (k) => moves.some((m) => m.includes(k));
    $("#punch").innerHTML = `<defs><marker id="tip" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 10 5 0 10z" fill="var(--mint)"/></marker><marker id="tipBad" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 10 5 0 10z" fill="var(--bad)"/></marker></defs>
      ${box(250, 8, 140, "Meeting server", "203.0.113.9", on("s"))}${box(56, 164, 132, "Ana’s router", "192.0.2.10", on("a"))}${box(452, 164, 132, "Ben’s router", "198.51.100.7", on("b"))}
      <text class="sub" x="122" y="242">Ana’s laptop, 192.168.1.8</text><text class="sub" x="518" y="242">Ben’s laptop, 192.168.1.5</text>
      ${moves.map(([a, b, bad]) => `<path class="go ${bad ? "bad" : ""}" d="${PATH[a + b]}"/>`).join("")}`;
    say($("#punchSay"), text, n === 1 || n === 6);
    $("#punchBack").disabled = !n;
    $("#punchNext").textContent = n === STEPS.length - 1 ? "Start again" : "Next";
  };
  $("#punchNext").onclick = () => { n = (n + 1) % STEPS.length; draw(); };
  $("#punchBack").onclick = () => { n--; draw(); };
  draw();
}
