# PokéDaily

PWA mobile-first que apresenta um Pokémon novo por dia ("Seu Pokémon de hoje é…") e monta uma Pokédex pessoal. Dados da [PokéAPI](https://pokeapi.co/).

**Acesse:** https://gabicaldana.github.io/pokedaily/ (instalável no celular pelo menu do navegador ou em Ajustes).

> Projeto de fã, sem fins comerciais. Pokémon e seus nomes são marcas da Nintendo/Game Freak/The Pokémon Company.

## Scripts

| Comando                              | O que faz                                                                       |
| ------------------------------------ | ------------------------------------------------------------------------------- |
| `npm run dev`                        | Servidor de desenvolvimento. Em dev, `?date=AAAA-MM-DD` simula outro dia.       |
| `npm run build`                      | Typecheck + build de produção em `dist/`                                        |
| `npm test`                           | Testes unitários (Vitest)                                                       |
| `npm run lint` / `npm run typecheck` | Qualidade de código                                                             |
| `npm run build:icons`                | Gera os ícones do app (PNG) e o favicon a partir do sprite da Poké Bola         |
| `npm run build:index`                | Regenera `src/data/species-index.json` a partir da PokéAPI (cache em `.cache/`) |

## PWA e publicação

- Publicado no GitHub Pages pelo workflow `.github/workflows/deploy.yml` a cada push na `main` (roda typecheck, lint e testes antes).
- Service worker (vite-plugin-pwa/Workbox): app pré-carregado para uso offline; dados da PokéAPI em _stale-while-revalidate_ e sprites/artes em _cache-first_.
- Quando sai uma versão nova, o app mostra um aviso com o botão **Atualizar**.
- Os dados (Pokémon do dia, histórico) ficam no aparelho, então cada dispositivo tem a própria sequência.

## Como funciona o Pokémon do dia

1. Cada aparelho recebe um ID anônimo (IndexedDB).
2. `seed = hash(userId + data local)` alimenta um PRNG determinístico.
3. O sorteio é ponderado pela `capture_rate` oficial (3–255); lendários e míticos têm peso ×0,25.
4. Pokémon de dias anteriores são excluídos até a Pokédex inteira ser vista.
5. O resultado é salvo no histórico na primeira abertura, então não muda ao recarregar.

Código: [`src/features/daily/`](src/features/daily/).

## Estrutura

```
src/
  app/          providers, rotas, layout
  pages/        páginas (finas)
  features/     daily, pokemon, collection, history
  components/ui primitivos visuais
  services/     pokeapi (cliente tipado + mappers), storage (IndexedDB; futuro Supabase)
  domain/       modelos, raridade, curiosidades, índice de espécies
  lib/          random, datas, formatação, textos PT-BR
  styles/       tokens e temas (pastel; pixel em breve)
```

## Textos em português (PT-BR)

A PokéAPI quase não tem textos em português. O app usa, nesta ordem:

1. **Textos oficiais em PT-BR do Pokémon GO** (localizado oficialmente no Brasil), extraídos do repositório [PokeMiners/pogo_assets](https://github.com/PokeMiners/pogo_assets): categoria e descrição da Pokédex de 999 espécies.
2. **Tradução própria** apenas para as espécies que ainda não existem no GO (26, a maioria da 9ª geração), marcadas como tradução no código (`s: "pd"`).

Termos oficiais seguem as mídias brasileiras (ex.: "Poké Bola", "Fruta"). Nomes de golpes e habilidades virão das fontes oficiais (Pokémon GO, glossário oficial usado no TCG/anime) na etapa da ficha completa.

`npm run i18n:build` regenera `src/data/i18n/species-pt-BR.json`.

Textos, nomes e imagens de Pokémon são © Nintendo / Creatures / GAME FREAK / The Pokémon Company / Niantic. Projeto de fã, sem fins comerciais.
