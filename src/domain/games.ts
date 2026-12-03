/**
 * Games, newest first, as published in Brazil (titles stay in English, except the
 * "Lendas Pokémon" series). Each groups the PokéAPI version groups (DLCs included)
 * and versions (for Pokédex entries) that belong to it.
 */
export interface Game {
  id: string;
  label: string;
  versionGroups: readonly string[];
  versions: readonly { id: string; label: string }[];
}

const v = (id: string, label: string) => ({ id, label });

export const GAMES: readonly Game[] = [
  { id: 'champions', label: 'Pokémon Champions', versionGroups: ['champions'], versions: [] },
  {
    id: 'legends-za',
    label: 'Lendas Pokémon: Z-A',
    versionGroups: ['legends-za', 'mega-dimension'],
    versions: [v('legends-za', 'Lendas Pokémon: Z-A')],
  },
  {
    id: 'scarlet-violet',
    label: 'Scarlet e Violet',
    versionGroups: ['scarlet-violet', 'the-teal-mask', 'the-indigo-disk'],
    versions: [v('scarlet', 'Scarlet'), v('violet', 'Violet')],
  },
  {
    id: 'legends-arceus',
    label: 'Lendas Pokémon: Arceus',
    versionGroups: ['legends-arceus'],
    versions: [v('legends-arceus', 'Lendas Pokémon: Arceus')],
  },
  {
    id: 'bdsp',
    label: 'Brilliant Diamond e Shining Pearl',
    versionGroups: ['brilliant-diamond-shining-pearl'],
    versions: [v('brilliant-diamond', 'Brilliant Diamond'), v('shining-pearl', 'Shining Pearl')],
  },
  {
    id: 'sword-shield',
    label: 'Sword e Shield',
    versionGroups: ['sword-shield', 'the-isle-of-armor', 'the-crown-tundra'],
    versions: [v('sword', 'Sword'), v('shield', 'Shield')],
  },
  {
    id: 'lets-go',
    label: "Let's Go, Pikachu! e Let's Go, Eevee!",
    versionGroups: ['lets-go-pikachu-lets-go-eevee'],
    versions: [v('lets-go-pikachu', "Let's Go, Pikachu!"), v('lets-go-eevee', "Let's Go, Eevee!")],
  },
  {
    id: 'usum',
    label: 'Ultra Sun e Ultra Moon',
    versionGroups: ['ultra-sun-ultra-moon'],
    versions: [v('ultra-sun', 'Ultra Sun'), v('ultra-moon', 'Ultra Moon')],
  },
  {
    id: 'sun-moon',
    label: 'Sun e Moon',
    versionGroups: ['sun-moon'],
    versions: [v('sun', 'Sun'), v('moon', 'Moon')],
  },
  {
    id: 'oras',
    label: 'Omega Ruby e Alpha Sapphire',
    versionGroups: ['omega-ruby-alpha-sapphire'],
    versions: [v('omega-ruby', 'Omega Ruby'), v('alpha-sapphire', 'Alpha Sapphire')],
  },
  { id: 'x-y', label: 'X e Y', versionGroups: ['x-y'], versions: [v('x', 'X'), v('y', 'Y')] },
  {
    id: 'b2w2',
    label: 'Black 2 e White 2',
    versionGroups: ['black-2-white-2'],
    versions: [v('black-2', 'Black 2'), v('white-2', 'White 2')],
  },
  {
    id: 'black-white',
    label: 'Black e White',
    versionGroups: ['black-white'],
    versions: [v('black', 'Black'), v('white', 'White')],
  },
  {
    id: 'hgss',
    label: 'HeartGold e SoulSilver',
    versionGroups: ['heartgold-soulsilver'],
    versions: [v('heartgold', 'HeartGold'), v('soulsilver', 'SoulSilver')],
  },
  {
    id: 'platinum',
    label: 'Platinum',
    versionGroups: ['platinum'],
    versions: [v('platinum', 'Platinum')],
  },
  {
    id: 'diamond-pearl',
    label: 'Diamond e Pearl',
    versionGroups: ['diamond-pearl'],
    versions: [v('diamond', 'Diamond'), v('pearl', 'Pearl')],
  },
  {
    id: 'frlg',
    label: 'FireRed e LeafGreen',
    versionGroups: ['firered-leafgreen'],
    versions: [v('firered', 'FireRed'), v('leafgreen', 'LeafGreen')],
  },
  {
    id: 'emerald',
    label: 'Emerald',
    versionGroups: ['emerald'],
    versions: [v('emerald', 'Emerald')],
  },
  {
    id: 'ruby-sapphire',
    label: 'Ruby e Sapphire',
    versionGroups: ['ruby-sapphire'],
    versions: [v('ruby', 'Ruby'), v('sapphire', 'Sapphire')],
  },
  {
    id: 'crystal',
    label: 'Crystal',
    versionGroups: ['crystal'],
    versions: [v('crystal', 'Crystal')],
  },
  {
    id: 'gold-silver',
    label: 'Gold e Silver',
    versionGroups: ['gold-silver'],
    versions: [v('gold', 'Gold'), v('silver', 'Silver')],
  },
  { id: 'yellow', label: 'Yellow', versionGroups: ['yellow'], versions: [v('yellow', 'Yellow')] },
  {
    id: 'red-blue',
    label: 'Red e Blue',
    versionGroups: ['red-blue'],
    versions: [v('red', 'Red'), v('blue', 'Blue')],
  },
];

const BY_VERSION_GROUP = new Map(GAMES.flatMap((g) => g.versionGroups.map((vg) => [vg, g])));
const VERSION_INFO = new Map(
  GAMES.flatMap((g, order) => g.versions.map((ver) => [ver.id, { ...ver, order }] as const)),
);

export const gameOfVersionGroup = (vg: string): Game | undefined => BY_VERSION_GROUP.get(vg);

/** Label and recency order (0 = newest) of a version; undefined for spin-offs we skip. */
export const versionInfo = (version: string) => VERSION_INFO.get(version);
