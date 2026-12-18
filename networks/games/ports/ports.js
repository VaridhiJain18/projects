/* port: [service, what is falling...] */
const PORTS = {
  443: ["HTTPS", "Open https://example.com", "Pay on a shop’s website", "Log in to a web page"],
  80: ["HTTP", "Open http://example.com, no padlock", "Fetch an old, unencrypted page", "GET /index.html in plain text"],
  53: ["DNS", "What is the address of example.com?", "Turn a name into a number", "Look up a mail server’s name"],
  22: ["SSH", "Open a secure shell on a server", "Type commands on a distant computer", "Log in to a remote terminal"],
  25: ["SMTP", "Pass an email to the next mail server", "Deliver mail for bob@example.com", "Mail server calling, letter inside"],
  67: ["DHCP", "New here. Can I have an IP address?", "A laptop just joined the Wi-Fi", "Please renew my address"],
  123: ["NTP", "What time is it, exactly?", "Set this computer’s clock", "My clock is drifting, help"],
  993: ["IMAP", "Show me my inbox", "Any new email on the server?", "Sync mail to my phone"],
};
const LIVES = 4, PER_LEVEL = 8;
/* Which ports are in play, level by level; after these, any four */
const SETS = [[80, 443, 53, 22], [80, 443, 53, 22], [25, 443, 53, 67], [25, 993, 53, 123], [80, 443, 67, 22]];
const HINT = ["The name of the service is on each message and each door.", "Names are gone from the messages. Read what they want.", "New doors, and now only numbers on them.", "Swap! Numbers fall, and you pick the service.", "Anything goes, and faster."];
const board = $("#board"), msg = $("#msg");
let g = null, raf = 0;

const fresh = () => ({ score: 0, streak: 0, level: 0, right: 0, missed: 0, y: 0, now: null, open: false, paused: false, last: 0 });
const flipped = () => g.level === 3 || (g.level > 4 && g.right % 2 === 1);
const hud = () => {
  $("#score").textContent = g?.score ?? 0; $("#streak").textContent = g?.streak ?? 0; $("#level").textContent = (g?.level ?? 0) + 1;
  $("#lives").innerHTML = Array.from({ length: LIVES }, (_, i) => `<i class="${i < (g?.missed ?? 0) ? "gone" : ""}"></i>`).join("");
  $("#lives").setAttribute("aria-label", `${g?.missed ?? 0} of ${LIVES} missed`);
};
function doors() {
  const flip = flipped();
  $("#doors").innerHTML = g.ports.map((p, i) => {
    const [name] = PORTS[p];
    return `<button type="button" data-p="${p}" aria-label="Door ${i + 1}: ${flip ? name : "port " + p}"><b>${flip ? name : p}</b><small>${flip ? "&nbsp;" : g.level < 2 ? name : "&nbsp;"}</small></button>`;
  }).join("");
}
function drop() {
  const old = g.now;
  do g.now = pickOne(g.ports); while (g.now === old && Math.random() < .8);
  doors();
  const [name, ...texts] = PORTS[g.now];
  msg.textContent = flipped() ? "Port " + g.now : pickOne(texts);
  if (g.level === 0) { const s = document.createElement("small"); s.textContent = name; msg.append(s); }
  msg.hidden = false; msg.classList.remove("near");
  g.y = 0; g.open = true;
}
function nextLevel() {
  g.ports = shuffle(SETS[g.level] || shuffle(Object.keys(PORTS).map(Number)).slice(0, 4));
  say($("#say"), HINT[Math.min(g.level, HINT.length - 1)]);
}
function settle(port) {
  if (!g?.open || g.paused) return;
  g.open = false;
  const ok = port === g.now, [name] = PORTS[g.now];
  for (const b of $$("#doors button")) { b.classList.toggle("right", +b.dataset.p === g.now); b.classList.toggle("wrong", +b.dataset.p === port && !ok); }
  if (ok) {
    g.right++; g.streak++;
    g.score += 10 * Math.min(4, 1 + Math.floor(g.streak / 5)) + Math.round(10 * (1 - g.y));
    msg.hidden = true; celebrate($("#doors .right"));
  } else {
    g.missed++; g.streak = 0;
    say($("#say"), `${port ? "Wrong door" : "Too late"}. “${msg.firstChild.textContent}” belongs to ${name}, port ${g.now}.`, true);
  }
  hud();
  if (g.missed >= LIVES) return setTimeout(over, 1300);
  const up = ok && g.right % PER_LEVEL === 0;
  setTimeout(() => { if (!g) return; if (up) { g.level++; nextLevel(); hud(); } drop(); }, ok ? (up ? 700 : 260) : 1500);
}
function over() {
  cancelAnimationFrame(raf);
  const b = best("ports", g.score);
  $("#pause").disabled = true;
  cover($("#cover"), b.record && g.score ? "New best!" : "Out of chances", `${g.score} points, ${g.right} messages delivered, level ${g.level + 1}. ${b.record ? "" : `Your best is ${b.best}.`}`, [["Play again", start]]);
  g = null;
}
function frame(t) {
  raf = requestAnimationFrame(frame);
  if (!g) return;
  const dt = Math.min(60, t - (g.last || t)) / 1000;
  g.last = t;
  if (g.paused || !g.open) return;
  /* Seconds to fall: 7 at first, down to 2.6 */
  if (!$("#slow").checked) g.y += dt / Math.max(2.6, 7 - g.level * .7);
  const room = board.clientHeight - msg.offsetHeight - $("#doors").offsetHeight - 18;
  msg.style.transform = `translateY(${Math.min(1, g.y) * room}px)`;
  msg.classList.toggle("near", g.y > .72);
  if (g.y >= 1) settle(0);
}
function start() {
  g = fresh(); hud(); nextLevel(); drop();
  $("#pause").disabled = false; $("#pause").textContent = "Pause";
  board.scrollIntoView({ block: "center", behavior: calm.matches ? "auto" : "smooth" });
  cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
}
function pause(on) {
  if (!g || g.paused === on) return;
  g.paused = on; $("#pause").textContent = on ? "Go on" : "Pause";
  if (on) cover($("#cover"), "Paused", "The message is hanging in the air.", [["Go on", () => pause(false)]]); else $("#cover").hidden = true;
}
$("#doors").onclick = (e) => { const b = e.target.closest("button"); if (b) settle(+b.dataset.p); };
$("#pause").onclick = () => pause(!g.paused);
addEventListener("keydown", (e) => {
  if (!g || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key >= "1" && e.key <= "4") settle(g.ports[e.key - 1]);
  else if (e.key === "p") pause(!g.paused);
});
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(true); });
hud();
cover($("#cover"), "Ready?", "Each message wants one service. Click its door, or press 1 to 4. Miss four and it’s over.", [["Start", start]]);
