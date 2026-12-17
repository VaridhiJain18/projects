# Projects

Topics explained through things you can play with. By Varidhi Jain.

## Topics

| Topic | Playable essays | Games | Knowledge maps |
|---|---|---|---|
| [Networks](networks/) | [TCP](networks/essays/tcp/) | – | – |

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
  index.html          topic page
  essays/tcp/         one folder per essay
  games/              one folder per game
  maps/               one folder per knowledge map
```

To add an essay, create a folder under `essays/`, link `shared/base.css`, `shared/essay.css` and
`shared/essay.js`, and add one `<li>` to the topic page. A new topic is a new top-level folder with the same three sections.
