# Projects

Topics explained through things you can play with. By Varidhi Jain.

Each topic has its own colour: Networks is blue, and each of its five layers has a shade of its own.

## Topics

### [Networks](networks/)

- **[Learning zone](networks/learn/)**: playable essays on [DNS](networks/essays/dns/), [HTTP](networks/essays/http/), [peer-to-peer](networks/essays/p2p/), [IP and routing](networks/essays/ip/), [UDP and ports](networks/essays/udp/), [reliable delivery](networks/essays/reliable/), [TCP](networks/essays/tcp/), [Ethernet](networks/essays/ethernet/), [signals](networks/essays/signals/), [bandwidth and delay](networks/essays/delay/) and [security](networks/essays/security/), plus [a knowledge map](networks/maps/big-picture/)
- **[Game zone](networks/games/)**: [Quiz room](networks/games/quiz/) (alone or with friends), [Be the router](networks/games/router/), [Keep it connected](networks/games/cut/), [Port panic](networks/games/ports/), [Fill the pipe](networks/games/pipe/), [Byte blocks](networks/games/bytes/) and [Pairs](networks/games/pairs/)

## Run it

There is nothing to install or build. Open `index.html` in a browser, or serve the folder:

```
python -m http.server 8000
```

## Layout

```
index.html            home page, one entry per topic
shared/               styles and helpers used everywhere
networks/
  index.html          topic page: the five layers, and why reliability is hard
  learn/              learning zone: the list of essays
  layers/             one page per layer (application ... physical), with a toy each
  essays/             one folder per essay
  maps/               one folder per knowledge map
  games/              game zone: the list of games, with one folder per game
```

To add an essay, create a folder under `essays/`, link `shared/base.css`, `shared/essay.css` and
`shared/essay.js`, and list it in `learn/index.html`. A new topic is a new top-level folder with the same sections.

## Playing with friends

The quiz room and Keep it connected join players' browsers directly, using WebRTC. There is no game server.
Room codes are matched up by the free public [PeerJS](https://peerjs.com/) server, and Google's and Cloudflare's
public STUN servers help browsers find their own public address. If that fails, players can swap connection codes by hand.
