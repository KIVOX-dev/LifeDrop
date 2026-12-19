import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'sonner';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { startI18n } from './lib/i18n';
import { AuthProvider } from './store/auth';
import './index.css';

// After the site is updated, a page that was already open asks for script files that no longer exist.
// Reload once to pick up the new version (the flag stops it looping if something else is wrong).
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  if (!sessionStorage.getItem('dhaanam-reloaded')) {
    sessionStorage.setItem('dhaanam-reloaded', '1');
    window.location.reload();
  }
});
window.setTimeout(() => sessionStorage.removeItem('dhaanam-reloaded'), 15_000);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <App />
          <Toaster position="top-center" richColors closeButton />
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
);

startI18n();
