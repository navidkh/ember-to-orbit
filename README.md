# Ember to Orbit

A 3D city strategy game for one player. You start with a campfire in the Stone Age and finish with a starship in the Space Age. Buildings, upgrades and discoveries are instant: you need the supplies, never a timer. There is nothing to buy.

![The title screen](docs/screenshot.jpg)

- 9 ages, each with its own look for every building
- 24 building types besides the city centre, 9 wonders and the Spaceport
- Neighbour bonuses, so where you build matters
- 54 discoveries and a permanent choice at the start of every age
- A world map with 24 provinces and 5 neighbours to trade with, befriend or conquer
- Sea raids fought in your streets (off in Peaceful)
- 6 space missions, then the Starship

Works on iPhone, iPad and desktop browsers.

## Install on CasaOS

1. Wait until the **Build image** action on GitHub is green.
2. On GitHub, open the `ember-to-orbit` package and make it public, or CasaOS cannot download it.
3. In CasaOS choose **+ → Install a customized app → Import**, paste `docker-compose.yml`, and install.
4. Open `http://<your-server>:8095`.

Cities are saved in `/DATA/AppData/ember-to-orbit`, and also in each browser. The most recent save wins, so close the game on one device before continuing on another.

If the game can be reached from the internet, set `PASSWORD` in the app settings. The browser then asks for it; any user name works.

## Development

    npm install
    npm run dev      # game on http://localhost:5173
    npm run build && npm start   # game and saves on http://localhost:8080
    npm test         # an automatic player finishes six complete games, then the server tests

`src/data.js` holds every cost, bonus and name. `src/sim.js` is the whole game without graphics.
