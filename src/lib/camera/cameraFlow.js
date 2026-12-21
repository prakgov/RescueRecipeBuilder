// Decide what "Snap a meal" and "Scan a barcode" do, from the saved camera
// choice, the browser's permission state and what the device supports.
// The browser's own permission always has the final say.

/**
 * @param {{ preference: 'ask'|'allowed'|'never', browserPermission?: 'granted'|'denied'|'prompt'|'unknown', hasCamera: boolean }} state
 * @returns {'explain-then-ask'|'start-camera'|'upload-photo'}
 */
export function decideCameraStart({ preference, browserPermission = 'unknown', hasCamera }) {
  if (preference === 'never' || !hasCamera || browserPermission === 'denied') return 'upload-photo';
  if (preference === 'allowed') return 'start-camera';
  return 'explain-then-ask';
}

/** Barcode input: live scan when the camera and BarcodeDetector are usable, else typing. */
export function decideBarcodeInput(state) {
  if (!state.barcodeDetector) return 'type-barcode';
  const start = decideCameraStart(state);
  return start === 'upload-photo' ? 'type-barcode' : start;
}

/** What this browser can do; safe to call during server-side or test runs. */
export function detectCameraSupport(g = globalThis) {
  return {
    hasCamera: Boolean(g.navigator?.mediaDevices?.getUserMedia),
    barcodeDetector: typeof g.BarcodeDetector === 'function',
  };
}

/** The browser's camera permission, or 'unknown' where the Permissions API can't tell. */
export async function queryCameraPermission(g = globalThis) {
  try {
    const status = await g.navigator.permissions.query({ name: 'camera' });
    return status.state;
  } catch {
    return 'unknown';
  }
}
