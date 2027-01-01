import { Alert, Button } from 'react-bootstrap';
import { useRegisterSW } from 'virtual:pwa-register/react';

/**
 * Registers the service worker and offers a reload when a new version is ready.
 * It asks first because reloading would lose a half-filled form.
 */
export default function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError: (error) =>
      console.error('Service worker registration failed; the app will not open offline.', error),
  });

  if (!needRefresh) return null;
  return (
    <Alert variant="success" role="status" className="position-fixed bottom-0 end-0 m-3 shadow z-3">
      <p className="mb-2">A new version of FridgeSaver is ready.</p>
      <Button size="sm" variant="success" className="me-2" onClick={() => updateServiceWorker(true)}>
        Reload
      </Button>
      <Button size="sm" variant="outline-secondary" onClick={() => setNeedRefresh(false)}>
        Later
      </Button>
    </Alert>
  );
}
