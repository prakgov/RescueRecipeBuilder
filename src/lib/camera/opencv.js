// OpenCV.js photo analysis for the portion estimate.
//
// OpenCV.js is about 10 MB, so it is loaded at runtime, only when the user
// first asks for a photo estimate, and never bundled. The analysis finds the
// plate (an ellipse) and the food on it; portion.js turns that into grams.

export const OPENCV_URL = 'https://cdn.jsdelivr.net/npm/@techstark/opencv-js@4.10.0-release.1/dist/opencv.js';

let loading = null;

/**
 * Load OpenCV.js once and resolve with `{ cv }`, the ready module.
 * The Emscripten module is "thenable" and resolves to itself, so awaiting it,
 * or resolving a promise with it, loops forever and freezes the page. So this
 * waits until its classes (cv.Mat) exist and wraps it in a plain object.
 */
export function loadOpenCv({ url = OPENCV_URL, g = globalThis, timeoutMs = 60_000 } = {}) {
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const fail = (why) => {
      loading = null;
      reject(new Error(why));
    };
    const waitReady = () => {
      const started = Date.now();
      const tick = () => {
        if (g.cv?.Mat) return resolve({ cv: g.cv });
        if (Date.now() - started > timeoutMs) return fail('opencv-timeout');
        setTimeout(tick, 50);
      };
      tick();
    };
    if (g.cv) return waitReady();
    const script = g.document.createElement('script');
    script.src = url;
    script.async = true;
    script.onload = waitReady;
    script.onerror = () => fail('opencv-load-failed');
    g.document.head.appendChild(script);
  });
  return loading;
}

const MAX_SIDE = 640;
/** Lab distance (8-bit scale) above which a pixel is not bare plate. */
export const COLOUR_THRESHOLD = 30;

/**
 * Find the plate and the food on it.
 * @param cv     the OpenCV.js module
 * @param canvas a canvas holding the photo
 * @returns {{ plate: { majorPx, minorPx, center: {x,y}, widthPx, heightPx, angle } | null, foodAreaPx: number, scale: number }}
 *          sizes are in the original photo's pixels
 */
export function analyzePlatePhoto(cv, canvas) {
  const mats = [];
  const keep = (m) => (mats.push(m), m);
  try {
    const full = keep(cv.imread(canvas));
    const scale = Math.min(1, MAX_SIDE / Math.max(full.cols, full.rows));
    const src = keep(new cv.Mat());
    cv.resize(full, src, new cv.Size(Math.round(full.cols * scale), Math.round(full.rows * scale)));
    const rgb = keep(new cv.Mat());
    cv.cvtColor(src, rgb, cv.COLOR_RGBA2RGB);

    // 1. Plate: the largest ellipse-like outline in the edge map.
    const gray = keep(new cv.Mat());
    cv.cvtColor(rgb, gray, cv.COLOR_RGB2GRAY);
    cv.GaussianBlur(gray, gray, new cv.Size(5, 5), 0);
    const edges = keep(new cv.Mat());
    cv.Canny(gray, edges, 40, 120);
    const kernel = keep(cv.Mat.ones(3, 3, cv.CV_8U));
    cv.dilate(edges, edges, kernel);
    const contours = keep(new cv.MatVector());
    const hierarchy = keep(new cv.Mat());
    cv.findContours(edges, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_NONE);

    const imageArea = rgb.cols * rgb.rows;
    let best = null;
    for (let i = 0; i < contours.size(); i++) {
      const c = contours.get(i);
      if (c.rows >= 20) {
        const e = cv.fitEllipse(c);
        const major = Math.max(e.size.width, e.size.height);
        const minor = Math.min(e.size.width, e.size.height);
        const area = (Math.PI * major * minor) / 4;
        const inside =
          e.center.x - major / 2 > -0.05 * rgb.cols && e.center.x + major / 2 < 1.05 * rgb.cols &&
          e.center.y - minor / 2 > -0.05 * rgb.rows && e.center.y + minor / 2 < 1.05 * rgb.rows;
        if (minor / major > 0.35 && area > 0.1 * imageArea && inside && (!best || area > best.area)) {
          best = { e, major, minor, area };
        }
      }
      c.delete();
    }
    if (!best) return { plate: null, foodAreaPx: 0, scale };

    // 2. Food: pixels on the plate whose colour differs clearly from the
    //    plate's own colour, measured on the rim (outer 15 %, usually clear
    //    of food). Colour distance is in Lab, which tracks how different
    //    colours look. Opening and closing remove specks and fill small gaps.
    //    (GrabCut was tried first, but with bare plate filling most of the
    //    seed region it learned the plate's colour as food.)
    const { e } = best;
    const center = new cv.Point(Math.round(e.center.x), Math.round(e.center.y));
    const axes = (f) => new cv.Size(Math.round((e.size.width / 2) * f), Math.round((e.size.height / 2) * f));
    const zeros = () => keep(cv.Mat.zeros(rgb.rows, rgb.cols, cv.CV_8UC1));
    const white = new cv.Scalar(255);

    const inner = zeros();
    cv.ellipse(inner, center, axes(0.85), e.angle, 0, 360, white, -1);
    const rim = zeros();
    cv.ellipse(rim, center, axes(0.97), e.angle, 0, 360, white, -1);
    cv.subtract(rim, inner, rim);

    const lab = keep(new cv.Mat());
    cv.cvtColor(rgb, lab, cv.COLOR_RGB2Lab);
    const plateColour = cv.mean(lab, rim);

    const foodMask = zeros();
    const px = lab.data;
    const inMask = inner.data;
    const out = foodMask.data;
    for (let i = 0, j = 0; i < inMask.length; i++, j += 3) {
      if (inMask[i]) {
        const dl = px[j] - plateColour[0];
        const da = px[j + 1] - plateColour[1];
        const db = px[j + 2] - plateColour[2];
        if (dl * dl + da * da + db * db > COLOUR_THRESHOLD ** 2) out[i] = 255;
      }
    }
    const k5 = keep(cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(5, 5)));
    cv.morphologyEx(foodMask, foodMask, cv.MORPH_OPEN, k5);
    cv.morphologyEx(foodMask, foodMask, cv.MORPH_CLOSE, k5);
    const food = cv.countNonZero(foodMask);

    return {
      plate: {
        majorPx: best.major / scale,
        minorPx: best.minor / scale,
        center: { x: e.center.x / scale, y: e.center.y / scale },
        // OpenCV's rotated box: width is the axis at `angle` degrees from x (for drawing)
        widthPx: e.size.width / scale,
        heightPx: e.size.height / scale,
        angle: e.angle,
      },
      foodAreaPx: food / (scale * scale),
      scale,
    };
  } finally {
    for (const m of mats) m.delete();
  }
}
