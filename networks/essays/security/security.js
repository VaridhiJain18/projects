const say = (el, text, warn) => { el.textContent = text; el.classList.toggle("warn", !!warn); };

/* 1. Caesar's shift, and why a small number of keys is no protection */
{
  const shiftText = (t, k) => t.replace(/[a-z]/gi, (c) => { const a = c < "a" ? 65 : 97; return String.fromCharCode(((c.charCodeAt(0) - a + k + 26) % 26) + a); });
  const draw = () => {
    const k = +$("#shift").value, text = $("#msg").value;
    $("#shiftV").textContent = k;
    $("#cipher").textContent = shiftText(text, k);
    $("#cipher").classList.toggle("open", !k);
    $("#tries").hidden = true;
    say($("#cipherSay"), k ? "Bob knows the key, so he shifts each letter back." : "No key yet. Eve reads every word. Move the slider.", !k);
  };
  $("#msg").oninput = $("#shift").oninput = draw;
  $("#crack").onclick = () => {
    const k = +$("#shift").value, seen = shiftText($("#msg").value, k);
    $("#tries").replaceChildren(...Array.from({ length: 26 }, (_, i) => { const s = document.createElement("span"); s.textContent = `${i}: ${shiftText(seen, -i)}`; if (i === k) s.className = "hit"; return s; }));
    $("#tries").hidden = false;
    $("#tries .hit").scrollIntoView({ block: "nearest" });
    say($("#cipherSay"), "Only 26 keys to try, and just one line makes sense. Modern ciphers such as AES have at least 2¹²⁸ keys: trying them all would take far longer than the universe has existed.", true);
  };
  draw();
}

/* 2. RSA with tiny numbers */
{
  const PRIMES = [5, 7, 11, 13, 17, 19, 23, 29];
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const pow = (b, e, n) => { let r = 1; b %= n; for (; e; e >>= 1) { if (e & 1) r = (r * b) % n; b = (b * b) % n; } return r; };
  let key;
  const draw = () => {
    const p = PRIMES[$("#p").value], q = PRIMES[$("#q").value], letter = ($("#ch").value.toUpperCase().match(/[A-Z]/) || [""])[0];
    $("#pV").textContent = p; $("#qV").textContent = q;
    key = null;
    if (p === q) { $("#pub").textContent = $("#priv").textContent = "?"; $("#maths").replaceChildren(); $("#factor").disabled = true; return say($("#pairSay"), "Pick two different primes.", true); }
    const n = p * q, phi = (p - 1) * (q - 1);
    let e = 3; while (gcd(e, phi) > 1) e += 2;
    let d = 1; while ((d * e) % phi !== 1) d++;
    key = { p, q, n, phi, e, d };
    $("#pub").textContent = `n = ${n}, e = ${e}`; $("#priv").textContent = `n = ${n}, d = ${d}`;
    $("#factor").disabled = false;
    if (!letter) { $("#maths").replaceChildren(); return say($("#pairSay"), "Type a letter from A to Z.", true); }
    const m = letter.charCodeAt(0) - 64, c = pow(m, e, n), back = pow(c, d, n);
    $("#maths").innerHTML = [`${letter} is letter number <b>${m}</b>.`, `Alice locks it: ${m}<sup>${e}</sup>, then the remainder after dividing by ${n}. That is <b>${c}</b>.`, `Eve sees ${c}, n and e.`, `Bob unlocks it: ${c}<sup>${d}</sup>, remainder after dividing by ${n}. That is <b>${back}</b>, which is ${String.fromCharCode(64 + back)}.`].map((t) => `<li>${t}</li>`).join("");
    say($("#pairSay"), c === m ? `${m} happens to lock to itself. With numbers this small that can occur; try another letter.` : `Only d undoes the lock, and d was worked out from the secret primes.`, c === m);
  };
  $("#p").oninput = $("#q").oninput = $("#ch").oninput = draw;
  $("#factor").onclick = () => { const { p, q, n, e, phi, d } = key; say($("#pairSay"), `Eve splits ${n} into ${p} × ${q}. Then ${p - 1} × ${q - 1} = ${phi} gives her d = ${d}, because ${e} × ${d} leaves 1 when divided by ${phi}. Easy here. Real n has over 600 digits, and nobody knows a practical way to split that.`, true); };
  draw();
}

/* 3. Protections against attacks */
{
  const GUARDS = { none: "Nothing", hash: "A hash", mac: "A hash with a shared key", sig: "A signature" };
  const ATTACKS = { edit: "Change the amount", fix: "Change it, and redo the code", deny: "Be Alice: deny sending it" };
  const MSG = "Pay Bob $10", FAKE = "Pay Bob $9,999";
  const hash = (t) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); return ((h ^ (h >>> 15)) >>> 0).toString(16).padStart(8, "0"); };
  /* [is the protection good enough, what happens] */
  const RESULT = {
    none: { edit: [0, "Bob has nothing to check against. He pays $9,999."], fix: [0, "There is no code to redo. Bob pays $9,999."], deny: [0, "Anyone could have written it. Bob can’t prove a thing."] },
    hash: { edit: [1, "The code no longer fits the message. Bob throws it away."], fix: [0, "Anyone can work out a hash, so Mallory simply makes a new one. Bob is fooled."], deny: [0, "Anyone can make a hash. It proves nothing about who did."] },
    mac: { edit: [1, "The code no longer fits. Bob throws it away."], fix: [1, "Mallory doesn’t know the shared key, so any code Mallory makes is wrong."], deny: [0, "Bob knows the key too, so he could have made this himself. He can’t prove it was Alice."] },
    sig: { edit: [1, "Alice’s public key shows that the signature no longer fits."], fix: [1, "A new signature needs Alice’s private key, and only Alice has it."], deny: [1, "Only Alice’s private key could have made this signature. The proof holds."] },
  };
  let guard = "none", attack = null, seen = {};
  const draw = () => {
    $("#guards").innerHTML = Object.entries(GUARDS).map(([k, t]) => `<button type="button" data-k="${k}" aria-pressed="${k === guard}">${t}</button>`).join("");
    $("#attacks").innerHTML = Object.entries(ATTACKS).map(([k, t]) => `<button type="button" data-k="${k}" aria-pressed="${k === attack}">${t}</button>`).join("");
    const fake = attack === "edit" || attack === "fix", seed = { none: "", hash: "", mac: "shared", sig: "alice" }[guard];
    const code = attack === "fix" ? hash(FAKE + (guard === "hash" ? "" : "guess")) : hash(MSG + seed);
    $("#post").innerHTML = `<p>${fake ? FAKE.replace("$9,999", "<mark>$9,999</mark>") : MSG}</p>${guard === "none" ? "<code>no code attached</code>" : `<code>${{ hash: "hash", mac: "keyed hash", sig: "signature" }[guard]}: ${attack === "fix" ? `<mark>${code}</mark>` : code}</code>`}`;
    if (attack) { seen[guard + attack] = 1; const [ok, text] = RESULT[guard][attack]; say($("#tamperSay"), text, !ok); } else say($("#tamperSay"), "The message is on its way. Attack it.");
    $("#results").innerHTML = `<tr><th scope="col">Protection</th><th scope="col">Changed</th><th scope="col">Code redone</th><th scope="col">Denied</th></tr>` + Object.entries(GUARDS).map(([g, t]) => `<tr><th scope="row">${t}</th>${Object.keys(ATTACKS).map((a) => (seen[g + a] ? (RESULT[g][a][0] ? `<td class="safe">Holds</td>` : `<td class="bad">Fails</td>`) : "<td>?</td>")).join("")}</tr>`).join("");
  };
  $("#guards").onclick = (e) => { const b = e.target.closest("button"); if (b) { guard = b.dataset.k; attack = null; draw(); $(`#guards [data-k="${guard}"]`).focus(); } };
  $("#attacks").onclick = (e) => { const b = e.target.closest("button"); if (b) { attack = b.dataset.k; draw(); $(`#attacks [data-k="${attack}"]`).focus(); if (Object.keys(seen).length === 12) celebrate($("#results")); } };
  draw();
}

/* 4. HTTPS with parts missing */
{
  const PARTS = [["cert", "Check the certificate", "Is this key really the bank’s?"], ["enc", "Encrypt", "Scramble everything with a shared key made for this visit"], ["mac", "Check for changes", "Add a keyed code to every piece of data"]];
  const on = { cert: true, enc: true, mac: true };
  $("#parts").innerHTML = PARTS.map(([k, t, s]) => `<label><input type="checkbox" data-k="${k}" checked><span><b>${t}</b><small>${s}</small></span></label>`).join("");
  const draw = () => {
    const harm = [];
    if (!on.cert) harm.push(["Mallory can pretend to be your bank", "Mallory answers first with a key of their own. You set up a perfectly private connection, with the wrong person. Mallory reads it all and passes it on to the real bank, so nothing looks odd. This is a man-in-the-middle attack."]);
    if (!on.enc) harm.push(["Anyone on the way can read your password", "The café’s Wi-Fi, your provider and every router in between see exactly what you see."]);
    if (!on.mac) harm.push(["Changes go unnoticed", on.enc ? "Scrambled data can still be altered. With some ciphers, flipping one bit on the way flips the same bit in the message." : "An account number can be swapped on the way, and neither side would know."]);
    $("#harm").innerHTML = harm.length ? harm.map(([t, s]) => `<p><b>${t}</b>${s}</p>`).join("") : `<p class="ok"><b>Private, unchanged, and with the right site</b>Outsiders can still see which site you visit, when, and roughly how much you send. They can’t see which page, or what you typed.</p>`;
  };
  $("#parts").onchange = (e) => { on[e.target.dataset.k] = e.target.checked; draw(); };
  draw();
}
