/* Things to put a price on. Every question has one true number, which is what a contract pays in the end.
   step: the smallest price move. Being one step better off, on one contract, is worth 1 chip.
   low, high: the range of prices allowed. The answer is always inside it, but not usually in the middle. */

/* [question, answer, low, high, step, first hint, second hint, a line to remember it by] */
const FACTS = [
  ["How many bones does an adult human have?", 206, 100, 400, 2, "More than 180.", "Fewer than 230.", "Newborns have more, close to 300. Many fuse as we grow."],
  ["How many countries are members of the United Nations?", 193, 120, 260, 2, "More than 170.", "Fewer than 210.", "The newest is South Sudan, which joined in 2011."],
  ["How tall is the Eiffel Tower, in metres, antennas included?", 330, 150, 600, 5, "More than 270.", "Less than 370.", "It was 312 m when it opened in 1889."],
  ["How high is Mount Everest, in metres?", 8849, 6000, 12000, 50, "More than 8,000.", "Less than 9,500.", "China and Nepal agreed on 8,848.86 m in 2020."],
  ["At what temperature does gold melt, in °C?", 1064, 400, 2000, 20, "More than 900.", "Less than 1,200.", "Silver melts a little earlier, at 962 °C."],
  ["How fast does sound travel in air at 20 °C, in metres per second?", 343, 150, 700, 5, "More than 300.", "Less than 400.", "That is about 1,235 km/h."],
  ["How many seconds does sunlight take to reach the Earth, on average?", 499, 100, 1200, 10, "More than 400.", "Fewer than 600.", "About 8 minutes and 19 seconds."],
  ["How far away is the Moon on average, in thousands of km?", 384, 100, 900, 5, "More than 300.", "Less than 450.", "384,400 km. Light takes about 1.3 seconds."],
  ["How long is the Earth’s equator, in km?", 40075, 20000, 80000, 500, "More than 34,000.", "Less than 46,000.", "The first metre was defined so that the way round, through the poles, is 40,000 km."],
  ["How wide is the Moon, in km?", 3474, 1500, 8000, 50, "More than 2,900.", "Less than 4,200.", "A little over a quarter of the Earth’s width."],
  ["How wide is the Earth on average, in km?", 12742, 6000, 25000, 200, "More than 10,500.", "Less than 15,000.", "Nearly four Moons side by side."],
  ["How long was the Titanic, in metres?", 269, 100, 500, 5, "More than 220.", "Less than 320.", "Longer than two football pitches."],
  ["In which year was the Eiffel Tower finished?", 1889, 1850, 1930, 1, "After 1875.", "Before 1900.", "It was built for the World’s Fair in Paris."],
  ["In which year did a person first go to space?", 1961, 1935, 1985, 1, "After 1954.", "Before 1967.", "Yuri Gagarin, in April 1961."],
  ["How tall is the Burj Khalifa in Dubai, in metres?", 828, 400, 1400, 10, "More than 700.", "Less than 950.", "Two and a half Eiffel Towers."],
  ["How long is the main span of the Golden Gate Bridge, in metres?", 1280, 500, 2500, 20, "More than 1,000.", "Less than 1,500.", "It was the world’s longest when it opened in 1937."],
  ["How tall was the Great Pyramid of Giza when new, in metres?", 147, 60, 300, 2, "More than 120.", "Less than 180.", "It has lost some height at the top since."],
  ["How tall is the Statue of Liberty from the ground to the torch, in metres?", 93, 40, 200, 1, "More than 75.", "Less than 115.", "The statue is 46 m. The base is the rest."],
  ["How hot is the surface of the Sun, in kelvin?", 5772, 2000, 12000, 100, "More than 4,800.", "Less than 6,800.", "About 5,500 °C."],
  ["How many African countries are members of the United Nations?", 54, 25, 90, 1, "More than 45.", "Fewer than 62.", "More than a quarter of all members."],
  ["How many protons are in an atom of gold?", 79, 20, 120, 1, "More than 65.", "Fewer than 90.", "It is element number 79."],
  ["How far is it from London to New York in a straight line, in km?", 5570, 3000, 10000, 50, "More than 4,800.", "Less than 6,400.", "Seven to eight hours by plane."],
  ["How far is it from Singapore to Tokyo in a straight line, in km?", 5320, 2500, 9000, 50, "More than 4,500.", "Less than 6,200.", "About seven hours by plane."],
  ["How many minutes does Jupiter take to spin round once?", 596, 200, 2000, 20, "More than 480.", "Fewer than 720.", "Just under ten hours: the shortest day of any planet here."],
  ["How many steps are there from the ground to the top of the Eiffel Tower?", 1665, 600, 3500, 20, "More than 1,300.", "Fewer than 2,100.", "Visitors may climb 674 of them, as far as the second floor."],
  ["How high is Mount Fuji, in metres?", 3776, 1500, 7000, 50, "More than 3,100.", "Less than 4,600.", "The highest point in Japan."],
  ["How high is Kilimanjaro, in metres?", 5895, 3000, 9000, 50, "More than 5,000.", "Less than 6,900.", "The highest mountain in Africa."],
  ["At what temperature does tungsten melt, in °C?", 3422, 1200, 6000, 50, "More than 2,800.", "Less than 4,000.", "The highest of all metals, which is why light bulbs used it."],
  ["At what temperature does iron melt, in °C?", 1538, 600, 3000, 20, "More than 1,250.", "Less than 1,900.", "Steel melts a little earlier."],
  ["How long is the Trans-Siberian Railway from Moscow to Vladivostok, in km?", 9289, 4000, 16000, 100, "More than 7,800.", "Less than 11,500.", "About a week on the train, across eight time zones."],
  ["How long is the Suez Canal, in km?", 193, 60, 400, 2, "More than 150.", "Less than 240.", "It has no locks: the sea is level at both ends."],
  ["How many Earth days does a year on Mars last?", 687, 250, 1500, 10, "More than 550.", "Fewer than 850.", "Nearly two of ours."],
  ["How many Earth days does Venus take to spin round once?", 243, 20, 600, 5, "More than 180.", "Fewer than 320.", "It takes longer than a Venus year, which is 225 days."],
  ["How many years does Neptune take to go round the Sun?", 165, 40, 400, 2, "More than 125.", "Fewer than 215.", "It has finished one lap since it was discovered in 1846."],
  ["How many sonnets by Shakespeare were published in 1609?", 154, 40, 300, 2, "More than 115.", "Fewer than 200.", "Each has 14 lines, with a couple of exceptions."],
  ["In which year was the University of Cambridge founded?", 1209, 1050, 1500, 5, "After 1140.", "Before 1310.", "By scholars who had left Oxford after trouble in the town."],
  ["In which year did Brooklyn Bridge open?", 1883, 1820, 1940, 1, "After 1862.", "Before 1902.", "It was then the longest suspension bridge in the world."],
  ["In which year was the Mona Lisa stolen from the Louvre?", 1911, 1850, 1970, 1, "After 1890.", "Before 1932.", "It was missing for two years."],
  ["How tall is the CN Tower in Toronto, in metres?", 553, 250, 1000, 5, "More than 460.", "Less than 670.", "It was the tallest free-standing structure in the world for over 30 years."],
];

const KINDS = { mix: "A bit of everything", fact: "Estimates", live: "Live luck: coins, dice, a random walk", maths: "Fiendish maths", cards: "Secret cards" };
const between = (rnd, a, b) => a + Math.floor(rnd() * (b - a + 1));
const commas = (n) => n.toLocaleString("en");
/* 1, 2 or 5 times a power of ten */
const nice = (x) => { if (x <= 1) return 1; const p = 10 ** Math.floor(Math.log10(x)), m = x / p; return p * (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10); };

/* Number puzzles that nobody can finish before the round ends, though a good feel for numbers gets you close.
   Rule for adding one: if a quick person with a pencil could get it exactly, it doesn't belong here.
   Each makes [question, answer, how to think about it]. */
const isPrime = (k) => { for (let d = 2; d * d <= k; d++) if (k % d === 0) return false; return k > 1; };
const digitSum = (n) => [...String(n)].reduce((a, d) => a + +d, 0);
const collatz = (n) => { let k = 0; while (n !== 1) { n = n % 2 ? 3 * n + 1 : n / 2; k++; } return k; };
/* In how many ways can these parts, used as often as you like, add up to n? */
const waysToMake = (n, parts) => { const w = [1, ...Array(n).fill(0)]; for (const p of parts) for (let k = p; k <= n; k++) w[k] += w[k - p]; return w[n]; };
const letters = (n) => { const small = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"], tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]; return (n < 20 ? small[n] : tens[Math.floor(n / 10)] + small[n % 10]).length; };
const PUZZLES = [
  (r) => { const n = 100 * between(r, 12, 200); let c = 0; for (let k = 2; k < n; k++) c += isPrime(k); return [`How many prime numbers are there below ${commas(n)}?`, c, `Primes thin out slowly: near ${commas(n)}, about 1 number in ${Math.round(Math.log(n))} is prime.`]; },
  (r) => { const n = between(r, 150, 1500); let k = 1, c = 0; while (c < n) if (isPrime(++k)) c++; return [`The 1st prime number is 2, the 2nd is 3 and the 3rd is 5. What is prime number ${commas(n)}?`, k, `Number n is a little more than n × ln n, which here is ${commas(Math.round(n * Math.log(n)))}.`]; },
  (r) => { const n = between(r, 120, 700), v = 2n ** BigInt(n); return [`Double 1, ${n} times over, and add up the digits of the result. What do you get?`, digitSum(v), `The result has ${String(v).length} digits, and a digit is 4.5 on average.`]; },
  (r) => { const n = between(r, 30, 120); let v = 1n; for (let k = 2n; k <= BigInt(n); k++) v *= k; const zeros = String(v).match(/0*$/)[0].length; return [`Multiply 1 × 2 × 3 × … × ${n}, and add up the digits of the result. What do you get?`, digitSum(v), `The result has ${String(v).length} digits. The last ${zeros} are zeros, and the rest are 4.5 on average.`]; },
  (r) => { let n; do n = between(r, 1000, 9999); while (collatz(n) < 40); return [`Start at ${commas(n)}. If the number is even, halve it. If it’s odd, triple it and add 1. How many steps until you reach 1?`, collatz(n), "Nobody knows a shortcut. Nobody has even proved that every number gets to 1."]; },
  (r) => { const n = 5 * between(r, 10, 30); return [`In how many ways can you pay exactly ${n} cents with coins of 1, 2, 5, 10, 20 and 50 cents?`, waysToMake(n, [1, 2, 5, 10, 20, 50]), "The number climbs far faster than the amount does."]; },
  (r) => { const n = between(r, 16, 34); return [`In how many ways can you split ${n} identical sweets into piles? The order of the piles doesn’t matter.`, waysToMake(n, Array.from({ length: n }, (_, k) => k + 1)), "Four sweets split in 5 ways: 4, 3+1, 2+2, 2+1+1 and 1+1+1+1. These counts are called partitions."]; },
  (r) => { const s = between(r, 11, 25); let c = 0; for (let k = 1; k < 10000; k++) c += digitSum(k) === s; return [`How many numbers below 10,000 have digits that add up to ${s}? For example, ${s > 18 ? `99${s - 18}` : `9${s - 9}`} is one.`, c, "18 is the most common total, and the counts fall away evenly on both sides of it."]; },
  (r) => { const n = 50 * between(r, 6, 40), hit = new Set(); for (let a = 1; a * a < n; a++) for (let b = a; a * a + b * b <= n; b++) hit.add(a * a + b * b); return [`5 is 1² + 2², a sum of two squares. How many numbers up to ${commas(n)} are the sum of two squares, not counting 0²?`, hit.size, `About 1 number in ${(n / hit.size).toFixed(1)} up to there. They thin out very slowly.`]; },
  (r) => { const n = between(r, 35, 99); let c = 0; for (let k = 1; k <= n; k++) c += letters(k); return [`Write out every number from one to ${n} in English words. How many letters do you write, not counting spaces and hyphens?`, c, `That’s ${(c / n).toFixed(1)} letters a number.`]; },
];

/* Things that happen by chance while you trade, so the answer doesn't exist until the end. The news arrives in four parts.
   Each makes { text, tip, value, mean, spread, news: what has happened after 1/4, 1/2 and 3/4, fair: what to expect at the start and after each piece of news, why }. */
const LIVE = [
  (r) => {
    const n = 40 * between(r, 3, 6), at = [0]; for (let k = 0; k < n; k++) at.push(at[k] + (r() < .5));
    return { text: `${n} coins are being flipped, one after another. How many will be heads?`, tip: "On average, half the coins still to come are heads.", value: at[n], mean: n / 2, spread: Math.sqrt(n) / 2,
      news: [1, 2, 3].map((q) => `After ${(n * q) / 4} coins: ${at[(n * q) / 4]} heads.`), fair: [0, 1, 2, 3].map((q) => at[(n * q) / 4] + (n - (n * q) / 4) / 2), why: `${at[n]} heads out of ${n}.` };
  },
  (r) => {
    const n = 4 * between(r, 5, 12), at = [0]; for (let k = 0; k < n; k++) at.push(at[k] + between(r, 1, 6));
    return { text: `${n} dice are being rolled, one after another. What will they add up to?`, tip: "On average, a die still to come adds 3.5.", value: at[n], mean: n * 3.5, spread: Math.sqrt(n * 35 / 12),
      news: [1, 2, 3].map((q) => `After ${(n * q) / 4} dice: ${at[(n * q) / 4]}.`), fair: [0, 1, 2, 3].map((q) => at[(n * q) / 4] + (n - (n * q) / 4) * 3.5), why: `An average of ${(at[n] / n).toFixed(2)} for each die.` };
  },
  (r) => {
    const n = 100, from = 100 * between(r, 6, 30), at = [from]; for (let k = 0; k < n; k++) at.push(at[k] + (r() < .5 ? 10 : -10));
    return { text: `A share starts at ${commas(from)}. It moves ${n} times, each time up 10 or down 10 on the flip of a coin. Where does it end?`, tip: "Up and down are equally likely, wherever it is now.", value: at[n], mean: from, spread: 100, step: 10,
      news: [1, 2, 3].map((q) => `After ${25 * q} moves: ${commas(at[25 * q])}.`), fair: [0, 1, 2, 3].map((q) => at[25 * q]), why: `It went as high as ${commas(Math.max(...at))} and as low as ${commas(Math.min(...at))}. This is called a random walk.` };
  },
  (r) => {
    const n = 40 * between(r, 4, 9), wet = new Set(), dry = [n]; for (let k = 0; k < n; k++) { wet.add(between(r, 1, n)); dry.push(n - wet.size); }
    return { text: `${n} raindrops fall on ${n} paving stones, each on a stone picked by chance. How many stones will stay dry?`, tip: "Some stones get hit twice or more, so others get missed.", value: dry[n], mean: n / Math.E, spread: Math.sqrt(n * .0972),
      news: [1, 2, 3].map((q) => `After ${(n * q) / 4} drops: ${dry[(n * q) / 4]} are still dry.`), fair: [0, 1, 2, 3].map((q) => dry[(n * q) / 4] * (1 - 1 / n) ** (n - (n * q) / 4)), why: `About 37 in every 100 stay dry, however many stones there are. Here it was ${Math.round((100 * dry[n]) / n)}.` };
  },
];

/* A round of questions. players: how many people and bots are at the table, for dealing cards. */
function makeQuestion(kind, rnd, players, used) {
  const type = kind === "mix" ? ["fact", "live", "maths", "fact", "live", "cards"][between(rnd, 0, 5)] : kind;
  if (type === "fact") {
    let free = FACTS.filter((f) => !used.has(f[0]));
    if (!free.length) { used.clear(); free = FACTS; }
    const [text, value, low, high, step, ...rest] = free[between(rnd, 0, free.length - 1)];
    used.add(text);
    return { kind: type, text, value, low, high, step, hints: rest.slice(0, 2), why: rest[2] };
  }
  if (type === "maths") {
    let text, value, why, tries = 0;
    /* Every kind of puzzle comes up before any comes back */
    do {
      const k = between(rnd, 0, PUZZLES.length - 1);
      if (used.has("puzzle " + k) && tries++ < 60) continue;
      [text, value, why] = PUZZLES[k](rnd);
      if (tries >= 60) for (let i = 0; i < PUZZLES.length; i++) used.delete("puzzle " + i);
      used.add("puzzle " + k);
    } while (!text);
    const step = nice(value * .015), snap = (x) => Math.max(0, Math.round(x / (step * 5)) * step * 5);
    let low = snap(value * (.35 + rnd() * .4)), high = snap(value * (1.35 + rnd() * .8));
    if (low >= value) low = Math.max(0, low - step * 5);
    if (high <= value) high += step * 5;
    /* Two clues, not equally far from the answer, so that the middle gives nothing away */
    const near = nice(value * .03), over = Math.min(value - 1, Math.floor((value * (.7 + rnd() * .22)) / near) * near), under = Math.max(value + 1, Math.ceil((value * (1.08 + rnd() * .3)) / near) * near);
    return { kind: type, text, value, low, high, step, hints: [`More than ${commas(over)}.`, `Less than ${commas(under)}.`], why };
  }
  if (type === "live") {
    const fresh = LIVE.map((_, k) => k).filter((k) => !used.has("live " + k)), k = fresh.length ? fresh[between(rnd, 0, fresh.length - 1)] : between(rnd, 0, LIVE.length - 1);
    if (fresh.length < 2) for (let i = 0; i < LIVE.length; i++) used.delete("live " + i);
    used.add("live " + k);
    const { text, tip, value, mean, spread, step = 1, news, fair, why } = LIVE[k](rnd), wide = Math.ceil((spread * 4.5) / (step * 5)) * step * 5, mid = Math.round(mean / step) * step;
    return { kind: type, text, tip, value, low: Math.max(0, Math.min(value, mid - wide)), high: Math.max(value, mid + wide), step, hints: news, fair, spread, why };
  }
  /* Cards: one each, three in the middle that turn up one by one, and extra hidden ones if the table is small.
     faces: every card in the order they lie on the table, as numbers from 0 to 51 (see cardFace). */
  const faces = shuffle([...Array(52).keys()], rnd).slice(0, players + 3 + Math.max(0, 5 - players)), worth = (f) => (f % 13) + 1;
  const all = faces.map(worth), own = all.slice(0, players), open = all.slice(players, players + 3), value = all.reduce((a, b) => a + b, 0), n = all.length;
  return { kind: type, text: `What do these ${n} cards add up to?`, value, low: Math.min(value, n * 3), high: Math.max(value, n * 11), step: 1, own, open, n, faces,
    hints: open.map((c, i) => `Card ${i + 1} is turned up: ${card(c)}.`), why: `The cards were ${all.map((c) => cardName(c)).join(", ")}.` };
}
/* What a player may know about the cards before the end: how many, whose they are, their own, and the ones turned up so far */
function cardsFor(q, seats, mine, turned) {
  if (q.kind !== "cards") return {};
  return { seats: seats.map((p) => p.name), seat: mine, face: mine >= 0 ? q.faces[mine] : -1, shown: q.faces.slice(q.own.length, q.own.length + turned) };
}
const cardName = (c) => ({ 1: "A", 11: "J", 12: "Q", 13: "K" })[c] || String(c);
const card = (c) => (c === 1 ? "an ace, worth 1" : c > 10 ? `a ${{ 11: "jack", 12: "queen", 13: "king" }[c]}, worth ${c}` : c === 8 ? "an 8" : `a ${c}`);
/* What players may see before the end */
const publicPart = (q) => ({ kind: q.kind, text: q.text, low: q.low, high: q.high, step: q.step, tip: q.tip || "", count: q.n || 0, year: /^In which year/.test(q.text) });
/* A price as text. Years have no comma. */
const priceText = (p, q, digits = 0) => (q.year ? String(+p.toFixed(digits)) : num(p, digits));

/* Computer traders. They share a common mistake, so the market as a whole can be wrong, plus one each of their own. */
const BOTS = ["Bot Ada", "Bot Blaise", "Bot Carl", "Bot Daisy", "Bot Emmy"];
const bell = (rnd = Math.random) => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
/* sure: 0 at the start of a round, 1 when they know all they are going to know */
function botGuess(q, bot, sure, openCards = 0) {
  if (q.kind === "cards") {
    const known = [bot.card, ...q.open.slice(0, openCards)].filter(Boolean);
    return known.reduce((a, b) => a + b, 0) + 7 * (q.n - known.length) + bot.err * 1.5;
  }
  /* Work from the news so far, each with a feeling about how the rest will go */
  if (q.kind === "live") return q.fair[openCards] + q.spread * Math.sqrt(1 - openCards / 4) * (bot.crowd * .2 + bot.err * .35);
  const spread = ((q.high - q.low) / q.step) * .085;
  return Math.min(q.high, Math.max(q.low, q.value + q.step * spread * (bot.crowd + bot.err * .6) * (1 - .75 * sure)));
}

/* ---------- Playing cards on the table (for the players' screens) ----------
   A face is a number from 0 to 51: its value is face % 13 + 1, and its suit is face ÷ 13.
   The page needs <div class="cards" id="cards"><ol class="deal"></ol><p class="known"></p></div>. */
const SUITS = ["♠", "♥", "♦", "♣"];
const okFace = (f) => Number.isInteger(f) && f >= 0 && f < 52;
const CardRow = {
  box: null, n: 0, first: 0, known: new Map(),
  /* m: { count, seats: names of those dealt a card, seat: which one is mine (or -1), face: my card, shown: middle cards turned up so far } */
  deal(box, m) {
    const seats = (Array.isArray(m.seats) ? m.seats : []).slice(0, 30);
    this.box = box; this.n = Math.min(40, Math.max(seats.length, +m.count || 0)); this.first = seats.length; this.known = new Map();
    const mine = Number.isInteger(m.seat) ? m.seat : -1;
    $(".deal", box).replaceChildren(...Array.from({ length: this.n }, (_, i) => {
      const li = document.createElement("li"), c = document.createElement("div"), label = document.createElement("small");
      c.className = "pc"; c.innerHTML = "<span class='back'></span><span class='front'><b></b><i></i></span>";
      label.textContent = i === mine ? "You" : i < seats.length ? String(seats[i]).slice(0, 14) : "Middle";
      li.classList.toggle("mine", i === mine);
      li.append(c, label);
      return li;
    }));
    box.hidden = false;
    if (mine >= 0 && okFace(+m.face)) this.turn(mine, +m.face, true);
    (Array.isArray(m.shown) ? m.shown : []).forEach((f, k) => this.turn(this.first + k, +f, true));
    this.say();
  },
  /* Turn one card face up. i: its place on the table. */
  turn(i, f, quiet) {
    const li = $$(".deal li", this.box)[i];
    if (!li || !okFace(f) || this.known.has(i)) return;
    const v = (f % 13) + 1, suit = SUITS[Math.floor(f / 13)];
    $("b", li).textContent = cardName(v); $("i", li).textContent = suit;
    $(".front", li).classList.toggle("red", suit === "♥" || suit === "♦");
    li.setAttribute("aria-label", `${$("small", li).textContent}: ${card(v)}`);
    li.classList.add("up");
    this.known.set(i, v);
    if (!quiet) this.say(`A card turns over: ${card(v)}.`);
  },
  /* The middle cards turn over in order, left to right */
  next(f) { this.turn(this.first + [...this.known.keys()].filter((i) => i >= this.first).length, f); },
  all(faces) { if (Array.isArray(faces)) faces.forEach((f, i) => this.turn(i, +f, true)); this.say(); },
  /* What you can see, added up. Working out the rest is the game. */
  say(news = "") {
    const seen = [...this.known].sort((a, b) => a[0] - b[0]).map(([, v]) => v), down = this.n - seen.length, sum = seen.reduce((a, b) => a + b, 0);
    const line = !seen.length ? `All ${this.n} are face down.` : !down ? `All turned over: ${seen.join(" + ")} = ${sum}.`
      : `You can see ${seen.length === 1 ? seen[0] : `${seen.join(" + ")} = ${sum}`}. ${down} ${down === 1 ? "card is" : "cards are"} still face down.`;
    $(".known", this.box).textContent = (news ? news + " " : "") + line;
  },
};