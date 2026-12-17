/* Effects shared by every page. Each one switches itself on only if its markup is present. */
(() => {
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const PINK = "#ff5c97", BLUSH = "#ffc2d8", MINT = "#7fe3cf", MAUVE = "#8a2f57", PLUM = "#2c1529", NIGHT = "#150c18", TAU = Math.PI * 2;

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
    let nodes = [], packets = [], extra = [], w = 0, h = 0, last = 0;
    const mouse = { x: -999, y: -999 };

    const build = () => {
      const d = Math.min(devicePixelRatio || 1, 2);
      w = hero.clientWidth; h = hero.clientHeight;
      cv.width = w * d; cv.height = h * d;
      c.setTransform(d, 0, 0, d, 0, 0);
      const step = clamp(w / 10, 88, 135), cols = Math.ceil(w / step), rows = Math.ceil(h / step);
      nodes = [];
      for (let y = 0; y <= rows; y++) for (let x = 0; x <= cols; x++) {
        nodes.push({ ax: (x + (Math.random() - .5) * .8) * step, ay: (y + (Math.random() - .5) * .8) * step, p: Math.random() * TAU, glow: 0, big: Math.random() < .13, near: [] });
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
        c.strokeStyle = heat > .05 ? PINK : MAUVE; c.globalAlpha = .5 + heat * .5; c.lineWidth = 1.2 + heat;
        c.beginPath(); c.moveTo(n.x, n.y); c.lineTo(m.x, m.y); c.stroke();
      }
      c.globalAlpha = 1;
      for (const n of nodes) {
        c.fillStyle = n.glow > .05 ? MINT : n.big ? BLUSH : PINK;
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
        c.fillStyle = p.mint ? MINT : BLUSH; c.beginPath(); c.roundRect(-8, -4.5, 16, 9, 3); c.fill(); c.restore();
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
      if (e.target.closest("a, button, .toy")) return;
      const r = cv.getBoundingClientRect();
      flood(e.clientX - r.left, e.clientY - r.top);
    });
    whileVisible(hero, draw);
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
    ladder(c, w, h, r) {
      c.lineWidth = 5;
      for (let i = -2; i < 15; i++) {
        const y = i * h / 13, lost = i % 6 === 3;
        c.strokeStyle = PINK; c.beginPath(); c.moveTo(0, y); c.lineTo(lost ? w * .55 : w, y + h * (lost ? .1 : .18)); c.stroke();
        c.strokeStyle = i % 2 ? MAUVE : MINT; c.beginPath(); c.moveTo(w, y + h * .05); c.lineTo(0, y + h * .23); c.stroke();
        const f = .15 + r() * .3;
        c.fillStyle = BLUSH; c.save(); c.translate(w * f, y + h * .18 * f); c.rotate(Math.atan2(h * .18, w)); c.beginPath(); c.roundRect(-34, -19, 68, 38, 9); c.fill(); c.restore();
      }
    },
    /* Queues filling up at a row of routers */
    queues(c, w, h, r) {
      const rows = 9, rh = h / rows;
      for (let y = 0; y < rows; y++) {
        const n = 3 + Math.floor(r() * 8);
        for (let x = 0; x < 12; x++) {
          c.fillStyle = x < n ? (r() < .16 ? MINT : r() < .3 ? BLUSH : PINK) : PLUM;
          c.beginPath(); c.roundRect(x * w / 12 + 7, y * rh + 11, w / 12 - 14, rh - 22, 12); c.fill();
        }
      }
    },
    /* Ideas linked to ideas */
    map(c, w, h, r) {
      const pts = Array.from({ length: 26 }, (_, i) => { const a = i * 2.39996, d = Math.sqrt(i / 26) * .62; return [w * (.5 + Math.cos(a) * d * .85), h * (.5 + Math.sin(a) * d * .85), 12 + r() * 24]; });
      c.lineWidth = 5; c.strokeStyle = MAUVE;
      pts.forEach((p, i) => { for (const k of [3, 5, 8]) if (pts[i - k]) { c.beginPath(); c.moveTo(p[0], p[1]); c.quadraticCurveTo(w / 2, h / 2, pts[i - k][0], pts[i - k][1]); c.stroke(); } });
      pts.forEach((p, i) => { c.fillStyle = i % 7 === 3 ? MINT : i % 3 ? PINK : BLUSH; c.beginPath(); c.arc(p[0], p[1], p[2], 0, TAU); c.fill(); });
    },
  };
  $$("canvas[data-art]").forEach((cv, i) => {
    cv.width = 1100; cv.height = 700;
    const c = cv.getContext("2d");
    c.fillStyle = NIGHT; c.fillRect(0, 0, 1100, 700); c.lineCap = "round";
    art[cv.dataset.art](c, 1100, 700, seeded(40 + i * 17));
  });

  /* Panels that open sideways, on click or hover */
  const panels = $$(".accordion .panel"), hovers = matchMedia("(hover: hover) and (min-width: 801px)");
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

  /* Layers that pull apart */
  const explode = $(".explode");
  if (explode) {
    const stage = $(".stage", explode), plates = $$(".plate", explode), labels = $$(".plabel", explode), items = $$("li", explode);
    const draw = () => {
      const box = explode.getBoundingClientRect(), p = calm ? 1 : clamp(-box.top / Math.max(1, box.height - innerHeight));
      const W = stage.clientWidth, H = stage.clientHeight, s = Math.min(W * .46, H * .46, 320), half = s * Math.SQRT1_2;
      const most = Math.min((H - half - 40) / 3, 170), gap = [0, 1, 2].map((i) => 9 + (most - 9) * smooth((p - .05 - i * .25) / .26));
      const all = gap[0] + gap[1] + gap[2], ys = [0, 1, 2, 3].map((i) => H / 2 - all / 2 + gap.slice(0, i).reduce((a, b) => a + b, 0));
      stage.style.setProperty("--size", s + "px");
      plates.forEach((el, i) => { el.style.transform = `translateZ(${(H / 2 - ys[i]) / Math.sin(Math.PI / 3)}px)`; });
      labels.forEach((el, i) => {
        el.style.transform = `translate(${W * .4 + half}px, ${ys[i]}px) translateY(-50%)`;
        el.style.maxWidth = W * .6 - half + "px";
        el.style.opacity = smooth((gap[Math.max(0, i - 1)] - most * .45) / (most * .4));
      });
      const now = p < .3 ? 0 : p < .55 ? 1 : 2, wide = innerWidth > 800;
      items.forEach((el, i) => el.classList.toggle("on", calm || (wide ? p > .08 + i * .25 : i === now)));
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
      sections.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * .45) cur = i; });
      if (cur === shown) return;
      shown = cur;
      links.forEach((a, i) => { a.classList.toggle("here", i === cur); i === cur ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"); });
      strip.scrollTo({ left: cur < 0 ? 0 : links[cur].offsetLeft - strip.offsetLeft - 40, behavior: calm ? "auto" : "smooth" });
    };
    addEventListener("scroll", mark, { passive: true });
    mark();
  }
})();