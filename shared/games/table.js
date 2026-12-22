/* The part every room game has in common: choosing to play alone or with friends, opening a room,
   and passing messages. The host's browser runs the game. Playing alone is a room with one person in it.

   The page needs #setup (holding #who, #lobby, #settings and #start), and one element for each other screen.
   Table.mount({
     game, max,          short name for room codes, most players
     screens,            ids of all the screens, "setup" first
     start(),            host pressed Start
     hear(m),            everyone: a message from the host
     host(id, m),        host only: a message from a player (the host's own included)
     joined(id),         host only: someone came in, perhaps halfway through a game
     left(id),           host only: someone has gone
     stop(),             the game is being abandoned
   })
   Load after games.js and p2p.js. */
const Table = {
  room: null, who: "solo", opts: null, lobby: null,
  me() { return this.room ? this.room.me : "host"; },
  boss() { return !this.room || this.room.host; },
  people() { return this.room ? this.room.players : [{ id: "host", name: store.get("player", "") || "You" }]; },
  /* Host to players: everyone, or just one */
  tell(m, to) {
    if (this.room && to !== "host") this.room.send(m, to);
    if (!to || to === "host") this.opts.hear(m);
  },
  /* A player to the host */
  send(m) { if (this.boss()) this.opts.host("host", m); else this.room.send(m); },
  show(id) { for (const s of this.opts.screens) $("#" + s).hidden = s !== id; },
  focusOn(el) { el.scrollIntoView({ block: "start", behavior: calm.matches ? "auto" : "smooth" }); },
  refresh() {
    const friends = this.who === "friends", n = this.people().length;
    for (const b of $$("#who button")) b.setAttribute("aria-pressed", b.dataset.who === this.who);
    $("#lobby").hidden = !friends;
    $("#settings").hidden = friends && !this.room?.host;
    /* Some choices only make sense with friends */
    for (const o of $$("option[data-friends]")) { o.hidden = o.disabled = !friends; if (!friends && o.selected) o.parentElement.selectedIndex = o.parentElement.length - 1; }
    $("#start").textContent = !this.room ? "Start" : n < 2 ? "Waiting for someone to join" : `Start with ${n} players`;
    $("#start").disabled = !!this.room && n < 2;
  },
  setup() { this.show("setup"); this.refresh(); },
  mount(opts) {
    this.opts = opts;
    $("#who").innerHTML = `<button type="button" data-who="solo">On my own</button><button type="button" data-who="friends">With friends</button>`;
    for (const b of $$("#who button")) b.onclick = () => { if (b.dataset.who === "solo") this.lobby.leave(); this.who = b.dataset.who; this.refresh(); };
    $("#start").onclick = () => opts.start();
    this.lobby = P2P.lobby($("#lobby"), {
      game: opts.game, max: opts.max,
      on: {
        ready: (r) => { this.room = r; this.refresh(); },
        players: () => { if (this.room) this.refresh(); },
        joined: (id) => opts.joined?.(id),
        message: (id, m) => { if (this.room?.host) opts.host(id, m); else opts.hear(m); },
        left: (id) => opts.left?.(id),
        closed: () => { this.room = null; opts.stop(); this.setup(); },
      },
    });
    if (this.lobby.invited) this.who = "friends";
    this.rules();
    this.setup();
  },
  /* If the page has #rules (how to play), a Rules button on the game screen shows them again */
  rules() {
    const rules = $("#rules");
    if (!rules) return;
    const pop = document.createElement("dialog"), inner = document.createElement("div"), copy = rules.cloneNode(true), note = document.createElement("p"), close = document.createElement("button");
    copy.removeAttribute("id");
    /* Open at the top, not scrolled down to the button */
    $("h3", copy).tabIndex = -1; $("h3", copy).autofocus = true;
    note.className = "small"; note.textContent = "The game keeps going while you read.";
    close.type = "button"; close.className = "main"; close.textContent = "Back to the game"; close.onclick = () => pop.close();
    pop.className = "rules-pop"; pop.setAttribute("aria-label", "How to play");
    inner.append(copy, note, close); pop.append(inner); document.body.append(pop);
    pop.onclick = (e) => { if (e.target === pop) pop.close(); };
    for (const hud of $$(".hud")) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "help"; b.textContent = "Rules"; b.setAttribute("aria-haspopup", "dialog");
      b.onclick = () => pop.showModal();
      hud.insertBefore(b, $("#quit", hud));
    }
  },
};

/* The Stop button. A guest leaves the room; a host ends the game for everyone by calling finish. */
Table.quit = function (finish) {
  if (this.room && !this.room.host) this.lobby.leave();
  else if (this.room) finish();
  else { this.opts.stop(); this.setup(); }
};

/* A bar that runs down. Returns a function that stops it. left: seconds, if it doesn't start full. */
function countdown(bar, secs, { left = secs, tick } = {}) {
  let raf = 0;
  const end = performance.now() + left * 1000, i = $("i", bar);
  const step = (now) => {
    const s = Math.max(0, (end - now) / 1000);
    i.style.transform = `scaleX(${Math.min(1, s / secs)})`;
    bar.classList.toggle("low", s / secs < .25);
    tick?.(s);
    if (s > 0) raf = requestAnimationFrame(step);
  };
  step(performance.now());
  return () => cancelAnimationFrame(raf);
}

/* The last screen: #endTitle, #endText, #final and #again. rows as for scoreboard. text: what to say about you.
   key: where to keep a personal best when playing alone. */
function finale(rows, { text = "", key, digits = 0 }) {
  Table.show("end");
  const me = Table.me(), place = rows.findIndex((r) => r.id === me), mine = rows[place], tie = rows.filter((r) => r.total === rows[0]?.total).length > 1;
  $("#endTitle").textContent = place === 0 ? (tie ? "It’s a tie!" : "You won!") : rows.length > 1 ? `${String(rows[0].name).slice(0, 16)} wins` : "Done";
  if (key && !Table.room && mine) { const b = best(key, mine.total); text += b.record ? " That’s your best yet with these settings." : b.best > 0 ? ` Your best with these settings is ${num(b.best, digits)}.` : ""; }
  if (Table.room && !Table.room.host) text += " The host can start another game.";
  $("#endText").textContent = text;
  scoreboard($("#final"), rows, { gains: false, digits });
  $("#again").hidden = !Table.boss();
  $("#again").onclick = () => Table.setup();
  if (place === 0 && !tie) celebrate($("#endTitle"));
  Table.focusOn($("#play"));
}

/* Numbers with a proper minus sign */
const num = (n, digits = 0) => (Math.abs(n) < .5 / 10 ** digits ? 0 : n).toLocaleString("en", { maximumFractionDigits: digits }).replace("-", "−");
const signed = (n, digits = 0) => { const s = num(n, digits); return s === "0" || s[0] === "−" ? s : "+" + s; };

/* The scoreboard. rows: [{ id, name, total, gain }], best first. Names are other people's text, so never HTML. */
function scoreboard(list, rows, { gains = true, digits = 0, note } = {}) {
  const top = Math.max(1, ...rows.map((r) => Math.abs(+r.total || 0)));
  list.replaceChildren(...rows.slice(0, 24).map((r, i) => {
    const li = document.createElement("li"), n = document.createElement("b"), name = document.createElement("span"), g = document.createElement("small"), s = document.createElement("em");
    n.textContent = i + 1; name.textContent = String(r.name).slice(0, 20);
    g.textContent = gains && r.gain !== null && Number.isFinite(+r.gain) ? signed(+r.gain, digits) : note?.(r) ?? ""; g.className = r.gain < 0 ? "down" : "";
    s.textContent = num(+r.total || 0, digits);
    li.style.setProperty("--w", (100 * Math.abs(+r.total || 0)) / top + "%");
    li.classList.toggle("me", r.id === Table.me()); li.classList.toggle("down", r.total < 0);
    li.append(n, name, g, s);
    return li;
  }));
}
