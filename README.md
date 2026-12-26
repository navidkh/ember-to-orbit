# Ember to Orbit

A 3D city strategy game for one player. You start with a campfire in the Stone Age and finish with a starship in the Space Age. Buildings, upgrades and discoveries are instant: you need the supplies, never a timer. There is nothing to buy.

![The title screen](docs/screenshot.jpg)

![A winter night in the Industrial Age](docs/winter.jpg)

![Leading a battle](docs/battle.jpg)

![Reflections in the harbour, Ultra graphics](docs/harbour.jpg)

- 9 ages, each with its own look for every building
- 25 building types besides the city centre, 9 wonders and the Spaceport
- Neighbour bonuses, so where you build matters
- 54 discoveries and a permanent choice at the start of every age
- A world map with 24 provinces and 5 neighbours to trade with, befriend or conquer
- Sea raids fought in your streets (off in Peaceful)
- 6 space missions, then the Starship
- Four seasons with snow, rain and storms that change the harvest
- Requests from your citizens, renown, and 18 great people to invite
- Ruins, natural wonders, expeditions and a museum with 16 treasures
- Battles you lead yourself, with three orders and a 3D battlefield
- City walls that grow with the city, street-level walks, and citizens with opinions
- 8 special goods to collect and trade, laws, and a chronicle of your city
- 5 kinds of land: island, rivers, archipelago, highlands and plains
- 9 special quarters, 26 badges and a photo mode

Works on iPhone, iPad and desktop browsers.

## Install on CasaOS

1. Wait until the **Build image** action on GitHub is green.
2. On GitHub, open the `ember-to-orbit` package and make it public, or CasaOS cannot download it.
3. In CasaOS choose **+ → Install a customized app → Import**, paste `docker-compose.yml`, and install.
4. Open `http://<your-server>:8095`.

## Update

1. The game's menu shows the installed version and the number of a newer one. The same numbers are under **Releases** on GitHub.
2. In CasaOS open the app's **Settings**, change **Tag** (for example `1.0.0` to `1.0.1`) and save. CasaOS downloads that version and restarts the game.

Cities are kept. To go back, enter the older number. For this check the server asks `ghcr.io` for the list of versions, at most every six hours.

### Making a new version

Raise the number with `npm version patch --no-git-tag-version`, set the same number in `docker-compose.yml`, and push to `main`. GitHub tests it, builds the image with that number and adds a release. A published number is never overwritten.

## Saves

Cities are saved in `/DATA/AppData/ember-to-orbit`, and also in each browser. The most recent save wins, so close the game on one device before continuing on another.

If the game can be reached from the internet, set `PASSWORD` in the app settings. The browser then asks for it; any user name works.

## Development

    npm install
    npm run dev      # game on http://localhost:5173
    npm run build && npm start   # game and saves on http://localhost:8080
    npm test         # an automatic player finishes six complete games, then the server tests

`src/data.js` holds every cost, bonus and name, `src/extras.js` the seasons, people, treasures and expeditions, `src/more.js` goods, laws, battle orders and land types. `src/sim.js` is the whole game without graphics.
