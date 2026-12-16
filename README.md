# PokéDaily

PWA mobile-first que apresenta um Pokémon novo por dia ("Seu Pokémon de hoje é…") e monta uma Pokédex pessoal. Dados da [PokéAPI](https://pokeapi.co/).

**Acesse:** https://gabicaldana.github.io/pokedaily/ (instalável no celular pelo menu do navegador ou em Ajustes).

> Projeto de fã, sem fins comerciais. Pokémon e seus nomes são marcas da Nintendo/Game Freak/The Pokémon Company.

## Scripts

| Comando                              | O que faz                                                                           |
| ------------------------------------ | ----------------------------------------------------------------------------------- |
| `npm run dev`                        | Servidor de desenvolvimento. Em dev, `?date=AAAA-MM-DD` simula outro dia.           |
| `npm run build`                      | Typecheck + build de produção em `dist/`                                            |
| `npm test`                           | Testes unitários (Vitest)                                                           |
| `npm run lint` / `npm run typecheck` | Qualidade de código                                                                 |
| `npm run build:icons`                | Gera os ícones do app (PNG) e o favicon a partir do sprite da Poké Bola             |
| `npm run build:index`                | Regenera `src/data/species-index.json` a partir da PokéAPI (cache em `.cache/`)     |
| `npm run build:moves`                | Regenera os dados de golpes e habilidades (`src/data/moves.json`, `abilities.json`) |
| `npm run build:evolutions`           | Regenera as evoluções (`src/data/evolutions.json`) e os itens que elas usam         |
| `npm run i18n:terms`                 | Regenera os nomes oficiais em PT-BR de golpes, habilidades e itens                  |

## PWA e publicação

- Publicado no GitHub Pages pelo workflow `.github/workflows/deploy.yml` a cada push na `main` (roda typecheck, lint e testes antes).
- Service worker próprio ([`src/sw/sw.ts`](src/sw/sw.ts), vite-plugin-pwa em modo _injectManifest_ com Workbox): app pré-carregado para uso offline; dados da PokéAPI em _stale-while-revalidate_ e sprites/artes em _cache-first_. Também recebe as notificações (veja abaixo).
- Quando sai uma versão nova, o app mostra um aviso com o botão **Atualizar**.
- Na primeira abertura depois de uma atualização, a janela **Oba! Nova atualização!** mostra as novidades de todas as versões que a pessoa ainda não viu, da mais nova para a mais antiga (quem acabou de instalar não vê). Em Ajustes > Sobre, **Ver novidades** mostra todas. As novidades ficam em [`src/features/news/changelog.ts`](src/features/news/changelog.ts): cada versão publicada ganha uma entrada e sobe o `version` do `package.json` para o mesmo número (um teste confere).
- Os dados (Pokémon do dia, histórico) ficam no aparelho, então cada dispositivo tem a própria sequência.
- O workflow `.github/workflows/keepalive.yml` chama o servidor de notificações uma vez por dia, para o projeto gratuito do Supabase não ser pausado depois de 7 dias parado.

## Ajustes

- **Notificações:** ativa os avisos neste aparelho, com um interruptor para cada aviso (meia-noite e 8h). Explica quando não dá: iPhone/iPad sem o app instalado na tela de início, permissão negada ou navegador sem suporte.
- **Visual do app:** Pixel art (padrão) ou Clássico. Cada componente tem as duas versões (`X.pixel.module.css` e `X.pastel.module.css`).
- **Seus dados:** salvar uma cópia (arquivo JSON com ID, histórico com os encontros extras, Pokédex, companheiro, evoluções, compras da loja e visual; no celular abre o menu de compartilhar), restaurar uma cópia (substitui os dados do aparelho, com confirmação) e apagar tudo (gera um ID novo, então o sorteio recomeça, e desativa as notificações). A inscrição de notificações não entra na cópia, e restaurar uma cópia não a desfaz. Formato e validação em [`src/domain/backup.ts`](src/domain/backup.ts).
  - Arquivo danificado é recusado. Uma cópia bem formada mas incoerente (data depois de hoje, item ou evolução que não existem, item gasto antes de chegar à mochila, compra de item que a loja não vende ou que custou mais moedas do que havia até aquele dia, encontro extra sem o Pokémon do dia revelado ou pago com moedas que ainda não existiam (compras e encontros extras gastam do mesmo saldo, na ordem em que aconteceram), forma anterior capturada sem ter reaparecido, companheiro não capturado) é corrigida, e a confirmação lista cada correção antes de restaurar ([`src/domain/backupReview.ts`](src/domain/backupReview.ts)). Pokémon evoluído que foi solto depois, ou forma anterior capturada de novo depois de reaparecer, não são incoerências.
- **Arquivos para usar sem internet:** mostra quantas imagens e respostas da PokéAPI estão no cache do service worker e permite liberar esse espaço (o app em si continua pré-carregado).

## Como funciona o Pokémon do dia

1. Cada aparelho recebe um ID anônimo (IndexedDB).
2. `seed = hash(userId + data local)` alimenta um PRNG determinístico.
3. O sorteio é ponderado pela `capture_rate` oficial (3–255); lendários e míticos têm peso ×0,25.
4. Pokémon de dias anteriores são excluídos até a Pokédex inteira ser vista. Ao evoluir, a espécie nova também sai do sorteio e a forma anterior volta a ele ([`src/domain/drawPool.ts`](src/domain/drawPool.ts)).
5. O resultado é salvo no histórico na primeira abertura, então não muda ao recarregar.
6. Encontros extras comprados com moedas acrescentam outras entradas ao mesmo dia (veja [Encontros extras](#encontros-extras)).

Código: [`src/features/daily/`](src/features/daily/).

## Companheiro e evolução

- O companheiro é um Pokémon capturado escolhido por você. Cada dia em que o Pokémon do dia é revelado no prazo, ele ganha +1 dia de convivência.
- Os requisitos oficiais viram dias de convivência, itens da mochila (que caem ao capturar), horário do aparelho, gênero e espécies capturadas ([`src/domain/evolutionRules.ts`](src/domain/evolutionRules.ts)).
- Qualquer Pokémon capturado que cumpra os requisitos evolui na tela `/pokemon/:id/evoluir`. A espécie nova fica capturada; a anterior continua na Pokédex e só pode ser capturada de novo depois de reaparecer como Pokémon do dia.
- Cada evolução é gravada como um registro (`EvolutionEvent`) numa única transação.
- **Mochila** (`/mochila`, no menu de baixo): os itens de evolução que você tem, quantos, e quais Pokémon capturados podem usar cada um, com link para a tela Evoluir. No topo, o saldo de moedas e o botão **Loja**. Nada é gravado: a mochila é calculada do histórico mais as compras, menos os itens gastos ([`src/domain/bagContents.ts`](src/domain/bagContents.ts)).

## Moedas e loja

- Cada dia em que o Pokémon do dia é revelado no próprio dia vale 1 moeda; revelar depois, pelo Histórico, não vale, e encontros extras também não. Os dias revelados antes da versão 0.11.0 também contam. Hoje mostra "+1 moeda" e o saldo depois da revelação.
- O saldo não é gravado: são as moedas ganhas (tiradas do histórico) menos as compras e os encontros extras ([`src/domain/coins.ts`](src/domain/coins.ts)).
- **Loja** (`/mochila/loja`): os itens de evolução que podem cair nas capturas; pedras custam 10 moedas e os outros itens, 20 ([`src/domain/shop.ts`](src/domain/shop.ts)). Cada item mostra a linha "Útil para" quando algum Pokémon capturado pode usá-lo. Comprar pede confirmação.
- Filtros da Loja: Todos (separado por categoria), Úteis para você, Pedras, Para segurar, Doces e maçãs e Relíquias. O filtro fica no endereço (`?filtro=`), então voltar de um item mantém a escolha. As categorias estão em [`src/domain/itemCatalog.ts`](src/domain/itemCatalog.ts).
- **Ficha do item** (`/mochila/itens/:item`, aberta pela Loja, pela Mochila e pelas etiquetas da tela Evoluir): imagem, categoria, preço (ou "Não vendido na Loja"), quantos você tem, uma descrição de uso e a lista de evoluções com o item e as outras condições. Espécie ainda não descoberta aparece como "???". Quem você capturou e pode evoluir ganha o link para a tela Evoluir.
- Cada compra é gravada (`Purchase`: dia, hora, item e o preço pago) numa transação que confere o saldo, então dois toques não compram duas vezes.

## Encontros extras

- Depois de revelar o Pokémon do dia, a tela Hoje oferece um **encontro extra**: mais um Pokémon no mesmo dia, comprado com moedas. O 1º encontro extra do dia custa 10 moedas, o 2º custa 20, o 3º custa 30 e assim por diante, sem limite ([`src/domain/extraDraws.ts`](src/domain/extraDraws.ts)). Comprar pede confirmação.
- O Pokémon do encontro extra entra na Pokédex, pode ser capturado (e a captura pode trazer um item, com sorteio próprio) e sai do sorteio dos dias seguintes. Encontros extras não rendem moeda nem dia de convivência e não mudam a sequência: o Histórico e o resumo contam dias.
- Cada encontro extra é uma entrada do histórico no mesmo dia, com `extra` (a ordem no dia: 1, 2...) e `price` (as moedas pagas). Uma entrada é identificada por dia + `extra`. O sorteio exclui tudo o que você já tem, inclusive o Pokémon do dia e as evoluções feitas hoje, e usa a semente `id:dia:extra:N`, então o Pokémon do dia e os itens dos dias antigos não mudam.
- A compra é gravada numa transação que confere a ordem e o saldo, então dois toques não compram duas vezes. No Histórico, os encontros extras aparecem logo abaixo do dia, recuados, com a etiqueta "Extra".
- As evoluções passaram a guardar a hora (`at`): um Pokémon que você evoluiu pode ser capturado de novo se aparecer num encontro extra depois da evolução, no mesmo dia.

## Notificações

Avisos por Web Push, com o título "PokéDaily":

- **À meia-noite** (horário do aparelho): "Um Pokémon novo está esperando por você. Toque para revelar!"
- **Às 8h**, só se o Pokémon de hoje ainda não foi revelado: "Seu Pokémon de hoje ainda está esperando para ser revelado."

Os dois usam a mesma tag, então o das 8h substitui o da meia-noite. Tocar no aviso abre a tela Hoje. Depois da primeira revelação, a tela Hoje convida uma vez a ativar.

**Como funciona** ([`src/features/notifications/`](src/features/notifications/) e [`supabase/`](supabase/)):

1. O app pede permissão, inscreve o navegador com a chave VAPID pública e chama a Edge Function `push` com a inscrição, o fuso horário, os avisos escolhidos e o dia da última revelação. Ele sincroniza de novo ao abrir e depois de cada revelação.
2. Cada aparelho tem um ID e um segredo aleatórios (IndexedDB). O servidor guarda só o hash do segredo. A tabela `push_subscriptions` tem RLS ligado, sem policies e sem permissão para `anon`/`authenticated`: só as funções, com a secret key, chegam a ela.
3. O pg_cron chama a função `send-due` a cada 15 minutos. Ela manda o aviso devido no fuso de cada aparelho (janelas de 2 h a partir de 0h e 8h, no máximo uma vez por dia) e apaga as inscrições que o serviço de push diz que acabaram. As regras ficam em [`supabase/functions/_shared/schedule.ts`](supabase/functions/_shared/schedule.ts), testadas pelo Vitest.

**Configuração** (valores públicos no `.env`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_VAPID_PUBLIC_KEY`; sem eles, a seção Notificações some):

- Segredos fora do repositório: a chave privada VAPID vai para o projeto com `npx supabase secrets set --env-file <arquivo> --remote=<ref>`, e a secret key do projeto fica no Vault (`pokedaily_secret_key`), de onde o pg_cron a lê.
- Deploy das funções: `npx supabase functions deploy push send-due --remote=<ref> --use-api` (as duas com `verify_jwt = false` em [`supabase/config.toml`](supabase/config.toml)).
- Banco: os arquivos de [`supabase/migrations/`](supabase/migrations/), rodados no SQL Editor do painel.

## Estrutura

```
src/
  app/          providers, rotas, layout
  pages/        páginas (finas)
  features/     daily, pokemon, collection, companion, evolution, bag, shop, history, settings, pwa, notifications
  sw/           service worker (cache offline e notificações)
  components/ui primitivos visuais
  services/     pokeapi (cliente tipado + mappers), storage (IndexedDB)
  domain/       modelos, raridade, curiosidades, índice de espécies
  lib/          random, datas, formatação, textos PT-BR
  styles/       tokens e temas (pixel e pastel)
```

`supabase/` tem as Edge Functions (`push`, `send-due`, código comum em `_shared/`) e as migrations do banco.

## Textos em português (PT-BR)

A PokéAPI quase não tem textos em português. O app usa, nesta ordem:

1. **Textos oficiais em PT-BR do Pokémon GO** (localizado oficialmente no Brasil), extraídos do repositório [PokeMiners/pogo_assets](https://github.com/PokeMiners/pogo_assets): categoria e descrição da Pokédex de 999 espécies.
2. **Tradução própria** apenas para as espécies que ainda não existem no GO (26, a maioria da 9ª geração), marcadas como tradução no código (`s: "pd"`).

Termos oficiais seguem as mídias brasileiras (ex.: "Poké Bola", "Fruta").

**Golpes, habilidades e itens** (`npm run i18n:terms`, em `scripts/i18n-terms/`): só entram nomes de localizações oficiais brasileiras, cada um com a fonte registrada (`s`). A ordem de prioridade é esta:

1. Pokémon GO (`go`): textos extraídos por [sora10pls/holoholo-text](https://github.com/sora10pls/holoholo-text) e PokeMiners.
2. Pokémon TCG Pocket (`tcgp`).
3. Estampas Ilustradas brasileiras (`tcgdex`): só quando o nome em inglês do ataque é idêntico ao do golpe.

As duas últimas fontes vêm do [TCGdex](https://github.com/tcgdex/cards-database) (MIT).

O que não tem nome oficial aparece em inglês, sem tradução nossa. Hoje são cerca de 60% dos golpes.

**Exceção, itens de evolução:** só 9 dos 48 têm nome oficial em PT-BR. Os outros 39 usam um nome traduzido pelo PokéDaily, de acordo com o contexto do item, e todos os 48 têm uma descrição nossa. Os dois ficam em [`src/data/i18n/items-pd-pt-BR.json`](src/data/i18n/items-pd-pt-BR.json), mantido à mão. Nome oficial sempre tem prioridade. A ficha do item mostra "Tradução PokéDaily" e o nome em inglês. Ainda não existem nomes nem descrições oficiais de habilidades em PT-BR, nem textos dos jogos principais. "Pokémon Ventos e Ondas" (2027), o primeiro jogo principal em português, deve virar a fonte principal.

`npm run i18n:build` regenera `src/data/i18n/species-pt-BR.json`.

**Textos da Pokédex de cada jogo e descrições de habilidades:** não existe versão oficial em PT-BR. Quando o texto em inglês de um jogo é idêntico ao do Pokémon GO, o app usa a versão oficial brasileira (994 textos). O restante é tradução própria do PokéDaily, marcada como tradução no app, que permite ver o original em inglês.

- O guia de estilo está em `scripts/i18n/dex/GUIDE.md`: tom do Pokémon GO, unidades métricas e termos oficiais.
- `npm run i18n:dex:export` gera os lotes em inglês.
- `node scripts/i18n/dex/check.mjs` valida cada lote traduzido.
- `npm run i18n:dex:build` monta `src/data/i18n/dex/*.json` (em fatias de 50 espécies, carregadas sob demanda) e `abilities-desc-pt-BR.json`.

Textos, nomes e imagens de Pokémon são © Nintendo / Creatures / GAME FREAK / The Pokémon Company / Niantic. Projeto de fã, sem fins comerciais.
