const SPRITES = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';

/** Game sprite (pixel skin) and official artwork (Classic), with no PokéAPI call. */
export const spriteUrl = (id: number) => `${SPRITES}/${id}.png`;
export const artworkUrl = (id: number) => `${SPRITES}/other/official-artwork/${id}.png`;
