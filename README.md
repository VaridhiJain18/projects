# Projects

Topics explained through things you can play with. By Varidhi Jain.

Each topic has its own colour: Networks is blue, and each of its five layers has a shade of its own.

## Topics

| Topic | Playable essays | Games | Knowledge maps |
|---|---|---|---|
| [Networks](networks/) | [DNS](networks/essays/dns/), [HTTP](networks/essays/http/), [IP and routing](networks/essays/ip/), [UDP and ports](networks/essays/udp/), [Reliable delivery](networks/essays/reliable/), [TCP](networks/essays/tcp/), [Ethernet](networks/essays/ethernet/) | [Be the router](networks/games/router/) | [The big picture](networks/maps/big-picture/) |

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
  layers/             one page per layer (application ... physical), with a toy each
  essays/dns/         one folder per essay
  essays/http/
  essays/ip/
  essays/udp/
  essays/reliable/
  essays/tcp/
  essays/ethernet/
  games/router/       one folder per game
  maps/big-picture/   one folder per knowledge map
```

To add an essay, create a folder under `essays/`, link `shared/base.css`, `shared/essay.css` and
`shared/essay.js`, and add one `<li>` to the topic page. A new topic is a new top-level folder with the same three sections.
