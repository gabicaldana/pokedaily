import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button, ButtonLink, Card } from '@/components/ui/primitives';
import { readCode } from '@/domain/gifts';
import { GiftOffer } from '@/features/gifts/GiftOffer';
import { useGiftStyles } from '@/features/gifts/useGiftStyles';
import { isIos, isStandalone } from '@/features/pwa/installPrompt';

/**
 * /presente/:code: the link a moderator shares opens the gift, asking before redeeming.
 * On iPhone a link opens in Safari, whose data is apart from the app on the Home Screen:
 * the page says so first, with the code to copy and type in the app.
 */
export function GiftPage() {
  const styles = useGiftStyles();
  const read = readCode(`presente/${useParams().code ?? ''}`);
  const [copied, setCopied] = useState(false);
  const inSafari = isIos() && !isStandalone();

  return (
    <>
      <PageHeader title="Presente" />
      <Card className={styles.page}>
        {read.kind !== 'gift' ? (
          <p role="alert">
            Este link não tem um código de presente válido. Confira o link ou digite o código em
            Ajustes.
          </p>
        ) : (
          <>
            {inSafari && (
              <div className={styles.offer}>
                <p className={styles.offerTitle}>Tem o app na Tela de Início?</p>
                <p>
                  No iPhone, o link abre no Safari, que guarda os dados separados do app. Para
                  receber o presente no app, copie o código, abra o PokéDaily pela Tela de Início e
                  digite em Ajustes, no campo Código de presente.
                </p>
                <p className={styles.code}>{read.code}</p>
                <div className={styles.row}>
                  <Button
                    variant="soft"
                    onClick={() =>
                      void navigator.clipboard.writeText(read.code).then(
                        () => setCopied(true),
                        () => setCopied(false),
                      )
                    }
                  >
                    {copied ? 'Código copiado' : 'Copiar código'}
                  </Button>
                </div>
              </div>
            )}
            <GiftOffer code={read.code} />
          </>
        )}
        <ButtonLink to="/" variant="soft">
          Voltar para hoje
        </ButtonLink>
      </Card>
    </>
  );
}
