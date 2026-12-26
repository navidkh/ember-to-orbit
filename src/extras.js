// Version 1.1: seasons, weather, requests, great people, natural wonders, museum, expeditions, badges.
export const YEAR = 600; // seconds in a full year
export const SEASONS = [
  { id: 'spring', name: 'Spring', line: 'Farms +10%', fx: { b: { farm: 0.1 } } },
  { id: 'summer', name: 'Summer', line: 'Happier people, fishing +15%', fx: { hap: 4, b: { fishery: 0.15 } } },
  { id: 'autumn', name: 'Autumn', line: 'Harvest: farms +30%, woodcutting +10%', fx: { b: { farm: 0.3, lumber: 0.1 } } },
  { id: 'winter', name: 'Winter', line: 'Farms −25%, knowledge +10%', fx: { b: { farm: -0.25 }, r: { science: 0.1 } } },
];
export const WEATHER = { clear: 'Clear', rain: 'Rain', storm: 'Thunderstorm', snow: 'Snow' };

// A building becomes part of a quarter when the right neighbours surround it.
export const QUARTERS = [
  { id: 'oldtown', name: 'Old Town', of: 'house', need: { house: 3, culture: 1 }, line: 'Homes next to 3 homes and a culture site' },
  { id: 'greenhill', name: 'Garden Quarter', of: 'house', need: { park: 2 }, line: 'Homes next to 2 gardens' },
  { id: 'letters', name: 'Scholars’ Quarter', of: 'school', need: { school: 2, culture: 1 }, line: 'A school next to 2 schools and a culture site' },
  { id: 'grain', name: 'Breadbasket', of: 'farm', need: { mill: 1, farm: 2 }, line: 'A farm next to a mill and 2 farms' },
  { id: 'souk', name: 'Merchant Quarter', of: 'market', need: { house: 2, market: 1 }, line: 'A market next to 2 homes and another market' },
  { id: 'forge', name: 'Forge Row', of: 'mine', need: { workshop: 1, mine: 1 }, line: 'A mine next to a workshop and another mine' },
  { id: 'port', name: 'Old Port', of: 'harbor', need: { fishery: 1, market: 1 }, line: 'A harbour next to fishing and a market' },
  { id: 'works', name: 'Industrial Park', of: 'factory', need: { factory: 1, workshop: 1 }, line: 'A factory next to a factory and a workshop' },
  { id: 'silicon', name: 'Innovation Hub', of: 'datacenter', need: { school: 1, datacenter: 1 }, line: 'A data centre next to a school and a data centre' },
];
export const QUARTER_BONUS = 0.2;

// Special places on the island.
export const SITES = {
  ruins: { name: 'Ancient ruins', line: 'Claim this tile and your people will search it. There may be a treasure for the museum.' },
  greattree: { name: 'The Great Tree', natural: true, line: 'Older than anyone’s stories. Everything built around it works 20% better.' },
  crystals: { name: 'Singing Crystals', natural: true, line: 'They hum at sunset. Everything built around them works 20% better.' },
  springs: { name: 'Rainbow Springs', natural: true, line: 'Warm water in every colour. Everything built around them works 20% better.' },
  volcano: { name: 'The Smoking Mountain', natural: true, line: 'Rich black soil. Everything built around it works 20% better.' },
};

const P = (id, name, role, line, fx, look) => ({ id, name, role, line, fx, look });
// Invented people. look: [skin, hair, clothes, hair style, hat]
export const PEOPLE = [
  P('mira', 'Mira of the Hills', 'Star-reader', 'She names a new star every night.', { r: { science: 0.15 } }, ['#c98f63', '#2b2020', '#3d5a80', 2, 'band']),
  P('tarek', 'Tarek Stonehand', 'Master builder', 'Never uses a plan. Never needs one.', { cost: -0.07 }, ['#a86f45', '#3a2a20', '#b56a3b', 0, 'cap']),
  P('ansa', 'Ansa Brightwater', 'Navigator', 'Has been lost once. Enjoyed it.', { b: { harbor: 0.3, fishery: 0.25 } }, ['#e8b995', '#b5522b', '#2f6f8f', 2, 'none']),
  P('oren', 'Oren Quill', 'Poet', 'The market sings his worst lines.', { hap: 7 }, ['#d9a47a', '#6b6b6b', '#7a4f8a', 1, 'beret']),
  P('dalia', 'Dalia Seven-Fields', 'Farmer', 'Talks to the soil, and it answers.', { r: { food: 0.2 } }, ['#8a5a3a', '#1c1614', '#7f9a3f', 3, 'straw']),
  P('kesh', 'Kesh Ironbrow', 'General', 'Wins most battles by being early.', { army: 0.2 }, ['#b97d52', '#1c1614', '#8c2f22', 0, 'helm']),
  P('yusra', 'Yusra al-Bahr', 'Merchant', 'Can sell sand on a beach.', { r: { gold: 0.18 } }, ['#c08a5c', '#2b2020', '#d2a03a', 2, 'scarf']),
  P('bram', 'Bram Oakfather', 'Forester', 'Plants two trees for every one he cuts.', { r: { wood: 0.25 } }, ['#e8b995', '#8a5a2a', '#4f6f3a', 1, 'none']),
  P('ishi', 'Ishi Long-Sight', 'Watchkeeper', 'Saw them coming yesterday.', { def: 0.35 }, ['#d9a47a', '#e4e0da', '#4a5568', 0, 'hood']),
  P('nara', 'Nara Threadneedle', 'Inventor', 'Three patents before breakfast.', { all: 0.05 }, ['#f0c8a8', '#3a2a20', '#c9693f', 3, 'goggles']),
  P('sol', 'Sol Marrow', 'Healer', 'Clean hands, strong tea.', { pop: 0.1 }, ['#7a4a30', '#1c1614', '#e9e4d8', 2, 'none']),
  P('ferro', 'Ferro Vance', 'Mine captain', 'Knows every tunnel by its echo.', { r: { metal: 0.22 } }, ['#d9a47a', '#5a4632', '#5b6470', 1, 'lamp']),
  P('lin', 'Lin Paper-Lantern', 'Teacher', 'No bad questions. A few long ones.', { b: { school: 0.25 } }, ['#e9c39b', '#15110f', '#2f8f5b', 3, 'none']),
  P('petra', 'Petra Graves', 'Stonecarver', 'Sees the statue inside the hill.', { r: { stone: 0.3 }, wonder: -0.1 }, ['#c98f63', '#8c8c8c', '#8d8983', 2, 'band']),
  P('jonah', 'Jonah Farwalker', 'Explorer', 'His map has more notes than land.', { claim: -0.3, exped: 0.15 }, ['#a86f45', '#3a2a20', '#8a6a3a', 1, 'straw']),
  P('elke', 'Elke Fairweather', 'Host', 'Every guest leaves twice, once for the coat.', { trade: 0.06, hap: 3 }, ['#f0c8a8', '#d9a441', '#a8456a', 3, 'none']),
  P('idris', 'Idris Volt', 'Engineer', 'Hums at exactly fifty hertz.', { power: 0.25, b: { factory: 0.1 } }, ['#7a4a30', '#1c1614', '#f2b32c', 0, 'goggles']),
  P('vesna', 'Vesna Moon', 'Dreamer', 'Already packed for the journey.', { mission: -0.12, r: { science: 0.08 } }, ['#e8b995', '#8f8cff', '#2b2f5a', 2, 'none']),
];

const A = (id, name, set, line) => ({ id, name, set, line });
export const ARTIFACTS = [
  A('flute', 'Bone Flute', 0, 'It still plays one note.'), A('pebble', 'Painted Pebble', 0, 'A small red hand.'), A('blade', 'Obsidian Blade', 0, 'Sharper than steel.'), A('idol', 'Clay Figure', 0, 'Smiling for nine thousand years.'),
  A('mask', 'Bronze Mask', 1, 'The eyes follow you.'), A('seal', 'Blue Seal', 1, 'It belonged to a very small king.'), A('crown', 'Broken Crown', 1, 'Someone was angry.'), A('bell', 'Temple Bell', 1, 'It rings before storms.'),
  A('astrolabe', 'Brass Astrolabe', 2, 'Wrong by only two days.'), A('log', 'Captain’s Log', 2, 'The last page is wet.'), A('float', 'Glass Float', 2, 'It crossed an ocean alone.'), A('globe', 'Star Globe', 2, 'One star too many.'),
  A('crystal', 'Warm Crystal', 3, 'It is never cold.'), A('cube', 'Black Cube', 3, 'No seam, no weight, no idea.'), A('seed', 'Glowing Seed', 3, 'Do not water it.'), A('egg', 'Stone Egg', 3, 'Something moved.'),
];
export const SETS = [
  { name: 'First Fires', fx: { r: { food: 0.15, wood: 0.15 } } }, { name: 'Lost Kingdoms', fx: { r: { stone: 0.15, gold: 0.15 } } }, { name: 'Sea and Sky', fx: { r: { science: 0.15 }, trade: 0.05 } }, { name: 'Strange Things', fx: { all: 0.08 } },
];

// Expedition encounters. Each choice: text, chance, what helps (soldiers, gold, knowledge or luck), result lines.
export const ENCOUNTERS = [
  { t: 'A rope bridge over a deep gorge', a: [['Cross one by one', 0.7, 'luck', 'Everyone is across. Nobody looks down.', 'The rope snaps. You lose the packs.'], ['Climb down and around', 0.9, 'luck', 'Slow, muddy, safe.', 'A landslide costs you a day and the food.']] },
  { t: 'Lights in an old temple', a: [['Walk in singing', 0.6, 'luck', 'Pilgrims! They share their fire and a map.', 'Bandits. They like your boots.'], ['Send in the soldiers', 0.55, 'army', 'The bandits run and leave everything.', 'It was a trap for soldiers.']] },
  { t: 'A door covered in signs', a: [['Read the signs', 0.55, 'science', 'It says "pull". Inside is a dry, untouched room.', 'It said "do not pull".'], ['Break it down', 0.65, 'army', 'Dust, and behind it a corridor.', 'The ceiling had an opinion.']] },
  { t: 'A ferryman asks for a high price', a: [['Pay him', 0.95, 'gold', 'He knows every current, and a secret beach.', 'He takes the money and rows away.'], ['Build a raft', 0.65, 'luck', 'It floats! Mostly.', 'It floats, then it does not.']] },
  { t: 'A storm is coming over the pass', a: [['Push through', 0.55, 'luck', 'You reach the far side as the sky breaks.', 'You turn back with frozen fingers.'], ['Wait in a cave', 0.85, 'luck', 'The cave has paintings, and something shiny.', 'The cave has a bear.']] },
  { t: 'A village that does not trust you', a: [['Bring gifts', 0.85, 'gold', 'By evening you are guests of honour.', 'They keep the gifts and close the gate.'], ['Teach them something', 0.6, 'science', 'They have never seen a lens. They show you their oldest treasure.', 'They already knew that. Awkward.']] },
  { t: 'A shipwreck in clear water', a: [['Dive for it', 0.6, 'luck', 'One chest, still locked.', 'Sharks. Small ones, but many.'], ['Pull it up with ropes', 0.65, 'army', 'The hull rises like a whale.', 'The ropes break and the wreck slides into the dark.']] },
  { t: 'A forest where compasses spin', a: [['Follow the birds', 0.7, 'luck', 'They lead you to a clearing with a stone table.', 'They lead you in a circle.'], ['Measure the shadows', 0.6, 'science', 'North is where it always was. So is the ruin.', 'It gets cloudy.']] },
  { t: 'A sleeping giant statue', a: [['Climb it', 0.65, 'luck', 'Behind the ear there is a small door.', 'It was not a statue. It was a very loose hill.'], ['Study the writing', 0.65, 'science', 'A riddle, and the answer opens its hand.', 'It is a shopping list.']] },
  { t: 'Rival explorers on the same trail', a: [['Race them', 0.55, 'army', 'You win by a nose and a shortcut.', 'They were faster and very rude about it.'], ['Share the way', 0.85, 'gold', 'Two maps are better than one.', 'They leave in the night with your map.']] },
];

export const GIVERS = ['Old Hanno', 'Sister Wren', 'The bakers', 'Little Tomas', 'Widow Asha', 'The fishermen', 'Uncle Rook', 'The night watch', 'Teacher Ines', 'The musicians', 'Grandmother Sif', 'The carpenters', 'Young Leila', 'The gardeners', 'Captain Moss', 'The twins'];

export const BADGES = [
  ['fire', 'First Fire', 'Found a city', (s) => s.time > 5], ['town', 'Small Town', '100 people', (s) => s.pop >= 100], ['city', 'Real City', '1,000 people', (s) => s.pop >= 1000], ['metro', 'Metropolis', '4,000 people', (s) => s.pop >= 4000],
  ['iron', 'Iron Will', 'Reach the Iron Age', (s) => s.age >= 2], ['steam', 'Full Steam', 'Reach the Industrial Age', (s) => s.age >= 5], ['stars', 'Under the Stars', 'Reach the Space Age', (s) => s.age >= 8], ['gone', 'They Made It', 'Launch the Starship', (s) => s.won],
  ['wonder1', 'Wonderful', 'Build a wonder', (s, g) => g.wonders() >= 1], ['wonder5', 'Seven Would Be Nice', 'Build 5 wonders', (s, g) => g.wonders() >= 5], ['wonder9', 'All of Them', 'Build all 9 wonders', (s, g) => g.wonders() >= 9],
  ['joy', 'Happy People', '90% happiness', (s, g) => g.rates().hap >= 90], ['conq', 'Neighbourly', 'Hold 5 provinces', (s) => s.world.provinces.filter((p) => p.owner === 'you').length > 5], ['empire', 'One World', 'Hold every province', (s) => s.world.provinces.every((p) => p.owner === 'you')], ['friend', 'Good Company', 'Form an alliance', (s) => Object.values(s.world.rivals).some((r) => r.ally)],
  ['shield', 'Not Today', 'Beat 3 raids', (s) => (s.stats.held || 0) >= 3], ['ask10', 'People’s Choice', 'Fulfil 10 requests', (s) => (s.stats.asked || 0) >= 10], ['ask30', 'Beloved', 'Fulfil 30 requests', (s) => (s.stats.asked || 0) >= 30],
  ['quarter', 'City Planner', 'Create 3 different quarters', (s) => Object.keys(s.quarters).length >= 3], ['quarters', 'Grand Design', 'Create 7 different quarters', (s) => Object.keys(s.quarters).length >= 7], ['perfect', 'A Perfect Spot', 'Place 10 buildings perfectly', (s) => (s.stats.perfect || 0) >= 10],
  ['dig', 'Digger', 'Find 4 treasures', (s) => s.arts.length >= 4], ['museum', 'Curator', 'Complete the museum', (s) => s.arts.length >= 16], ['nature', 'Nature’s Friend', 'Claim 3 natural wonders', (s) => (s.stats.natural || 0) >= 3], ['exped', 'Farwalker', 'Finish 5 expeditions', (s) => (s.stats.exped || 0) >= 5], ['photo', 'Postcard', 'Take a picture', (s) => (s.stats.photos || 0) >= 1],
].map(([id, name, line, c]) => ({ id, name, line, c }));
