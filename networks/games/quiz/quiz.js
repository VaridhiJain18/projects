/* One quiz, played alone or in a room. The host runs the game and everyone, the host included,
   sees it through the same three messages:
     q  a question (without the answer)    r  the answer and the scores    end  the final table
   Playing alone is simply a room with one person in it. */
const show = (id) => { for (const s of ["setup", "round", "end"]) $("#" + s).hidden = s !== id; };
let room = null, who = "solo";

/* ---------- The host's side ---------- */
const host = {
  game: null,
  people() { return room ? room.players : [{ id: "host", name: store.get("player", "") || "You" }]; },
  send(m) { room?.send(m); player.hear(m); },
  start() {
    const topic = $("#topic").value, pool = QUESTIONS.filter((q) => topic === "all" || q[0] === topic);
    this.game = { topic, limit: +$("#limit").value, list: shuffle(pool).slice(0, +$("#count").value), i: -1, scores: {}, names: {}, open: false };
    this.next();
  },
  next() {
    const g = this.game;
    if (!g) return;
    if (++g.i >= g.list.length) { this.send({ t: "end", board: this.board() }); this.game = null; return; }
    const [topic, text, options] = g.list[g.i];
    g.order = shuffle(options.keys()); g.answers = new Map(); g.asked = this.people().map((p) => p.id); g.open = true; g.began = performance.now();
    this.send({ t: "q", i: g.i, n: g.list.length, topic: TOPICS[topic], text, options: g.order.map((k) => options[k]), limit: g.limit });
    clearTimeout(g.timer);
    /* A little grace, so that an answer sent at the last moment still counts */
    if (g.limit) g.timer = setTimeout(() => this.close(), g.limit * 1000 + 400);
    this.count();
  },
  answer(id, m) {
    const g = this.game;
    if (!g?.open || m.i !== g.i || g.answers.has(id) || !Number.isInteger(m.pick) || m.pick < 0 || m.pick > 3) return;
    g.answers.set(id, { pick: m.pick, ms: performance.now() - g.began });
    this.count();
  },
  count() {
    const g = this.game;
    if (!g?.open) return;
    /* Someone who joins halfway through a question waits for the next one */
    const ids = this.people().map((p) => p.id).filter((id) => g.asked.includes(id)), done = ids.filter((id) => g.answers.has(id)).length;
    this.send({ t: "count", done, of: ids.length });
    if (done >= ids.length) this.close();
  },
  close() {
    const g = this.game;
    if (!g?.open) return;
    g.open = false; clearTimeout(g.timer);
    const right = g.order.indexOf(0), gain = {};
    for (const [id, a] of g.answers) if (a.pick === right) {
      /* 100 for a right answer, and up to 100 more for speed when there is a timer */
      gain[id] = 100 + (g.limit ? Math.round(100 * Math.max(0, 1 - a.ms / (g.limit * 1000))) : 0);
      g.scores[id] = (g.scores[id] || 0) + gain[id];
    }
    this.send({ t: "r", i: g.i, right, why: g.list[g.i][3], last: g.i === g.list.length - 1, board: this.board(gain) });
  },
  board(gain = {}) {
    const g = this.game;
    for (const p of this.people()) g.names[p.id] = p.name;
    return Object.keys(g.names).map((id) => ({ id, name: g.names[id], score: g.scores[id] || 0, gain: gain[id] || 0 })).sort((a, b) => b.score - a.score);
  },
  stop() { if (this.game) { clearTimeout(this.game.timer); this.game = null; } },
};

/* ---------- What each player sees ---------- */
const player = {
  me: () => (room ? room.me : "host"), q: null, pick: -1, log: [], raf: 0,
  hear(m) {
    if (m.t === "q" && Array.isArray(m.options)) this.ask(m);
    else if (m.t === "count") { $("#answered").textContent = `${+m.done} of ${+m.of}`; $("#answeredBox").hidden = !(m.of > 1); }
    else if (m.t === "r" && Array.isArray(m.board) && this.q && m.i === this.q.i) this.reveal(m);
    else if (m.t === "end" && Array.isArray(m.board)) this.finish(m);
  },
  ask(m) {
    if (m.i === 0) this.log = [];
    this.q = m; this.pick = -1;
    show("round");
    $("#at").textContent = `${+m.i + 1} of ${+m.n}`;
    $("#score").textContent = m.i ? $("#score").textContent : 0;
    $("#qTopic").textContent = m.topic; $("#qText").textContent = m.text;
    $("#choices").replaceChildren(...m.options.slice(0, 4).map((text, k) => {
      const b = document.createElement("button"), n = document.createElement("b"), s = document.createElement("span");
      b.type = "button"; n.textContent = k + 1; s.textContent = text; b.append(n, s);
      b.onclick = () => this.choose(k);
      return b;
    }));
    say($("#why"), ""); $("#waiting").textContent = ""; $("#next").hidden = true; $("#live").replaceChildren();
    $("#qText").focus({ preventScroll: true });
    if (m.i === 0) $("#play").scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" });
    this.clock(+m.limit);
  },
  clock(limit) {
    cancelAnimationFrame(this.raf);
    $("#clock").hidden = !limit;
    if (!limit) return;
    const began = performance.now(), bar = $("#clock i");
    const tick = (now) => {
      const left = Math.max(0, 1 - (now - began) / (limit * 1000));
      bar.style.transform = `scaleX(${left})`;
      $("#clock").classList.toggle("low", left < .3);
      if (left > 0) this.raf = requestAnimationFrame(tick);
      else if (this.pick < 0) { for (const b of $$("#choices button")) b.disabled = true; }
    };
    this.raf = requestAnimationFrame(tick);
  },
  choose(k) {
    if (this.pick >= 0 || !this.q || this.q.done) return;
    this.pick = k;
    $$("#choices button").forEach((b, i) => { b.disabled = true; b.setAttribute("aria-pressed", i === k); });
    cancelAnimationFrame(this.raf);
    const m = { t: "a", i: this.q.i, pick: k };
    if (!room || room.host) host.answer("host", m); else room.send(m);
    if (this.q.done) return;
    $("#waiting").textContent = "Waiting for the others.";
    /* Without a timer, one slow player could hold everyone up */
    if (room?.host) { $("#next").hidden = false; $("#next").textContent = "Don’t wait"; }
  },
  reveal(m) {
    cancelAnimationFrame(this.raf);
    this.q.done = true;
    const ok = this.pick === m.right, mine = m.board.find((b) => b?.id === this.me());
    $$("#choices button").forEach((b, i) => {
      b.disabled = true; b.setAttribute("aria-pressed", "false");
      b.classList.toggle("right", i === m.right); b.classList.toggle("wrong", i === this.pick && !ok);
    });
    this.log.push({ text: this.q.text, right: this.q.options[m.right], why: m.why, ok });
    say($("#why"), `${this.pick < 0 ? "Out of time." : ok ? "Right!" : "Not quite."}${ok && mine?.gain ? ` +${+mine.gain}.` : ""} ${m.why}`, !ok);
    if (ok) celebrate($("#choices .right"));
    $("#score").textContent = +(mine?.score ?? 0);
    const boss = !room || room.host;
    $("#waiting").textContent = boss ? "" : m.last ? "Waiting for the host to show the results." : "Waiting for the host to go on.";
    $("#next").hidden = !boss; $("#next").textContent = m.last ? "See results" : "Next question";
    if (boss) $("#next").focus({ preventScroll: true });
    if (room) ranks($("#live"), m.board, true);
  },
  finish(m) {
    cancelAnimationFrame(this.raf);
    show("end");
    const right = this.log.filter((l) => l.ok).length, all = this.log.length, mine = m.board.find((b) => b?.id === this.me());
    const place = m.board.findIndex((b) => b?.id === this.me());
    if (room && m.board.length > 1) {
      const top = m.board[0], tie = m.board[1].score === top.score;
      $("#endTitle").textContent = place === 0 && !tie ? "You won!" : tie && mine?.score === top.score ? "It’s a tie!" : `${String(top.name).slice(0, 16)} wins`;
      ranks($("#final"), m.board);
    } else { $("#endTitle").textContent = all && right === all ? "Perfect!" : right >= all * .7 ? "Nicely done" : right >= all * .4 ? "Getting there" : "Plenty left to discover"; $("#final").replaceChildren(); }
    let text = `You got ${right} of ${all} right, for ${+(mine?.score ?? 0)} points.`;
    if (!room && this.key) { const b = best(this.key, mine?.score ?? 0); text += b.record ? " That’s your best yet with these settings." : ` Your best with these settings is ${b.best}.`; }
    $("#endText").textContent = text;
    const missed = this.log.filter((l) => !l.ok);
    $("#missedBox").hidden = !missed.length;
    $("#missed").replaceChildren(...missed.map((l) => {
      const d = document.createElement("div"), a = document.createElement("p"), b = document.createElement("p"), r = document.createElement("b");
      a.textContent = l.text; r.textContent = l.right; b.append(r, l.why); d.append(a, b);
      return d;
    }));
    $("#again").hidden = !!room && !room.host;
    if (all && right === all) celebrate($("#endTitle"));
    if (room && !room.host) $("#endText").textContent += " The host can start another round.";
  },
};
function ranks(list, board, gains) {
  const top = Math.max(1, +board[0]?.score || 0);
  list.replaceChildren(...board.slice(0, 20).map((p, i) => {
    const li = document.createElement("li"), n = document.createElement("b"), name = document.createElement("span"), g = document.createElement("small"), s = document.createElement("em");
    n.textContent = i + 1; name.textContent = String(p.name).slice(0, 16); g.textContent = gains && p.gain ? `+${+p.gain}` : ""; s.textContent = +p.score;
    li.style.setProperty("--w", (100 * p.score) / top + "%"); li.classList.toggle("me", p.id === player.me());
    li.append(n, name, g, s);
    return li;
  }));
}

/* ---------- Settings and room ---------- */
$("#topic").innerHTML = `<option value="all">Everything</option>` + Object.entries(TOPICS).map(([k, t]) => `<option value="${k}">${t}</option>`).join("");
const key = () => `quiz-${$("#topic").value}-${$("#count").value}-${$("#limit").value}`;
const setup = () => {
  for (const b of $$("[data-who]")) b.setAttribute("aria-pressed", b.dataset.who === who);
  $("#lobby").hidden = who === "solo";
  $("#settings").hidden = who === "friends" && !room?.host;
  const alone = !room || room.players.length < 2, pool = $("#topic").value === "all" ? QUESTIONS.length : QUESTIONS.filter((q) => q[0] === $("#topic").value).length;
  $("#start").textContent = room ? (alone ? "Waiting for someone to join" : `Start with ${room.players.length} players`) : "Start";
  $("#start").disabled = !!room && alone;
  const b = store.get("best-" + key(), 0);
  $("#bestSay").textContent = pool < +$("#count").value ? `This topic has ${pool} questions, so you’ll get them all.` : !room && b ? `Your best with these settings: ${b}` : "";
};
for (const id of ["topic", "count", "limit"]) $("#" + id).onchange = setup;
for (const b of $$("[data-who]")) b.onclick = () => { if (b.dataset.who === "solo") lobby.leave(); who = b.dataset.who; setup(); };
$("#start").onclick = () => { player.key = room ? "" : key(); host.start(); };
$("#next").onclick = () => (host.game?.open ? host.close() : host.next());
$("#again").onclick = () => { show("setup"); setup(); };
$("#quit").onclick = () => { if (room && !room.host) lobby.leave(); else if (room) host.send({ t: "end", board: host.board() }); host.stop(); cancelAnimationFrame(player.raf); if (!room) { show("setup"); setup(); } };
addEventListener("keydown", (e) => {
  if ($("#round").hidden || e.ctrlKey || e.metaKey || e.altKey || !(e.key >= "1" && e.key <= "4")) return;
  const b = $$("#choices button")[e.key - 1];
  if (b && !b.disabled) b.click();
});

const lobby = P2P.lobby($("#lobby"), {
  game: "quiz", max: 12,
  on: {
    ready(r) { room = r; setup(); },
    players() { if (room) setup(); },
    message(id, m) { if (room?.host) { if (m.t === "a") host.answer(id, m); } else player.hear(m); },
    left() { host.count(); },
    closed() { room = null; host.stop(); cancelAnimationFrame(player.raf); player.q = null; show("setup"); setup(); },
  },
});
if (lobby.invited) who = "friends";
setup();
