/* Effects shared by every page. Each one switches itself on only if its markup is present.
   Colours come from the CSS variables around each element, so every topic and layer keeps its own palette. */
(() => {
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TAU = Math.PI * 2;

  /* Read a CSS colour variable as seen from el, as an rgb() string a canvas understands. */
  const colour = (el, name) => {
    const probe = document.createElement("i");
    probe.style.color = `var(${name})`;
    el.append(probe);
    const c = getComputedStyle(probe).color;
    probe.remove();
    return c;
  };
  const palette = (el) => ({
    P: colour(el, "--pink"), B: colour(el, "--blush"), M: colour(el, "--mint"),
    V: colour(el, "--mauve"), N: colour(el, "--plane"), L: colour(el, "--line"),
  });

  /* Run fn every frame, but only while el is on screen. */
  const whileVisible = (el, fn) => {
    let id = 0;
    const tick = (t) => { fn(t); id = requestAnimationFrame(tick); };
    new IntersectionObserver(([e]) => {
      cancelAnimationFrame(id);
      if (e.isIntersecting) id = requestAnimationFrame(tick);
    }).observe(el);
  };

  /* Live network: packets hop between nodes. A click floods packets outwards. */
  for (const cv of $$(".net")) {
    const hero = cv.parentElement, c = cv.getContext("2d");
    let nodes = [], packets = [], extra = [], w = 0, h = 0, last = 0, C;
    const mouse = { x: -999, y: -999 };

    const build = () => {
      C = palette(hero);
      const d = Math.min(devicePixelRatio || 1, 2);
      w = hero.clientWidth; h = hero.clientHeight;
      cv.width = w * d; cv.height = h * d;
      c.setTransform(d, 0, 0, d, 0, 0);
      const step = clamp(w / 10, 88, 135), cols = Math.ceil(w / step), rows = Math.ceil(h / step);
      nodes = [];
      for (let y = 0; y <= rows; y++) for (let x = 0; x <= cols; x++) {
        const ax = (x + (Math.random() - .5) * .8) * step, ay = (y + (Math.random() - .5) * .8) * step;
        nodes.push({ ax, ay, x: ax, y: ay, p: Math.random() * TAU, glow: 0, heat: 0, big: Math.random() < .13, near: [] });
      }
      nodes.forEach((n) => {
        const close = nodes.filter((m) => m !== n).sort((a, b) => Math.hypot(a.ax - n.ax, a.ay - n.ay) - Math.hypot(b.ax - n.ax, b.ay - n.ay)).slice(0, 3);
        for (const m of close) if (!n.near.includes(m)) { n.near.push(m); m.near.push(n); }
      });
      packets = Array.from({ length: Math.round(nodes.length / 4) }, () => {
        const from = nodes[Math.floor(Math.random() * nodes.length)];
        return { from, to: from.near[0], f: Math.random(), mint: Math.random() < .3 };
      });
    };
    const flood = (x, y) => {
      const start = nodes.reduce((a, b) => (Math.hypot(a.x - x, a.y - y) < Math.hypot(b.x - x, b.y - y) ? a : b));
      const seen = new Set([start]);
      start.glow = 1;
      for (const to of start.near) { seen.add(to); packets.push({ from: start, to, f: 0, mint: true, seen, hops: 5 }); }
    };
    const draw = (t) => {
      const dt = Math.min(t - last, 50); last = t;
      c.clearRect(0, 0, w, h);
      for (const n of nodes) {
        n.x = n.ax + Math.sin(t / 2600 + n.p) * 9; n.y = n.ay + Math.cos(t / 3100 + n.p) * 9;
        n.heat = clamp(1 - Math.hypot(n.x - mouse.x, n.y - mouse.y) / 210);
        n.glow = Math.max(0, n.glow - dt / 700);
      }
      for (const n of nodes) for (const m of n.near) if (n.ax < m.ax || (n.ax === m.ax && n.ay < m.ay)) {
        const heat = Math.max(n.heat, m.heat);
        c.strokeStyle = heat > .05 ? C.P : C.V; c.globalAlpha = .55 + heat * .45; c.lineWidth = 1.2 + heat;
        c.beginPath(); c.moveTo(n.x, n.y); c.lineTo(m.x, m.y); c.stroke();
      }
      c.globalAlpha = 1;
      for (const n of nodes) {
        c.fillStyle = n.glow > .05 ? C.M : n.big ? C.B : C.P;
        c.beginPath(); c.arc(n.x, n.y, (n.big ? 7 : 3.5) + n.glow * 7 + n.heat * 3, 0, TAU); c.fill();
      }
      packets = packets.filter((p) => {
        p.f += dt / (p.hops ? 420 : 1500);
        if (p.f >= 1) {
          p.to.glow = Math.max(p.to.glow, p.hops ? 1 : .25);
          if (p.hops) {
            if (p.hops > 1) for (const to of p.to.near) if (!p.seen.has(to)) { p.seen.add(to); extra.push({ from: p.to, to, f: 0, mint: true, seen: p.seen, hops: p.hops - 1 }); }
            return false;
          }
          const next = p.to.near.filter((m) => m !== p.from);
          [p.from, p.to, p.f] = [p.to, next.length ? next[Math.floor(Math.random() * next.length)] : p.from, 0];
        }
        const x = p.from.x + (p.to.x - p.from.x) * p.f, y = p.from.y + (p.to.y - p.from.y) * p.f;
        c.save(); c.translate(x, y); c.rotate(Math.atan2(p.to.y - p.from.y, p.to.x - p.from.x));
        c.fillStyle = p.mint ? C.M : C.B; c.beginPath(); c.roundRect(-8, -4.5, 16, 9, 3); c.fill(); c.restore();
        return true;
      });
      packets.push(...extra.splice(0));
    };
    build();
    let seenW = w;
    new ResizeObserver(() => {
      if (hero.clientWidth === seenW && Math.abs(hero.clientHeight - h) < 120) return;
      seenW = hero.clientWidth; build(); if (calm) draw(0);
    }).observe(hero);
    if (calm) { draw(0); continue; }
    hero.addEventListener("pointermove", (e) => { const r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; });
    hero.addEventListener("pointerleave", () => { mouse.x = mouse.y = -999; });
    hero.addEventListener("click", (e) => {
      if (e.target.closest("a, button, input, .toy")) return;
      const r = cv.getBoundingClientRect();
      flood(e.clientX - r.left, e.clientY - r.top);
    });
    whileVisible(hero, draw);
  }

  /* Live market: a price that wanders, drawn as candles. A click is a big order that moves it. */
  for (const cv of $$(".market")) {
    const hero = cv.parentElement, c = cv.getContext("2d"), W = 34;
    let w = 0, h = 0, C, bars = [], price = 0, shift = 0, last = 0, push = 0, aim = 0;
    const move = () => { price += (Math.random() - .5) * 13 - price * .012 + push * .22; push *= .78; const b = bars[bars.length - 1]; b.c = price; b.h = Math.max(b.h, price); b.l = Math.min(b.l, price); };
    const add = () => { bars.push({ o: price, c: price, h: price, l: price }); if (bars.length > w / W + 3) bars.shift(); };
    const build = () => {
      C = palette(hero); C.D = colour(hero, "--bad");
      const d = Math.min(devicePixelRatio || 1, 2);
      w = hero.clientWidth; h = hero.clientHeight; cv.width = w * d; cv.height = h * d; c.setTransform(d, 0, 0, d, 0, 0);
      bars = []; price = 0; for (let i = 0; i < w / W + 3; i++) { add(); for (let k = 0; k < 9; k++) move(); }
    };
    const draw = (t) => {
      const dt = Math.min(t - last, 50); last = t;
      shift += dt / 1500;
      if (Math.random() < dt / 110) move();
      if (shift >= 1) { shift -= 1; add(); }
      aim += (price * .5 - aim) * dt / 900;
      c.clearRect(0, 0, w, h);
      const y = (p) => h * .5 - (p - aim) * Math.min(2.6, h / 260), x = (i) => w - (bars.length - i - 1 + shift) * W + W * .4;
      c.strokeStyle = C.L; c.lineWidth = 1;
      for (let g = -6; g < 7; g++) { const gy = y(Math.round(aim / 40) * 40 + g * 40); c.beginPath(); c.moveTo(0, gy); c.lineTo(w, gy); c.stroke(); }
      bars.forEach((b, i) => {
        const up = b.c >= b.o, top = y(Math.max(b.o, b.c)), tall = Math.max(4, Math.abs(y(b.o) - y(b.c)));
        c.fillStyle = c.strokeStyle = up ? C.M : C.D; c.lineWidth = 2;
        c.beginPath(); c.moveTo(x(i), y(b.h)); c.lineTo(x(i), y(b.l)); c.stroke();
        c.beginPath(); c.roundRect(x(i) - W * .3, top, W * .6, tall, 3); c.fill();
      });
      c.setLineDash([7, 7]); c.strokeStyle = C.P; c.lineWidth = 2; c.beginPath(); c.moveTo(0, y(price)); c.lineTo(w, y(price)); c.stroke(); c.setLineDash([]);
    };
    build();
    let seenW = w;
    new ResizeObserver(() => { if (hero.clientWidth === seenW && Math.abs(hero.clientHeight - h) < 120) return; seenW = hero.clientWidth; build(); if (calm) draw(0); }).observe(hero);
    if (calm) { draw(0); continue; }
    hero.addEventListener("click", (e) => { if (!e.target.closest("a, button, input, .toy")) push = e.clientY - cv.getBoundingClientRect().top < h / 2 ? 60 : -60; });
    whileVisible(hero, draw);
  }

  /* Letter portal. In HTML: <section class="portal" data-word="NETWORKS" data-at="2">,
     where data-at is the letter to dive through (pick one with a solid upright, like T or I). */
  for (const sec of $$(".portal")) {
    const box = $(".portal-sticky", sec), svg = $(".portal-mask", sec), copy = $(".portal-copy", sec);
    const word = sec.dataset.word, at = +sec.dataset.at, id = "pm" + Math.random().toString(36).slice(2);
    let W = 0, H = 0, cx = 0, cy = 0, last = -1;
    const build = () => {
      W = box.clientWidth; H = box.clientHeight;
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      svg.innerHTML = `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fff"/><text class="pw" x="${W / 2}" text-anchor="middle" fill="#000">${word}</text></mask></defs>
        <rect width="${W}" height="${H}" fill="var(--bg)" mask="url(#${id})"/><text class="pw outline" x="${W / 2}" text-anchor="middle">${word}</text>`;
      const texts = $$("text", svg);
      texts.forEach((t) => t.setAttribute("font-size", 100));
      const size = Math.min((100 * W * .92) / texts[1].getComputedTextLength(), H * .42), y = H * .44 + size * .35;
      texts.forEach((t) => { t.setAttribute("font-size", size); t.setAttribute("y", y); });
      /* Per-letter measuring calls are unreliable for condensed fonts, so measure whole prefixes instead */
      const t = texts[1], width = (s) => { t.textContent = s; return t.getComputedTextLength(); };
      const len = width(word), a = width(word.slice(0, at)), b = width(word.slice(0, at + 1));
      t.textContent = word;
      cx = W / 2 - len / 2 + (a + b) / 2;
      cy = y - size * .36;
      last = -1; draw();
    };
    const draw = () => {
      const r = sec.getBoundingClientRect(), p = calm ? 0 : clamp(-r.top / Math.max(1, r.height - innerHeight));
      if (p === last) return;
      last = p;
      const z = smooth((p - .08) / .72), s = Math.exp(z * Math.log(160)), f = Math.min(1, z * 1.6);
      const mx = W / 2 + (cx - W / 2) * f, my = H / 2 + (cy - H / 2) * f;
      /* Scale the drawn word as one picture. Re-laying out huge SVG text misplaces the letters in Chrome. */
      svg.style.transformOrigin = `${mx}px ${my}px`;
      svg.style.transform = `translate(${W / 2 - mx}px, ${H / 2 - my}px) scale(${s})`;
      svg.style.opacity = 1 - smooth((p - .8) / .1);
      if (copy) copy.style.opacity = 1 - smooth(p / .1);
      box.style.setProperty("--dim", smooth((p - .84) / .16));
    };
    /* Measure again once the display font arrives, or the dive aims at the wrong letter */
    document.fonts.load('800 100px "Bricolage Grotesque"').then(build, build);
    document.fonts.addEventListener("loadingdone", build);
    let seenW = 0;
    new ResizeObserver(() => { if (box.clientWidth !== seenW) { seenW = box.clientWidth; build(); } }).observe(box);
    if (!calm) whileVisible(sec, draw);
  }

  /* Generated pictures for the panels, from fixed seeds so they never change */
  const seeded = (s) => () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const art = {
    /* Packets and replies crossing between two computers */
    ladder(c, w, h, r, C) {
      c.lineWidth = 5;
      for (let i = -2; i < 15; i++) {
        const y = i * h / 13, lost = i % 6 === 3;
        c.strokeStyle = C.P; c.beginPath(); c.moveTo(0, y); c.lineTo(lost ? w * .55 : w, y + h * (lost ? .1 : .18)); c.stroke();
        c.strokeStyle = i % 2 ? C.V : C.M; c.beginPath(); c.moveTo(w, y + h * .05); c.lineTo(0, y + h * .23); c.stroke();
        const f = .15 + r() * .3;
        c.fillStyle = C.B; c.save(); c.translate(w * f, y + h * .18 * f); c.rotate(Math.atan2(h * .18, w)); c.beginPath(); c.roundRect(-34, -19, 68, 38, 9); c.fill(); c.restore();
      }
    },
    /* One bit, checked and answered, growing into many */
    steps(c, w, h, r, C) {
      const n = 7;
      for (let i = 0; i < n; i++) {
        const bw = w * (.16 + i * .12), y = h * (.08 + i * .125);
        c.fillStyle = i === n - 1 ? C.M : i % 2 ? C.V : C.P;
        c.beginPath(); c.roundRect(w * .06, y, bw, h * .09, 14); c.fill();
        c.fillStyle = C.B; c.beginPath(); c.arc(w * .06 + bw + 34, y + h * .045, 14, 0, TAU); c.fill();
      }
    },
    /* Queues filling up at a row of routers */
    queues(c, w, h, r, C) {
      const rows = 9, rh = h / rows;
      for (let y = 0; y < rows; y++) {
        const n = 3 + Math.floor(r() * 8);
        for (let x = 0; x < 12; x++) {
          c.fillStyle = x < n ? (r() < .16 ? C.M : r() < .3 ? C.B : C.P) : C.L;
          c.beginPath(); c.roundRect(x * w / 12 + 7, y * rh + 11, w / 12 - 14, rh - 22, 12); c.fill();
        }
      }
    },
    /* A price going up, with a few scares on the way */
    candles(c, w, h, r, C) {
      const n = 17; let p = h * .84;
      for (let i = 0; i < n; i++) {
        const up = r() < .64, size = h * (.05 + r() * .12), o = p, e = up ? p - size : p + size * .7, x = (i + .5) * w / n;
        c.strokeStyle = c.fillStyle = up ? (i % 4 === 1 ? C.M : C.P) : C.V; c.lineWidth = 5;
        c.beginPath(); c.moveTo(x, Math.min(o, e) - 26); c.lineTo(x, Math.max(o, e) + 26); c.stroke();
        c.beginPath(); c.roundRect(x - w / n * .33, Math.min(o, e), w / n * .66, Math.abs(o - e), 9); c.fill();
        p = Math.min(h * .9, Math.max(h * .14, e));
      }
    },
    /* Ideas linked to ideas */
    map(c, w, h, r, C) {
      const pts = Array.from({ length: 26 }, (_, i) => { const a = i * 2.39996, d = Math.sqrt(i / 26) * .62; return [w * (.5 + Math.cos(a) * d * .85), h * (.5 + Math.sin(a) * d * .85), 12 + r() * 24]; });
      c.lineWidth = 5; c.strokeStyle = C.V;
      pts.forEach((p, i) => { for (const k of [3, 5, 8]) if (pts[i - k]) { c.beginPath(); c.moveTo(p[0], p[1]); c.quadraticCurveTo(w / 2, h / 2, pts[i - k][0], pts[i - k][1]); c.stroke(); } });
      pts.forEach((p, i) => { c.fillStyle = i % 7 === 3 ? C.M : i % 3 ? C.P : C.B; c.beginPath(); c.arc(p[0], p[1], p[2], 0, TAU); c.fill(); });
    },
  };
  $$("canvas[data-art]").forEach((cv, i) => {
    cv.width = 1100; cv.height = 700;
    const c = cv.getContext("2d"), C = palette(cv.parentElement);
    c.fillStyle = C.N; c.fillRect(0, 0, 1100, 700); c.lineCap = "round";
    art[cv.dataset.art](c, 1100, 700, seeded(40 + i * 17), C);
  });

  /* Panels that open sideways, on click or hover */
  for (const group of $$(".accordion")) {
    const panels = $$(".panel", group), hovers = matchMedia("(hover: hover) and (min-width: 801px)");
    const open = (p) => panels.forEach((o) => {
      o.classList.toggle("open", o === p);
      $("h2 button", o)?.setAttribute("aria-expanded", o === p);
    });
    for (const p of panels) {
      let wait;
      $("h2 button", p)?.addEventListener("click", () => open(p));
      p.addEventListener("pointerenter", () => { if (hovers.matches) wait = setTimeout(() => open(p), 140); });
      p.addEventListener("pointerleave", () => clearTimeout(wait));
    }
  }

  /* Exploded view: stacked plates that pull apart as you scroll */
  for (const explode of $$(".explode")) {
    const stage = $(".stage", explode), plates = $$(".plate", explode), labels = $$(".plabel", explode), items = $$("li", explode);
    const n = plates.length, slot = .85 / (n - 1);
    const draw = () => {
      const box = explode.getBoundingClientRect(), p = calm ? 1 : clamp(-box.top / Math.max(1, box.height - innerHeight));
      const W = stage.clientWidth, H = stage.clientHeight, s = Math.min(W * .46, H * (n > 4 ? .38 : .46), 300), half = s * Math.SQRT1_2;
      const most = Math.min((H - half - 40) / (n - 1), 170);
      const gap = Array.from({ length: n - 1 }, (_, i) => 9 + (most - 9) * smooth((p - .05 - i * slot) / (slot + .01)));
      const all = gap.reduce((a, b) => a + b, 0), ys = plates.map((_, i) => H / 2 - all / 2 + gap.slice(0, i).reduce((a, b) => a + b, 0));
      /* On phones the stack sits further left, so the labels fit beside it */
      const ox = W * (innerWidth > 800 ? .4 : .3);
      stage.style.setProperty("--size", s + "px");
      $(".plates", explode).style.left = ox + "px";
      plates.forEach((el, i) => { el.style.transform = `translateZ(${(H / 2 - ys[i]) / Math.sin(Math.PI / 3)}px)`; });
      labels.forEach((el, i) => {
        el.style.transform = `translate(${ox + half}px, ${ys[i]}px) translateY(-50%)`;
        el.style.maxWidth = W - ox - half + "px";
        el.style.opacity = smooth((gap[Math.max(0, i - 1)] - most * .45) / (most * .4));
      });
      const k = items.length, now = Math.min(k - 1, Math.floor(p * k)), wide = innerWidth > 800;
      items.forEach((el, i) => el.classList.toggle("on", calm || (wide ? p > .04 + i * (.85 / k) : i === now)));
    };
    if (calm) { draw(); addEventListener("resize", draw); } else whileVisible(explode, draw);
  }

  /* Navigation: highlight the section being read */
  const links = $$('.nav nav a[href^="#"]'), strip = $(".nav nav");
  if (links.length) {
    const sections = links.map((a) => $(a.hash));
    let shown = -1;
    const mark = () => {
      let cur = -1;
      sections.forEach((s, i) => { if (s && s.getBoundingClientRect().top < innerHeight * .45) cur = i; });
      if (cur === shown) return;
      shown = cur;
      links.forEach((a, i) => { a.classList.toggle("here", i === cur); i === cur ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"); });
      strip.scrollTo({ left: cur < 0 ? 0 : links[cur].offsetLeft - strip.offsetLeft - 40, behavior: calm ? "auto" : "smooth" });
    };
    addEventListener("scroll", mark, { passive: true });
    mark();
  }
})();
