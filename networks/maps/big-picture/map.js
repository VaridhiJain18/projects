/* Knowledge map. To add an idea: one line in IDEAS, and at least one line in LINKS. */
const LAYERS = { app: ["Application", "application"], tr: ["Transport", "transport"], net: ["Network", "network"], link: ["Link", "link"], phy: ["Physical", "physical"] };
const E = "../../essays/", L = "../../layers/";

/* id: [layer, name, what it is, page, button text] */
const IDEAS = {
  cookies: ["app", "Cookies", "A small note the server asks your browser to keep and show on every later visit.", E + "http/#cookies", "Play with cookies"],
  http: ["app", "HTTP", "The HyperText Transfer Protocol: how a browser asks for a page and how a server answers.", E + "http/", "Open the HTTP essay"],
  client: ["app", "Client and server", "One side asks, the other is always there to answer.", E + "p2p/", "Compare the two ways"],
  p2p: ["app", "Peer-to-peer", "No server in the middle: everyone who takes also gives.", E + "p2p/", "Open the peer-to-peer essay"],
  https: ["app", "HTTPS", "HTTP inside a private connection, with proof of who is at the other end.", E + "security/#https", "Take HTTPS apart"],
  cache: ["app", "Caching", "Keeping a copy nearby, so the same question isn’t asked twice.", E + "http/#cache", "See what caching saves"],
  dns: ["app", "DNS", "The Domain Name System: turns a name like example.com into an address.", E + "dns/", "Open the DNS essay"],
  sockets: ["app", "Sockets", "The doorway a program uses to hand its data to the transport layer.", E + "udp/#ports", "Fill some sockets"],

  handshake: ["tr", "Handshake", "Three short messages that open a TCP connection before any data is sent.", E + "tcp/#hello", "Try the handshake"],
  tcp: ["tr", "TCP", "The Transmission Control Protocol: a stream of bytes, complete and in order.", E + "tcp/", "Open the TCP essay"],
  ports: ["tr", "Ports", "Numbers that say which program on a computer the data is for.", E + "udp/#ports", "See ports at work"],
  udp: ["tr", "UDP", "The User Datagram Protocol: sends each message once, and makes no promises.", E + "udp/", "Open the UDP essay"],
  rdt: ["tr", "Reliable delivery", "Getting every bit across, in order, over a network that loses some.", E + "reliable/", "Build it from one bit"],
  seq: ["tr", "Sequence numbers", "A number on each piece of data, so gaps and repeats can be spotted.", E + "tcp/#numbers", "Number the bytes"],
  acks: ["tr", "Acknowledgements", "Short replies that say what has arrived. Often called ACKs.", E + "reliable/#build", "See why they are needed"],
  timeout: ["tr", "Timeouts", "If no reply comes in time, assume the data was lost and send it again.", E + "tcp/#timeout", "Pick a timeout"],
  pipe: ["tr", "Pipelining", "Sending more before the first reply is back, instead of waiting each time.", E + "reliable/#faster", "See the difference"],

  nat: ["net", "NAT", "Network Address Translation: lets a whole home share one public address.", E + "ip/#nat", "Watch NAT at work"],
  ip: ["net", "IP", "The Internet Protocol: carries packets between networks, as best it can.", E + "ip/", "Open the IP essay"],
  addr: ["net", "IP addresses", "The number that says where a device is on the internet.", E + "ip/", "Take one apart"],
  prefix: ["net", "Subnets", "A block of addresses that share the same start, written like 10.1.0.0/16.", E + "ip/", "Slide the prefix"],
  fwd: ["net", "Forwarding", "A router reads the address and picks the way out, one packet at a time.", "../../games/router/", "Play Be the router"],
  routing: ["net", "Routing", "Routers telling each other what they can reach, until all know a good way.", E + "ip/#learn", "Watch routers gossip"],
  loss: ["net", "Packet loss", "A packet that never arrives, often because a router’s queue was full.", E + "tcp/#loss-lab", "Lose a packet"],
  ttl: ["net", "TTL", "Time To Live: a countdown of hops. At zero, the packet is dropped.", E + "ip/#trace", "See the hops"],
  trace: ["net", "Traceroute", "A tool that makes each router along the way reveal itself.", E + "ip/#trace", "Run a traceroute"],

  arp: ["link", "ARP", "The Address Resolution Protocol: asks everyone on the link who has an IP address.", E + "ethernet/#arp", "Ask who has it"],
  mac: ["link", "MAC addresses", "A hardware address, used only to reach the next device on the same link.", E + "ethernet/", "Follow them hop by hop"],
  frames: ["link", "Ethernet frames", "The wrapper that carries a packet across one link.", E + "ethernet/", "Open the Ethernet essay"],
  err: ["link", "Error detection", "Extra bits that reveal when others were flipped on the way.", E + "ethernet/#crc", "Flip some bits"],
  sw: ["link", "Switches", "A box that joins the devices on one network and learns where each one is.", E + "ethernet/#switch", "Teach a switch"],
  share: ["link", "Sharing a channel", "Taking turns on one wire or radio channel, without a referee.", E + "ethernet/#share", "Watch them clash"],

  signals: ["phy", "Signals", "Bits turned into voltages, light or radio waves.", E + "signals/", "Open the Signals essay"],
  noise: ["phy", "Noise", "Interference that can turn a 1 into a 0.", E + "signals/#levels", "Read through the noise"],
  media: ["phy", "Cables and radio", "What signals travel through: copper, fibre or air.", E + "signals/#media", "Compare them"],
  delay: ["phy", "Bandwidth and delay", "How fast bits go out, and how long they take to arrive.", E + "delay/", "Open the essay"],
};

/* Each link reads as a sentence: [idea, words in between, idea] */
const LINKS = [
  ["http", "gets the server’s address from", "dns"],
  ["http", "usually travels over", "tcp"],
  ["http", "is a conversation between", "client"],
  ["cookies", "give a memory to", "http"],
  ["https", "keeps outsiders from reading", "http"],
  ["https", "keeps thieves from stealing", "cookies"],
  ["https", "starts after the", "handshake"],
  ["p2p", "shares out the work of", "client"],
  ["p2p", "has to find a way through", "nat"],
  ["http", "avoids repeat downloads with", "cache"],
  ["dns", "saves repeat lookups with", "cache"],
  ["dns", "turns names into", "addr"],
  ["dns", "usually travels over", "udp"],
  ["client", "send and receive through", "sockets"],
  ["sockets", "are told apart by their", "ports"],
  ["tcp", "finds the right program by", "ports"],
  ["udp", "finds the right program by", "ports"],
  ["tcp", "provides", "rdt"],
  ["udp", "leaves out", "rdt"],
  ["udp", "checks for flipped bits with", "err"],
  ["tcp", "opens with a", "handshake"],
  ["handshake", "agrees on the first", "seq"],
  ["rdt", "spots repeats and gaps with", "seq"],
  ["rdt", "learns what arrived from", "acks"],
  ["rdt", "recovers lost data with", "timeout"],
  ["rdt", "throws out damaged data using", "err"],
  ["acks", "stop the clock on", "timeout"],
  ["acks", "say what arrived using", "seq"],
  ["pipe", "speeds up", "rdt"],
  ["pipe", "makes use of the wait caused by", "delay"],
  ["pipe", "keeps data in order with", "seq"],
  ["timeout", "react to", "loss"],
  ["timeout", "must be longer than the round trip set by", "delay"],
  ["tcp", "travels inside", "ip"],
  ["udp", "travels inside", "ip"],
  ["ip", "marks each packet with two", "addr"],
  ["ip", "does nothing about", "loss"],
  ["ip", "is carried across each link in", "frames"],
  ["addr", "are grouped into", "prefix"],
  ["fwd", "picks the longest match among", "prefix"],
  ["routing", "fills in the table used for", "fwd"],
  ["fwd", "can fill up a queue and cause", "loss"],
  ["ttl", "stops packets circling forever after a mistake in", "routing"],
  ["trace", "works by running out the", "ttl"],
  ["nat", "lets many devices share one of the public", "addr"],
  ["nat", "tells conversations apart by their", "ports"],
  ["arp", "starts from one of the", "addr"],
  ["arp", "finds the matching", "mac"],
  ["frames", "are labelled with", "mac"],
  ["frames", "end with a check for", "err"],
  ["sw", "learn where to find", "mac"],
  ["sw", "pass on", "frames"],
  ["sw", "give each device its own link, avoiding", "share"],
  ["share", "is needed on some", "media"],
  ["frames", "go out as", "signals"],
  ["signals", "travel through", "media"],
  ["noise", "distorts", "signals"],
  ["noise", "flips bits, which are caught by", "err"],
  ["noise", "damages data, which can lead to", "loss"],
  ["media", "set the limits on", "delay"],
];

const STORIES = [
  ["Open a web page", [
    ["dns", "You type example.com. Your browser needs a number, so it asks DNS."],
    ["udp", "The question is tiny, so it usually goes by UDP, with no connection to set up first."],
    ["addr", "Back comes an IP address. Now there is somewhere to send to."],
    ["handshake", "Your computer and the server say hello, to open a TCP connection."],
    ["http", "Over that connection, the browser asks for the page."],
    ["ip", "The request goes into an IP packet, marked with both addresses."],
    ["frames", "To leave your laptop, the packet is wrapped in a frame and sent to your home router."],
    ["signals", "The frame crosses the air or the cable as a signal."],
    ["fwd", "Each router on the way reads the address and picks the next hop, until the packet arrives. The page comes back in the same way."],
  ]],
  ["A packet goes missing", [
    ["fwd", "A busy router is getting packets faster than it can send them on."],
    ["loss", "Its queue is full. The next packet has nowhere to go and is thrown away."],
    ["ip", "IP doesn’t tell anyone. It only promised to try."],
    ["acks", "The receiver can’t acknowledge what it never got, so the sender is left waiting."],
    ["timeout", "The sender’s clock runs out. It sends its copy again."],
    ["seq", "The sequence number shows the receiver exactly which gap this fills."],
    ["tcp", "TCP hands over the data, complete and in order. The program never knew."],
  ]],
  ["From one bit to the planet", [
    ["signals", "Two people, one wire. A single bit is sent as a signal."],
    ["noise", "Noise can flip it on the way."],
    ["err", "So add extra bits that reveal the damage."],
    ["acks", "Have the receiver answer: did it arrive in one piece?"],
    ["seq", "Answers get damaged too, so some data is sent twice. Numbers show which is a repeat."],
    ["timeout", "And if nothing comes back at all, wait a while, then send again."],
    ["pipe", "Across an ocean, waiting for every answer is far too slow. Send many at once."],
    ["rdt", "Put together, these rules give reliable delivery, over a network that promises nothing."],
  ]],
];

const ids = Object.keys(IDEAS), chart = $("#chart"), svg = $("#lines"), detail = $("#detail"), chip = {};
const name = (id) => IDEAS[id][1];
const state = { mode: "explore", pick: "tcp", story: 0, step: 0, from: "cookies", to: "noise" };

const KEY = "networks-map-known";
let known = new Set();
try { known = new Set(JSON.parse(localStorage.getItem(KEY) || "[]").filter((id) => IDEAS[id])); } catch { /* storage blocked or damaged: start empty */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify([...known])); } catch { /* ticks then last for this visit only */ } };

/* Build the rows */
for (const [key, [title, folder]] of Object.entries(LAYERS)) {
  const row = document.createElement("div");
  row.className = "layer l-" + key;
  row.innerHTML = `<a href="${L}${folder}/">${title}</a><div class="ideas"></div>`;
  for (const id of ids.filter((i) => IDEAS[i][0] === key)) {
    const b = chip[id] = document.createElement("button");
    b.type = "button"; b.className = "idea"; b.textContent = name(id);
    b.onclick = () => pick(id);
    row.lastChild.append(b);
  }
  chart.append(row);
}

/* Lines run between the middles of the buttons, which hide the ends */
const paths = LINKS.map(([a]) => {
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("class", "l-" + IDEAS[a][0]);
  svg.append(p);
  return p;
});
const storyLine = document.createElementNS("http://www.w3.org/2000/svg", "g");
svg.append(storyLine);
function curve(a, b) {
  const o = chart.getBoundingClientRect(), A = chip[a].getBoundingClientRect(), B = chip[b].getBoundingClientRect();
  const x1 = A.left + A.width / 2 - o.left, y1 = A.top + A.height / 2 - o.top, x2 = B.left + B.width / 2 - o.left, y2 = B.top + B.height / 2 - o.top;
  /* Ideas side by side: bow under the row, so the line isn't hidden by those in between */
  if (Math.abs(y1 - y2) < 8) return `M${x1} ${y1}C${x1} ${y1 + 46} ${x2} ${y1 + 46} ${x2} ${y2}`;
  const m = (y1 + y2) / 2;
  return `M${x1} ${y1}C${x1} ${m} ${x2} ${m} ${x2} ${y2}`;
}
function place() {
  LINKS.forEach(([a, , b], i) => paths[i].setAttribute("d", curve(a, b)));
  for (const p of storyLine.children) p.setAttribute("d", curve(p.dataset.a, p.dataset.b));
}

/* Shortest chain of links between two ideas, as link numbers */
function chain(from, to) {
  const came = { [from]: null }, queue = [from];
  while (queue.length && !(to in came)) {
    const at = queue.shift();
    LINKS.forEach(([a, , b], i) => {
      const next = a === at ? b : b === at ? a : null;
      if (next && !(next in came)) { came[next] = [at, i]; queue.push(next); }
    });
  }
  const out = [];
  for (let at = to; came[at]; at = came[at][0]) out.unshift(came[at][1]);
  return out;
}

const go = (id) => `<button type="button" class="go" data-go="${id}">${name(id)}</button>`;
/* In a list about one idea, that idea is plain bold text and the other one is the link */
const sentence = (i, self) => { const [a, words, b] = LINKS[i]; return `<li>${[a, b].map((id) => (id === self ? `<b>${name(id)}</b>` : go(id))).join(` ${words} `)}.</li>`; };
const tick = (id) => `<button type="button" data-know="${id}" aria-pressed="${known.has(id)}">${known.has(id) ? "Got it ✓" : "I get this"}</button>`;
const open = (id) => `<a class="btn main" href="${IDEAS[id][3]}">${IDEAS[id][4]}</a>`;

function render(scroll) {
  const { mode } = state;
  let main = state.pick, near = new Set(), on = new Set(), order = [];
  storyLine.replaceChildren();

  if (mode === "explore") {
    LINKS.forEach(([a, , b], i) => { if (a === main || b === main) { on.add(i); near.add(a === main ? b : a); } });
    detail.innerHTML = `<p class="where">${LAYERS[IDEAS[main][0]][0]} layer</p><h3>${name(main)}</h3><p>${IDEAS[main][2]}</p><ul>${[...on].map((i) => sentence(i, main)).join("")}</ul><div class="row">${open(main)}${tick(main)}</div>`;
  } else if (mode === "story") {
    const [title, steps] = STORIES[state.story], n = state.step;
    main = steps[n][0];
    order = steps.slice(0, n + 1).map((s) => s[0]);
    near = new Set(order);
    for (let i = 1; i <= n; i++) {
      const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
      p.dataset.a = order[i - 1]; p.dataset.b = order[i];
      p.setAttribute("class", "on l-" + IDEAS[order[i - 1]][0]);
      storyLine.append(p);
    }
    detail.innerHTML = `<p class="where">${title}: step ${n + 1} of ${steps.length}</p><h3>${name(main)}</h3><p>${steps[n][1]}</p>
      <div class="row"><button type="button" data-step="-1" ${n ? "" : "disabled"}>Back</button>${n < steps.length - 1 ? `<button type="button" class="main" data-step="1">Next</button>` : `<button type="button" class="main" data-step="${-n}">Start again</button>`}</div>
      <p class="small" style="margin:12px 0 0"><a href="${IDEAS[main][3]}">${IDEAS[main][4]}</a></p>`;
  } else {
    const steps = chain(state.from, state.to);
    main = state.to;
    on = new Set(steps);
    let at = state.from;
    order = [at];
    for (const i of steps) order.push(at = LINKS[i][0] === at ? LINKS[i][2] : LINKS[i][0]);
    near = new Set(order);
    detail.innerHTML = state.from === state.to
      ? `<h3>${name(main)}</h3><p>That’s the same idea twice. Pick two different ones.</p>`
      : `<p class="where">${steps.length === 1 ? "Directly linked" : steps.length + " links apart"}</p><h3>${name(state.from)} to ${name(state.to)}</h3><ol>${steps.map((i) => sentence(i)).join("")}</ol><p class="small" style="margin:0">Pick an idea on the map to change where the chain ends.</p>`;
  }

  detail.className = "detail l-" + IDEAS[main][0];
  svg.classList.add("focus");
  paths.forEach((p, i) => p.classList.toggle("on", on.has(i)));
  for (const id of ids) {
    const c = chip[id], isMain = id === main;
    c.setAttribute("aria-pressed", isMain);
    c.classList.toggle("near", !isMain && near.has(id));
    c.classList.toggle("dim", !isMain && !near.has(id));
    c.classList.toggle("known", known.has(id));
    if (order.includes(id)) c.dataset.n = order.lastIndexOf(id) + 1; else delete c.dataset.n;
  }
  for (const b of $$("#modes button")) b.setAttribute("aria-pressed", b.dataset.mode === mode);
  $$("#stories button").forEach((b, i) => b.setAttribute("aria-pressed", i === state.story));
  $("#storyTools").hidden = mode !== "story";
  $("#linkTools").hidden = mode !== "link";
  $("#from").value = state.from; $("#to").value = state.to;
  $("#known").textContent = known.size ? `You get ${known.size} of ${ids.length} ideas. Ticks are saved in this browser.` : "Press “I get this” on an idea to tick it off.";
  $("#forget").hidden = !known.size;
  /* Numbers and ticks change the width of buttons, so lines are placed last */
  place();
  if (scroll) chip[main].scrollIntoView({ block: "nearest", behavior: calm.matches ? "auto" : "smooth" });
}

function pick(id, scroll) {
  if (state.mode === "link") state.to = id;
  else { state.mode = "explore"; state.pick = id; }
  render(scroll);
}

/* Controls */
$("#stories").innerHTML = STORIES.map(([title], i) => `<button type="button" data-story="${i}">${title}</button>`).join("");
const options = Object.entries(LAYERS).map(([key, [title]]) => `<optgroup label="${title}">${ids.filter((i) => IDEAS[i][0] === key).map((i) => `<option value="${i}">${name(i)}</option>`).join("")}</optgroup>`).join("");
$("#from").innerHTML = $("#to").innerHTML = options;
$("#modes").onclick = (e) => { const b = e.target.closest("button"); if (b) { state.mode = b.dataset.mode; render(); } };
$("#stories").onclick = (e) => { const b = e.target.closest("button"); if (b) { state.story = +b.dataset.story; state.step = 0; render(true); } };
$("#from").onchange = (e) => { state.from = e.target.value; render(); };
$("#to").onchange = (e) => { state.to = e.target.value; render(); };
$("#surprise").onclick = () => {
  /* Only pairs with something in between */
  let a, b;
  do { [a, b] = [0, 0].map(() => ids[Math.floor(Math.random() * ids.length)]); } while (a === b || chain(a, b).length < 3);
  state.from = a; state.to = b; render();
};
$("#forget").onclick = () => { known.clear(); save(); render(); };
detail.onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  let again;
  if (b.dataset.go) { state.mode = "explore"; state.pick = b.dataset.go; render(true); }
  else if (b.dataset.step) { state.step += +b.dataset.step; render(true); again = "button.main"; }
  else if (b.dataset.know) {
    const id = b.dataset.know;
    if (known.delete(id)) { /* unticked */ } else { known.add(id); celebrate(b); }
    save(); render(); again = "[data-know]";
  }
  /* The panel was rebuilt, so hand keyboard focus back to the matching button */
  detail.scrollTop = 0;
  (again ? $(again, detail) : chip[state.pick]).focus({ preventScroll: true });
};

render();
new ResizeObserver(place).observe(chart);
document.fonts.ready.then(place);
