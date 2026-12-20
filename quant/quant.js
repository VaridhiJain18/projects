/* One trade, on a jar of sweets: guess, see the answer, then move it to see how the payoff works */
const PRICE = 200, jar = { side: 0, truth: 0 };
/* Sweets in a jar 160 wide, stacked in slightly untidy rows */
function drawJar(n) {
  const rnd = seeded(7), tints = ["var(--pink)", "var(--mint)", "var(--bad)", "var(--blush)"], across = 17;
  let out = `<path d="M38 26H182V44C200 56 206 68 206 88V226C206 242 196 252 180 252H40C24 252 14 242 14 226V88C14 68 20 56 38 44Z" fill="var(--plane)" stroke="var(--soft)" stroke-width="4"/><rect x="30" y="8" width="160" height="20" rx="6" fill="var(--mauve)"/>`;
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / across), col = i % across;
    out += `<circle cx="${(24 + col * 10.7 + (row % 2) * 3 + (rnd() - .5) * 3).toFixed(1)}" cy="${(243 - row * 8.6 + (rnd() - .5) * 3).toFixed(1)}" r="5.2" fill="${tints[Math.floor(rnd() * 4)]}"/>`;
  }
  $("#jar").innerHTML = out;
}
function fresh() {
  Object.assign(jar, { side: 0, truth: 110 + Math.floor(Math.random() * 180) });
  if (Math.abs(jar.truth - PRICE) < 12) jar.truth += 25;
  drawJar(jar.truth);
  for (const b of $$("[data-side]")) { b.disabled = false; b.setAttribute("aria-pressed", "false"); }
  $("#after").hidden = true; $("#jarSay").textContent = "Have a look at the jar, then pick a side.";
}
function pay() {
  const n = +$("#count").value, gain = (n - PRICE) * jar.side;
  $("#sweets").textContent = `${n} sweets?`;
  $("#pay").textContent = gain === 0 ? "You break even." : `${jar.side > 0 ? "You paid 200" : "You were paid 200"} and the contract ${jar.side > 0 ? "pays you" : "costs you"} ${n}: you ${gain > 0 ? "gain" : "lose"} ${Math.abs(gain)}.`;
  $("#pay").classList.toggle("down", gain < 0);
}
for (const b of $$("[data-side]")) b.onclick = () => {
  jar.side = +b.dataset.side;
  for (const o of $$("[data-side]")) { o.disabled = true; o.setAttribute("aria-pressed", o === b); }
  $("#count").value = jar.truth; $("#after").hidden = false;
  const right = (jar.truth - PRICE) * jar.side > 0;
  $("#jarSay").textContent = `There were ${jar.truth} sweets. ${right ? "Good call." : "Not this time."} Now drag the slider to see how the answer changes your result.`;
  pay();
  if (right) celebrate(b);
};
$("#count").oninput = () => { pay(); drawJar(+$("#count").value); };
$("#again").onclick = fresh;
fresh();
