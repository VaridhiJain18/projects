const say = (el, text, warn) => { el.textContent = text; el.classList.toggle("warn", !!warn); };

/* 1. Two ways to draw bits, read by a receiver with a slow clock.
   The receiver restarts its clock at every change, so what matters is how long the signal stays flat. */
{
  const MIXED = [0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 0, 1];
  let bits = Array(16).fill(0), code = "nrz";
  /* Signal height for each half of each bit. Manchester: 1 rises in the middle, 0 falls. */
  const halves = () => bits.flatMap((b) => (code === "nrz" ? [b, b] : b ? [0, 1] : [1, 0]));
  const receive = (drift) => {
    const h = halves(), out = [];
    for (let i = 0; i < h.length;) {
      let j = i;
      while (j < h.length && h[j] === h[i]) j++;
      const seen = Math.round((j - i) / (code === "nrz" ? 2 : 1) / (1 + drift));
      for (let k = 0; k < seen; k++) out.push(h[i]);
      i = j;
    }
    return code === "nrz" ? out : Array.from({ length: out.length / 2 }, (_, i) => out[i * 2 + 1]);
  };
  const draw = () => {
    const drift = +$("#drift").value, h = halves(), y = (v) => (v ? 22 : 104);
    $("#driftV").textContent = drift + "%";
    $("#bits").innerHTML = bits.map((b, i) => `<button type="button" data-i="${i}" data-v="${b}" aria-label="Bit ${i + 1}: ${b}">${b}</button>`).join("");
    $("#line").innerHTML = bits.map((_, i) => `<path class="slot" d="M${i * 40} 8V120"/>`).join("") + `<path class="sig" d="M0 ${y(h[0])}${h.map((v, i) => `V${y(v)}H${(i + 1) * 20}`).join("")}"/>`;
    const got = receive(drift / 100), wrong = got.length !== 16 || got.some((b, i) => b !== bits[i]);
    $("#read").innerHTML = Array.from({ length: 16 }, (_, i) => (i in got ? `<i data-v="${got[i]}" class="${got[i] === bits[i] ? "" : "off"}">${got[i]}</i>` : `<i class="none">0</i>`)).join("");
    for (const b of $$("[data-code]")) b.setAttribute("aria-pressed", b.dataset.code === code);
    let flat = 1, run = 1;
    for (let i = 1; i < 16; i++) { run = bits[i] === bits[i - 1] ? run + 1 : 1; flat = Math.max(flat, run); }
    say($("#clockSay"), code === "man" ? "Every bit has a change in its middle: up for 1, down for 0. The receiver sets its clock again each time, so it never drifts far."
      : wrong ? `The signal stayed flat for ${flat} bits. The slow clock counted too few, and read ${got.length} bits instead of 16.`
      : drift ? `It still works. The longest flat stretch is ${flat} ${flat === 1 ? "bit" : "bits"}, too short for the clock to go wrong.` : "With perfectly matched clocks, high and low is all you need.", wrong);
  };
  $("#bits").onclick = (e) => { const b = e.target.closest("button"); if (b) { bits[b.dataset.i] ^= 1; const i = b.dataset.i; draw(); $(`#bits [data-i="${i}"]`).focus(); } };
  $("#zeros").onclick = () => { bits = Array(16).fill(0); draw(); };
  $("#mix").onclick = () => { bits = [...MIXED]; draw(); };
  $("#drift").oninput = draw;
  for (const b of $$("[data-code]")) b.onclick = () => { code = b.dataset.code; draw(); };
  draw();
}

/* 2. More heights, less room for noise */
{
  const cv = $("#scatter"), c = cv.getContext("2d"), COUNT = 500;
  let m = 4;
  const draw = () => {
    const s = +$("#noise").value / 100, rnd = seeded(11), style = getComputedStyle(document.documentElement);
    const col = (n) => { const i = document.createElement("i"); i.style.color = `var(${n})`; cv.parentElement.append(i); const v = getComputedStyle(i).color; i.remove(); return v; };
    const good = col("--pink"), bad = col("--bad"), grid = col("--line"), Y = (v) => 190 - v * 135;
    $("#noiseV").textContent = Math.round(s * 100) + "%";
    c.clearRect(0, 0, 1100, 380);
    c.strokeStyle = grid; c.lineWidth = 2;
    const level = (k) => -1 + (2 * k) / (m - 1);
    for (let k = 0; k < m; k++) { c.beginPath(); c.moveTo(0, Y(level(k))); c.lineTo(1100, Y(level(k))); c.stroke(); }
    let wrong = 0;
    for (let i = 0; i < COUNT; i++) {
      const k = Math.floor(rnd() * m), noise = Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
      const v = level(k) + noise * s, read = Math.min(m - 1, Math.max(0, Math.round(((v + 1) * (m - 1)) / 2)));
      const off = read !== k;
      wrong += off;
      c.fillStyle = off ? bad : good;
      c.beginPath(); c.arc(8 + (i / COUNT) * 1084, Math.max(5, Math.min(375, Y(v))), off ? 6 : 4, 0, 7); c.fill();
    }
    for (const b of $$("[data-m]")) b.setAttribute("aria-pressed", +b.dataset.m === m);
    const bits = Math.log2(m), share = (100 * wrong) / COUNT, limit = s ? .5 * Math.log2(1 + 1 / (s * s)) : Infinity;
    const cap = s ? ` With this noise, no method can get more than ${limit.toFixed(1)} bits through per signal.` : "";
    say($("#levelSay"), `${bits} ${bits === 1 ? "bit" : "bits"} per signal, ${wrong ? (share < 1 ? "under 1%" : Math.round(share) + "%") + " read wrong." : "all read correctly."}${cap}`, share > 1);
  };
  for (const b of $$("[data-m]")) b.onclick = () => { m = +b.dataset.m; draw(); };
  $("#noise").oninput = draw;
  draw();
}

/* 3. Read bits off a wave */
{
  const TEXT = { ask: "Tall means 1, short means 0.", fsk: "Fast means 1, slow means 0.", psk: "Starts going up means 0, starts going down means 1." };
  let mod = "ask", bits, guess;
  const drawGuess = (checked) => { $("#guess").innerHTML = guess.map((b, i) => `<button type="button" data-i="${i}" data-v="${b}" class="${checked && b !== bits[i] ? "no" : ""}" aria-label="Bit ${i + 1}: ${b}">${b}</button>`).join(""); };
  const draw = () => {
    const W = 800 / 6;
    let d = "";
    for (let x = 0; x <= 800; x += 1.5) {
      const i = Math.min(5, Math.floor(x / W)), t = (x - i * W) / W, b = bits[i];
      const y = Math.sin(2 * Math.PI * (mod === "fsk" && b ? 5 : mod === "fsk" ? 2 : 3) * t + (mod === "psk" && b ? Math.PI : 0)) * (mod === "ask" && !b ? .3 : 1);
      d += `${d ? "L" : "M"}${x} ${(75 - y * 58).toFixed(1)}`;
    }
    $("#wave").innerHTML = [1, 2, 3, 4, 5].map((i) => `<path class="slot" d="M${i * W} 4V146"/>`).join("") + `<path class="sig" d="${d}"/>`;
    $("#modSay").textContent = TEXT[mod];
    for (const b of $$("[data-mod]")) b.setAttribute("aria-pressed", b.dataset.mod === mod);
  };
  const fresh = () => {
    do bits = Array.from({ length: 6 }, () => +(Math.random() < .5)); while (!bits.includes(1) || !bits.includes(0));
    guess = Array(6).fill(0);
    draw(); drawGuess(); say($("#waveSay"), "Click the boxes to set your six bits.");
  };
  $("#guess").onclick = (e) => { const b = e.target.closest("button"); if (b) { const i = +b.dataset.i; guess[i] ^= 1; drawGuess(); $$("#guess button")[i].focus(); } };
  $("#waveCheck").onclick = (e) => {
    const off = guess.filter((b, i) => b !== bits[i]).length;
    drawGuess(true);
    say($("#waveSay"), off ? `${off} ${off === 1 ? "bit is" : "bits are"} wrong. A real receiver makes this choice millions of times a second.` : "All six right. You just did a radio’s job.", off);
    if (!off) celebrate(e.target);
  };
  $("#waveNew").onclick = fresh;
  for (const b of $$("[data-mod]")) b.onclick = () => { mod = b.dataset.mod; fresh(); };
  fresh();
}

/* 4. What is left of a signal after a distance. budget: how much it can fade and still be read, in dB. */
{
  const MEDIA = [
    ["Copper cable", (d) => d * .22, 24, "about 100 m"],
    ["Wi-Fi", (d) => 40 + 30 * Math.log10(Math.max(1, d)), 95, "tens of metres"],
    ["Glass fibre", (d) => d * .0002, 28, "over 100 km"],
  ];
  const draw = () => {
    const d = 10 ** (+$("#dist").value / 20); /* 1 m to 10,000 km */
    $("#distV").textContent = d < 1000 ? Math.round(d) + " m" : Math.round(d / 1000).toLocaleString("en") + " km";
    const left = MEDIA.map(([, loss, budget]) => Math.max(0, 1 - loss(d) / budget));
    $("#mediaBox").innerHTML = MEDIA.map(([name, , , reach], i) => `<div class="medium"><span>${name}<small>${left[i] ? "Readable" : `Too faint. Good for ${reach}.`}</small></span><div><i style="width:${left[i] * 100}%"></i></div></div>`).join("");
    const [cu, air, glass] = left;
    say($("#mediaSay"), cu && air ? "Anything works at this range. Wi-Fi needs no cable, and copper is cheap and steady." : air || cu ? "Near the limit for cheap links. One more wall, or a few more metres, and only glass is left."
      : glass ? "Only glass gets this far without help." : "Not even glass makes it in one go. Undersea cables have an amplifier every 50 to 100 km.", !glass);
  };
  $("#dist").oninput = draw;
  for (const b of $$("[data-d]")) b.onclick = () => { $("#dist").value = b.dataset.d; draw(); };
  draw();
}
