/* deck: [title, [term, meaning, one more line once found]...]. Eight pairs are drawn each game. */
const DECKS = {
  names: ["Acronyms", [
    ["DNS", "Domain Name System", "It turns names into addresses."], ["HTTP", "HyperText Transfer Protocol", "It carries web pages."], ["TCP", "Transmission Control Protocol", "It delivers everything, in order."], ["UDP", "User Datagram Protocol", "It sends once and hopes."],
    ["IP", "Internet Protocol", "It gets packets across networks."], ["NAT", "Network Address Translation", "It lets a home share one address."], ["ARP", "Address Resolution Protocol", "It finds the MAC address for an IP address."], ["MAC", "Media Access Control", "Its addresses work on one link only."],
    ["DHCP", "Dynamic Host Configuration Protocol", "It hands out IP addresses."], ["TTL", "Time To Live", "It stops packets circling forever."], ["CRC", "Cyclic Redundancy Check", "It catches damaged frames."], ["TLS", "Transport Layer Security", "It puts the S in HTTPS."],
  ]],
  jobs: ["Who does what", [
    ["Router", "Joins networks, reads IP addresses", "It picks the longest matching prefix."], ["Switch", "Joins devices on one network", "It learns MAC addresses as frames go by."], ["Port", "Says which program the data is for", "HTTPS uses 443."], ["Cookie", "Helps a site remember you", "Your browser sends it back on every visit."],
    ["Cache", "Keeps a copy close by", "It saves asking twice."], ["Checksum", "Shows that data was damaged", "It can’t repair it."], ["ACK", "“Got it, thanks”", "Short for acknowledgement."], ["Timeout", "“No reply, I’ll send it again”", "Too short wastes data, too long wastes time."],
    ["Firewall", "Decides which packets may pass", "It works through a list of rules."], ["Certificate", "Shows whose public key this is", "A trusted organisation signs it."], ["Window", "How much may be on its way at once", "The receiver sets one limit, the network another."], ["Socket", "A program’s doorway to the network", "Each one is tied to a port."],
  ]],
  numbers: ["Numbers", [
    ["/24", "256 addresses", "32 − 24 leaves 8 bits, and 2⁸ is 256."], ["/30", "4 addresses", "Two bits are left over."], ["443", "Port for HTTPS", "Secure web pages."], ["80", "Port for HTTP", "Web pages without the padlock."],
    ["53", "Port for DNS", "Name lookups."], ["32 bits", "IPv4 address", "Four bytes."], ["128 bits", "IPv6 address", "Enough for everyone, for good."], ["48 bits", "MAC address", "Six pairs of hex digits."],
    ["8 bytes", "UDP header", "Four fields, two bytes each."], ["20 bytes", "Smallest TCP header", "Longer if options are used."], ["404", "Page not found", "The server is fine; the page isn’t there."], ["200", "Page found, here it is", "The reply you never see."],
  ]],
};
const PAIRS = 8;
let deck = "names", first = null, busy = false, turns = 0, found = 0;
const record = () => store.get("fewest-" + deck, null);

function deal() {
  first = null; busy = false; turns = found = 0;
  const picked = shuffle(DECKS[deck][1]).slice(0, PAIRS);
  const cards = shuffle(picked.flatMap(([term, text, more]) => [{ term, show: term, big: true, text, more }, { term, show: text, text, more }]));
  $("#table").replaceChildren(...cards.map((card, i) => {
    const b = document.createElement("button");
    b.type = "button"; b.card = card; b.setAttribute("aria-label", `Card ${i + 1}, face down`);
    b.onclick = () => flip(b, i);
    return b;
  }));
  $("#decks").innerHTML = Object.entries(DECKS).map(([k, [title]]) => `<button type="button" data-k="${k}" aria-pressed="${k === deck}">${title}</button>`).join("");
  hud(); say($("#say"), "Turn over two cards.");
}
const hud = () => { $("#turns").textContent = turns; $("#found").textContent = `${found} of ${PAIRS}`; $("#best").textContent = record() ?? "–"; };
const down = (b) => { b.className = ""; b.textContent = ""; b.setAttribute("aria-label", `Card ${[...b.parentElement.children].indexOf(b) + 1}, face down`); };
function flip(b) {
  if (busy || b === first || b.classList.contains("got")) return;
  b.className = "up" + (b.card.big ? " term" : ""); b.textContent = b.card.show; b.removeAttribute("aria-label");
  if (!first) { first = b; return; }
  const a = first;
  first = null; turns++;
  if (a.card.term === b.card.term) {
    found++;
    for (const x of [a, b]) { x.classList.add("got"); x.setAttribute("aria-disabled", "true"); }
    say($("#say"), `${b.card.term}: ${b.card.text}. ${b.card.more}`);
    celebrate(b);
    if (found === PAIRS) {
      const old = record();
      if (old === null || turns < old) store.set("fewest-" + deck, turns);
      say($("#say"), `All found in ${turns} turns. ${old === null || turns < old ? "That’s your best with this deck." : `Your best is ${old}.`}`);
    }
  } else { busy = true; say($("#say"), "Not a pair. Remember where they are."); setTimeout(() => { if (a.isConnected) { down(a); down(b); busy = false; } }, 1300); }
  hud();
}
$("#decks").onclick = (e) => { const b = e.target.closest("button"); if (b) { deck = b.dataset.k; deal(); $(`#decks [data-k="${deck}"]`).focus(); } };
$("#again").onclick = deal;
deal();
