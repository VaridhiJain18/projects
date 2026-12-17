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
    if (ok) for (const b of $$("button", ask)) b.disabled = true;
  });
}
