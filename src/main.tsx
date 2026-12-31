import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';

// Clear boot recovery watchdog once JS bundle loads successfully
const win = window as unknown as { __clearBootTimer?: () => void };
win.__clearBootTimer?.();

// Auto-recover if a newly deployed version replaced hashed JS chunks while the tab was open
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  try {
    const key = 'pad_chunk_reload_once';
    if (!sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, '1');
      window.location.reload();
    }
  } catch {
    window.location.reload();
  }
});

// Register Service Worker safely in production builds only
if (import.meta.env.PROD) {
  try {
    registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (registration) {
          registration.update().catch(() => undefined);
        }
      },
      onRegisterError(err) {
        console.warn('SW register warning:', err);
      },
    });
  } catch (err) {
    console.warn('SW init warning:', err);
  }
} else if ('serviceWorker' in navigator) {
  // Ensure stale dev service workers never block preview reloads
  navigator.serviceWorker
    .getRegistrations()
    .then((regs) => regs.forEach((r) => void r.unregister()))
    .catch(() => undefined);
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}
