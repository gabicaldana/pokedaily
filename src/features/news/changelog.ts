/**
 * What changed in each published version, newest first, shown once by the
 * "Oba! Nova atualização!" window (NewsGate) and kept in Ajustes > Sobre.
 *
 * Every published release adds an entry here and bumps package.json to the same
 * version (a test checks it). The lines are chosen by the project owner before each
 * release: PT-BR, no emojis, official names only. A release with no lines is silent
 * (layout fixes only): the window and Ajustes > Sobre leave it out.
 */
export interface Release {
  /** Same as package.json "version". */
  version: string;
  /** Publication day, YYYY-MM-DD. */
  date: string;
  items: readonly string[];
}

export const RELEASES: readonly Release[] = [
  {
    version: '0.18.1',
    date: '2026-12-21',
    items: [],
  },
  {
    version: '0.18.0',
    date: '2026-12-20',
    items: [
      'Cada Pokémon capturado agora tem uma natureza. Veja a dele na página do Pokémon.',
      'A natureza mostra o sabor que o Pokémon adora e o que ele detesta. Isso vai contar quando chegarem os presentes.',
      'Os Pokémon que você já tinha também ganharam uma natureza.',
    ],
  },
  {
    version: '0.17.1',
    date: '2026-12-20',
    items: [
      'Na skin Pixel, os números ficaram mais fáceis de ler: o 6 não se confunde mais com o 8.',
      'No Android, o app não deve mais ficar escuro quando o celular está no modo escuro.',
      'A Pokédex agora cabe direitinho em celulares de tela estreita.',
    ],
  },
  {
    version: '0.17.0',
    date: '2026-12-18',
    items: [],
  },
  {
    version: '0.16.0',
    date: '2026-12-18',
    items: [
      'Os avisos agora chegam também no iPhone, com o app instalado na Tela de Início.',
      'Ainda sem notificações? Ao enviar uma missão, a aba Missões oferece ligar os avisos.',
    ],
  },
  {
    version: '0.15.0',
    date: '2026-12-18',
    items: [
      'Novo: missão da noite! Das 20h às 4h, envie um Pokémon Fantasma, Sombrio ou que gosta da noite, como Hoothoot e Zubat, para um passeio noturno de 8 horas.',
      'A missão da noite é uma por noite e pode acontecer junto com uma missão do dia. De lá podem vir itens da noite e, às vezes, um novo amigo noturno.',
      'Missões do dia sem limite: continua uma por vez, mas cada Pokémon vai em uma missão por dia e depois precisa descansar.',
      'A Neve agora recebe só Pokémon de Gelo, e o Mar só os de Água.',
    ],
  },
  {
    version: '0.14.1',
    date: '2026-12-17',
    items: [],
  },
  {
    version: '0.14.0',
    date: '2026-12-16',
    items: [
      'Novo: missões! Na aba Missões, escolha um lugar e envie um Pokémon capturado. Cada lugar recebe os tipos que combinam com ele, como o Mar para os de Água.',
      'Cada missão dura 5 horas. Dá para enviar uma por vez e até duas por dia; o companheiro fica com você.',
      'Quando uma missão volta, a aba Missões ganha um aviso. Abra para ver a história do que aconteceu.',
    ],
  },
  {
    version: '0.13.0',
    date: '2026-12-15',
    items: [
      'Novo: encontros extras! Depois de revelar o Pokémon do dia, use moedas para conhecer mais um Pokémon no mesmo dia, na tela Hoje.',
      'O primeiro encontro extra do dia custa 10 moedas, e cada novo encontro no mesmo dia custa 10 a mais.',
      'O Pokémon do encontro extra entra na Pokédex, pode ser capturado e também pode trazer um item de evolução.',
      'No Histórico, os encontros extras aparecem logo abaixo do dia, com a etiqueta Extra.',
    ],
  },
  {
    version: '0.12.0',
    date: '2026-12-15',
    items: [
      'Cada item agora tem uma ficha: toque no nome dele na Loja, na Mochila ou na tela Evoluir para ver para que serve e quais evoluções usam o item.',
      'A Loja ganhou filtros: Pedras, Para segurar, Doces e maçãs, Relíquias e Úteis para você.',
      'Ficou um tempo sem abrir o app? Esta janela agora mostra as novidades de todas as versões que você perdeu.',
    ],
  },
  {
    version: '0.11.0',
    date: '2026-12-15',
    items: [
      'Novo: moedas! Cada Pokémon do dia revelado no próprio dia vale 1 moeda, e os dias que você já revelou também contam.',
      'A Mochila ganhou uma Loja: troque moedas por pedras (10 moedas) e outros itens de evolução (20 moedas).',
    ],
  },
  {
    version: '0.10.0',
    date: '2026-12-15',
    items: [
      'Novo: notificações! Ative em Ajustes e receba um aviso à meia-noite, quando o Pokémon do dia chegar.',
      'Às 8h, um lembrete se você ainda não tiver revelado o Pokémon do dia. Escolha em Ajustes quais avisos quer receber.',
      'No iPhone e no iPad, as notificações funcionam com o PokéDaily instalado na tela de início.',
    ],
  },
  {
    version: '0.9.0',
    date: '2026-12-14',
    items: [
      'Escolha um companheiro: ele ganha um dia de convivência a cada Pokémon do dia revelado no prazo.',
      'Seus Pokémon agora evoluem! Veja os requisitos na página de cada um e toque em Evoluir.',
      'Itens de evolução podem aparecer quando você captura o Pokémon do dia.',
      'Cada Pokémon capturado agora tem gênero, e algumas evoluções dependem dele.',
      'Nova Mochila no menu de baixo: veja seus itens e quem pode usá-los.',
      'Restaurar uma cópia ficou mais seguro: se algo não fizer sentido, o app mostra o que vai corrigir antes.',
      'A cada atualização, esta janela conta o que mudou no PokéDaily.',
    ],
  },
];
