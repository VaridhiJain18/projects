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
  ["How many chemical elements are in the periodic table?", 118, 70, 200, 1, "More than 100.", "Fewer than 130.", "The latest four were named in 2016."],
  ["How many keys does a full-size piano have?", 88, 50, 130, 1, "More than 75.", "Fewer than 100.", "52 white and 36 black."],
  ["In which year did the Titanic sink?", 1912, 1880, 1940, 1, "After 1905.", "Before 1920.", "In April 1912, on its first voyage."],
  ["How long was the Titanic, in metres?", 269, 100, 500, 5, "More than 220.", "Less than 320.", "Longer than two football pitches."],
  ["In which year did the Berlin Wall fall?", 1989, 1965, 2005, 1, "After 1980.", "Before 1995.", "It had stood for 28 years."],
  ["In which year was the Eiffel Tower finished?", 1889, 1850, 1930, 1, "After 1875.", "Before 1900.", "It was built for the World’s Fair in Paris."],
  ["In which year did Singapore become independent?", 1965, 1940, 1990, 1, "After 1955.", "Before 1975.", "On 9 August 1965."],
  ["In which year did the first iPhone go on sale?", 2007, 1990, 2020, 1, "After 2002.", "Before 2011.", "In June 2007."],
  ["In which year did a person first go to space?", 1961, 1935, 1985, 1, "After 1954.", "Before 1967.", "Yuri Gagarin, in April 1961."],
  ["How tall is the Burj Khalifa in Dubai, in metres?", 828, 400, 1400, 10, "More than 700.", "Less than 950.", "Two and a half Eiffel Towers."],
  ["How long is the main span of the Golden Gate Bridge, in metres?", 1280, 500, 2500, 20, "More than 1,000.", "Less than 1,500.", "It was the world’s longest when it opened in 1937."],
  ["How tall was the Great Pyramid of Giza when new, in metres?", 147, 60, 300, 2, "More than 120.", "Less than 180.", "It has lost some height at the top since."],
  ["How tall is the Statue of Liberty from the ground to the torch, in metres?", 93, 40, 200, 1, "More than 75.", "Less than 115.", "The statue is 46 m. The base is the rest."],
  ["How hot is the surface of the Sun, in kelvin?", 5772, 2000, 12000, 100, "More than 4,800.", "Less than 6,800.", "About 5,500 °C."],
  ["At what temperature does water boil at sea level, in °F?", 212, 100, 400, 2, "More than 180.", "Less than 250.", "It freezes at 32 °F, exactly 180 degrees lower."],
  ["How many cubic metres of water fill an Olympic pool that is 2 m deep?", 2500, 1000, 6000, 50, "More than 2,000.", "Fewer than 3,200.", "50 × 25 × 2."],
  ["How far is the Earth from the Sun on average, in millions of km?", 150, 50, 400, 2, "More than 120.", "Less than 180.", "This distance is called one astronomical unit."],
  ["How many African countries are members of the United Nations?", 54, 25, 90, 1, "More than 45.", "Fewer than 62.", "More than a quarter of all members."],
  ["How many protons are in an atom of gold?", 79, 20, 120, 1, "More than 65.", "Fewer than 90.", "It is element number 79."],
  ["How far is it from London to New York in a straight line, in km?", 5570, 3000, 10000, 50, "More than 4,800.", "Less than 6,400.", "Seven to eight hours by plane."],
  ["How far is it from Singapore to Tokyo in a straight line, in km?", 5320, 2500, 9000, 50, "More than 4,500.", "Less than 6,200.", "About seven hours by plane."],
  ["How many minutes does Jupiter take to spin round once?", 596, 200, 2000, 20, "More than 480.", "Fewer than 720.", "Just under ten hours: the shortest day of any planet here."],
];

const KINDS = { mix: "A bit of everything", fact: "Estimates", maths: "Hard sums", cards: "Secret cards" };
const between = (rnd, a, b) => a + Math.floor(rnd() * (b - a + 1));
const commas = (n) => n.toLocaleString("en");
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
/* 1, 2 or 5 times a power of ten */
const nice = (x) => { if (x <= 1) return 1; const p = 10 ** Math.floor(Math.log10(x)), m = x / p; return p * (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10); };

/* Each makes [question, answer, how to get there] */
const SUMS = [
  (r) => { const a = between(r, 23, 97), b = between(r, 23, 97); return [`What is ${a} × ${b}?`, a * b, `Roughly ${Math.round(a / 10) * 10} × ${Math.round(b / 10) * 10}, then correct for the difference.`]; },
  (r) => { const n = between(r, 8, 20); return [`Add up the squares: 1² + 2² + 3² + … + ${n}². What do you get?`, (n * (n + 1) * (2 * n + 1)) / 6, `n(n + 1)(2n + 1) ÷ 6. Or close to n³ ÷ 3.`]; },
  (r) => { const n = 10 * between(r, 8, 25), p = (k) => { for (let d = 2; d * d <= k; d++) if (k % d === 0) return false; return k > 1; }; return [`How many prime numbers are there below ${n}?`, Array.from({ length: n }, (_, k) => k).filter(p).length, `A rough guide is n ÷ ln n, which runs a little low.`]; },
  (r) => { const g = between(r, 4, 12), y = between(r, 6, 20); return [`1,000 chips grow by ${g}% a year for ${y} years. How many is that, to the nearest chip?`, Math.round(1000 * (1 + g / 100) ** y), `Money doubles in about 72 ÷ ${g} = ${Math.round(72 / g)} years.`]; },
  (r) => { let n; do n = between(r, 20, 500); while (Number.isInteger(Math.sqrt(n))); return [`What is √${n} × 100, to the nearest whole number?`, Math.round(Math.sqrt(n) * 100), `${Math.floor(Math.sqrt(n))}² is ${Math.floor(Math.sqrt(n)) ** 2} and ${Math.ceil(Math.sqrt(n))}² is ${Math.ceil(Math.sqrt(n)) ** 2}. The answer is in between.`]; },
  (r) => { const s = [4, 8, 10, 12, 20, 6][between(r, 0, 5)]; let h = 0; for (let k = 1; k <= s; k++) h += s / k; return [`You roll a ${s}-sided die until you have seen every face. How many rolls does that take on average, × 10?`, Math.round(h * 10), `${s}/${s} + ${s}/${s - 1} + … + ${s}/1. The last face takes the longest.`]; },
  (r) => { const n = between(r, 9, 16), k = between(r, 3, 5); let c = 1; for (let i = 0; i < k; i++) c = (c * (n - i)) / (i + 1); return [`In how many ways can you pick ${k} people out of ${n}?`, Math.round(c), `${Array.from({ length: k }, (_, i) => n - i).join(" × ")}, divided by ${Array.from({ length: k }, (_, i) => k - i).join(" × ")}.`]; },
  (r) => { const a = [3, 4, 6, 7][between(r, 0, 3)], b = [5, 8, 9, 11][between(r, 0, 3)], n = 50 * between(r, 8, 24), l = (a * b) / gcd(a, b); return [`How many whole numbers from 1 to ${commas(n)} can be divided by ${a} or by ${b}?`, Math.floor(n / a) + Math.floor(n / b) - Math.floor(n / l), `Count the multiples of ${a}, add those of ${b}, and take away those of ${l}, which were counted twice.`]; },
  (r) => { const n = between(r, 4, 9); return [`How many rectangles of any size can you find on a ${n} × ${n} chessboard, squares included?`, ((n * (n + 1)) / 2) ** 2, `Pick 2 of ${n + 1} lines each way: ${(n * (n + 1)) / 2} × ${(n * (n + 1)) / 2}.`]; },
  (r) => { const n = 10 * between(r, 12, 60); let z = 0; for (let k = 5; k <= n; k *= 5) z += Math.floor(n / k); return [`Multiply 1 × 2 × 3 × … × ${n}. How many zeros are at the end?`, z, `Each zero needs a 5. Count the multiples of 5, then 25, then 125.`]; },
  (r) => { const w = between(r, 2, 9), d = between(r, 1, 6); return [`How many minutes are in ${w} weeks and ${d} ${d === 1 ? "day" : "days"}?`, (w * 7 + d) * 1440, `A day has 1,440 minutes, and this is ${w * 7 + d} days.`]; },
  (r) => { const a = between(r, 11, 60), b = a + between(r, 30, 90); return [`What do all the whole numbers from ${a} to ${b} add up to?`, ((a + b) * (b - a + 1)) / 2, `${b - a + 1} numbers, with an average of ${(a + b) / 2}.`]; },
  (r) => { const [b, e] = [[3, 7], [3, 8], [3, 9], [6, 5], [7, 4], [7, 5], [9, 4], [12, 3], [13, 3], [2, 13], [2, 15], [17, 3]][between(r, 0, 11)]; return [`What is ${b} to the power of ${e}?`, b ** e, (b === 2 ? "2¹⁰ is 1,024. Double from there." : `${b}² is ${b * b}. Build up from there.`)]; },
  (r) => [
    ["Roll two dice and keep the higher one. What is its average, × 100?", 447, "161 ÷ 36. The higher of two dice is 6 almost a third of the time."],
    ["Roll three dice and keep the highest. What is its average, × 100?", 496, "1,071 ÷ 216."],
    ["23 people are in a room. How likely is it, in tenths of a percent, that two share a birthday?", 507, "50.7%. There are 253 pairs of people."],
    ["40 people are in a room. How likely is it, in tenths of a percent, that two share a birthday?", 891, "89.1%. There are 780 pairs of people."],
    ["You flip a coin until you get two heads in a row. How many flips does that take on average, × 10?", 60, "6 flips. One tail sends you back to the start."],
    ["You flip a coin until you get three heads in a row. How many flips does that take on average, × 10?", 140, "14 flips. In general, 2 to the power n + 1, minus 2."],
    ["You roll a die four times. How likely is at least one six, in tenths of a percent?", 518, "1 − (5/6)⁴ = 51.8%."],
    ["You roll two dice and multiply them. What is the average, × 100?", 1225, "3.5 × 3.5 = 12.25."],
  ][between(r, 0, 7)],
];

/* A round of questions. players: how many people and bots are at the table, for dealing cards. */
function makeQuestion(kind, rnd, players, used) {
  const type = kind === "mix" ? ["fact", "maths", "fact", "maths", "cards"][between(rnd, 0, 4)] : kind;
  if (type === "fact") {
    let free = FACTS.filter((f) => !used.has(f[0]));
    if (!free.length) { used.clear(); free = FACTS; }
    const [text, value, low, high, step, ...rest] = free[between(rnd, 0, free.length - 1)];
    used.add(text);
    return { kind: type, text, value, low, high, step, hints: rest.slice(0, 2), why: rest[2] };
  }
  if (type === "maths") {
    let text, value, why;
    do [text, value, why] = SUMS[between(rnd, 0, SUMS.length - 1)](rnd); while (used.has(text));
    used.add(text);
    const step = nice(value * .015), snap = (x) => Math.max(0, Math.round(x / (step * 5)) * step * 5);
    let low = snap(value * (.35 + rnd() * .4)), high = snap(value * (1.35 + rnd() * .8));
    if (low >= value) low = Math.max(0, low - step * 5);
    if (high <= value) high += step * 5;
    return { kind: type, text, value, low, high, step, hints: [], why };
  }
  /* Cards: one each, three turned up, and extra hidden ones if the table is small */
  const deck = shuffle(Array.from({ length: 52 }, (_, i) => (i % 13) + 1), rnd), own = deck.splice(0, players), open = deck.splice(0, 3), rest = deck.splice(0, Math.max(0, 5 - players));
  const all = [...own, ...open, ...rest], value = all.reduce((a, b) => a + b, 0), n = all.length;
  return { kind: type, text: `${n} cards lie face down. What do they add up to?`, value, low: Math.min(value, n * 3), high: Math.max(value, n * 11), step: 1, own, open, n,
    hints: open.map((c, i) => `Card ${i + 1} is turned up: ${card(c)}.`), why: `The cards were ${all.map((c) => cardName(c)).join(", ")}.` };
}
const cardName = (c) => ({ 1: "A", 11: "J", 12: "Q", 13: "K" })[c] || String(c);
const card = (c) => (c === 1 ? "an ace, worth 1" : c > 10 ? `a ${{ 11: "jack", 12: "queen", 13: "king" }[c]}, worth ${c}` : c === 8 ? "an 8" : `a ${c}`);
/* What players may see before the end */
const publicPart = (q) => ({ kind: q.kind, text: q.text, low: q.low, high: q.high, step: q.step, year: /^In which year/.test(q.text) });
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
  const spread = ((q.high - q.low) / q.step) * .085;
  return Math.min(q.high, Math.max(q.low, q.value + q.step * spread * (bot.crowd + bot.err * .6) * (1 - .75 * sure)));
}
