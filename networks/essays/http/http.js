/* HTTP essay. */

/* ---------- Anatomy of a request and a reply ---------- */
const LINES = {
  Request: [
    ["GET /cats.html HTTP/1.1", "The request line: a method (GET means “give me”), what you want, and the version of HTTP you speak."],
    ["Host: www.example.com", "Which website you mean. One server can hold many sites at the same address, so this line is required."],
    ["User-Agent: Firefox", "Which browser is asking. Servers may use it to send a version that suits it."],
    ["Connection: keep-alive", "“Leave the connection open, I have more to ask.” In HTTP/1.1 this is the default anyway."],
  ],
  Reply: [
    ["HTTP/1.1 200 OK", "The status line. 200s mean it worked, 300s mean look elsewhere, 400s mean you made a mistake, 500s mean the server did."],
    ["Content-Type: text/html", "What kind of thing this is, so the browser knows whether to draw a page, show a picture or play a sound."],
    ["Content-Length: 5120", "How many bytes follow. On a connection that stays open, this is how the browser knows where the reply ends."],
    ["ETag: \"v1\"", "A label for this exact version of the page. It pays off later, in “Has it changed?”"],
    ["<html>…", "After a blank line comes the page itself. Everything above it was about the page."],
  ],
};
const msg = $("#msg");
for (const [title, lines] of Object.entries(LINES)) {
  const h = document.createElement("h3");
  h.textContent = title;
  msg.append(h);
  for (const [text, why] of lines) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    if (title === "Reply") b.className = "re";
    b.addEventListener("click", () => {
      $$("button", msg).forEach((o) => o.setAttribute("aria-pressed", o === b));
      $("#lineSay").textContent = why;
    });
    msg.append(b);
  }
}
$("button", msg).click();

/* ---------- Race: four ways to load a page ----------
   Each strategy returns one row per file: [[kind, from, to], ...] in milliseconds. */
const BATCH = 6;
const WAYS = [
  ["A new connection for every file", (R, n, D) => {
    const rows = [];
    for (let i = 0, t = 0; i <= n; i++, t += 2 * R + D) rows.push([["open", t, t + R], ["wait", t + R, t + 2 * R], ["load", t + 2 * R, t + 2 * R + D]]);
    return rows;
  }],
  ["Six new connections at a time", (R, n, D) => {
    const rows = [[["open", 0, R], ["wait", R, 2 * R], ["load", 2 * R, 2 * R + D]]];
    for (let i = 0, t = 2 * R + D; i < n; i += BATCH) {
      const k = Math.min(BATCH, n - i), end = t + 2 * R + k * D;
      for (let j = 0; j < k; j++) rows.push([["open", t, t + R], ["wait", t + R, t + 2 * R], ["load", t + 2 * R, end]]);
      t = end;
    }
    return rows;
  }],
  ["One connection, reused", (R, n, D) => {
    const rows = [[["open", 0, R], ["wait", R, 2 * R], ["load", 2 * R, 2 * R + D]]];
    for (let i = 0, t = 2 * R + D; i < n; i++, t += R + D) rows.push([["wait", t, t + R], ["load", t + R, t + R + D]]);
    return rows;
  }],
  ["One connection, ask for everything at once", (R, n, D) => {
    const rows = [[["open", 0, R], ["wait", R, 2 * R], ["load", 2 * R, 2 * R + D]]], t = 2 * R + D;
    for (let i = 0; i < n; i++) rows.push([["wait", t, t + R + i * D], ["load", t + R + i * D, t + R + (i + 1) * D]]);
    return rows;
  }],
];
const COLOUR = { open: "var(--soft)", wait: "var(--pink)", load: "var(--mint)" };
const pretty = (ms) => ms >= 1000 ? (ms / 1000).toFixed(2) + " s" : Math.round(ms) + " ms";
let raceRun = 0;

$("#lanes").innerHTML = WAYS.map(([name]) => `<div class="lane"><div class="lane-head"><span>${name}</span><b></b></div><svg preserveAspectRatio="none" aria-hidden="true"></svg></div>`).join("");
const lanes = $$(".lane");

function race(animate) {
  const id = ++raceRun, R = +$("#rtt").value, n = +$("#pics").value, D = +$("#dl").value;
  $("#rttV").textContent = R + " ms";
  $("#picsV").textContent = n;
  $("#dlV").textContent = D + " ms";
  const all = WAYS.map(([, plan]) => plan(R, n, D)), ends = all.map((rows) => Math.max(...rows.map((r) => r.at(-1)[2]))), longest = Math.max(...ends);
  all.forEach((rows, i) => {
    const svg = $("svg", lanes[i]), H = rows.length * 6 + 4;
    svg.setAttribute("viewBox", `0 0 1000 ${H}`);
    svg.style.height = H + "px";
    svg.innerHTML = `<clipPath id="clip${i}"><rect width="1000" height="${H}"/></clipPath><g clip-path="url(#clip${i})">` +
      rows.map((row, y) => row.map(([kind, a, b]) => `<rect x="${(a / longest) * 1000}" y="${y * 6 + 3}" width="${((b - a) / longest) * 1000}" height="4" fill="${COLOUR[kind]}"/>`).join("")).join("") + "</g>";
  });
  const finish = () => {
    const ratio = ends[0] / ends[3];
    $("#raceSay").textContent = `Same files, same cables. Asking for everything at once is ${ratio.toFixed(1)} times as fast as a new connection each time.`;
  };
  const show = (now) => ends.forEach((end, i) => {
    $("clipPath rect", lanes[i]).setAttribute("width", (now / longest) * 1000);
    const b = $("b", lanes[i]);
    b.textContent = pretty(Math.min(now, end));
    b.classList.toggle("done", now >= end);
  });
  if (!animate || calm.matches) { show(longest); finish(); return; }
  $("#raceSay").textContent = "";
  const length = 4500, start = performance.now();
  (function frame(now) {
    if (id !== raceRun) return;
    const t = Math.min(1, Math.max(0, (now - start) / length));
    show(t * longest);
    if (t < 1) requestAnimationFrame(frame); else finish();
  })(start);
}
$("#raceGo").addEventListener("click", () => race(true));
for (const k of ["rtt", "pics", "dl"]) $("#" + k).addEventListener("input", () => race(false));
race(false);

/* ---------- Cookies ---------- */
let notebook = [], cookie = null, nextId = 41;
function drawNotebook(now) {
  $("#book").innerHTML = notebook.map((v) => `<li class="${v === now ? "you" : ""}">Visitor ${v.id}: ${v.items.join(", ")}</li>`).reverse().join("") || `<li>Empty</li>`;
  $("#basket").innerHTML = now ? now.items.map((i) => `<span>${i}</span>`).join("") : "<em>Empty</em>";
}
function cookieStart() {
  notebook = []; cookie = null; nextId = 41;
  $("#cReq").textContent = $("#cRes").textContent = "";
  drawNotebook(null);
  cookieSay($("#useCookies").checked ? "Cookies are on. Add two things." : "Cookies are off. Add two things and watch your basket.");
}
function cookieSay(text, warn) { $("#cSay").textContent = text; $("#cSay").classList.toggle("warn", !!warn); }
$$("[data-item]").forEach((b) => b.addEventListener("click", () => {
  const on = $("#useCookies").checked, item = b.dataset.item, sent = on && cookie;
  let who = sent ? notebook.find((v) => v.id === cookie) : null;
  const known = !!who;
  if (!who) notebook.push(who = { id: nextId++, items: [] });
  who.items.push(item);
  if (on) cookie = who.id;
  $("#cReq").textContent = `POST /basket/${item} HTTP/1.1\nHost: shop.example.com${sent ? `\nCookie: id=${who.id}` : ""}`;
  $("#cRes").textContent = `HTTP/1.1 200 OK${on && !known ? `\nSet-Cookie: id=${who.id}` : ""}\n\nYour basket: ${who.items.join(", ")}`;
  drawNotebook(who);
  if (known) cookieSay(`Your browser showed ID ${who.id}, so the server found your basket.`);
  else if (on) cookieSay(`A new face. The server writes down visitor ${who.id} and gives you that number to keep.`);
  else if (notebook.length > 1) cookieSay(`The server thinks you are a new visitor, number ${who.id}. Your last item is gone. Turn cookies on.`, true);
  else cookieSay("So far so good. Now add something else.");
}));
$("#clearCookie").addEventListener("click", () => {
  if (!cookie) return cookieSay("You have no cookie to delete.");
  const old = cookie;
  cookie = null;
  $("#cReq").textContent = $("#cRes").textContent = "";
  drawNotebook(null);
  cookieSay(`Your number is gone. Basket ${old} is still in the notebook, but nothing links it to you.`, true);
});
$("#useCookies").addEventListener("change", cookieStart);
cookieStart();

/* ---------- Conditional GET ---------- */
const PAGE = 500, HEADERS = 0.5;  // kilobytes
let mine, theirs, withCopy, without;
const kb = (v) => v >= 1000 ? (v / 1000).toFixed(1) + " MB" : v + " kB";
function drawCopies() {
  $("#mine").textContent = mine ? "Version " + mine : "None";
  $("#mine").classList.toggle("old", !!mine && mine !== theirs);
  $("#theirs").textContent = "Version " + theirs;
  $("#withV").textContent = kb(withCopy);
  $("#noV").textContent = kb(without);
  const most = Math.max(without, 4 * PAGE);
  $("#withB").style.width = (withCopy / most) * 100 + "%";
  $("#noB").style.width = (without / most) * 100 + "%";
}
function cacheStart() {
  mine = 0; theirs = 1; withCopy = without = 0;
  $("#gReq").textContent = $("#gRes").textContent = "";
  $("#gSay").textContent = "Open the page, then open it again.";
  drawCopies();
}
$("#visit").addEventListener("click", () => {
  const same = mine === theirs, had = mine;
  $("#gReq").textContent = `GET /news.html HTTP/1.1\nHost: www.example.com${had ? `\nIf-None-Match: "v${had}"` : ""}`;
  $("#gRes").textContent = same ? `HTTP/1.1 304 Not Modified\nETag: "v${theirs}"\n\n(no page sent)` : `HTTP/1.1 200 OK\nETag: "v${theirs}"\n\n(${PAGE} kB of page)`;
  withCopy += HEADERS + (same ? 0 : PAGE);
  without += HEADERS + PAGE;
  mine = theirs;
  drawCopies();
  $("#gSay").textContent = same ? "Unchanged, so half a kilobyte of reply was enough. Your browser shows its own copy."
    : had ? "It had changed, so the server sent the new version straight away. No second question needed." : "First visit, so the whole page comes down. Your browser keeps a copy, with its label.";
});
$("#edit").addEventListener("click", () => {
  theirs++;
  drawCopies();
  $("#gSay").textContent = mine ? "Your copy is out of date now, but your browser does not know it yet. Open the page." : "The page changed before you ever saw it.";
});
$("#cacheReset").addEventListener("click", cacheStart);
cacheStart();
