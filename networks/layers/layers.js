/* One toy per layer page. Each block runs only on the page that has its markup. */
const svgSize = (svg, h) => {
  const box = svg.parentElement, cs = getComputedStyle(box);
  const w = Math.max(280, box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
  svg.setAttribute("width", w);
  svg.setAttribute("height", h);
  return w;
};

/* Application: what a browser and a server actually say */
if ($("#http")) {
  const cases = {
    page: {
      req: "GET /index.html HTTP/1.1\nHost: example.com\nAccept: text/html",
      res: "HTTP/1.1 200 OK\nContent-Type: text/html\nContent-Length: 1256\n\n<html> ...the page... </html>",
      say: "200 OK: here is the page. The browser then asks for each picture and style sheet the page mentions, the same way.",
    },
    missing: {
      req: "GET /no-such-page HTTP/1.1\nHost: example.com",
      res: "HTTP/1.1 404 Not Found\nContent-Type: text/html\n\n<html> Sorry, nothing here </html>",
      say: "404 Not Found: the server is working, but has nothing at that path.",
    },
    again: {
      req: "GET /index.html HTTP/1.1\nHost: example.com\nIf-Modified-Since: Tue, 01 Dec 2026 10:00:00 GMT",
      res: "HTTP/1.1 304 Not Modified",
      say: "304 Not Modified: the browser already has a copy, and it is still current. One short line replaces the whole page.",
    },
    moved: {
      req: "GET /old-page HTTP/1.1\nHost: example.com",
      res: "HTTP/1.1 301 Moved Permanently\nLocation: /new-page",
      say: "301 Moved Permanently: the page has a new address. The browser asks again there, by itself.",
    },
  };
  let timer = 0;
  const show = (k) => {
    for (const b of $$("#http [data-k]")) b.setAttribute("aria-pressed", b.dataset.k === k);
    const { req, res, say } = cases[k];
    clearInterval(timer);
    $("#httpSay").textContent = say;
    if (calm.matches) { $("#req").textContent = req; $("#res").textContent = res; return; }
    let i = 0;
    $("#res").textContent = "";
    timer = setInterval(() => {
      i += 3;
      $("#req").textContent = req.slice(0, i);
      $("#res").textContent = i > req.length + 20 ? res.slice(0, i - req.length - 20) : "";
      if (i > req.length + res.length + 20) clearInterval(timer);
    }, 16);
  };
  $("#http").addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (b) show(b.dataset.k); });
  show("page");
}

/* Transport: port numbers pick the program */
if ($("#ports")) {
  const svg = $("#ports"), apps = [{ port: 443, name: "Web server" }, { port: 53, name: "DNS server" }, { port: 25, name: "Mail server" }];
  let seg = null, frame = 0;
  const draw = () => {
    const w = svgSize(svg, 300), right = w - 150;
    let out = `<rect x="0" y="20" width="96" height="260" rx="14" fill="var(--bg)" stroke="var(--line)"/><text class="b" x="48" y="152" text-anchor="middle">From the</text><text class="b" x="48" y="172" text-anchor="middle">network</text>`;
    apps.forEach((a, i) => {
      const y = 30 + i * 85, lit = seg && seg.port === a.port && seg.f >= 1;
      out += `<rect x="${right}" y="${y}" width="150" height="66" rx="14" fill="${lit ? "var(--pink)" : "var(--bg)"}" stroke="var(--pink)" stroke-width="1.5"/>
        <text class="b" x="${right + 75}" y="${y + 28}" text-anchor="middle" style="fill:${lit ? "var(--on-data)" : "var(--ink)"}">${a.name}</text>
        <text x="${right + 75}" y="${y + 50}" text-anchor="middle" style="fill:${lit ? "var(--on-data)" : "var(--soft)"}">port ${a.port}</text>`;
    });
    if (seg) {
      const i = apps.findIndex((a) => a.port === seg.port), ty = i < 0 ? 150 : 63 + i * 85;
      const f = Math.min(seg.f, i < 0 ? .6 : 1), x = 100 + (right - 170 - 100) * f + (i < 0 ? 0 : 70 * Math.max(0, f - .9) * 10), y = 150 + (ty - 150) * f;
      out += i < 0 && seg.f >= .6
        ? `<path d="M${x - 10} ${y - 10}l20 20m0-20l-20 20" stroke="var(--bad)" stroke-width="4" stroke-linecap="round"/>`
        : `<rect x="${x - 4}" y="${y - 16}" width="76" height="32" rx="8" fill="var(--pink)"/><text class="b" x="${x + 34}" y="${y + 5}" text-anchor="middle" style="fill:var(--on-data)">to ${seg.port}</text>`;
    }
    svg.innerHTML = out;
  };
  const send = (port) => {
    seg = { port, f: calm.matches ? 1 : 0 };
    const known = apps.find((a) => a.port === port);
    $("#portSay").textContent = known
      ? `The segment says “destination port ${port}”, so the transport layer hands it to the ${known.name.toLowerCase()}.`
      : `Nothing on this computer is listening on port ${port}, so the segment is thrown away.`;
    cancelAnimationFrame(frame);
    const start = performance.now();
    const tick = (t) => { seg.f = Math.min(1, Math.max(0, t - start) / 900); draw(); if (seg.f < 1) frame = requestAnimationFrame(tick); };
    calm.matches ? draw() : (frame = requestAnimationFrame(tick));
  };
  $("#portBtns").addEventListener("click", (e) => { const b = e.target.closest("[data-port]"); if (b) send(+b.dataset.port); });
  new ResizeObserver(draw).observe(svg.parentElement);
  send(443);
}

/* Network: find the cheapest path, and route around a cut */
if ($("#route")) {
  const svg = $("#route");
  const nodes = { You: [.06, .5], R1: [.28, .18], R2: [.3, .8], R3: [.52, .12], R4: [.55, .55], R5: [.76, .3], Server: [.94, .68] };
  const links = [["You", "R1", 2], ["You", "R2", 5], ["R1", "R3", 3], ["R1", "R4", 4], ["R2", "R4", 2], ["R3", "R5", 2], ["R4", "R5", 3], ["R4", "Server", 6], ["R5", "Server", 2], ["R2", "Server", 9]];
  const cut = new Set();
  let to = "Server", path = [], cost = 0, f = 0, frame = 0;
  const route = () => {
    const dist = { You: 0 }, prev = {}, todo = new Set(Object.keys(nodes));
    while (todo.size) {
      const u = [...todo].filter((n) => n in dist).sort((a, b) => dist[a] - dist[b])[0];
      if (!u) break;
      todo.delete(u);
      links.forEach(([a, b, c], i) => {
        if (cut.has(i) || (a !== u && b !== u)) return;
        const v = a === u ? b : a;
        if (!(v in dist) || dist[u] + c < dist[v]) { dist[v] = dist[u] + c; prev[v] = u; }
      });
    }
    path = [];
    if (to in dist) for (let n = to; n; n = prev[n]) path.unshift(n);
    cost = dist[to];
    $("#routeSay").textContent = path.length
      ? `Cheapest path: ${path.join(" → ")}, total cost ${cost}. Each router only knows which neighbour to pass the packet to next.`
      : `No path is left to ${to}. Every router would drop this packet.`;
    f = calm.matches ? 1 : 0;
    cancelAnimationFrame(frame);
    const start = performance.now();
    const tick = (t) => { f = Math.min(1, Math.max(0, t - start) / (500 * Math.max(1, path.length - 1))); draw(); if (f < 1) frame = requestAnimationFrame(tick); };
    calm.matches ? draw() : (frame = requestAnimationFrame(tick));
  };
  const draw = () => {
    const w = svgSize(svg, 340), P = (n) => [24 + nodes[n][0] * (w - 48), 30 + nodes[n][1] * 280];
    const on = (a, b) => path.some((n, i) => (n === a && path[i + 1] === b) || (n === b && path[i + 1] === a));
    let out = "";
    links.forEach(([a, b, c], i) => {
      const [x1, y1] = P(a), [x2, y2] = P(b), gone = cut.has(i);
      out += `<g data-link="${i}" style="cursor:pointer"><path d="M${x1} ${y1}L${x2} ${y2}" stroke="transparent" stroke-width="22"/>
        <path d="M${x1} ${y1}L${x2} ${y2}" stroke="${gone ? "var(--bad)" : on(a, b) ? "var(--pink)" : "var(--line)"}" stroke-width="${on(a, b) ? 5 : 3}" ${gone ? 'stroke-dasharray="6 6"' : ""}/>
        <text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 8}" text-anchor="middle" style="fill:var(--soft);paint-order:stroke;stroke:var(--plane);stroke-width:5px">${gone ? "cut" : c}</text></g>`;
    });
    for (const n of Object.keys(nodes)) {
      const [x, y] = P(n), end = n === "You" || n === "Server";
      out += `<g data-node="${n}" style="cursor:pointer"><circle cx="${x}" cy="${y}" r="${end ? 24 : 18}" fill="${n === to ? "var(--pink)" : "var(--bg)"}" stroke="var(--pink)" stroke-width="2"/>
        <text class="b" x="${x}" y="${y + 5}" text-anchor="middle" style="fill:${n === to ? "var(--on-data)" : "var(--ink)"};font-size:${end ? 12 : 13}px">${n}</text></g>`;
    }
    if (path.length > 1) {
      const k = f * (path.length - 1), i = Math.min(Math.floor(k), path.length - 2), [x1, y1] = P(path[i]), [x2, y2] = P(path[i + 1]), g = k - i;
      out += `<rect x="${x1 + (x2 - x1) * g - 13}" y="${y1 + (y2 - y1) * g - 9}" width="26" height="18" rx="5" fill="var(--blush)" stroke="var(--on-data)"/>`;
    }
    svg.innerHTML = out;
  };
  svg.addEventListener("click", (e) => {
    const n = e.target.closest("[data-node]"), l = e.target.closest("[data-link]");
    if (n && n.dataset.node !== "You") to = n.dataset.node;
    else if (l) { const i = +l.dataset.link; cut.has(i) ? cut.delete(i) : cut.add(i); }
    else return;
    route();
  });
  $("#routeReset").onclick = () => { cut.clear(); to = "Server"; route(); };
  new ResizeObserver(draw).observe(svg.parentElement);
  route();
}

/* Link: a parity bit catches one flipped bit, but not two */
if ($("#parity")) {
  const data = [1, 0, 0, 1, 0, 1, 1];
  const sent = [...data, data.reduce((a, b) => a ^ b, 0)];
  let got = [...sent];
  const draw = () => {
    $("#sentBits").innerHTML = sent.map((b, i) => `<span class="${i === 7 ? "par" : ""}">${b}</span>`).join("");
    $("#gotBits").innerHTML = got.map((b, i) => `<button type="button" data-i="${i}" class="${b !== sent[i] ? "flip" : ""} ${i === 7 ? "par" : ""}" aria-label="Bit ${i + 1}: ${b}. Click to flip.">${b}</button>`).join("");
    const flips = got.filter((b, i) => b !== sent[i]).length, odd = got.reduce((a, b) => a ^ b, 0);
    const v = $("#parityVerdict");
    v.className = "verdict " + (flips && !odd ? "warn" : "ok");
    v.textContent = !flips ? "Check passes. Nothing was damaged."
      : odd ? `Check fails: ${flips} bit${flips > 1 ? "s" : ""} flipped. The receiver throws the frame away.`
      : `Check passes, but ${flips} bits are wrong. An even number of flips cancels out, so parity misses it.`;
  };
  $("#gotBits").addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (!b) return; got[+b.dataset.i] ^= 1; draw(); $(`#gotBits [data-i="${b.dataset.i}"]`).focus(); });
  $("#parityReset").onclick = () => { got = [...sent]; draw(); };
  draw();
}

/* Physical: bits become a signal, and noise can flip them */
if ($("#wave")) {
  const svg = $("#wave");
  let seed = 3;
  const draw = () => {
    const ch = ($("#char").value || "A")[0], noise = +$("#noise").value / 100;
    $("#noiseV").textContent = Math.round(noise * 100) + "%";
    const bits = [...ch.charCodeAt(0).toString(2).padStart(8, "0").slice(-8)].map(Number);
    const rand = seeded(seed), per = 24;
    const w = svgSize(svg, 240), l = 10, r = w - 10, bw = (r - l) / 8, hi = 50, lo = 170, mid = (hi + lo) / 2;
    const level = (b) => (b ? hi : lo);
    let clean = `M${l} ${level(bits[0])}`, rough = "";
    const got = [];
    bits.forEach((b, i) => {
      if (i) clean += `V${level(b)}`;
      clean += `H${l + (i + 1) * bw}`;
      for (let k = 0; k <= per; k++) {
        const x = l + (i + k / per) * bw, y = level(b) + (rand() + rand() + rand() - 1.5) * noise * 230;
        rough += `${rough ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
        if (k === per / 2) got.push({ x, y, b: y < mid ? 1 : 0 });
      }
    });
    svg.innerHTML = `<path d="M${l} ${mid}H${r}" stroke="var(--soft)" stroke-dasharray="5 6"/><text x="${l}" y="${mid - 8}" style="fill:var(--soft)">threshold</text>
      <path d="${rough}" fill="none" stroke="var(--blush)" stroke-width="1.5" opacity=".75"/>
      <path d="${clean}" fill="none" stroke="var(--pink)" stroke-width="3"/>` +
      got.map((g, i) => `<circle cx="${g.x}" cy="${g.y}" r="6" fill="${g.b === bits[i] ? "var(--ink)" : "var(--bad)"}"/>`).join("") +
      bits.map((b, i) => `<text class="b" x="${l + (i + .5) * bw}" y="${hi - 22}" text-anchor="middle" style="fill:var(--pink)">${b}</text>`).join("");
    $("#readBits").innerHTML = got.map((g, i) => `<span class="${g.b !== bits[i] ? "bad" : ""}">${g.b}</span>`).join("");
    const wrong = got.filter((g, i) => g.b !== bits[i]).length, out = String.fromCharCode(parseInt(got.map((g) => g.b).join(""), 2));
    const v = $("#waveVerdict");
    v.className = "verdict " + (wrong ? "warn" : "ok");
    v.textContent = wrong ? `${wrong} bit${wrong > 1 ? "s" : ""} misread. The receiver gets ${/[!-~]/.test(out) ? `“${out}”` : "a different character"} instead of “${ch}”, and nothing at this layer notices.` : `Every bit read correctly: the receiver gets “${ch}”.`;
  };
  $("#char").oninput = $("#noise").oninput = draw;
  $("#reroll").onclick = () => { seed++; draw(); };
  new ResizeObserver(draw).observe(svg.parentElement);
  draw();
}
