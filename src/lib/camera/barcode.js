// GTIN barcodes (EAN-8, UPC-A, EAN-13, GTIN-14) and their check digit.

export function isValidBarcode(code) {
  const digits = String(code ?? '').replace(/\s/g, '');
  if (!/^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(digits)) return false;
  const body = digits.slice(0, -1);
  let sum = 0;
  // From the right, weights alternate 3, 1, 3, ...
  for (let i = 0; i < body.length; i++) {
    const d = Number(body[body.length - 1 - i]);
    sum += i % 2 === 0 ? d * 3 : d;
  }
  return (10 - (sum % 10)) % 10 === Number(digits.at(-1));
}

/** Read barcodes from a video frame or image with the browser's BarcodeDetector. */
export async function detectBarcodes(source, g = globalThis) {
  if (typeof g.BarcodeDetector !== 'function') return [];
  const detector = new g.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
  const found = await detector.detect(source);
  return found.map((b) => b.rawValue).filter(isValidBarcode);
}
