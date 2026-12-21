import { useId, useState } from 'react';
import { readCode } from '@/domain/gifts';
import { Button, Card } from '@/components/ui/primitives';
import { useSettingsStyles } from '@/features/settings/useSettingsStyles';
import { GiftOffer } from './GiftOffer';
import { giftErrorText, useEnrollModerator, useIsModerator } from './queries';
import { useGiftStyles } from './useGiftStyles';

/**
 * "Código de presente" in Ajustes (Stage 11.7): type or paste a code (or its link) to see
 * what it gives and redeem it. The moderator code, typed here too, turns this device
 * into a moderator: an app added to the iPhone Home Screen has no address bar for links.
 */
export function GiftCodeSection() {
  const styles = useSettingsStyles();
  const gift = useGiftStyles();
  const inputId = useId();
  const [text, setText] = useState('');
  const [code, setCode] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const enroll = useEnrollModerator();
  const isModerator = useIsModerator().data;

  const submit = () => {
    enroll.reset();
    const read = readCode(text);
    setInvalid(read.kind === 'invalid');
    // An invalid code also closes the gift shown before, so the error isn't read as its.
    if (read.kind === 'invalid') setCode(null);
    if (read.kind === 'gift') setCode(read.code);
    if (read.kind === 'moderator') {
      setCode(null);
      enroll.mutate(read.code, { onSuccess: () => setText('') });
    }
  };

  return (
    <Card className={styles.group} aria-labelledby="settings-gift">
      <h2 id="settings-gift" className={styles.legend}>
        Código de presente
      </h2>
      <div className={styles.body}>
        <p>Ganhou um código? Digite aqui para ver o presente e resgatar.</p>
        <form
          className={gift.form}
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <label htmlFor={inputId} className={gift.label}>
            Código
          </label>
          <div className={gift.row}>
            <input
              id={inputId}
              className={gift.input}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setInvalid(false);
              }}
              placeholder="PRES-XXXX-XXXX"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              enterKeyHint="go"
              maxLength={120}
            />
            <Button type="submit" disabled={enroll.isPending || text.trim() === ''}>
              Ver presente
            </Button>
          </div>
        </form>
        <div role="status" aria-live="polite" className={styles.noticeSlot}>
          {invalid && (
            <p className={styles.noticeError}>
              Código inválido. Ele tem 8 letras e números depois de PRES, como PRES-AB23-CD45.
            </p>
          )}
          {enroll.isError && <p className={styles.noticeError}>{giftErrorText(enroll.error)}</p>}
          {enroll.isSuccess && isModerator && (
            <p className={styles.notice}>
              Pronto! Este aparelho agora é moderador. O painel de moderação aparece abaixo.
            </p>
          )}
        </div>
        {code && (
          <GiftOffer
            key={code}
            code={code}
            onClose={() => {
              setCode(null);
              setText('');
            }}
          />
        )}
      </div>
    </Card>
  );
}
