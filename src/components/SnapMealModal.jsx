import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Col, Form, Modal, Row, Spinner } from 'react-bootstrap';
import { useAccount } from '../context/AccountContext.jsx';
import { decideBarcodeInput, decideCameraStart, detectCameraSupport, queryCameraPermission } from '../lib/camera/cameraFlow.js';
import { detectBarcodes, isValidBarcode } from '../lib/camera/barcode.js';
import { fetchProduct, portionNutrition } from '../lib/camera/openFoodFacts.js';
import { analyzePlatePhoto, loadOpenCv } from '../lib/camera/opencv.js';
import { estimatePortion } from '../lib/camera/portion.js';
import { foodTableWith, normalizeFoodName, photoFoodKeys } from '../lib/nutrition/customFoods.js';
import CustomFoodForm from './CustomFoodForm.jsx';
import { safely } from './safely.js';

const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'];
const LOOKUP_MESSAGES = {
  'lookup-disabled': 'Online barcode lookup is off.',
  'invalid-barcode': 'That barcode’s check digit doesn’t add up. Check the number.',
  'not-found': 'Open Food Facts doesn’t know this product yet. Enter it by hand in the diary.',
  'no-nutrition': 'This product has no calorie information in Open Food Facts.',
  offline: 'Couldn’t reach Open Food Facts. Check your connection.',
};
const PORTION_MESSAGES = {
  'no-scale': 'Couldn’t find a round plate in the photo, so there’s no scale. Enter the grams yourself.',
  'check-outline': 'The food outline came out bigger than the plate. Enter the grams yourself.',
};

function useCamera(videoRef) {
  const streamRef = useRef(null);
  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };
  const start = async () => {
    stop();
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    streamRef.current = stream;
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      await videoRef.current.play().catch(() => {});
    }
  };
  useEffect(() => stop, []);
  return { start, stop };
}

/** Draws the plate outline the vision step found on top of the photo. */
function drawOverlay(canvas, photo, plate) {
  const ctx = canvas.getContext('2d');
  ctx.drawImage(photo, 0, 0);
  if (!plate) return;
  ctx.strokeStyle = '#20c997';
  ctx.lineWidth = Math.max(3, canvas.width / 200);
  ctx.beginPath();
  ctx.ellipse(plate.center.x, plate.center.y, plate.widthPx / 2, plate.heightPx / 2, (plate.angle * Math.PI) / 180, 0, 2 * Math.PI);
  ctx.stroke();
}

export default function SnapMealModal({ mode, date, onHide, onLog }) {
  const { preferences, customFoods, addCustomFood } = useAccount();
  const table = useMemo(() => foodTableWith(customFoods), [customFoods]);
  const [addingFood, setAddingFood] = useState(false);
  const videoRef = useRef(null);
  const photoRef = useRef(null); // canvas with the captured photo
  const overlayRef = useRef(null);
  const camera = useCamera(videoRef);

  const [stage, setStage] = useState(null); // explain | camera | upload | analyse | type
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [meal, setMeal] = useState('lunch');
  // photo
  const [plateCm, setPlateCm] = useState(26);
  const [foodKey, setFoodKey] = useState('rice');
  const [analysis, setAnalysis] = useState(null);
  const [portion, setPortion] = useState(null);
  const [grams, setGrams] = useState('');
  // barcode
  const [code, setCode] = useState('');
  const [product, setProduct] = useState(null);
  const [lookupError, setLookupError] = useState('');

  // Decide the first step whenever the modal opens.
  useEffect(() => {
    if (!mode) return;
    setNote('');
    setAnalysis(null);
    setPortion(null);
    setGrams('');
    setCode('');
    setProduct(null);
    setLookupError('');
    let cancelled = false;
    (async () => {
      const support = detectCameraSupport();
      const browserPermission = support.hasCamera ? await queryCameraPermission() : 'unknown';
      const state = { preference: preferences.camera, browserPermission, ...support };
      const next = mode === 'barcode' ? decideBarcodeInput(state) : decideCameraStart(state);
      if (cancelled) return;
      if (next === 'start-camera') openCamera();
      else setStage({ 'explain-then-ask': 'explain', 'upload-photo': 'upload', 'type-barcode': 'type' }[next]);
      if (next === 'type-barcode' && !support.barcodeDetector) setNote('This browser can’t read barcodes from the camera, so type the number instead.');
      if (next === 'upload-photo' && preferences.camera !== 'never') setNote('The camera isn’t available, so choose a photo instead.');
    })();
    return () => {
      cancelled = true;
      camera.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  async function openCamera() {
    setStage('camera');
    try {
      await camera.start();
    } catch {
      setStage(mode === 'barcode' ? 'type' : 'upload');
      setNote('The camera was blocked or isn’t available. You can change this in your browser’s site settings.');
    }
  }

  // Barcode: check the video a couple of times a second.
  useEffect(() => {
    if (mode !== 'barcode' || stage !== 'camera') return;
    const timer = setInterval(async () => {
      if (!videoRef.current?.videoWidth) return;
      const [found] = await detectBarcodes(videoRef.current).catch(() => []);
      if (found) {
        camera.stop();
        setCode(found);
        setStage('type');
        lookup(found);
      }
    }, 500);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, stage]);

  function keepPhoto(source, width, height) {
    const canvas = photoRef.current ?? document.createElement('canvas');
    photoRef.current = canvas;
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d').drawImage(source, 0, 0, width, height);
    setStage('analyse');
    requestAnimationFrame(() => {
      const o = overlayRef.current;
      if (o) {
        o.width = width;
        o.height = height;
        drawOverlay(o, canvas, null);
      }
    });
  }

  function takePhoto() {
    const v = videoRef.current;
    keepPhoto(v, v.videoWidth, v.videoHeight);
    camera.stop();
  }

  function choosePhoto(file) {
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
      keepPhoto(img, Math.round(img.width * scale), Math.round(img.height * scale));
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(file);
  }

  async function analyse() {
    setBusy('Loading the vision library (about 10 MB, first time only)…');
    setPortion(null);
    try {
      const { cv } = await loadOpenCv();
      setBusy('Finding the plate and the food…');
      const result = analyzePlatePhoto(cv, photoRef.current);
      setAnalysis(result);
      if (result.plate) drawOverlay(overlayRef.current, photoRef.current, result.plate);
      estimate(result, foodKey);
    } catch (e) {
      setNote(e.message === 'opencv-load-failed' ? 'Couldn’t load the vision library. Check your connection, or enter the grams yourself.' : 'The photo couldn’t be analysed. Enter the grams yourself.');
    } finally {
      setBusy('');
    }
  }

  function estimate(result, key) {
    try {
      const p = estimatePortion({ plateDiameterCm: Number(plateCm), plate: result.plate, foodAreaPx: result.foodAreaPx, foodKey: key }, table);
      setPortion(p);
      setGrams(String(p.grams.estimate));
      setNote('');
    } catch (e) {
      setPortion(null);
      setNote(PORTION_MESSAGES[e.code] ?? 'Couldn’t estimate the portion. Enter the grams yourself.');
    }
  }

  // Re-estimate once a newly added food is in the table.
  useEffect(() => {
    if (analysis && table.foods[foodKey]) estimate(analysis, foodKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, foodKey]);

  async function lookup(value = code) {
    setLookupError('');
    setProduct(null);
    if (!isValidBarcode(value)) return setLookupError(LOOKUP_MESSAGES['invalid-barcode']);
    setBusy('Looking up the product…');
    try {
      const p = await fetchProduct(value, { enabled: preferences.barcodeLookup });
      setProduct(p);
      setGrams(String(p.servingG ?? 100));
    } catch (e) {
      setLookupError(LOOKUP_MESSAGES[e.code] ?? LOOKUP_MESSAGES.offline);
    } finally {
      setBusy('');
    }
  }

  async function log() {
    const g = Number(grams);
    let item;
    if (mode === 'barcode') {
      item = { name: product.brand ? `${product.name} (${product.brand})` : product.name, grams: g, ...portionNutrition(product.per100g, g) };
    } else {
      const per100 = portion?.per100g ?? table.foods[foodKey].cooked ?? table.foods[foodKey];
      item = { name: foodKey, grams: g, ...portionNutrition(per100, g) };
      if (portion) item.kcalRange = [portion.kcal.low, portion.kcal.high];
    }
    if (await onLog({ date, meal, source: mode, items: [item] })) onHide();
  }

  const canLog = Number(grams) > 0 && (mode === 'photo' ? Boolean(foodKey) : Boolean(product));

  return (
    <Modal show={Boolean(mode)} onHide={onHide} size="lg" centered>
      <Modal.Header closeButton>
        <Modal.Title className="h5">{mode === 'barcode' ? 'Scan a barcode' : 'Snap a meal'}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {note && (
          <Alert variant="secondary" className="py-2 small">
            {note}
          </Alert>
        )}

        {stage === 'explain' && (
          <div>
            <p>
              {mode === 'barcode'
                ? 'The camera reads the barcode on the packet.'
                : 'Take a photo of your plate from above or at a slight angle. The app finds the plate to work out the scale, then estimates the portion.'}
            </p>
            <p className="small text-muted">
              The photo is analysed on this device and never uploaded. Your browser will ask for permission next.
            </p>
            <div className="d-flex gap-2">
              <Button variant="success" onClick={openCamera}>
                Use the camera
              </Button>
              <Button variant="outline-secondary" onClick={() => setStage(mode === 'barcode' ? 'type' : 'upload')}>
                {mode === 'barcode' ? 'Type the number' : 'Upload a photo instead'}
              </Button>
            </div>
          </div>
        )}

        {stage === 'camera' && (
          <div className="text-center">
            <video ref={videoRef} playsInline muted className="w-100 rounded bg-dark" style={{ maxHeight: '60vh' }} />
            {mode === 'barcode' ? (
              <p className="small text-muted mt-2 mb-0">Hold the barcode inside the frame…</p>
            ) : (
              <Button variant="success" className="mt-2" onClick={takePhoto}>
                Take photo
              </Button>
            )}
          </div>
        )}

        {stage === 'upload' && (
          <Form.Group controlId="snap-file">
            <Form.Label>Choose a photo of your plate</Form.Label>
            <Form.Control type="file" accept="image/*" capture="environment" onChange={(e) => choosePhoto(e.target.files?.[0])} />
          </Form.Group>
        )}

        {stage === 'analyse' && (
          <>
            <canvas ref={overlayRef} className="w-100 rounded mb-3" style={{ maxHeight: '45vh', objectFit: 'contain' }} />
            <Row className="g-2 align-items-end">
              <Col sm={5}>
                <Form.Group controlId="snap-food">
                  <Form.Label>What is it?</Form.Label>
                  <Form.Select
                    value={foodKey}
                    onChange={(e) => setFoodKey(e.target.value)}
                  >
                    {customFoods.length > 0 && (
                      <optgroup label="My foods">
                        {customFoods.map((f) => (
                          <option key={f.id}>{f.name}</option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup label="Common foods">
                      {photoFoodKeys([], table).map((k) => (
                        <option key={k}>{k}</option>
                      ))}
                    </optgroup>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col xs={6} sm={3}>
                <Form.Group controlId="snap-plate">
                  <Form.Label>Plate size (cm)</Form.Label>
                  <Form.Control type="number" min="10" max="40" value={plateCm} onChange={(e) => setPlateCm(e.target.value)} />
                </Form.Group>
              </Col>
              <Col xs={6} sm={4}>
                <Button variant="success" className="w-100" onClick={analyse} disabled={Boolean(busy)}>
                  Estimate portion
                </Button>
              </Col>
            </Row>
            {!addingFood ? (
              <Button variant="link" size="sm" className="px-0 mt-1 add-food-link" onClick={() => setAddingFood(true)}>
                Food not listed? Add it
              </Button>
            ) : (
              <div className="border rounded p-3 mt-2">
                <div className="small mb-2">
                  Add your food once and it’s saved in your account for next time. The photo estimate uses its calories and
                  how it sits on a plate.
                </div>
                <CustomFoodForm
                  idPrefix="snap-new-food"
                  saveLabel="Add and use this food"
                  onCancel={() => setAddingFood(false)}
                  onSave={async (food) => {
                    const ok = await safely(() => addCustomFood(food), `Added “${food.name.trim()}” to your foods`);
                    if (ok) {
                      setFoodKey(normalizeFoodName(food.name));
                      setAddingFood(false);
                    }
                    return ok;
                  }}
                />
              </div>
            )}
            {portion && (
              <Alert variant="success" className="mt-3 mb-0 small">
                About <strong>{portion.grams.estimate} g</strong> ({portion.grams.low}–{portion.grams.high} g), so about{' '}
                <strong>{portion.kcal.estimate} kcal</strong> ({portion.kcal.low}–{portion.kcal.high}). Food covers about{' '}
                {Math.round(portion.areaCm2)} cm² of a {plateCm} cm plate. Adjust the grams if it looks off.
              </Alert>
            )}
          </>
        )}

        {stage === 'type' && (
          <Form
            onSubmit={(e) => {
              e.preventDefault();
              lookup();
            }}
          >
            <Row className="g-2 align-items-end">
              <Col sm={8}>
                <Form.Group controlId="snap-barcode">
                  <Form.Label>Barcode number</Form.Label>
                  <Form.Control inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} required />
                </Form.Group>
              </Col>
              <Col sm={4}>
                <Button type="submit" variant="success" className="w-100" disabled={Boolean(busy)}>
                  Look up
                </Button>
              </Col>
            </Row>
            {lookupError && (
              <Alert variant="warning" className="mt-3 mb-0 small">
                {lookupError}
                {!preferences.barcodeLookup && (
                  <>
                    {' '}
                    Turn it on in <Link to="/account" onClick={onHide}>Account</Link> to send the number to Open Food Facts.
                  </>
                )}
              </Alert>
            )}
            {product && (
              <Alert variant="success" className="mt-3 mb-0 small">
                <strong>{product.name}</strong>
                {product.brand && ` · ${product.brand}`}: {product.per100g.kcal} kcal, {product.per100g.proteinG ?? '?'} g protein per 100 g.
                <div className="text-muted">Data from Open Food Facts (ODbL).</div>
              </Alert>
            )}
          </Form>
        )}

        {busy && (
          <div className="text-center my-3">
            <Spinner size="sm" className="me-2" />
            <span className="small">{busy}</span>
          </div>
        )}

        {(stage === 'analyse' || product) && (
          <Row className="g-2 mt-2 align-items-end">
            <Col xs={6} sm={4}>
              <Form.Group controlId="snap-grams">
                <Form.Label>Grams eaten</Form.Label>
                <Form.Control type="number" min="1" value={grams} onChange={(e) => setGrams(e.target.value)} />
              </Form.Group>
            </Col>
            <Col xs={6} sm={4}>
              <Form.Group controlId="snap-meal">
                <Form.Label>Meal</Form.Label>
                <Form.Select value={meal} onChange={(e) => setMeal(e.target.value)}>
                  {MEALS.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col sm={4}>
              <Button variant="success" className="w-100" disabled={!canLog} onClick={log}>
                Add to diary
              </Button>
            </Col>
          </Row>
        )}
      </Modal.Body>
    </Modal>
  );
}
