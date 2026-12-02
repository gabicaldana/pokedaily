import type { Species } from '@/domain/models';

/** Compact shape of src/data/i18n/species-pt-BR.json: { [id]: { g: genus, f: flavor } }. */
type TranslationTable = Record<string, { g: string; f: string } | undefined>;

let table: Promise<TranslationTable> | null = null;

/** Lazily loads the PT-BR table (a separate chunk, cached by the service worker later). */
function loadTable(): Promise<TranslationTable> {
  table ??= import('@/data/i18n/species-pt-BR.json')
    .then((m) => m.default as TranslationTable)
    .catch((err: unknown) => {
      table = null; // Allow a later retry (e.g. once back online).
      throw err;
    });
  return table;
}

const isPortuguese = (lang: string | undefined) => lang?.toLowerCase().startsWith('pt') ?? false;

/**
 * Replaces English category/flavor text with our PT-BR translation when the
 * PokéAPI has no official Portuguese text. Falls back silently to the original.
 */
export async function localizeSpecies(species: Species): Promise<Species> {
  if (isPortuguese(species.category?.lang) && isPortuguese(species.flavorText?.lang))
    return species;
  let t: { g: string; f: string } | undefined;
  try {
    t = (await loadTable())[species.id];
  } catch {
    return species;
  }
  if (!t) return species;
  return {
    ...species,
    category:
      !isPortuguese(species.category?.lang) && t.g
        ? { text: t.g, lang: 'pt-BR', translated: true }
        : species.category,
    flavorText:
      !isPortuguese(species.flavorText?.lang) && t.f
        ? { text: t.f, lang: 'pt-BR', translated: true }
        : species.flavorText,
  };
}
