import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { initApiClient } from './api/client';
import { App } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { applyDesignTokens } from './styles/apply-tokens';
import './styles/index.css';

applyDesignTokens();

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Root element #root not found');
}

void initApiClient().finally(() => {
  createRoot(rootEl).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );
});
