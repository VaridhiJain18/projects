const say = (el, text, warn) => { el.textContent = text; el.classList.toggle("warn", !!warn); };
const time = (s) => (s < 1e-6 ? `${+(s * 1e9).toPrecision(2)} ns` : s < 1e-3 ? `${+(s * 1e6).toPrecision(2)} µs` : s < 1 ? `${+(s * 1e3).toPrecision(2)} ms` : s < 120 ? `${+s.toPrecision(2)} s` : s < 7200 ? `${Math.round(s / 60)} min` : `${Math.round(s / 3600)} hours`);

/* 1. Transmission against propagation */
{
  const SIZES = [[100, "100 B, a key press in a game"], [1500, "1.5 kB, one packet"], [1e4, "10 kB, an email"], [1e5, "100 kB, a small picture"], [1e6, "1 MB, a photo"], [1e7, "10 MB, a song"], [1e8, "100 MB, an app"], [1e9, "1 GB, a film"]];
  const RATES = [[1e5, "100 kbps"], [1e6, "1 Mbps"], [1e7, "10 Mbps"], [1e8, "100 Mbps"], [1e9, "1 Gbps"], [1e10, "10 Gbps"]];
  const FAR = [[10, "10 m, your room"], [1e3, "1 km, down the road"], [1e5, "100 km, the next city"], [1e6, "1,000 km, the next country"], [1e7, "10,000 km, across an ocean"], [72e6, "72,000 km, up to a satellite and back"]];
  let run = null;
  const read = () => {
    const [size, st] = SIZES[$("#size").value], [rate, rt] = RATES[$("#rate").value], [far, ft] = FAR[$("#far").value];
    /* 200,000 km/s in a cable; radio to a satellite goes at full light speed */
    return { tx: (size * 8) / rate, go: far / (far > 5e7 ? 3e8 : 2e8), rate, st, rt, ft };
  };
  const draw = () => {
    const { tx, go, rate, st, rt, ft } = read(), all = tx + go;
    $("#sizeV").textContent = st; $("#rateV").textContent = rt; $("#farV").textContent = ft;
    $("#split").innerHTML = `<i style="flex-grow:${(tx / all).toFixed(4)}" title="Putting bits on the link"></i><i style="flex-grow:${(go / all).toFixed(4)}" title="Travelling"></i>`;
    const bytes = Math.min(rate * go, tx * rate) / 8, inFlight = bytes < 1 ? "less than one byte" : bytes < 1e3 ? Math.round(bytes) + " bytes" : bytes < 1e6 ? Math.round(bytes / 1e3) + " kB" : Math.round(bytes / 1e6) + " MB";
    say($("#homeSay"), `${time(tx)} to put it on the link, then ${time(go)} to travel: ${time(all)} in all. ${tx > 3 * go ? "More bandwidth would help a lot." : go > 3 * tx ? "More bandwidth would barely help. Distance is the problem." : "Both matter here."} On the way at any moment: ${inFlight}${bytes < 1 ? "" : " at most"}.`);
    $("#data").style.width = 0;
  };
  const play = () => {
    const { tx, go } = read(), all = tx + go, start = performance.now(), LONG = calm.matches ? 1 : 3200;
    cancelAnimationFrame(run);
    const tick = (now) => {
      const t = Math.min(1, (now - start) / LONG) * all;
      const front = Math.min(1, t / go), back = Math.max(0, Math.min(1, (t - tx) / go));
      $("#data").style.left = back * 100 + "%"; $("#data").style.width = (front - back) * 100 + "%";
      if (t < all) run = requestAnimationFrame(tick);
    };
    run = requestAnimationFrame(tick);
  };
  for (const id of ["size", "rate", "far"]) $("#" + id).oninput = () => { cancelAnimationFrame(run); draw(); };
  $("#replay").onclick = play;
  draw();
}

/* 2. One queue, random arrivals, room for 30. Time is counted in packets sent. */
{
  const ROOM = 30;
  const simulate = (load, packets, seed) => {
    const rnd = seeded(seed), log = [];
    let now = 0, work = 0, wait = 0, lost = 0;
    for (let i = 0; i < packets; i++) {
      const gap = -Math.log(1 - rnd()) / load;
      now += gap; work = Math.max(0, work - gap);
      if (work > ROOM) lost++;
      else { wait += work; work += -Math.log(1 - rnd()); }
      log.push([now, work]);
    }
    return { log, wait: wait / Math.max(1, packets - lost), lost: lost / packets };
  };
  const CURVE = Array.from({ length: 23 }, (_, i) => { const load = .1 + i * .05; return [load, simulate(load, 30000, 5).wait]; });
  const draw = () => {
    const load = +$("#busy").value / 100, { log } = simulate(load, 260, 9), { wait, lost } = simulate(load, 30000, 5), span = 200;
    $("#busyV").textContent = Math.round(load * 100) + "%";
    const pts = log.filter(([t]) => t < span).map(([t, w]) => `L${((t / span) * 800).toFixed(1)} ${(170 - Math.min(1, w / (ROOM + 4)) * 165).toFixed(1)}`).join("");
    const end = Math.min(span, log[log.length - 1][0]) / span * 800;
    $("#line").innerHTML = `<path d="M0 170${pts}L${end} 170Z"/><path class="drop" d="M0 ${170 - (ROOM / (ROOM + 4)) * 165}H800" stroke-dasharray="6 6"/>`;
    const X = (l) => 30 + ((l - .1) / 1.1) * 740, Y = (w) => 190 - (w / 30) * 175;
    $("#curve").innerHTML = `<path d="M${CURVE.map(([l, w]) => `${X(l)} ${Y(w).toFixed(1)}`).join("L")}"/><circle cx="${X(load)}" cy="${Y(wait)}" r="9"/><text x="30" y="212">10% busy</text><text x="${X(1)}" y="212" text-anchor="middle">100%</text>`;
    say($("#busySay"), `At ${Math.round(load * 100)}%, a packet waits behind ${wait < .95 ? "less than one other" : `about ${wait.toFixed(wait < 10 ? 1 : 0)} others`} on average. ${lost > .0005 ? `${(lost * 100).toFixed(lost < .01 ? 1 : 0)}% are thrown away, because the queue is full.` : load < .7 ? "Nobody would notice." : "The link still has time to spare, but the wait is climbing fast."}`, load >= .85);
  };
  $("#busy").oninput = draw;
  draw();
}

/* 3. Cutting a message up. Each link sends one packet at a time, and only after it has fully arrived. */
{
  const MSG = 12000, HEAD = 40, LINKS = 3;
  const one = (p) => ((MSG / p + HEAD) * 8) / 1000, total = (p) => (p + LINKS - 1) * one(p); /* ms */
  const draw = () => {
    const p = +$("#pieces").value, t = one(p), scale = 720 / total(1);
    $("#cutV").textContent = p;
    let s = "";
    for (let l = 0; l < LINKS; l++) {
      s += `<text x="4" y="${46 + l * 56}">Link ${l + 1}</text>`;
      for (let i = 0; i < p; i++) {
        const x = 70 + (i + l) * t * scale, w = t * scale;
        s += `<rect class="${i % 2 ? "b" : ""}" x="${x.toFixed(2)}" y="${22 + l * 56}" width="${w.toFixed(2)}" height="36"/><rect class="h" x="${x.toFixed(2)}" y="${22 + l * 56}" width="${((w * HEAD) / (MSG / p + HEAD)).toFixed(2)}" height="36"/>`;
      }
    }
    $("#gantt").innerHTML = s;
    const now = total(p), over = Math.round((100 * HEAD * p) / (MSG + HEAD * p));
    say($("#cutSay"), p === 1 ? `${Math.round(now)} ms. Only one link is ever busy.` : `${Math.round(now)} ms, ${(total(1) / now).toFixed(1)} times faster than one big packet. ${over > 14 ? `But headers are now ${over}% of everything sent.` : ""}`, p === 1 || over > 14);
  };
  $("#pieces").oninput = draw;
  $("#best").onclick = () => { let b = 1; for (let p = 2; p <= 100; p++) if (total(p) < total(b)) b = p; $("#pieces").value = b; draw(); };
  draw();
}

/* 4. The slowest link decides */
{
  const SETS = [[["Your Wi-Fi", 300], ["Your internet plan", 50], ["Backbone", 1e4], ["Server", 1e3]], [["Your Wi-Fi", 40], ["Your internet plan", 500], ["Backbone", 1e4], ["Server", 1e3]], [["Phone signal", 80], ["Mobile mast", 1e3], ["Backbone", 1e4], ["Busy server", 5]]];
  let n = 0, links, done;
  const speed = (v) => (v >= 1e3 ? v / 1e3 + " Gbps" : v + " Mbps"), slowest = () => Math.min(...links.map((l) => l[1]));
  const draw = () => {
    const neck = slowest();
    $("#pipes").innerHTML = links.map(([name, v], i) => `${i ? "<i></i>" : ""}<button type="button" data-i="${i}" ${done === null ? "" : "disabled"} class="${i === done ? "now" : done !== null && v === neck ? "neck" : ""}" style="--h:${40 + Math.log10(v) * 33}px"><b>${speed(v)}<small>${name}</small></b></button>`).join("");
  };
  const load = () => { links = SETS[n].map((l) => [...l]); done = null; draw(); say($("#pipeSay"), `Right now you get ${speed(slowest())} from end to end. Click a link to upgrade it.`); };
  $("#pipes").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b || done !== null) return;
    const before = slowest();
    done = +b.dataset.i; links[done][1] *= 10;
    const after = slowest(), neck = links.find((l) => l[1] === after)[0];
    draw();
    say($("#pipeSay"), after === before ? `Still ${speed(after)}. ${links[done][0]} was never the problem; the amber link is.` : `From ${speed(before)} to ${speed(after)}. ${links.findIndex((l) => l[1] === after) === done ? "It is still the slowest link, but a far better one." : `Now the slowest link is: ${neck}. There is always one.`}`, after === before);
    if (after > before) celebrate($("#pipes").children[done * 2]);
  };
  $("#pipeNew").onclick = () => { n = (n + 1) % SETS.length; load(); };
  load();
}
