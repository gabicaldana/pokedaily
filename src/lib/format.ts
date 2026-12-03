const SPECIAL_NAMES: Record<string, string> = {
  'mr-mime': 'Mr. Mime',
  'mr-rime': 'Mr. Rime',
  'mime-jr': 'Mime Jr.',
  'nidoran-f': 'Nidoran♀',
  'nidoran-m': 'Nidoran♂',
  farfetchd: "Farfetch'd",
  sirfetchd: "Sirfetch'd",
  'type-null': 'Type: Null',
  'ho-oh': 'Ho-Oh',
  'porygon-z': 'Porygon-Z',
  'jangmo-o': 'Jangmo-o',
  'hakamo-o': 'Hakamo-o',
  'kommo-o': 'Kommo-o',
  flabebe: 'Flabébé',
};

const capitalize = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);

/** Converts an API slug (e.g. "tapu-koko") into a display name ("Tapu Koko"). */
export function formatPokemonName(slug: string): string {
  return SPECIAL_NAMES[slug] ?? slug.split('-').map(capitalize).join(' ');
}

export function formatDexNumber(id: number): string {
  return `#${String(id).padStart(4, '0')}`;
}

const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

/** PokéAPI height is in decimetres. */
export const formatHeight = (dm: number) => `${number.format(dm / 10)} m`;
/** PokéAPI weight is in hectograms. */
export const formatWeight = (hg: number) => `${number.format(hg / 10)} kg`;

/** Flavor texts contain form feeds, soft hyphens and hard line breaks from the games. */
export function cleanFlavorText(text: string): string {
  return (
    text
      .replace(/­\n/g, '')
      .replace(/[\f\n\r­]+/g, ' ')
      .replace(/POKéMON/g, 'Pokémon')
      // Gen I–III texts write names in capitals ("PIKACHU", "BERRIES").
      .replace(/\b[A-Z][A-Z'’]{3,}\b/g, (w) => w[0] + w.slice(1).toLowerCase())
      .replace(/\s+/g, ' ')
      .trim()
  );
}
