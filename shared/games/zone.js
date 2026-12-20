/* Show personal bests, if there are any */
for (const el of $$("[data-best]")) {
  const score = store.get("best-" + el.dataset.best, 0);
  if (score) el.textContent = el.dataset.text + score + (el.dataset.unit || "");
}
