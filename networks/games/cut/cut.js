/* Shannon's switching game on a 5-row board. Node 0 is the left computer, node 1 the right one. */
const N = 5, EDGES = [], node = (r, c) => (c === 0 ? 0 : c === N ? 1 : 2 + r * (N - 1) + (c - 1)), COUNT = 2 + N * (N - 1);
for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) EDGES.push([node(r, c), node(r, c + 1), r, c, r, c + 1]);
for (let r = 0; r < N - 1; r++) for (let c = 1; c < N; c++) EDGES.push([node(r, c), node(r + 1, c), r, c, r + 1, c]);

/* state: one letter per cable. "" free, "b" built, "c" cut */
let vs = "bot", side = "build", hard = 0, room = null, g = null;
const other = (s) => (s === "build" ? "cut" : "build");

function joined(state, uses) {
  const seen = new Set([0]), queue = [0];
  while (queue.length) { const at = queue.pop(); EDGES.forEach(([a, b], i) => { if (!uses(state[i])) return; const to = a === at ? b : b === at ? a : -1; if (to >= 0 && !seen.has(to)) { seen.add(to); queue.push(to); } }); }
  return seen.has(1);
}
const winner = (s) => (joined(s, (x) => x === "b") ? "build" : !joined(s, (x) => x !== "c") ? "cut" : null);

/* The computer treats the board as a circuit, as Shannon's own machine did: put a voltage across it,
   and play the free cable that carries the most current. Built cables conduct almost perfectly. */
function think(state) {
  const n = COUNT - 2, M = Array.from({ length: n }, () => new Float64Array(n + 1));
  for (let i = 0; i < n; i++) M[i][i] = 1e-9;
  EDGES.forEach(([a, b], i) => {
    const w = state[i] === "c" ? 0 : state[i] === "b" ? 1e4 : 1;
    if (!w) return;
    for (const [x, y] of [[a, b], [b, a]]) if (x > 1) { M[x - 2][x - 2] += w; if (y > 1) M[x - 2][y - 2] -= w; else if (y === 0) M[x - 2][n] += w; }
  });
  for (let i = 0; i < n; i++) {
    let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
    [M[i], M[p]] = [M[p], M[i]];
    for (let k = 0; k < n; k++) if (k !== i && M[k][i]) { const f = M[k][i] / M[i][i]; for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j]; }
  }
  const v = [1, 0, ...Array.from({ length: n }, (_, i) => M[i][n] / M[i][i])];
  let top = -1, pick = -1;
  EDGES.forEach(([a, b], i) => { if (state[i]) return; const d = Math.abs(v[a] - v[b]) + Math.random() * 1e-6; if (d > top) { top = d; pick = i; } });
  return pick;
}

const mine = () => (vs === "local" ? g.turn : vs === "online" ? g.me : side);
const myTurn = () => g && !g.won && (vs === "local" || g.turn === mine());
function draw() {
  const X = (c) => 100 + c * 140, Y = (r) => 55 + r * 90;
  $("#net").classList.toggle("locked", !myTurn());
  $("#net").innerHTML = EDGES.map(([, , r, c, r2, c2], i) => {
    const line = `x1="${X(c)}" y1="${Y(r)}" x2="${X(c2)}" y2="${Y(r2)}"`, s = g.state[i];
    return `<g class="cable ${s === "b" ? "built" : s === "c" ? "cut" : ""} ${i === g.last ? "last" : ""}" data-i="${i}" ${s ? "" : `tabindex="0" role="button" aria-label="Cable ${r === r2 ? `across row ${r + 1}, part ${c + 1}` : `down column ${c}, part ${r + 1}`}"`}><line class="hit" ${line}/><line class="seen" ${line}/></g>`;
  }).join("") + `<rect class="side" x="26" y="20" width="74" height="${Y(N - 1) + 15}" rx="14"/><rect class="side" x="${X(N)}" y="20" width="74" height="${Y(N - 1) + 15}" rx="14"/><text x="63" y="245">A</text><text x="${X(N) + 37}" y="245">B</text>`
    + Array.from({ length: N * (N - 1) }, (_, k) => `<circle class="node" cx="${X(1 + (k % (N - 1)))}" cy="${Y(Math.floor(k / (N - 1)))}" r="10"/>`).join("");
  const texts = $$("#net text"); texts[0].textContent = "A"; texts[1].textContent = "B";
  const verb = { build: "Protect a cable.", cut: "Cut a cable." };
  if (g.won) {
    const good = vs === "local" || g.won === mine();
    say($("#say"), `${g.won === "build" ? "The path holds. The builder wins" : "No way across. The cutter wins"}${vs === "local" ? "." : good ? ", and that’s you!" : "."}`, !good);
  } else say($("#say"), vs === "local" ? `${g.turn === "build" ? "Builder" : "Cutter"}’s turn. ${verb[g.turn]}` : myTurn() ? `Your turn. ${verb[g.turn]}` : vs === "online" ? "Your friend is thinking." : "The computer is thinking.");
  for (const b of $$("[data-vs]")) b.setAttribute("aria-pressed", b.dataset.vs === vs);
  for (const b of $$("[data-side]")) b.setAttribute("aria-pressed", b.dataset.side === side);
  for (const b of $$("[data-hard]")) b.setAttribute("aria-pressed", +b.dataset.hard === hard);
  $("#opts").hidden = vs !== "bot"; $("#lobbyBox").hidden = vs !== "online";
  const paired = room && room.players.length > 1;
  $("#again").hidden = vs === "online" && !(paired && room.host);
  $("#again").textContent = vs === "online" ? "New game, swap sides" : "New game";
}
/* Play one cable for whoever's turn it is. False if it isn't allowed. */
function play(i) {
  if (!g || g.won || !Number.isInteger(i) || g.state[i] !== "") return false;
  g.state[i] = g.turn === "build" ? "b" : "c"; g.last = i; g.won = winner(g.state); g.turn = other(g.turn);
  draw();
  if (g.won && (vs === "local" || g.won === mine())) celebrate($(`#net [data-i="${i}"]`));
  if (g.won && vs === "bot" && g.won === side) store.set("cut-wins", store.get("cut-wins", 0) + 1);
  return true;
}
function bot() {
  const game = g;
  if (vs !== "bot" || g.won || g.turn === side) return;
  setTimeout(() => {
    if (g !== game || g.won) return;
    const free = g.state.flatMap((s, i) => (s ? [] : [i]));
    play(!hard && Math.random() < .45 ? pickOne(free) : think(g.state));
  }, calm.matches ? 100 : 550);
}
function begin(me = side, first = me) {
  g = { state: EDGES.map(() => ""), turn: first, won: null, last: -1, me };
  draw(); bot();
}
const act = (el) => {
  const i = +el.closest(".cable")?.dataset.i;
  if (!myTurn() || !play(i)) return;
  if (vs === "online") room.send({ t: "move", i }); else bot();
};
$("#net").onclick = (e) => act(e.target);
$("#net").onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); const i = e.target.dataset.i; act(e.target); ($(`#net [data-i="${+i + 1}"][tabindex]`) || $("#net [tabindex]"))?.focus(); } };
for (const b of $$("[data-vs]")) b.onclick = () => { if (b.dataset.vs !== vs) { vs = b.dataset.vs; if (vs !== "online") lobby.leave(); begin(vs === "local" ? "build" : side); if (vs === "online") idle(); } };
for (const b of $$("[data-side]")) b.onclick = () => { side = b.dataset.side; begin(); };
for (const b of $$("[data-hard]")) b.onclick = () => { hard = +b.dataset.hard; begin(); };
/* Online, the host deals: sides swap every game, and the builder always starts */
let hostSide = "cut";
const deal = () => { hostSide = other(hostSide); room.send({ t: "deal", you: other(hostSide) }); begin(hostSide, "build"); look(); };
const look = () => $(".grid").scrollIntoView({ block: "center", behavior: calm.matches ? "auto" : "smooth" });
const idle = () => { g.won = null; g.turn = "wait"; draw(); say($("#say"), room ? "Waiting for someone to join." : "Open a room or join one to play."); };
$("#again").onclick = () => { if (vs === "online") deal(); else begin(vs === "local" ? "build" : side); };

const lobby = P2P.lobby($("#lobby"), {
  game: "cut", max: 2,
  on: {
    ready(r) { room = r; if (r.host) idle(); },
    joined() { hostSide = "cut"; deal(); },
    message(id, m) {
      if (vs !== "online") return;
      if (m.t === "move" && g.turn === other(g.me)) play(m.i);
      else if (m.t === "deal" && !room.host && (m.you === "build" || m.you === "cut")) { begin(m.you, "build"); look(); }
    },
    left() { idle(); },
    closed() { room = null; if (vs === "online") idle(); },
  },
});
begin();
if (lobby.invited) { vs = "online"; idle(); }
