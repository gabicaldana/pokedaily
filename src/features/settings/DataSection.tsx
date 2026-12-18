import { useRef, useState, type ChangeEvent } from 'react';
import { Button, ButtonLink, Card } from '@/components/ui/primitives';
import {
  BackupError,
  backupFileName,
  createBackup,
  parseBackup,
  type BackupFile,
} from '@/domain/backup';
import { describeFix, reviewBackup, type BackupFix } from '@/domain/backupReview';
import { discoveredEntries } from '@/domain/collection';
import { speciesName } from '@/domain/speciesIndex';
import {
  useCollection,
  useDiscovered,
  useEvolutions,
  useHistory,
  useGifts,
  useMissions,
  usePurchases,
} from '@/features/collection/queries';
import { useCompanionState } from '@/features/companion/queries';
import { useTodayKey } from '@/features/daily/useDailyPokemon';
import { useTerms } from '@/features/pokemon/queries';
import { formatDateKey, toDateKey } from '@/lib/date';
import { saveFile } from '@/lib/file';
import { useSkin } from '@/theme/useSkin';
import { ConfirmBox } from './ConfirmBox';
import { useClearUserData, useRestoreBackup, useUserId } from './useUserData';
import { useSettingsStyles } from './useSettingsStyles';

/** A restore waiting for confirmation: the copy as reviewed, and what the review fixed. */
type Pending =
  { kind: 'restore'; backup: BackupFile; fixes: BackupFix[] } | { kind: 'clear' } | null;
type Notice = { tone: 'ok' | 'error'; text: string; toToday?: boolean } | null;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "3 dias no histórico e 2 Pokémon descobertos", leaving out zero counts. */
function describe(history: number, discovered: number) {
  const parts = [
    history > 0 && `${plural(history, 'dia', 'dias')} no histórico`,
    discovered > 0 && plural(discovered, 'Pokémon descoberto', 'Pokémon descobertos'),
  ].filter(Boolean);
  return parts.length ? parts.join(' e ') : 'nenhum dia no histórico';
}

/** Discovered count of a backup, counted like the Pokédex does. */
function backupDiscovered(backup: BackupFile) {
  return discoveredEntries(backup.history, backup.collection, backup.evolutions).length;
}

export function DataSection() {
  const styles = useSettingsStyles();
  const { skin } = useSkin();
  const todayKey = useTodayKey();
  const history = useHistory();
  const collection = useCollection();
  const companion = useCompanionState();
  const evolutions = useEvolutions();
  const purchases = usePurchases();
  const missions = useMissions();
  const gifts = useGifts();
  const discovered = useDiscovered();
  const userId = useUserId();
  const terms = useTerms();
  const restore = useRestoreBackup();
  const clear = useClearUserData();
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [notice, setNotice] = useState<Notice>(null);

  const ready =
    history.data &&
    collection.data &&
    companion.data &&
    evolutions.data &&
    purchases.data &&
    missions.data &&
    gifts.data &&
    userId.data;
  const days = history.data?.length ?? 0;
  const found = discovered.data?.length ?? 0;
  const captured = discovered.data?.filter((e) => e.captured).length ?? 0;

  // Built synchronously from cached data: the share sheet only opens inside the tap.
  const handleSave = async () => {
    if (
      !history.data ||
      !collection.data ||
      !companion.data ||
      !evolutions.data ||
      !purchases.data ||
      !missions.data ||
      !gifts.data ||
      !userId.data
    )
      return;
    const backup = createBackup(
      {
        userId: userId.data,
        history: history.data,
        collection: collection.data,
        companion: companion.data,
        evolutions: evolutions.data,
        purchases: purchases.data,
        missions: missions.data,
        gifts: gifts.data,
      },
      skin,
    );
    const file = new File([JSON.stringify(backup, null, 2)], backupFileName(todayKey), {
      type: 'application/json',
    });
    setNotice(null);
    const result = await saveFile(file);
    if (result === 'downloaded') {
      setNotice({ tone: 'ok', text: `Cópia baixada: ${file.name}.` });
    } else if (result === 'shared') {
      setNotice({ tone: 'ok', text: 'Cópia enviada. Guarde o arquivo em um lugar seguro.' });
    }
  };

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ''; // picking the same file again must fire onChange
    if (!file) return;
    setNotice(null);
    try {
      const parsed = parseBackup(await file.text());
      const { data, fixes } = reviewBackup(parsed, todayKey);
      setPending({ kind: 'restore', backup: { ...parsed, ...data }, fixes });
    } catch (error) {
      setNotice({
        tone: 'error',
        text: error instanceof BackupError ? error.message : 'Não foi possível ler este arquivo.',
      });
    }
  };

  const fixNames = {
    pokemon: speciesName,
    item: (slug: string) => terms.data?.item(slug).text ?? slug,
  };

  const confirmRestore = (backup: BackupFile, fixes: number) =>
    restore.mutate(backup, {
      onSuccess: () => {
        setPending(null);
        const corrected = fixes > 0 ? `, com ${plural(fixes, 'correção', 'correções')}` : '';
        setNotice({
          tone: 'ok',
          text: `Cópia restaurada${corrected}: ${describe(backup.history.length, backupDiscovered(backup))}.`,
          toToday: true,
        });
      },
      onError: () => {
        setPending(null);
        setNotice({ tone: 'error', text: 'Não foi possível restaurar. Nada foi alterado.' });
      },
    });

  const confirmClear = () =>
    clear.mutate(undefined, {
      onSuccess: () => {
        setPending(null);
        setNotice({
          tone: 'ok',
          text: 'Tudo apagado. Um Pokémon novo espera por você em Hoje.',
          toToday: true,
        });
      },
      onError: () => {
        setPending(null);
        setNotice({ tone: 'error', text: 'Não foi possível apagar os dados. Tente de novo.' });
      },
    });

  return (
    <Card className={styles.group} aria-labelledby="settings-data">
      <h2 id="settings-data" className={styles.legend}>
        Seus dados
      </h2>
      <div className={styles.body}>
        <p>
          Seu histórico e sua Pokédex ficam guardados só neste aparelho. Salve uma cópia para não
          perder nada ou para continuar em outro celular.
        </p>

        <dl className={styles.stats}>
          <div>
            <dt>Dias</dt>
            <dd>{ready ? days : '–'}</dd>
          </div>
          <div>
            <dt>Descobertos</dt>
            <dd>{discovered.data ? found : '–'}</dd>
          </div>
          <div>
            <dt>Capturados</dt>
            <dd>{discovered.data ? captured : '–'}</dd>
          </div>
        </dl>

        {pending?.kind === 'restore' ? (
          <ConfirmBox
            title="Restaurar esta cópia?"
            confirmLabel={pending.fixes.length ? 'Restaurar com as correções' : 'Restaurar'}
            busy={restore.isPending}
            onConfirm={() => confirmRestore(pending.backup, pending.fixes.length)}
            onCancel={() => setPending(null)}
          >
            <p>
              Cópia de {formatDateKey(toDateKey(new Date(pending.backup.exportedAt)))}, com{' '}
              {describe(pending.backup.history.length, backupDiscovered(pending.backup))}.
            </p>
            {pending.fixes.length > 0 && (
              <>
                <p>
                  {pending.fixes.length === 1
                    ? 'Esta cópia tem 1 ponto incoerente. Ao restaurar, o app vai corrigi-lo assim:'
                    : `Esta cópia tem ${pending.fixes.length} pontos incoerentes. Ao restaurar, o app vai corrigi-los assim:`}
                </p>
                <ul className={styles.fixList}>
                  {pending.fixes.map((fix, i) => (
                    <li key={i}>{describeFix(fix, fixNames)}</li>
                  ))}
                </ul>
              </>
            )}
            <p>Os dados atuais deste aparelho serão substituídos por ela.</p>
          </ConfirmBox>
        ) : (
          <div className={styles.actions}>
            <Button onClick={() => void handleSave()} disabled={!ready}>
              Salvar cópia
            </Button>
            <Button variant="soft" onClick={() => fileInput.current?.click()}>
              Restaurar cópia
            </Button>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              className="visually-hidden"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(e) => void handleFile(e)}
            />
          </div>
        )}

        <hr className={styles.rule} />

        <h3 className={styles.subhead}>Começar do zero</h3>
        <p>
          Apaga o histórico, a Pokédex, as capturas e os favoritos. O sorteio recomeça, e o Pokémon
          de hoje também muda.
        </p>
        {pending?.kind === 'clear' ? (
          <ConfirmBox
            title="Apagar todos os dados?"
            confirmLabel="Sim, apagar"
            busy={clear.isPending}
            onConfirm={confirmClear}
            onCancel={() => setPending(null)}
          >
            <p>
              {days > 0 ? `Você vai perder ${describe(days, found)}. ` : ''}
              Isso não pode ser desfeito.
            </p>
          </ConfirmBox>
        ) : (
          <div className={styles.actions}>
            <Button
              variant="danger"
              onClick={() => {
                setNotice(null);
                setPending({ kind: 'clear' });
              }}
            >
              Apagar tudo
            </Button>
          </div>
        )}

        <div role="status" aria-live="polite" className={styles.noticeSlot}>
          {notice && (
            <div className={notice.tone === 'error' ? styles.noticeError : styles.notice}>
              <p>{notice.text}</p>
              {notice.toToday && (
                <ButtonLink to="/" variant="soft">
                  Ir para Hoje
                </ButtonLink>
              )}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
