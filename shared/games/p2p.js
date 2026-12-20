/* Direct connections between players, using WebRTC. There is no game server.
   To find each other, the two browsers swap connection details, either
     1. through the free public PeerJS meeting server, with a short room code, or
     2. by hand, by sending each other two long codes in any chat.
   After that, game messages go straight from browser to browser. The player who
   opens the room is the host: every guest is connected to the host, not to each other.

   P2P.lobby(box, { game, max, on }) draws the "play with friends" form inside box.
   on.ready(room)          the room is open (host), or you are in it (guest)
   on.players(list)        someone joined or left: [{ id, name }], host first
   on.message(id, msg)     a message arrived; id is "host" when it came from the host
   on.left(id)             host only: a guest has gone
   on.closed(why)          the room is over
   room: { host, me, players, send(msg, toId), close() }. A guest's send always goes to the host. */
const P2P = (() => {
  const BROKER = "wss://0.peerjs.com/peerjs?key=peerjs&version=1.5.4";
  const ICE = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] }];
  const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; /* none that look alike */
  const random = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) => LETTERS[v % LETTERS.length]).join("");
  const cleanName = (s) => String(s ?? "").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, "").trim().slice(0, 16) || "Player";
  const pack = (d) => btoa(JSON.stringify({ type: d.type, sdp: d.sdp }));
  const unpack = (text, type) => {
    const d = JSON.parse(atob(text.replace(/\s/g, "")));
    if (d.type !== type || typeof d.sdp !== "string") throw new Error("wrong kind of code");
    return d;
  };

  /* The meeting server only passes on messages shaped like those of its own library */
  const envelope = (d, id) => ({ sdp: { type: d.type, sdp: d.sdp }, type: "data", connectionId: id, label: id, reliable: true, serialization: "json" });
  const opened = (payload, type) => {
    const d = payload?.sdp;
    if (d?.type !== type || typeof d.sdp !== "string") throw new Error("not what was expected");
    return { type, sdp: d.sdp };
  };

  /* One connection to one other browser. hooks: open(), message(object), close() */
  function link(hooks) {
    const pc = new RTCPeerConnection({ iceServers: ICE }), ch = pc.createDataChannel("game", { negotiated: true, id: 0 });
    let over = false;
    const end = () => { if (over) return; over = true; try { pc.close(); } catch { /* already closed */ } hooks.close(); };
    ch.onopen = () => hooks.open();
    ch.onclose = end;
    pc.onconnectionstatechange = () => { if (pc.connectionState === "failed") end(); };
    ch.onmessage = (e) => {
      if (typeof e.data !== "string" || e.data.length > 16000) return;
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (m && typeof m === "object" && typeof m.t === "string") hooks.message(m);
    };
    /* Wait for the browser to list the addresses it can be reached at, so that one message says it all */
    const ready = () => new Promise((done) => {
      if (pc.iceGatheringState === "complete") return done(pc.localDescription);
      const finish = () => { clearTimeout(timer); done(pc.localDescription); }, timer = setTimeout(finish, 3000);
      pc.addEventListener("icegatheringstatechange", () => { if (pc.iceGatheringState === "complete") finish(); });
    });
    return {
      offer: async () => { await pc.setLocalDescription(await pc.createOffer()); return ready(); },
      answer: async (offer) => { await pc.setRemoteDescription(offer); await pc.setLocalDescription(await pc.createAnswer()); return ready(); },
      accept: (answer) => pc.setRemoteDescription(answer),
      send: (m) => { if (ch.readyState === "open") ch.send(JSON.stringify(m)); },
      close: end,
    };
  }

  /* The meeting server. It only passes connection details between two ids. */
  function broker(id, onMessage, onLost) {
    return new Promise((done, fail) => {
      const ws = new WebSocket(`${BROKER}&id=${id}&token=${random(12)}`);
      let up = false, closed = false, beat;
      const timer = setTimeout(() => { closed = true; ws.close(); fail(new Error("timeout")); }, 10000);
      ws.onmessage = (e) => {
        let m;
        try { m = JSON.parse(e.data); } catch { return; }
        if (m.type === "OPEN") {
          up = true; clearTimeout(timer);
          beat = setInterval(() => { if (ws.readyState === 1) ws.send('{"type":"HEARTBEAT"}'); }, 5000);
          done({ send: (type, dst, payload) => { if (ws.readyState === 1) ws.send(JSON.stringify({ type, dst, payload })); }, close: () => { closed = true; ws.close(); } });
        } else if (m.type === "ID-TAKEN") { clearTimeout(timer); closed = true; ws.close(); fail(new Error("taken")); } else if (up) onMessage(m);
      };
      ws.onclose = ws.onerror = () => { clearTimeout(timer); clearInterval(beat); if (!up) fail(new Error("unreachable")); else if (!closed) { closed = true; onLost(); } };
    });
  }

  function lobby(box, { game, max = 8, on }) {
    const address = (code) => `${TOPIC}-${game}-${code}`;
    let room = null, meeting = null, trying = null;
    box.classList.add("lobby");
    box.innerHTML = `
      <div data-step="start">
        <label class="field" style="max-width:320px"><span>Your name, as others will see it</span><input type="text" maxlength="16" autocomplete="off" data-e="name"></label>
        <div class="two" style="margin-top:18px">
          <div><button type="button" class="main" data-e="create">Open a room</button></div>
          <form data-e="joinForm" class="row" style="margin:0;align-items:end"><label class="field" style="flex:1"><span>Or type a friend’s room code</span><input type="text" maxlength="5" autocapitalize="characters" autocomplete="off" spellcheck="false" data-e="code"></label><button type="submit">Join</button></form>
        </div>
      </div>
      <div data-step="room" hidden>
        <p class="small" style="margin:0" data-e="codeLabel">Room code</p>
        <div class="row" style="margin:4px 0 14px"><p class="code" data-e="shown"></p><button type="button" data-e="copy">Copy link</button></div>
        <p class="small" style="margin:0 0 6px">In the room</p>
        <ul class="roster" data-e="roster"></ul>
        <div class="row" data-e="slot" style="margin-top:18px"></div>
      </div>
      <p class="status" role="status" data-e="status"></p>
      <details data-e="manual">
        <summary>Room code not working? Connect by hand</summary>
        <div data-hand="pick" class="row"><button type="button" data-e="handHost">I’m opening the room</button><button type="button" data-e="handGuest">I’m joining</button></div>
        <div data-hand="host" hidden><label class="field"><span>1. Send this code to your friend</span><textarea readonly data-e="hostOut"></textarea></label><div class="row"><button type="button" data-copy="hostOut">Copy</button></div><label class="field"><span>2. Paste the code your friend sends back</span><textarea data-e="hostIn" spellcheck="false"></textarea></label><div class="row"><button type="button" class="main" data-e="hostDone">Connect</button><button type="button" data-e="hostMore">New code for another friend</button></div></div>
        <div data-hand="guest" hidden><label class="field"><span>1. Paste the code your friend sent you</span><textarea data-e="guestIn" spellcheck="false"></textarea></label><div class="row"><button type="button" class="main" data-e="guestMake">Make my reply</button></div><label class="field"><span>2. Send this reply back, then keep this page open</span><textarea readonly data-e="guestOut"></textarea></label><div class="row"><button type="button" data-copy="guestOut">Copy</button></div></div>
      </details>
      <button type="button" data-e="leave" hidden style="justify-self:start">Leave the room</button>
      <p class="small" style="margin:0">Players connect directly, so each player’s browser can see the others’ IP addresses. Play with people you know. Room codes are matched up by PeerJS, a free public service that isn’t part of this site; the game itself doesn’t pass through it.</p>`;
    const el = Object.fromEntries($$("[data-e]", box).map((x) => [x.dataset.e, x]));
    const status = (text, warn) => say(el.status, text, warn);
    const step = (name) => { for (const s of $$("[data-step]", box)) s.hidden = s.dataset.step !== name; el.leave.hidden = name !== "room"; };
    const hand = (name) => { for (const s of $$("[data-hand]", box)) s.hidden = s.dataset.hand !== name; };
    el.name.value = store.get("player", "");
    const myName = () => { const n = cleanName(el.name.value); store.set("player", n); return n; };

    const roster = (list) => {
      room.players = list;
      el.roster.replaceChildren(...list.map((p) => { const li = document.createElement("li"); li.textContent = p.name + (p.id === room.me ? " (you)" : ""); return li; }));
      on.players?.(list);
    };
    const finish = (why, now) => {
      if (!room && !meeting && !trying) return;
      const had = room;
      room = null;
      meeting?.close(); meeting = null;
      const t = trying; trying = null; t?.close();
      had?.shut(now);
      el.create.disabled = false; el.slot.replaceChildren(); el.manual.hidden = false; step("start"); hand("pick");
      status(why || "", !!why);
      if (had) on.closed?.(why || "");
    };

    /* ---- Host ---- */
    const openRoom = (code) => {
      const peers = new Map();
      let next = 1;
      room = {
        host: true, me: "host", players: [], slot: el.slot,
        send: (m, to) => { for (const [id, p] of peers) if (p.in && (!to || to === id)) p.link.send(m); },
        close: () => finish(),
        waiting: () => [...peers.values()].filter((p) => !p.in).length,
        /* Leave a moment for the goodbye to be sent, unless the page is going away */
        shut: (now) => { for (const p of [...peers.values()]) { p.link.send({ t: "bye" }); if (now) p.link.close(); else setTimeout(p.link.close, 250); } },
      };
      const tell = () => {
        const list = [{ id: "host", name: room.name }, ...[...peers].filter(([, p]) => p.in).map(([id, p]) => ({ id, name: p.name }))];
        roster(list);
        for (const [id, p] of peers) if (p.in) p.link.send({ t: "roster", you: id, list });
      };
      room.name = myName();
      /* A new guest. They count as in the room once they have said their name. */
      room.admit = () => {
        const id = "p" + next++, p = { in: false, name: "" };
        p.link = link({
          open() { },
          message(m) {
            if (m.t === "hello" && !p.in) {
              if ([...peers.values()].filter((o) => o.in).length >= max - 1) { p.link.send({ t: "bye", why: "That room is full." }); setTimeout(() => p.link.close(), 300); return; }
              p.in = true; p.name = cleanName(m.name); tell(); status(`${p.name} joined.`); on.joined?.(id);
            } else if (p.in && room) on.message?.(id, m);
          },
          close() { const was = p.in; peers.delete(id); if (was && room) { tell(); status(`${p.name} left.`, true); on.left?.(id); } },
        });
        peers.set(id, p);
        return p.link;
      };
      el.codeLabel.hidden = el.copy.hidden = !code;
      el.shown.textContent = code || "";
      step("room"); tell(); on.ready?.(room);
    };
    const host = async (tries = 3) => {
      el.create.disabled = true;
      status("Opening a room…");
      const code = random(5);
      try {
        meeting = await broker(address(code), async (m) => {
          if (m.type !== "OFFER" || !room || room.waiting() > 30) return;
          const l = room.admit();
          try { const d = await l.answer(opened(m.payload, "offer")); meeting?.send("ANSWER", m.src, envelope(d, String(m.payload.connectionId))); } catch { l.close(); }
        }, () => { meeting = null; if (room) status("Lost touch with the meeting server. Players already here are fine, but nobody new can join with the code.", true); });
        openRoom(code);
        status("Send your friends the code or the link. They appear here as they join.");
      } catch (e) {
        if (e.message === "taken" && tries) return host(tries - 1);
        el.create.disabled = false;
        status("The meeting server didn’t answer. Try again, or connect by hand below.", true);
        el.manual.open = true;
      }
    };

    /* ---- Guest ---- */
    const guestLink = () => {
      const l = link({
        open() {
          clearTimeout(l.timer);
          trying = null; meeting?.close(); meeting = null;
          room = { host: false, me: "", players: [], slot: el.slot, send: (m) => l.send(m), close: () => finish(), shut: () => l.close() };
          l.send({ t: "hello", name: myName() });
          el.codeLabel.hidden = el.copy.hidden = true; el.shown.textContent = ""; el.manual.hidden = true;
          step("room");
          status("You’re in. Waiting for the host to start.");
        },
        message(m) {
          if (!room) return;
          if (m.t === "roster" && Array.isArray(m.list)) {
            const first = !room.me;
            room.me = String(m.you);
            roster(m.list.slice(0, 50).map((p) => ({ id: String(p?.id), name: cleanName(p?.name) })));
            if (first) on.ready?.(room);
          } else if (m.t === "bye") finish(cleanWhy(m.why)); else on.message?.("host", m);
        },
        close() { clearTimeout(l.timer); if (room) finish("The connection to the host was lost."); else if (trying === l) finish(FAILED); },
      });
      return l;
    };
    const cleanWhy = (w) => (typeof w === "string" ? w.slice(0, 80) : "The host closed the room.");
    const FAILED = "Couldn’t connect. Some networks, such as those at schools and offices, block direct connections. A phone hotspot often works.";
    const NOBODY = "No open room has that code. Check it with your friend.";
    const join = async (code) => {
      if (trying || room) return;
      code = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (code.length !== 5) return status("Room codes have five letters or numbers.", true);
      status("Looking for the room…");
      const l = trying = guestLink();
      try {
        meeting = await broker(TOPIC + "-guest-" + random(14), (m) => {
          if (trying !== l) return;
          if (m.type === "EXPIRE") finish(NOBODY);
          if (m.type === "ANSWER" && !l.found) { l.found = true; status("Found it. Connecting…"); try { l.accept(opened(m.payload, "answer")).catch(() => finish(FAILED)); } catch { finish(FAILED); } }
        }, () => { meeting = null; });
        if (trying !== l) return;
        const offer = await l.offer();
        if (trying !== l) return;
        /* No answer at all means no such room; an answer but no connection means something is in the way */
        l.timer = setTimeout(() => { if (trying !== l) return; if (!l.found) return finish(NOBODY); l.timer = setTimeout(() => { if (trying === l) finish(FAILED); }, 14000); }, 10000);
        if (!meeting) throw new Error("lost");
        meeting.send("OFFER", address(code), envelope(offer, "dc_" + random(10).toLowerCase()));
      } catch { if (trying === l) { finish("The meeting server didn’t answer. Try again, or connect by hand below."); el.manual.open = true; } }
    };

    el.create.onclick = () => host();
    el.joinForm.onsubmit = (e) => { e.preventDefault(); join(el.code.value); };
    el.leave.onclick = () => finish();
    const copy = async (text, button) => {
      const old = button.textContent;
      try { await navigator.clipboard.writeText(text); button.textContent = "Copied"; } catch { button.textContent = "Select it and copy"; }
      setTimeout(() => { button.textContent = old; }, 1600);
    };
    el.copy.onclick = () => copy(`${location.origin}${location.pathname}?room=${el.shown.textContent}`, el.copy);
    for (const b of $$("[data-copy]", box)) b.onclick = () => copy(el[b.dataset.copy].value, b);

    /* ---- By hand ---- */
    let waiting = null;
    const newCode = async () => { waiting = room.admit(); el.hostIn.value = ""; el.hostOut.value = "Making a code…"; el.hostOut.value = pack(await waiting.offer()); };
    el.handHost.onclick = () => { if (!room) openRoom(""); hand("host"); newCode(); status("Swap codes with your friend in any chat."); };
    el.hostMore.onclick = newCode;
    el.hostDone.onclick = async () => { try { await waiting.accept(unpack(el.hostIn.value, "answer")); status("Connecting…"); } catch { status("That doesn’t look like your friend’s reply code.", true); } };
    el.handGuest.onclick = () => { hand("guest"); status(""); };
    el.guestMake.onclick = async () => {
      let offer;
      try { offer = unpack(el.guestIn.value, "offer"); } catch { return status("That doesn’t look like your friend’s code.", true); }
      const old = trying; trying = null; old?.close();
      const l = trying = guestLink();
      try { el.guestOut.value = pack(await l.answer(offer)); status("Send the reply to your friend. You’ll join when they press Connect."); } catch { finish(FAILED); }
    };

    /* Say goodbye when the page is closed, so others aren't left waiting */
    addEventListener("pagehide", () => finish("", true));
    const invited = new URLSearchParams(location.search).get("room");
    if (invited) { el.code.value = invited.slice(0, 5).toUpperCase(); status("You’ve been invited. Check your name, then press Join."); }
    return { invited: !!invited, leave: () => finish(), status };
  }
  return { lobby };
})();
