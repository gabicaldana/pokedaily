import { Card } from '@/components/ui/primitives';
import { useSettingsStyles } from './useSettingsStyles';

export function AboutSection() {
  const styles = useSettingsStyles();
  return (
    <Card className={styles.group} aria-labelledby="settings-about">
      <h2 id="settings-about" className={styles.legend}>
        Sobre
      </h2>
      <div className={styles.body}>
        <p>
          <strong>PokéDaily</strong> <span className={styles.meta}>versão {__APP_VERSION__}</span>
        </p>
        <p>
          Projeto de fã, sem fins comerciais. Dados da{' '}
          <a href="https://pokeapi.co/" target="_blank" rel="noreferrer">
            PokéAPI
          </a>
          ; textos em português do Pokémon GO e traduções do próprio PokéDaily, sempre marcadas.
        </p>
        <p className={styles.meta}>
          Pokémon e seus nomes, textos e imagens são © Nintendo, Creatures, GAME FREAK, The Pokémon
          Company e Niantic.
        </p>
        <p>
          <a href="https://github.com/gabicaldana/pokedaily" target="_blank" rel="noreferrer">
            Código no GitHub
          </a>
        </p>
      </div>
    </Card>
  );
}
