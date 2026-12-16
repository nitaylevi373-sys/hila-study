import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { registerSW } from 'virtual:pwa-register';
import './styles/tokens.css';
import './styles/base.css';
import './styles/ui.css';
import './styles/summary.css';
import './styles/diagrams.css';
import './styles/shell.css';
import { App } from './App';
import { loadContent } from './content';
import { startSyncLoop } from './lib/sync';

loadContent();
startSyncLoop();
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
