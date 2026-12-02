import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/500.css';
import '@fontsource/pixelify-sans/700.css';
import '@fontsource/press-start-2p/400.css';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import './styles/global.css';
import { App } from './app/App';
import { applySkin, readStoredSkin } from './theme/skins';
import { listenForInstallPrompt } from './features/pwa/installPrompt';

// Apply the saved skin before the first paint to avoid a flash of the other theme.
applySkin(readStoredSkin());
// The install prompt can fire before React mounts.
listenForInstallPrompt();

const root = document.getElementById('root');
if (!root) throw new Error('Root element #root not found');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
