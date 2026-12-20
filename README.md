# Projects

Topics explained through things you can play with. By Varidhi Jain.

Each topic has its own colour. Networks is blue, with a shade for each of its five layers. Quant is gold.

## Topics

### [Networks](networks/)

- **[Learning zone](networks/learn/)**: playable essays on [DNS](networks/essays/dns/), [HTTP](networks/essays/http/), [peer-to-peer](networks/essays/p2p/), [IP and routing](networks/essays/ip/), [UDP and ports](networks/essays/udp/), [reliable delivery](networks/essays/reliable/), [TCP](networks/essays/tcp/), [Ethernet](networks/essays/ethernet/), [signals](networks/essays/signals/), [bandwidth and delay](networks/essays/delay/) and [security](networks/essays/security/), plus [a knowledge map](networks/maps/big-picture/)
- **[Game zone](networks/games/)**: [Quiz room](networks/games/quiz/) (alone or with friends), [Be the router](networks/games/router/), [Keep it connected](networks/games/cut/), [Port panic](networks/games/ports/), [Fill the pipe](networks/games/pipe/), [Byte blocks](networks/games/bytes/) and [Pairs](networks/games/pairs/)

### [Quant](quant/)

Trading games with made-up chips. Each can be played alone or in a room with friends.

- **[The pit](quant/games/pit/)**: 5, 10 or 15 rounds of live trading on the answer to a hard question
- **[Make me a market](quant/games/market/)**: the narrowest spread runs the market, and everyone else picks a side
- **[Size your bet](quant/games/sizing/)**: same bets, same luck, and the only choice is how much to risk
- **[Sum sprint](quant/games/sprint/)**: mental arithmetic against the clock

## Run it

There is nothing to install or build. Open `index.html` in a browser, or serve the folder:

```
python -m http.server 8000
```

## Layout

```
index.html            home page, one entry per topic
shared/               styles and helpers used everywhere
  games/              rooms for friends, scoreboards and other game helpers
networks/
  index.html          topic page: the five layers, and why reliability is hard
  learn/              learning zone: the list of essays
  layers/             one page per layer (application ... physical), with a toy each
  essays/             one folder per essay
  maps/               one folder per knowledge map
  games/              game zone: the list of games, with one folder per game
quant/
  index.html          topic page: the list of games, and a first trade to try
  games/              one folder per game, and questions.js, the things to put a price on
```

To add an essay, create a folder under `essays/`, link `shared/base.css`, `shared/essay.css` and
`shared/essay.js`, and list it in `learn/index.html`. A new topic is a new top-level folder with the same sections.

## Playing with friends

The quiz room, Keep it connected and every Quant game join players' browsers directly, using WebRTC. There is no game server.
Room codes are matched up by the free public [PeerJS](https://peerjs.com/) server, and Google's and Cloudflare's
public STUN servers help browsers find their own public address. If that fails, players can swap connection codes by hand.

For a new game with rooms, start from `shared/games/table.js`. The notes at the top say what the page needs.
