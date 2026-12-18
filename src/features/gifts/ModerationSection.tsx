import { useId, useMemo, useState } from 'react';
import { GIFT_COINS_MAX, GIFT_ITEMS_MAX } from '@/domain/gifts';
import {
  CATALOG_ITEMS,
  ITEM_CATEGORIES,
  ITEM_CATEGORY_LABELS,
  itemCategory,
} from '@/domain/itemCatalog';
import type { GiftReward } from '@/domain/models';
import { parseDexNumber } from '@/domain/collection';
import { speciesIndex, speciesName } from '@/domain/speciesIndex';
import { Button, Card } from '@/components/ui/primitives';
import { formatDateKey, toDateKey } from '@/lib/date';
import { formatDexNumber } from '@/lib/format';
import { useTerms } from '@/features/pokemon/queries';
import { ConfirmBox } from '@/features/settings/ConfirmBox';
import { useSettingsStyles } from '@/features/settings/useSettingsStyles';
import {
  codeState,
  giftLink,
  type CreatedGift,
  type GiftCodeRow,
  type GiftDays,
} from './giftService';
import {
  giftErrorText,
  useCancelGiftCode,
  useCreateGiftCode,
  useDescribeReward,
  useGiftCodes,
  useIsModerator,
  useLeaveModeration,
} from './queries';
import { useGiftStyles } from './useGiftStyles';

type Kind = GiftReward['kind'];

const KINDS: { kind: Kind; label: string }[] = [
  { kind: 'coins', label: 'Moedas' },
  { kind: 'item', label: 'Item' },
  { kind: 'pokemon', label: 'Pokémon' },
  { kind: 'extra', label: 'Revelação extra' },
];

const DAYS: { value: string; days: GiftDays; label: string }[] = [
  { value: '7', days: 7, label: '7 dias' },
  { value: '30', days: 30, label: '30 dias' },
  { value: 'none', days: null, label: 'Sem validade' },
];

const MAX_NOTE = 80;

const shortDate = (iso: string) =>
  formatDateKey(toDateKey(new Date(iso)), { day: 'numeric', month: 'short', year: 'numeric' });

const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

/** A species from its number (#25, 025) or its name, ignoring case and accents. */
function findSpecies(query: string): number | null {
  const n = parseDexNumber(query);
  if (n !== null) return speciesIndex.some((s) => s.id === n) ? n : null;
  const q = plain(query);
  if (!q) return null;
  return speciesIndex.find((s) => plain(speciesName(s.id)) === q)?.id ?? null;
}

const clampInt = (text: string, max: number): number | null => {
  const n = Number(text);
  return Number.isInteger(n) && n >= 1 && n <= max ? n : null;
};

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function share(code: string) {
  void navigator
    .share({
      title: 'Presente no PokéDaily',
      text: 'Um presente para você no PokéDaily:',
      url: giftLink(code),
    })
    .catch(() => undefined);
}

const canShare = () => typeof navigator !== 'undefined' && typeof navigator.share === 'function';

/**
 * The moderator panel in Ajustes (Stage 11.7), only on a device enrolled with the
 * moderator code: make gift codes, share their links, see which were used and cancel
 * the ones nobody used yet.
 */
export function ModerationSection() {
  const styles = useSettingsStyles();
  const isModerator = useIsModerator().data === true;
  const leave = useLeaveModeration();
  const [leaving, setLeaving] = useState(false);

  if (!isModerator) return null;

  return (
    <Card className={styles.group} aria-labelledby="settings-moderation">
      <h2 id="settings-moderation" className={styles.legend}>
        Moderação
      </h2>
      <div className={styles.body}>
        <p>Este aparelho é moderador: ele cria códigos de presente para dar a quem você quiser.</p>
        <CreateCode />
        <hr className={styles.rule} />
        <CodeList />
        <hr className={styles.rule} />
        {leaving ? (
          <ConfirmBox
            title="Tirar a moderação deste aparelho?"
            confirmLabel="Sair da moderação"
            busy={leave.isPending}
            onCancel={() => setLeaving(false)}
            onConfirm={() => leave.mutate(undefined, { onSettled: () => setLeaving(false) })}
          >
            <p>
              Os códigos já criados continuam valendo. Para voltar, digite o código de moderador em
              Código de presente.
            </p>
          </ConfirmBox>
        ) : (
          <div className={styles.actions}>
            <Button variant="soft" onClick={() => setLeaving(true)}>
              Sair da moderação
            </Button>
          </div>
        )}
        {leave.isError && (
          <p className={styles.noticeError} role="alert">
            {giftErrorText(leave.error)}
          </p>
        )}
      </div>
    </Card>
  );
}

function CreateCode() {
  const styles = useSettingsStyles();
  const gift = useGiftStyles();
  const terms = useTerms().data;
  const create = useCreateGiftCode();
  const ids = {
    kind: useId(),
    amount: useId(),
    item: useId(),
    pokemon: useId(),
    days: useId(),
    note: useId(),
  };
  const [kind, setKind] = useState<Kind>('coins');
  const [amount, setAmount] = useState('10');
  const [item, setItem] = useState(CATALOG_ITEMS[0] ?? '');
  const [pokemon, setPokemon] = useState('');
  const [days, setDays] = useState('30');
  const [note, setNote] = useState('');
  const [created, setCreated] = useState<CreatedGift | null>(null);
  const [copied, setCopied] = useState(false);

  const itemGroups = useMemo(
    () =>
      ITEM_CATEGORIES.map((c) => ({
        label: ITEM_CATEGORY_LABELS[c],
        items: CATALOG_ITEMS.filter((i) => itemCategory(i) === c),
      })),
    [],
  );

  const pokemonId = kind === 'pokemon' ? findSpecies(pokemon) : null;
  const reward: GiftReward | null = (() => {
    switch (kind) {
      case 'coins': {
        const n = clampInt(amount, GIFT_COINS_MAX);
        return n === null ? null : { kind, amount: n };
      }
      case 'item': {
        const n = clampInt(amount, GIFT_ITEMS_MAX);
        return n === null || !item ? null : { kind, item, amount: n };
      }
      case 'pokemon':
        return pokemonId === null ? null : { kind, pokemonId };
      case 'extra':
        return { kind };
    }
  })();

  return (
    <form
      className={styles.body}
      onSubmit={(e) => {
        e.preventDefault();
        if (!reward) return;
        setCopied(false);
        create.mutate(
          { reward, days: DAYS.find((d) => d.value === days)?.days ?? 30, note },
          { onSuccess: setCreated },
        );
      }}
    >
      <h3 className={styles.subhead}>Criar código</h3>
      <div className={gift.fields}>
        <div className={gift.field}>
          <label htmlFor={ids.kind} className={gift.label}>
            Presente
          </label>
          <select
            id={ids.kind}
            className={gift.select}
            value={kind}
            onChange={(e) => {
              const next = e.target.value as Kind;
              setKind(next);
              setAmount(next === 'coins' ? '10' : '1');
            }}
          >
            {KINDS.map((k) => (
              <option key={k.kind} value={k.kind}>
                {k.label}
              </option>
            ))}
          </select>
        </div>

        {kind === 'item' && (
          <div className={gift.field}>
            <label htmlFor={ids.item} className={gift.label}>
              Item
            </label>
            <select
              id={ids.item}
              className={gift.select}
              value={item}
              onChange={(e) => setItem(e.target.value)}
            >
              {itemGroups.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.items.map((i) => (
                    <option key={i} value={i}>
                      {terms ? terms.item(i).text : i}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        )}

        {(kind === 'coins' || kind === 'item') && (
          <div className={gift.field}>
            <label htmlFor={ids.amount} className={gift.label}>
              Quantidade (1 a {kind === 'coins' ? GIFT_COINS_MAX : GIFT_ITEMS_MAX})
            </label>
            <input
              id={ids.amount}
              className={gift.textarea}
              type="number"
              inputMode="numeric"
              min={1}
              max={kind === 'coins' ? GIFT_COINS_MAX : GIFT_ITEMS_MAX}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
        )}

        {kind === 'pokemon' && (
          <div className={gift.field}>
            <label htmlFor={ids.pokemon} className={gift.label}>
              Pokémon (nome ou nº)
            </label>
            <input
              id={ids.pokemon}
              className={gift.textarea}
              value={pokemon}
              onChange={(e) => setPokemon(e.target.value)}
              placeholder="Pikachu ou 25"
              autoComplete="off"
              spellCheck={false}
              aria-describedby={`${ids.pokemon}-found`}
            />
            <span id={`${ids.pokemon}-found`} className={gift.hint}>
              {pokemonId !== null
                ? `${formatDexNumber(pokemonId)} ${speciesName(pokemonId)}`
                : pokemon.trim()
                  ? 'Nenhum Pokémon com esse nome ou número.'
                  : ''}
            </span>
          </div>
        )}

        <div className={gift.field}>
          <label htmlFor={ids.days} className={gift.label}>
            Validade
          </label>
          <select
            id={ids.days}
            className={gift.select}
            value={days}
            onChange={(e) => setDays(e.target.value)}
          >
            {DAYS.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className={gift.field}>
        <label htmlFor={ids.note} className={gift.label}>
          Anotação para você (opcional)
        </label>
        <input
          id={ids.note}
          className={gift.textarea}
          value={note}
          maxLength={MAX_NOTE}
          onChange={(e) => setNote(e.target.value.replace(/[<>]/g, ''))}
          placeholder="Ex.: para a Misty"
          autoComplete="off"
        />
      </div>

      <div className={styles.actions}>
        <Button type="submit" disabled={!reward || create.isPending}>
          Criar código
        </Button>
      </div>

      <div role="status" aria-live="polite" className={styles.noticeSlot}>
        {create.isError && <p className={styles.noticeError}>{giftErrorText(create.error)}</p>}
        {created && !create.isPending && (
          <div className={styles.notice}>
            <p>
              Código criado: <strong className={gift.code}>{created.code}</strong>
              {created.expiresAt
                ? ` (vale até ${shortDate(created.expiresAt)})`
                : ' (sem validade)'}
              .
            </p>
            <div className={styles.actions}>
              <Button
                variant="soft"
                onClick={() => void copy(giftLink(created.code)).then(setCopied)}
              >
                {copied ? 'Link copiado' : 'Copiar link'}
              </Button>
              {canShare() && (
                <Button variant="soft" onClick={() => share(created.code)}>
                  Compartilhar
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </form>
  );
}

function stateText(row: GiftCodeRow, now: Date): string {
  switch (codeState(row, now)) {
    case 'used':
      return `Usado em ${shortDate(row.redeemedAt!)}`;
    case 'cancelled':
      return `Cancelado em ${shortDate(row.cancelledAt!)}`;
    case 'expired':
      return `Vencido em ${shortDate(row.expiresAt!)}`;
    case 'open':
      return row.expiresAt
        ? `Disponível até ${shortDate(row.expiresAt)}`
        : 'Disponível, sem validade';
  }
}

function CodeList() {
  const styles = useSettingsStyles();
  const gift = useGiftStyles();
  const codes = useGiftCodes(true);
  const describe = useDescribeReward();
  const cancel = useCancelGiftCode();
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const now = new Date();

  return (
    <section className={styles.body} aria-label="Códigos criados">
      <h3 className={styles.subhead}>Códigos criados</h3>
      {codes.isError && (
        <div className={styles.noticeError} role="alert">
          <p>{giftErrorText(codes.error)}</p>
          <Button variant="soft" onClick={() => void codes.refetch()}>
            Tentar de novo
          </Button>
        </div>
      )}
      {codes.isPending && <p className={styles.meta}>Carregando…</p>}
      {codes.data?.length === 0 && <p className={styles.meta}>Nenhum código criado ainda.</p>}
      {codes.data && codes.data.length > 0 && describe && (
        <ul className={gift.list}>
          {codes.data.map((row) => {
            const open = codeState(row, now) === 'open';
            return (
              <li key={row.code} className={gift.item}>
                <div className={gift.itemHead}>
                  <span className={gift.code}>{row.code}</span>
                  <span className={`${gift.state} ${open ? gift.open : ''}`}>
                    {stateText(row, now)}
                  </span>
                </div>
                <span>
                  {describe(row.reward)}
                  {row.note ? ` · ${row.note}` : ''}
                </span>
                <span className={gift.hint}>Criado em {shortDate(row.createdAt)}</span>
                {open &&
                  (cancelling === row.code ? (
                    <ConfirmBox
                      title={`Cancelar o código ${row.code}?`}
                      confirmLabel="Cancelar código"
                      busy={cancel.isPending}
                      onCancel={() => setCancelling(null)}
                      onConfirm={() =>
                        cancel.mutate(row.code, { onSettled: () => setCancelling(null) })
                      }
                    >
                      <p>Quem tentar usar este código vai ver que ele foi cancelado.</p>
                    </ConfirmBox>
                  ) : (
                    <div className={styles.actions}>
                      <Button
                        variant="soft"
                        onClick={() =>
                          void copy(giftLink(row.code)).then((ok) =>
                            setCopied(ok ? row.code : null),
                          )
                        }
                      >
                        {copied === row.code ? 'Link copiado' : 'Copiar link'}
                      </Button>
                      {canShare() && (
                        <Button variant="soft" onClick={() => share(row.code)}>
                          Compartilhar
                        </Button>
                      )}
                      <Button variant="soft" onClick={() => setCancelling(row.code)}>
                        Cancelar
                      </Button>
                    </div>
                  ))}
              </li>
            );
          })}
        </ul>
      )}
      {cancel.isError && (
        <p className={styles.noticeError} role="alert">
          {giftErrorText(cancel.error)}
        </p>
      )}
      {cancel.data === false && (
        <p className={styles.noticeError} role="alert">
          Este código já tinha sido usado ou cancelado.
        </p>
      )}
    </section>
  );
}
