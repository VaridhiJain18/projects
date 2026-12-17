/* Helpers used by every playable essay. */
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const calm = matchMedia("(prefers-reduced-motion: reduce)");

/* Small repeatable random generator, so an experiment gives the same result twice. */
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* A small burst of packets from a right answer. */
function celebrate(from) {
  if (calm.matches) return;
  const r = from.getBoundingClientRect();
  for (let i = 0; i < 16; i++) {
    const bit = document.createElement("i"), angle = (i / 16) * Math.PI * 2, far = 60 + Math.random() * 70;
    bit.className = "bit";
    bit.style.left = r.left + r.width / 2 + "px";
    bit.style.top = r.top + r.height / 2 + "px";
    document.body.append(bit);
    bit.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${Math.cos(angle) * far * 1.6}px, ${Math.sin(angle) * far}px) rotate(${angle * 90}deg)`, opacity: 0 }],
      { duration: 800, easing: "cubic-bezier(.2,.8,.2,1)" }).onfinish = () => bit.remove();
  }
}

/* Questions. In HTML: <fieldset class="ask"> holding a legend and .opts buttons.
   Each button has data-why; the correct one also has data-ok. */
for (const ask of $$(".ask")) {
  const out = document.createElement("output");
  ask.append(out);
  ask.addEventListener("click", (e) => {
    const picked = e.target.closest("button");
    if (!picked) return;
    const ok = "ok" in picked.dataset;
    picked.classList.add(ok ? "right" : "wrong");
    out.textContent = (ok ? "Yes. " : "Not quite. ") + picked.dataset.why;
    if (ok) {
      for (const b of $$("button", ask)) b.disabled = true;
      celebrate(picked);
    }
  });
}
