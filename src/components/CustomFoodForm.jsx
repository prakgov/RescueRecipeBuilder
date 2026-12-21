import { useState } from 'react';
import { Button, Col, Form, Row } from 'react-bootstrap';
import { MAX_KCAL, MAX_NAME, SHAPE_LABELS } from '../lib/nutrition/customFoods.js';

const EMPTY = { name: '', kcal: '', proteinG: '', fatG: '', carbsG: '', shape: 'chunky' };

/**
 * Name, nutrition per 100 g and plate shape for one of the user's own foods.
 * onSave(food) resolves true when saved; the form then clears itself.
 */
export default function CustomFoodForm({ initial, onSave, onCancel, saveLabel = 'Save food', idPrefix = 'food' }) {
  const [f, setF] = useState(() => ({ ...EMPTY, ...initial, name: initial?.name ?? '' }));
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const id = (k) => `${idPrefix}-${k}`;

  return (
    <Form
      className="custom-food-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const food = { ...f, kcal: Number(f.kcal), proteinG: Number(f.proteinG || 0), fatG: Number(f.fatG || 0), carbsG: Number(f.carbsG || 0) };
        if (await onSave(food)) setF(EMPTY);
      }}
    >
      <Row className="g-2">
        <Col xs={12}>
          <Form.Group controlId={id('name')}>
            <Form.Label className="small mb-1">Food name</Form.Label>
            <Form.Control value={f.name} onChange={set('name')} maxLength={MAX_NAME} placeholder="e.g. jollof rice" required />
          </Form.Group>
        </Col>
        <Col xs={12}>
          <div className="small mb-1">
            Per 100 g <span className="text-body-secondary">(from the packet, a recipe app or a nutrition site)</span>
          </div>
        </Col>
        {[
          ['kcal', 'Calories', 'kcal', MAX_KCAL, true],
          ['proteinG', 'Protein', 'g', 100],
          ['fatG', 'Fat', 'g', 100],
          ['carbsG', 'Carbs', 'g', 100],
        ].map(([k, label, unit, max, required]) => (
          <Col xs={6} sm={3} key={k}>
            <Form.Group controlId={id(k)}>
              <Form.Label className="small mb-1">
                {label} ({unit})
              </Form.Label>
              <Form.Control type="number" min="0" max={max} step="0.1" value={f[k]} onChange={set(k)} required={required} />
            </Form.Group>
          </Col>
        ))}
        <Col xs={12}>
          <Form.Group controlId={id('shape')}>
            <Form.Label className="small mb-1">How it sits on a plate (for photo estimates)</Form.Label>
            <Form.Select value={f.shape} onChange={set('shape')}>
              {Object.entries(SHAPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </Form.Select>
          </Form.Group>
        </Col>
      </Row>
      <div className="d-flex gap-2 justify-content-end mt-3">
        {onCancel && (
          <Button variant="outline-secondary" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" variant="success" size="sm">
          {saveLabel}
        </Button>
      </div>
    </Form>
  );
}
