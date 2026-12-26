// Everything the game is made of: ages, buildings, technologies, wonders, events.
export const AGES = [
  { id: 'stone', name: 'Stone Age', year: '10,000 BC', accent: '#e8843c', line: 'A fire is lit. People gather around it and decide to stay.' },
  { id: 'bronze', name: 'Bronze Age', year: '3,000 BC', accent: '#d99a3d', line: 'Copper meets tin, and the village becomes a city.' },
  { id: 'iron', name: 'Iron Age', year: '500 BC', accent: '#c96f55', line: 'Roads run straight, laws are carved, and iron holds it all together.' },
  { id: 'medieval', name: 'Medieval Age', year: '1100', accent: '#7fae5b', line: 'Bells ring over the fields. Guilds fill the streets.' },
  { id: 'renaissance', name: 'Renaissance', year: '1500', accent: '#d8b04c', line: 'Someone points a lens at the sky and writes down what they see.' },
  { id: 'industrial', name: 'Industrial Age', year: '1850', accent: '#d0744a', line: 'Steam lifts the hammer. The city never sleeps again.' },
  { id: 'modern', name: 'Modern Age', year: '1960', accent: '#4fb0a5', line: 'Glass, concrete and electric light, as far as you can see.' },
  { id: 'digital', name: 'Digital Age', year: '2020', accent: '#5b9bf0', line: 'Every person is connected to every other person.' },
  { id: 'space', name: 'Space Age', year: '2150', accent: '#8f8cff', line: 'The first campfire looked up at the stars. Now you can go.' },
];

export const RES = {
  food: { name: 'Food', color: '#e9b44c', value: 1 },
  wood: { name: 'Wood', color: '#b9814f', value: 1 },
  stone: { name: 'Stone', color: '#a9b0b5', value: 1.1 },
  metal: { name: 'Metal', color: '#7fa6c4', value: 1.5, from: 1 },
  gold: { name: 'Gold', color: '#f4d35e', value: 1.4, from: 1 },
  science: { name: 'Knowledge', color: '#7cc6f2', value: 2.2 },
  parts: { name: 'Components', color: '#b79cf0', value: 5, from: 5 },
};
export const RES_KEYS = Object.keys(RES);

export const PROD_GROWTH = 1.75, COST_GROWTH = 2.3, POP_GROWTH = 1.38;

const n = (s) => s.split('|');
// place: which terrain it can stand on. adj: neighbours that help (or hurt) output, per tile.
export const BUILDINGS = {
  center: { cat: 'city', min: 0, unique: true, names: n('Campfire|Palace|Forum|Keep|Town Hall|City Hall|Capitol|Civic Tower|Planetary Seat'), desc: 'The heart of your city. It feeds and houses the first families.', place: ['grass'], work: 0, cost: { wood: 60, stone: 50 }, prod: { food: 0.7, wood: 0.35, stone: 0.2, science: 0.2 }, pop: 8, amen: 8 },
  house: { cat: 'city', min: 0, names: n('Tents|Mudbrick Homes|Insulae|Cottages|Townhouses|Brick Terraces|Apartments|Sky Residences|Habitat Domes'), desc: 'Homes for your people. More people means more hands to work.', place: ['grass', 'fertile', 'forest', 'sand'], work: 0, cost: { wood: 24, stone: 6 }, pop: 5, powerFrom: 5, power: -1, adj: { park: ['pop', 0.08], culture: ['pop', 0.08], factory: ['pop', -0.06], coal: ['pop', -0.12] } },
  park: { cat: 'city', min: 1, tech: 'gardens', names: n('Garden|Colonnade Garden|Orchard|Formal Garden|City Park|Botanic Park|Sky Garden|Biosphere'), desc: 'Keeps people happy and makes neighbouring homes roomier.', place: ['grass', 'fertile', 'forest', 'sand'], work: 0.3, cost: { wood: 18, stone: 14 }, amen: 7, adj: { water: ['amen', 0.1] } },
  culture: { cat: 'city', min: 0, tech: 'stories', names: n('Totem|Temple|Amphitheatre|Abbey|Theatre|Music Hall|Stadium|Immersion Arena|Aurora Forum'), desc: 'Stories, rituals and shows. The main source of happiness.', place: ['grass', 'fertile', 'forest', 'sand'], work: 1, cost: { wood: 26, stone: 30 }, amen: 16, adj: { park: ['amen', 0.1] } },
  hospital: { cat: 'city', min: 6, tech: 'medicine', names: n('Hospital|Medical Centre|Gene Clinic'), desc: 'Healthy people live longer and work better.', place: ['grass', 'fertile', 'forest', 'sand'], work: 1, cost: { stone: 40, metal: 34, gold: 30, parts: 1.5 }, amen: 18, powerFrom: 5, power: -4 },

  hunter: { cat: 'food', min: 0, names: n("Hunter's Camp|Trapper's Lodge|Game Lodge|Royal Hunt|Game Keep|Cannery|Ranch|Smart Ranch|Bio Farm"), desc: 'Brings food from the woods. Every forest tile next to it helps.', place: ['grass', 'fertile', 'forest', 'sand'], work: 2, cost: { wood: 20 }, prod: { food: 0.65 }, adj: { '~forest': ['prod', 0.16] } },
  farm: { cat: 'food', min: 0, tech: 'seeds', names: n('Planted Field|Irrigated Field|Estate|Open Fields|Enclosed Farm|Steam Farm|Mechanised Farm|Vertical Farm|Hydroponic Towers'), desc: 'Steady food. Best on dark fertile soil, near water, beside a mill.', place: ['grass', 'fertile'], work: 2, cost: { wood: 22, stone: 6 }, prod: { food: 1.05 }, on: { fertile: 0.5 }, adj: { mill: ['prod', 0.3], '~water': ['prod', 0.1], farm: ['prod', 0.04] } },
  fishery: { cat: 'food', min: 0, tech: 'fishing', names: n("Fisher's Pier|Reed Docks|Fish Market|Fishing Wharf|Whaling Dock|Trawler Dock|Fish Plant|Aqua Farm|Ocean Farm"), desc: 'Built on shallow water. Open water around it helps.', place: ['water'], work: 2, cost: { wood: 26 }, prod: { food: 0.8 }, adj: { '~water': ['prod', 0.1] } },
  mill: { cat: 'food', min: 2, tech: 'milling', names: n('Water Mill|Windmill|Tower Mill|Steam Mill|Grain Elevator|Food Lab|Protein Synth'), desc: 'Adds 30% to every farm that touches it.', place: ['grass', 'fertile', 'sand'], work: 1, cost: { wood: 34, stone: 26 }, prod: { food: 0.35 } },

  lumber: { cat: 'materials', min: 0, names: n("Woodcutter|Sawpit|Timber Yard|Lumber Camp|Sawmill|Steam Sawmill|Timber Plant|Forestry Hub|Biowood Lab"), desc: 'Cuts wood. Every forest tile next to it helps, so keep some trees.', place: ['grass', 'fertile', 'forest', 'sand'], work: 2, cost: { wood: 14, food: 10 }, prod: { wood: 0.6 }, adj: { '~forest': ['prod', 0.18], workshop: ['prod', 0.25] } },
  quarry: { cat: 'materials', min: 0, names: n('Stone Pit|Quarry|Marble Quarry|Stonecutter|Masonry Yard|Steam Quarry|Open Pit|Laser Quarry|Matter Extractor'), desc: 'Must stand on rocky hills. More hills next to it help.', place: ['hills'], work: 2, cost: { wood: 22 }, prod: { stone: 0.8 }, adj: { '~hills': ['prod', 0.15], workshop: ['prod', 0.25] } },
  mine: { cat: 'materials', min: 1, tech: 'casting', names: n('Copper Mine|Iron Mine|Deep Mine|Shaft Mine|Coal and Steel Mine|Mechanised Mine|Robotic Mine|Mantle Drill'), desc: 'Must stand on a mountain. More mountains next to it help.', place: ['mountain'], work: 3, cost: { wood: 30, stone: 24 }, prod: { metal: 0.75 }, adj: { '~mountain': ['prod', 0.15], workshop: ['prod', 0.25] } },
  workshop: { cat: 'materials', min: 2, tech: 'smithing', names: n("Blacksmith|Guild Hall|Manufactory|Machine Shop|Tool Works|Robotics Shop|Nanoforge"), desc: 'Adds 25% to every woodcutter, quarry, mine and factory that touches it.', place: ['grass', 'fertile', 'forest', 'sand', 'hills'], work: 2, cost: { wood: 30, stone: 30, metal: 16 }, prod: { metal: 0.15 } },
  factory: { cat: 'materials', min: 5, tech: 'assembly', names: n('Factory|Assembly Plant|Automated Plant|Orbital Foundry'), desc: 'Turns metal and electricity into components for advanced buildings.', place: ['grass', 'fertile', 'forest', 'sand', 'hills'], work: 4, cost: { wood: 20, stone: 40, metal: 40 }, prod: { parts: 0.012 }, use: { metal: 0.12 }, amen: -5, powerFrom: 5, power: -6, adj: { workshop: ['prod', 0.25], factory: ['prod', 0.08], '~mountain': ['prod', 0.05] } },

  school: { cat: 'knowledge', min: 0, names: n("Elders' Circle|Scribe House|Academy|Monastery School|University|Institute|Research Centre|Science Campus|Quantum Institute"), desc: 'Produces knowledge for new discoveries. Schools help each other.', place: ['grass', 'fertile', 'forest', 'sand'], work: 2, cost: { wood: 28, stone: 14 }, prod: { science: 0.5 }, adj: { school: ['prod', 0.1], culture: ['prod', 0.1], '~mountain': ['prod', 0.06] } },
  datacenter: { cat: 'knowledge', min: 7, tech: 'computing', names: n('Data Centre|Quantum Vault'), desc: 'Huge knowledge output, huge appetite for power. Loves cool water.', place: ['grass', 'fertile', 'forest', 'sand', 'hills'], work: 1, cost: { stone: 34, metal: 50, gold: 40, parts: 3 }, prod: { science: 1.3 }, powerFrom: 5, power: -9, adj: { '~water': ['prod', 0.12], datacenter: ['prod', 0.08] } },

  market: { cat: 'trade', min: 1, tech: 'barter', names: n('Bazaar|Trade Hall|Market Square|Merchant House|Department Store|Shopping Centre|Commerce Hub|Star Exchange'), desc: 'Earns gold and opens instant trading. Every home next to it helps.', place: ['grass', 'fertile', 'forest', 'sand'], work: 2, cost: { wood: 34, stone: 20 }, prod: { gold: 0.75 }, adj: { house: ['prod', 0.1], bank: ['prod', 0.25], harbor: ['prod', 0.15] } },
  harbor: { cat: 'trade', min: 3, tech: 'cog', names: n('Harbour|Galleon Port|Steam Port|Container Port|Smart Port|Sea Launch Port'), desc: 'Built on shallow water. Gold from trade across the sea.', place: ['water'], work: 3, cost: { wood: 50, stone: 40, metal: 12 }, prod: { gold: 1.2, food: 0.3 }, adj: { '~water': ['prod', 0.08], market: ['prod', 0.12] } },
  bank: { cat: 'trade', min: 4, tech: 'banking', names: n('Counting House|Bank|Financial Tower|Digital Bank|Credit Nexus'), desc: 'Adds 25% to every market that touches it and earns its own gold.', place: ['grass', 'fertile', 'forest', 'sand'], work: 2, cost: { stone: 50, metal: 20, gold: 30 }, prod: { gold: 0.9 }, adj: { bank: ['prod', -0.15] } },

  post: { cat: 'trade', min: 0, names: n('Gatherers’ Post|Trading Post|Estate|Manor Estate|Plantation House|Export Company|Trade Centre|Smart Depot|Star Depot'), desc: 'Built on a special resource. Brings its good to your city.', place: ['grass', 'fertile', 'forest', 'sand', 'hills', 'water'], work: 1, cost: { wood: 26, stone: 12 }, prod: { food: 0.15 } },

  coal: { cat: 'power', min: 5, tech: 'steam', names: n('Coal Plant|Gas Turbine|Clean Gas Plant|Plasma Turbine'), desc: 'Strong early electricity, but nobody wants to live next to it.', place: ['grass', 'fertile', 'forest', 'sand', 'hills'], work: 2, cost: { stone: 40, metal: 34 }, powerFrom: 5, power: 32, use: { wood: 0.12 }, amen: -9 },
  solar: { cat: 'power', min: 6, tech: 'renewables', names: n('Wind Farm|Solar Field|Solar Array'), desc: 'Clean electricity with no neighbours to upset. Best on sand.', place: ['grass', 'fertile', 'sand', 'hills'], work: 0.4, cost: { stone: 14, metal: 34, parts: 1 }, powerFrom: 5, power: 22, on: { sand: 0.4, hills: 0.2 } },
  fusion: { cat: 'power', min: 8, tech: 'fusion', names: n('Fusion Reactor'), desc: 'A small star in a bottle.', place: ['grass', 'fertile', 'forest', 'sand', 'hills'], work: 2, cost: { stone: 60, metal: 80, gold: 60, parts: 6 }, powerFrom: 5, power: 90, amen: 6 },

  tower: { cat: 'defence', min: 0, tech: 'palisade', names: n('Lookout|Watchtower|Ballista Tower|Stone Keep|Cannon Tower|Gun Battery|Missile Battery|Railgun|Laser Turret'), desc: 'Shoots at raiders in range. Place it near the shore.', place: ['grass', 'fertile', 'forest', 'sand', 'hills'], work: 1, cost: { wood: 22, stone: 26 } },
  barracks: { cat: 'defence', min: 1, tech: 'warband', names: n('War Camp|Legion Camp|Garrison|Arsenal|Barracks|Army Base|Drone Base|Star Command'), desc: 'Lets you keep a bigger army, for defence and for conquest.', place: ['grass', 'fertile', 'forest', 'sand', 'hills'], work: 2, cost: { wood: 36, stone: 30 }, army: 8 },

  spaceport: { cat: 'wonders', min: 8, tech: 'rocketry', unique: true, names: n('Spaceport'), desc: 'Launch missions from here. The last one takes you to the stars.', place: ['grass', 'fertile', 'sand', 'hills'], work: 3, cost: { stone: 200, metal: 260, gold: 200, parts: 22 }, powerFrom: 5, power: -20 },
};

const W = (min, name, desc, fx, cost, place = ['grass', 'fertile', 'forest', 'sand', 'hills']) => ({ cat: 'wonders', wonder: true, unique: true, min, names: [name], desc, fx, cost, place, work: 0 });
Object.assign(BUILDINGS, {
  w_stones: W(0, 'Standing Stones', 'The first calendar.', { r: { science: 0.15 }, hap: 4 }, { stone: 190, wood: 90, food: 90 }),
  w_pyramid: W(1, 'Great Pyramid', 'It will outlast everyone who built it.', { cost: -0.08, r: { stone: 0.2 } }, { stone: 260, food: 170, gold: 60 }),
  w_arena: W(2, 'Grand Arena', 'Fifty thousand voices at once.', { hap: 10, army: 0.1 }, { stone: 280, metal: 90, gold: 120 }),
  w_cathedral: W(3, 'High Cathedral', 'Three generations of stonemasons.', { hap: 8, r: { gold: 0.15 } }, { stone: 320, wood: 180, gold: 160 }),
  w_observatory: W(4, 'Royal Observatory', 'The universe turns out to be large.', { r: { science: 0.25 } }, { stone: 300, metal: 180, gold: 220 }),
  w_ironspire: W(5, 'Iron Spire', 'The critics hated it for a year.', { r: { gold: 0.2, metal: 0.15 }, hap: 5 }, { metal: 460, stone: 160, gold: 220 }),
  w_dam: W(6, 'Colossus Gate', 'A figure of steel that welcomes every ship.', { hap: 10, trade: 0.08, r: { gold: 0.15 } }, { metal: 380, stone: 300, gold: 260, parts: 10 }),
  w_core: W(7, 'Neural Core', 'It has started asking its own questions.', { all: 0.12, r: { science: 0.2 } }, { metal: 420, gold: 420, parts: 26 }),
  w_elevator: W(8, 'Space Elevator', 'The sky now has a door.', { all: 0.15, mission: -0.25 }, { metal: 600, stone: 300, gold: 480, parts: 48 }),
});

export const CATS = [
  ['city', 'City'], ['food', 'Food'], ['materials', 'Materials'], ['knowledge', 'Knowledge'], ['trade', 'Trade'], ['power', 'Power'], ['defence', 'Defence'], ['wonders', 'Wonders'],
];

// id, name, age, needs, effects, flavour
const T = (id, name, age, needs, fx, line) => ({ id, name, age, needs, fx, line });
export const TECHS = [
  T('fire', 'Mastering Fire', 0, [], { r: { food: 0.2 }, hap: 3 }, 'Cooked food, warm nights.'),
  T('tools', 'Stone Tools', 0, [], { b: { lumber: 0.25, quarry: 0.25 } }, 'A sharper edge.'),
  T('stories', 'Storytelling', 0, ['fire'], { unlock: ['culture'] }, 'Memory that outlives a person.'),
  T('seeds', 'Planting Seeds', 0, ['fire'], { unlock: ['farm'] }, 'The end of wandering.'),
  T('fishing', 'Nets and Rafts', 0, ['tools'], { unlock: ['fishery'] }, 'The water is full of dinner.'),
  T('palisade', 'Watch Fires', 0, ['tools'], { unlock: ['tower'] }, 'Someone should stay awake.'),

  T('casting', 'Bronze Casting', 1, ['tools'], { unlock: ['mine'] }, 'Nine parts copper, one part tin.'),
  T('barter', 'Barter', 1, ['stories'], { unlock: ['market'] }, 'Two goats for one good axe.'),
  T('writing', 'Writing', 1, ['stories'], { b: { school: 0.3 } }, 'Mostly receipts, at first.'),
  T('gardens', 'Walled Gardens', 1, ['seeds'], { unlock: ['park'] }, 'Shade, water and pomegranates.'),
  T('warband', 'Warbands', 1, ['palisade'], { unlock: ['barracks'] }, 'Neighbours are not always friendly.'),
  T('wheel', 'The Wheel', 1, ['casting'], { all: 0.08 }, 'Obvious, once you see it.'),

  T('smithing', 'Ironworking', 2, ['casting'], { unlock: ['workshop'], army: 0.1 }, 'Hotter fires, harder metal.'),
  T('milling', 'Water Mills', 2, ['wheel', 'seeds'], { unlock: ['mill'] }, 'The river does the work.'),
  T('philosophy', 'Philosophy', 2, ['writing'], { r: { science: 0.2 } }, 'Asking why, professionally.'),
  T('aqueduct', 'Aqueducts', 2, ['wheel'], { pop: 0.15 }, 'Clean water, downhill all the way.'),
  T('coinage', 'Coinage', 2, ['barter'], { r: { gold: 0.2 }, trade: 0.05 }, 'Lighter than goats.'),
  T('phalanx', 'Drill and Formation', 2, ['warband'], { army: 0.15, def: 0.15 }, 'Shields overlap.'),

  T('plough', 'Heavy Plough', 3, ['milling'], { b: { farm: 0.25 } }, 'Turns even clay.'),
  T('cog', 'Seagoing Ships', 3, ['coinage'], { unlock: ['harbor'] }, 'Round hulls, full holds.'),
  T('guilds', 'Craft Guilds', 3, ['smithing'], { r: { wood: 0.2, metal: 0.15, stone: 0.15 } }, 'Seven years an apprentice.'),
  T('scriptorium', 'Scriptoria', 3, ['philosophy'], { b: { school: 0.25 } }, 'Copied by candlelight.'),
  T('castles', 'Castles', 3, ['phalanx'], { def: 0.35 }, 'Thick walls, narrow windows.'),
  T('festivals', 'Festivals', 3, ['coinage'], { hap: 6 }, 'Everyone gets the day off.'),

  T('press', 'Printing Press', 4, ['scriptorium'], { r: { science: 0.25 } }, 'Ideas get cheap.'),
  T('banking', 'Banking', 4, ['cog'], { unlock: ['bank'] }, 'Money that travels as paper.'),
  T('navigation', 'Navigation', 4, ['cog'], { b: { harbor: 0.3, fishery: 0.25 }, claim: -0.2 }, 'Stars, clock and compass.'),
  T('perspective', 'Perspective', 4, ['festivals'], { hap: 5, b: { culture: 0.2 } }, 'Lines that meet far away.'),
  T('gunpowder', 'Gunpowder', 4, ['castles'], { army: 0.2, def: 0.15 }, 'Changes the argument.'),
  T('rotation', 'Crop Rotation', 4, ['plough'], { r: { food: 0.2 } }, 'Let the field rest.'),

  T('steam', 'Steam Power', 5, ['guilds'], { unlock: ['coal'] }, 'Boil water, move the world.'),
  T('assembly', 'Assembly Line', 5, ['steam'], { unlock: ['factory'] }, 'One person, one bolt.'),
  T('railway', 'Railways', 5, ['steam'], { all: 0.1 }, 'Every town, on time.'),
  T('sanitation', 'Sanitation', 5, ['press'], { pop: 0.15, hap: 4 }, 'Please wash your hands.'),
  T('steel', 'Steel', 5, ['gunpowder'], { b: { mine: 0.25 }, army: 0.15 }, 'Iron, but better.'),
  T('exchange', 'Stock Exchange', 5, ['banking'], { r: { gold: 0.2 }, trade: 0.06 }, 'Everyone shouting numbers.'),

  T('renewables', 'Wind and Sun', 6, ['railway'], { unlock: ['solar'] }, 'Free fuel, delivered daily.'),
  T('medicine', 'Modern Medicine', 6, ['sanitation'], { unlock: ['hospital'] }, 'The biggest discovery was mould.'),
  T('tractors', 'Mechanised Farming', 6, ['assembly', 'rotation'], { b: { farm: 0.3, hunter: 0.2 } }, 'One farmer feeds hundreds.'),
  T('media', 'Broadcasting', 6, ['exchange'], { hap: 7 }, 'The whole city laughs at once.'),
  T('polymers', 'Polymers', 6, ['assembly'], { b: { factory: 0.25 } }, 'It bends, it clicks, it lasts.'),
  T('jets', 'Jet Engines', 6, ['steel'], { army: 0.2, def: 0.2 }, 'Faster than the noise.'),

  T('computing', 'Computing', 7, ['polymers'], { unlock: ['datacenter'] }, 'Sand that thinks.'),
  T('internet', 'The Internet', 7, ['media'], { r: { science: 0.2, gold: 0.2 } }, 'Mostly cats, some knowledge.'),
  T('automation', 'Automation', 7, ['computing'], { jobs: -0.2, b: { factory: 0.2 } }, 'Fewer hands needed.'),
  T('grid', 'Smart Grid', 7, ['renewables'], { power: 0.25 }, 'No watt wasted.'),
  T('genomics', 'Genomics', 7, ['medicine', 'tractors'], { pop: 0.12, r: { food: 0.2 } }, 'Reading the manual.'),
  T('drones', 'Autonomous Defence', 7, ['jets'], { army: 0.2, def: 0.3 }, 'It never looks away.'),

  T('rocketry', 'Heavy Rocketry', 8, ['computing', 'drones'], { unlock: ['spaceport'] }, 'It lands on its feet.'),
  T('fusion', 'Fusion', 8, ['grid'], { unlock: ['fusion'] }, 'Finally less than thirty years away.'),
  T('nano', 'Nanomaterials', 8, ['automation'], { cost: -0.1, b: { factory: 0.25 } }, 'Stronger than it has any right to be.'),
  T('mind', 'Machine Minds', 8, ['internet', 'automation'], { r: { science: 0.25 }, all: 0.08 }, 'A helpful new neighbour.'),
  T('biospheres', 'Closed Biospheres', 8, ['genomics'], { r: { food: 0.3 }, hap: 6 }, 'A whole world in a jar.'),
  T('logistics', 'Orbital Logistics', 8, ['rocketry'], { mission: -0.15, trade: 0.1 }, 'Next-day delivery, low orbit.'),
];
const TECH_BASE = [20, 24, 30, 34, 42, 48];
{ const c = {}; for (const t of TECHS) { const i = c[t.age] = (c[t.age] ?? -1) + 1; t.cost = Math.round(TECH_BASE[i] * Math.pow(COST_GROWTH, t.age) * (1 + t.age * 0.16)); } }
export const TECH = Object.fromEntries(TECHS.map((t) => [t.id, t]));

// What it takes to leave each age.
export const ADVANCE = [
  { pop: 24, techs: 4, cost: { food: 170, wood: 130, stone: 80 } },
  { pop: 65, techs: 4, cost: { food: 190, stone: 120, gold: 60 } },
  { pop: 130, techs: 4, cost: { food: 210, metal: 90, gold: 110 } },
  { pop: 260, techs: 4, cost: { food: 230, stone: 160, gold: 160 } },
  { pop: 480, techs: 4, cost: { food: 230, metal: 160, gold: 220 } },
  { pop: 850, techs: 4, cost: { metal: 240, gold: 250, parts: 5 } },
  { pop: 1450, techs: 4, cost: { metal: 260, gold: 300, parts: 11 } },
  { pop: 2300, techs: 4, cost: { metal: 300, gold: 340, parts: 20 } },
];

// One permanent choice every time a new age begins.
export const POLICIES = [
  null,
  [['granary', 'Common Granary', 'Food is shared by all.', { r: { food: 0.2 } }], ['tribute', 'Royal Tribute', 'The palace takes its share.', { r: { gold: 0.25 } }], ['corvee', 'Great Works', 'Everyone helps to build.', { cost: -0.08 }]],
  [['republic', 'Republic', 'Every citizen has a voice.', { hap: 8 }], ['legion', 'Legion State', 'Soldiers build the roads.', { army: 0.25, claim: -0.2 }], ['academy', 'City of Scholars', 'Thinking is a job.', { r: { science: 0.2 } }]],
  [['charter', 'Free Charter', 'City air makes you free.', { pop: 0.15 }], ['crown', 'Strong Crown', 'One law, high walls.', { def: 0.3, r: { stone: 0.2 } }], ['fairs', 'Trade Fairs', 'Merchants from everywhere.', { trade: 0.08, r: { gold: 0.15 } }]],
  [['patrons', 'Patrons of Art', 'Beauty as policy.', { hap: 9 }], ['royalsoc', 'Learned Society', 'Nothing on authority alone.', { r: { science: 0.25 } }], ['company', 'Trading Company', 'Ships, ledgers and risk.', { b: { harbor: 0.4, market: 0.15 } }]],
  [['labour', 'Labour Rights', 'Eight hours of rest.', { hap: 8, pop: 0.08 }], ['magnates', 'Free Industry', 'Build it bigger.', { b: { factory: 0.3, mine: 0.2 } }], ['schooling', 'Public Schools', 'Every child reads.', { b: { school: 0.35 } }]],
  [['welfare', 'Welfare State', 'Nobody falls far.', { hap: 12 }], ['spacerace', 'Science Race', 'Because it is hard.', { r: { science: 0.25 } }], ['consumer', 'Consumer Boom', 'Two cars, one fridge, colour TV.', { r: { gold: 0.3 } }]],
  [['open', 'Open Source', 'Knowledge wants company.', { r: { science: 0.3 } }], ['greendeal', 'Green Deal', 'Grow without the smoke.', { power: 0.3, hap: 5 }], ['robots', 'Robot Economy', 'The machines take the night shift.', { b: { factory: 0.35 }, jobs: -0.1 }]],
  [['unity', 'One World', 'Borders fade from up here.', { all: 0.12 }], ['pioneers', 'Pioneers', 'Outward, quickly.', { mission: -0.2 }], ['guardians', 'Planet Guardians', 'Take care of home first.', { hap: 15, r: { food: 0.2 } }]],
].map((x) => x && x.map(([id, name, line, fx]) => ({ id, name, line, fx })));

export const CULTURES = [
  { id: 'persia', name: 'Persia', line: 'Gardens and royal roads', fx: { b: { park: 0.4, market: 0.2 } }, color: '#1f8a8a', roof: 0x2a9d9a },
  { id: 'norse', name: 'Norse', line: 'Sea, timber and courage', fx: { b: { fishery: 0.3, lumber: 0.2 }, army: 0.1 }, color: '#4c78b8', roof: 0x4f6f9f },
  { id: 'nile', name: 'Nile', line: 'Great works on fertile soil', fx: { b: { farm: 0.2 }, wonder: -0.2 }, color: '#d2a03a', roof: 0xd9a441 },
  { id: 'rome', name: 'Rome', line: 'Order, stone and legions', fx: { army: 0.15, r: { stone: 0.25 }, cost: -0.04 }, color: '#b0413e', roof: 0xb5523b },
  { id: 'han', name: 'Han', line: 'Scholars and inventions', fx: { r: { science: 0.18 } }, color: '#2f8f5b', roof: 0x3f7f5f },
  { id: 'maya', name: 'Maya', line: 'Star-watchers of the forest', fx: { hap: 6, b: { school: 0.1, hunter: 0.2 } }, color: '#8a4fb0', roof: 0x9a5a7a },
];

export const DIFFICULTY = {
  peaceful: { name: 'Peaceful', line: 'No raids. Just build.', raid: 0, cost: 0.9 },
  normal: { name: 'Classic', line: 'Raiders test you now and then.', raid: 1, cost: 1 },
  hard: { name: 'Fierce', line: 'Strong rivals, tighter supplies.', raid: 1.6, cost: 1.15 },
};

export const PACE = {
  quick: { name: 'Quick', line: 'An evening', k: 0.95 },
  standard: { name: 'Standard', line: 'A weekend', k: 1.3 },
  epic: { name: 'Epic', line: 'Many sittings', k: 2.4 },
};

export const UNITS = {
  foot: { name: 'Infantry', beats: 'horse', names: n('Clubmen|Spearmen|Legionaries|Men-at-Arms|Pikemen|Riflemen|Infantry|Exo Troopers|Star Marines'), cost: { food: 14, metal: 5 } },
  bow: { name: 'Ranged', beats: 'foot', names: n('Slingers|Archers|Skirmishers|Crossbows|Musketeers|Gunners|Rocket Teams|Drone Pilots|Plasma Gunners'), cost: { food: 9, wood: 12 } },
  horse: { name: 'Shock', beats: 'bow', names: n('Beast Riders|Chariots|Cavalry|Knights|Cuirassiers|Armoured Cars|Tanks|Hover Tanks|Mechs'), cost: { food: 16, metal: 9 } },
};

export const RIVALS = [
  { id: 'karsk', name: 'Karsk Clans', color: '#c8553d', mood: -25, line: 'Raiders from the cold coast.' },
  { id: 'velmar', name: 'Velmar League', color: '#3f88c5', mood: 15, line: 'Merchants first, friends second.' },
  { id: 'oshun', name: 'Oshun Queens', color: '#e0a030', mood: 10, line: 'Rich fields, long memory.' },
  { id: 'taiga', name: 'Tai-Ga Order', color: '#5a9e6f', mood: 0, line: 'Quiet, learned, well armed.' },
  { id: 'drava', name: 'Drava Empire', color: '#8b5fbf', mood: -15, line: 'Convinced the map belongs to them.' },
];
export const PROVINCE_NAMES = n('Amberfell|Reedmouth|Stonewake|Low Fens|Harrow Pass|Saltmere|Greywater|Oldwood|Sunreach|Copper Vale|Windmoor|Blackbarrow|Tideholm|Goldmeadow|Frostgate|Cinder Coast|Highmark|Mirrorlake|Thornfield|Eastwatch|Duskhaven|Ironmoor|Silverrun|Dragon Teeth|Palewater');

export const MISSIONS = [
  { id: 'satellite', name: 'First Satellite', line: 'A small silver ball that says beep.', cost: { metal: 60, science: 50, parts: 8 }, fx: { r: { science: 0.15 } } },
  { id: 'orbit', name: 'Crewed Orbit', line: 'One person, ninety minutes, the whole world below.', cost: { metal: 80, science: 70, parts: 12 }, fx: { hap: 8 } },
  { id: 'moon', name: 'Moon Landing', line: 'Footprints with no wind to erase them.', cost: { metal: 110, science: 100, parts: 18 }, fx: { r: { metal: 0.3 } } },
  { id: 'station', name: 'Orbital Station', line: 'A second home, falling forever.', cost: { metal: 150, science: 130, parts: 26 }, fx: { b: { factory: 0.3 }, r: { science: 0.15 } } },
  { id: 'mars', name: 'Mars Colony', line: 'The potatoes are growing.', cost: { metal: 200, science: 180, food: 260, parts: 36 }, fx: { all: 0.2 } },
  { id: 'starship', name: 'The Starship', line: 'Ten thousand people, one campfire, and a new sun ahead.', cost: { metal: 320, science: 300, food: 380, gold: 320, parts: 60 }, fx: {}, win: true },
];

// secs = seconds of current income. cost is paid, gain is received.
export const EVENTS = [
  { id: 'strangers', from: 0, title: 'Strangers at the edge of the light', text: 'A hungry family asks to stay.', a: ['Welcome them', { cost: { food: 25 }, pop: 0.12, hap: 6 }], b: ['Send them on', { gain: { food: 10 }, hap: -4 }] },
  { id: 'herd', from: 0, to: 4, title: 'A great herd passes', text: 'Thousands of animals cross the valley at dawn.', a: ['Hunt together', { gain: { food: 70 } }], b: ['Study their path', { gain: { science: 45 } }] },
  { id: 'comet', from: 0, title: 'A comet in the night sky', text: 'Everyone has an opinion about what it means.', a: ['Write it down', { gain: { science: 60 } }], b: ['Hold a feast', { cost: { food: 20 }, hap: 12 }] },
  { id: 'storm', from: 0, title: 'A storm tears through the woods', text: 'Fallen trees everywhere.', a: ['Collect the timber', { gain: { wood: 70 } }], b: ['Help the homeless first', { cost: { wood: 20 }, hap: 10 }] },
  { id: 'caravan', from: 1, title: 'A caravan arrives', text: 'Forty camels, one very confident merchant.', a: ['Buy metal', { cost: { gold: 35 }, gain: { metal: 80 } }], b: ['Sell them food', { cost: { food: 35 }, gain: { gold: 60 } }] },
  { id: 'vein', from: 1, title: 'The miners found something', text: 'The vein is rich, but the tunnel is not safe.', a: ['Dig anyway', { gain: { metal: 90 }, hap: -6 }], b: ['Shore it up first', { cost: { wood: 15 }, gain: { metal: 40 }, hap: 4 }] },
  { id: 'poet', from: 1, title: 'A poet insults you, very well', text: 'The whole market is repeating it.', a: ['Laugh along', { hap: 10 }], b: ['Fine the poet', { gain: { gold: 40 }, hap: -7 }] },
  { id: 'plague', from: 2, to: 6, title: 'A sickness spreads', text: 'The healers ask for clean water and quiet streets.', a: ['Close the gates', { cost: { gold: 35 }, hap: -2 }], b: ['Carry on', { pop: -0.12, hap: -6 }] },
  { id: 'inventor', from: 2, title: 'An inventor with a strange machine', text: 'It might do something. It is certainly loud.', a: ['Fund it', { cost: { gold: 30 }, gain: { science: 85 } }], b: ['Sell it for parts', { gain: { metal: 45 } }] },
  { id: 'strike', from: 5, title: 'The factories go quiet', text: 'Workers are asking for better pay.', a: ['Agree', { cost: { gold: 40 }, hap: 12 }], b: ['Wait them out', { gain: { gold: 25 }, hap: -10 }] },
  { id: 'tourists', from: 5, title: 'Your city is in fashion', text: 'Visitors fill every hotel.', a: ['Build souvenir shops', { gain: { gold: 80 } }], b: ['Protect the old town', { hap: 9 }] },
  { id: 'breakthrough', from: 6, title: 'Late night at the lab', text: 'The result repeats. Then it repeats again.', a: ['Publish it', { gain: { science: 90 } }], b: ['Patent it', { gain: { gold: 85 } }] },
  { id: 'signal', from: 7, title: 'A signal from nowhere', text: 'It lasts seventy-two seconds and never returns.', a: ['Point every dish at it', { cost: { gold: 25 }, gain: { science: 110 } }], b: ['Tell everyone', { hap: 14 }] },
  { id: 'meteor', from: 6, title: 'A meteor shower brings gifts', text: 'Rare metals, still warm.', a: ['Send it to the factories', { gain: { parts: 60 } }], b: ['Put it in a museum', { gain: { science: 40 }, hap: 8 }] },
];

// Guided goals. check runs on (state, api).
export const QUESTS = [
  { t: 'Build 2 Tents', h: 'Tap Build, pick Tents, then tap a bright tile.', c: (s, g) => g.count('house') >= 2, r: { wood: 40 } },
  { t: "Build a Hunter's Camp by the forest", h: 'The number shows the bonus from nearby trees.', c: (s, g) => g.count('hunter') >= 1, r: { food: 30, wood: 20 } },
  { t: 'Build a Woodcutter', h: 'Same trick: put it where many trees touch it.', c: (s, g) => g.count('lumber') >= 1, r: { wood: 40 } },
  { t: 'Build a Stone Pit on rocky hills', h: 'Hills are the grey, bumpy tiles.', c: (s, g) => g.count('quarry') >= 1, r: { stone: 40 } },
  { t: "Build an Elders' Circle", h: 'It makes knowledge, which buys discoveries.', c: (s, g) => g.count('school') >= 1, r: { science: 20 } },
  { t: 'Discover Mastering Fire', h: 'Open Discoveries and pick it.', c: (s) => s.techs.fire, r: { food: 50 } },
  { t: 'Claim a new tile', h: 'Tap a tile just outside your border.', c: (s) => s.claims > 0, r: { wood: 40, food: 40 } },
  { t: 'Reach 24 people', h: 'More tents, more food.', c: (s) => s.pop >= 24, r: { food: 60, wood: 60 } },
  { t: 'Enter the Bronze Age', h: 'Tap the age badge at the top to see what is missing.', c: (s) => s.age >= 1, r: { gold: 60, metal: 50 } },
  { t: 'Upgrade your Tents to Mudbrick', h: 'Tap a building, then Upgrade. It is instant. "All" does every one.', c: (s, g) => g.tiles().some((b) => b.type === 'house' && b.tier >= 1), r: { wood: 60, stone: 60 } },
  { t: 'Open a Copper Mine on a mountain', h: 'Discover Bronze Casting first.', c: (s, g) => g.count('mine') >= 1, r: { metal: 70 } },
  { t: 'Open a Bazaar', h: 'It unlocks instant trading between resources.', c: (s, g) => g.count('market') >= 1, r: { gold: 60 } },
  { t: 'Build a Wonder', h: 'One per age, each with a strong permanent effect.', c: (s, g) => g.tiles().some((b) => b.type.startsWith('w_')), r: { science: 60, gold: 60 } },
  { t: 'Train 4 soldiers', h: 'Build a War Camp, then open the World map.', c: (s) => s.army.foot + s.army.bow + s.army.horse >= 4, r: { food: 60, metal: 40 } },
  { t: 'Conquer a province', h: 'Pick the unit type that beats theirs.', c: (s) => s.world.provinces.some((p) => p.owner === 'you'), r: { gold: 80, science: 60 } },
  { t: 'Enter the Iron Age', h: '', c: (s) => s.age >= 2, r: { metal: 60, gold: 60 } },
  { t: 'Place a Blacksmith between two mines or quarries', h: 'It adds 25% to each one it touches.', c: (s, g) => g.count('workshop') >= 1, r: { metal: 60 } },
  { t: 'Make a trade pact', h: 'In World, send gifts until a rival likes you.', c: (s) => Object.values(s.world.rivals).some((r) => r.pact), r: { gold: 80 } },
  { t: 'Enter the Medieval Age', h: '', c: (s) => s.age >= 3, r: { stone: 70, gold: 60 } },
  { t: 'Reach the Renaissance', h: '', c: (s) => s.age >= 4, r: { science: 70 } },
  { t: 'Reach the Industrial Age', h: '', c: (s) => s.age >= 5, r: { metal: 80 } },
  { t: 'Produce Components in a Factory', h: 'It needs a Coal Plant for electricity.', c: (s, g) => g.count('factory') >= 1, r: { parts: 60 } },
  { t: 'Reach the Modern Age', h: '', c: (s) => s.age >= 6, r: { parts: 50 } },
  { t: 'Reach the Digital Age', h: '', c: (s) => s.age >= 7, r: { parts: 60 } },
  { t: 'Reach the Space Age', h: '', c: (s) => s.age >= 8, r: { parts: 80 } },
  { t: 'Build the Spaceport', h: 'Discover Heavy Rocketry.', c: (s, g) => g.count('spaceport') >= 1, r: { science: 80 } },
  { t: 'Launch your first satellite', h: 'Tap the Spaceport, or open Missions.', c: (s) => s.missions.satellite, r: { parts: 60 } },
  { t: 'Launch the Starship', h: 'Five missions, then the last one.', c: (s) => s.missions.starship, r: { gold: 100 } },
];
