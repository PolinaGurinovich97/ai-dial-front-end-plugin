import '@fontsource-variable/inter/wght.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import { App } from './app/App';
import { registerChunkLoadRecovery } from './app/chunk-load-recovery';
import { RootErrorBoundary } from './app/RootErrorBoundary';
import { HostRequireAuth } from './auth/HostRequireAuth';
import { UserProvider } from './auth/UserProvider';
import { HostProvider } from './host/HostProvider';
import { i18n, initializeI18n } from './i18n/config';

import './styles/index.css';

registerChunkLoadRecovery();

const mount = async (): Promise<void> => {
  await initializeI18n();

  const container = document.getElementById('root');
  if (!container) throw new Error('Application root element is missing.');

  createRoot(container).render(
    <StrictMode>
      <I18nextProvider i18n={i18n}>
        <RootErrorBoundary>
          <HostProvider>
            <UserProvider>
              <HostRequireAuth>
                <App />
              </HostRequireAuth>
            </UserProvider>
          </HostProvider>
        </RootErrorBoundary>
      </I18nextProvider>
    </StrictMode>,
  );
};

void mount();
