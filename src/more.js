// Version 1.2: special goods, laws, walls, commanded battles, map types, citizens' thoughts.
const G = (id, name, line, fx, on, from = 0) => ({ id, name, line, fx, on, from });
export const GOODS = [
  G('wine', 'Wine', 'Old vines on a sunny slope.', { hap: 3 }, ['grass', 'fertile', 'hills']), G('spice', 'Spices', 'You can smell them from the road.', { r: { food: 0.08 } }, ['forest', 'fertile']),
  G('silk', 'Silk', 'Soft, light and absurdly expensive.', { r: { gold: 0.08 } }, ['forest', 'grass']), G('horses', 'Horses', 'A wild herd, fast and proud.', { army: 0.1 }, ['grass', 'fertile']),
  G('amber', 'Amber', 'Sunlight, forty million years old.', { r: { science: 0.08 } }, ['sand', 'forest']), G('pearls', 'Pearls', 'Divers bring up a few each morning.', { trade: 0.03, hap: 1 }, ['water']),
  G('gems', 'Gems', 'They were here long before anyone cared.', { cost: -0.04 }, ['hills', 'sand']), G('oil', 'Black Oil', 'It burns, it smells, it moves the world.', { power: 0.15, b: { factory: 0.1 } }, ['sand', 'grass', 'hills'], 0),
];
export const GOOD = Object.fromEntries(GOODS.map((g) => [g.id, g]));

// Laws can be changed at any moment. The middle one is always the default.
export const LAWS = [
  { id: 'tax', name: 'Taxes', opts: [['Light', { hap: 6, r: { gold: -0.2 } }], ['Fair', {}], ['Heavy', { hap: -8, r: { gold: 0.28 } }]] },
  { id: 'work', name: 'Working day', opts: [['Short', { hap: 6, all: -0.06 }], ['Normal', {}], ['Long', { hap: -9, all: 0.1 }]] },
  { id: 'food', name: 'Rations', opts: [['Feasts', { hap: 7, eat: 0.35 }], ['Normal', {}], ['Lean', { hap: -7, eat: -0.25 }]] },
];

export const MAPS = {
  island: { name: 'Green Island', line: 'A bit of everything' }, rivers: { name: 'River Land', line: 'Water runs through the middle' }, isles: { name: 'Archipelago', line: 'Many small islands, much sea' }, highlands: { name: 'Highlands', line: 'Rich in stone and metal' }, plains: { name: 'Golden Plains', line: 'Wide fertile fields' },
};

// Battle orders: each beats one other.
export const ORDERS = {
  charge: { name: 'Charge', unit: 'horse', beats: 'volley', line: 'Shock troops lead. Beats a volley.', tell: ['Their riders stamp and turn.', 'Dust rises behind their lines.', 'Horns call their fastest troops forward.'] },
  volley: { name: 'Volley', unit: 'bow', beats: 'hold', line: 'Ranged troops fire. Beats a shield wall.', tell: ['Their shooters step out in front.', 'You see them stretch and take aim.', 'Someone over there is counting the distance.'] },
  hold: { name: 'Shield wall', unit: 'foot', beats: 'charge', line: 'Infantry stands firm. Beats a charge.', tell: ['Their front line locks together.', 'They dig in their heels.', 'It has become very quiet over there.'] },
};
export const NAMES = 'Ada|Bero|Cyra|Dov|Elin|Farid|Greta|Hugo|Ines|Joran|Kira|Leif|Maya|Nils|Omid|Pia|Quinn|Rana|Sami|Tova|Uma|Vera|Wim|Xenia|Yara|Zeki|Arash|Shirin|Kaveh|Lotta|Roshan|Signe'.split('|');
// First match wins: (state, rates) => thought
export const THOUGHTS = [
  [(s) => s.raid?.phase === 'warn', ['Did you see the sails? I am going home.', 'My cousin says she is not scared. She is hiding under the table.']], [(s) => s.raid?.phase === 'fight', ['Not today! Not our street!', 'Run now, talk later!']], [(s) => s.starving, ['I dreamed about bread again.', 'We need more food. Soon.']],
  [(s, r) => r.net.food < 0, ['The storehouse looked half empty this morning.']], [(s) => s.laws.work === 2, ['Another long day. My back has filed a complaint.']], [(s) => s.laws.tax === 2, ['The tax collector knows my dog by name.']], [(s) => s.laws.food === 0, ['Third feast this week. I regret nothing.']],
  [(s, r) => r.pm < 1, ['The lights flicker every time someone makes tea.']], [(s, r) => r.work < 0.95, ['So much work, so few hands.']], [(s, r) => r.hap < 45, ['A garden would be nice. Or music. Or anything.', 'This place needs some joy.']], [(s) => s.weather.type === 'storm', ['One, two, three... that was close!']], [(s) => s.weather.type === 'rain', ['The farmers are happy. My shoes are not.']], [(s) => s.weather.type === 'snow', ['First one to the hill wins!', 'I found a perfect snowball place.']],
  [(s, r) => r.hap > 78, ['I would not live anywhere else.', 'My grandchildren will tell stories about this city.', 'Somebody planned this street very well.']], [(s) => s.age === 0, ['The fire kept the wolves away again.', 'I painted my hand on the cave. Do not tell.']], [(s) => s.age === 8, ['They say you can see our lights from orbit.', 'My sister starts her shift on the station tomorrow.']], [() => true, ['Nice morning for a walk.', 'I left the soup on. Probably.', 'Have you tried the bakery on the corner?', 'Somebody should write all this down.', 'I counted eleven birds. Good sign.']],
];
