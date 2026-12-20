/* Helpers shared by the games. */
/* Which topic this page belongs to: <html data-topic="quant">. Keeps scores and rooms apart. */
const TOPIC = document.documentElement.dataset.topic || "networks";
const say = (el, text, warn) => { el.textContent = text; el.classList.toggle("warn", !!warn); };
const shuffle = (list, rnd = Math.random) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];

/* Personal bests and small settings, kept in this browser only */
const store = {
  get(key, or) { try { return JSON.parse(localStorage.getItem(TOPIC + "-" + key)) ?? or; } catch { return or; } },
  set(key, value) { try { localStorage.setItem(TOPIC + "-" + key, JSON.stringify(value)); } catch { /* storage blocked: lasts for this visit only */ } },
};
/* Returns the best so far, and whether this score beat it */
function best(key, score) {
  const old = store.get("best-" + key, 0), record = score > old;
  if (record) store.set("best-" + key, score);
  return { old, best: Math.max(old, score), record };
}
/* Cards over the board. buttons: [[text, action], ...], the first one is the main button. */
function cover(el, title, text, buttons) {
  el.innerHTML = "<div><h2></h2><p></p><div class='row'></div></div>";
  $("h2", el).textContent = title; $("p", el).textContent = text;
  buttons.forEach(([label, act], i) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = label; if (!i) b.className = "main";
    b.onclick = () => { el.hidden = true; act(); };
    $(".row", el).append(b);
  });
  el.hidden = false;
  if (el.contains(document.activeElement) || document.activeElement === document.body) $("button", el)?.focus({ preventScroll: true });
}
