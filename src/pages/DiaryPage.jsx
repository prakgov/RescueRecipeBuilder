import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, Col, Form, ListGroup, ProgressBar, Row } from 'react-bootstrap';
import { format } from 'date-fns';
import AccountGate from '../components/AccountGate.jsx';
import { safely } from '../components/safely.js';
import SnapMealModal from '../components/SnapMealModal.jsx';
import { useAccount } from '../context/AccountContext.jsx';
import { dailySummary, entryTotals } from '../lib/nutrition/diary.js';
import { lookupFood } from '../lib/nutrition/measures.js';
import { portionNutrition } from '../lib/camera/openFoodFacts.js';
import { foodTableWith } from '../lib/nutrition/customFoods.js';
import MyFoods from '../components/MyFoods.jsx';

const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'];
const MACRO_LABELS = { kcal: ['Calories', 'kcal'], proteinG: ['Protein', 'g'], fatG: ['Fat', 'g'], carbsG: ['Carbs', 'g'] };
const SOURCE_ICONS = { manual: '✍️', recipe: '🍲', barcode: '🏷️', photo: '📷' };
const today = () => format(new Date(), 'yyyy-MM-dd');

function Totals({ summary, targets }) {
  return (
    <Card className="mb-3">
      <Card.Body>
        <div className="d-flex justify-content-between align-items-baseline mb-2">
          <strong>
            {summary.totals.kcal} / {targets.kcal} kcal
          </strong>
          <Badge bg={summary.status === 'over' ? 'danger' : summary.status === 'on-track' ? 'success' : 'secondary'}>
            {summary.status === 'on-track' ? 'On track' : summary.status === 'over' ? 'Over' : `${summary.remaining.kcal} kcal left`}
          </Badge>
        </div>
        {Object.entries(MACRO_LABELS).map(([m, [label, unit]]) => (
          <div key={m} className="mb-2">
            <div className="d-flex justify-content-between small">
              <span>{label}</span>
              <span>
                {summary.totals[m]} / {targets[m]} {unit}
              </span>
            </div>
            <ProgressBar
              now={Math.min(100, summary.percent[m])}
              variant={summary.percent[m] > 110 ? 'danger' : m === 'proteinG' ? 'success' : 'info'}
              aria-label={`${label} ${summary.percent[m]} % of target`}
            />
          </div>
        ))}
      </Card.Body>
    </Card>
  );
}

function AddFood({ date, onAdd }) {
  const { customFoods } = useAccount();
  const table = useMemo(() => foodTableWith(customFoods), [customFoods]);
  const empty = { meal: 'lunch', name: '', grams: '', kcal: '', proteinG: '', fatG: '', carbsG: '' };
  const [f, setF] = useState(empty);
  const match = f.name ? lookupFood(f.name, table) : null;

  const set = (k) => (e) => {
    const next = { ...f, [k]: e.target.value };
    // Fill the numbers from the nutrition table when the food and grams are known.
    const m = lookupFood(k === 'name' ? e.target.value : next.name, table);
    if ((k === 'name' || k === 'grams') && m && next.grams) Object.assign(next, portionNutrition(m.food, Number(next.grams)));
    setF(next);
  };

  return (
    <Card className="mb-3">
      <Card.Header as="h3" className="h6 mb-0">
        Add food
      </Card.Header>
      <Card.Body>
        <Form
          onSubmit={async (e) => {
            e.preventDefault();
            const item = {
              name: f.name.trim(),
              grams: f.grams ? Number(f.grams) : undefined,
              kcal: Number(f.kcal) || 0,
              proteinG: Number(f.proteinG) || 0,
              fatG: Number(f.fatG) || 0,
              carbsG: Number(f.carbsG) || 0,
            };
            if (await onAdd({ date, meal: f.meal, source: 'manual', items: [item] })) setF({ ...empty, meal: f.meal });
          }}
        >
          <Row className="g-2">
            <Col xs={12} sm={3}>
              <Form.Select aria-label="Meal" value={f.meal} onChange={set('meal')}>
                {MEALS.map((m) => (
                  <option key={m} value={m}>
                    {m[0].toUpperCase() + m.slice(1)}
                  </option>
                ))}
              </Form.Select>
            </Col>
            <Col xs={8} sm={6}>
              <Form.Control placeholder="Food" aria-label="Food" list="food-names" value={f.name} onChange={set('name')} required />
              <datalist id="food-names">
                {Object.keys(table.foods).map((k) => (
                  <option key={k} value={k} />
                ))}
              </datalist>
            </Col>
            <Col xs={4} sm={3}>
              <Form.Control type="number" min="0" placeholder="Grams" aria-label="Grams" value={f.grams} onChange={set('grams')} />
            </Col>
            {['kcal', 'proteinG', 'fatG', 'carbsG'].map((m) => (
              <Col xs={3} key={m}>
                <Form.Control
                  type="number"
                  min="0"
                  step="0.1"
                  placeholder={MACRO_LABELS[m][0]}
                  aria-label={MACRO_LABELS[m][0]}
                  value={f[m]}
                  onChange={set(m)}
                  required={m === 'kcal'}
                />
              </Col>
            ))}
          </Row>
          <div className="d-flex justify-content-between align-items-center mt-2">
            <small className="text-muted">
              {match
                ? match.food.custom
                  ? `Using your food “${match.key}”. You can edit the numbers.`
                  : `Using USDA values for “${match.key}”. You can edit the numbers.`
                : 'Type a food, or enter the numbers yourself.'}
            </small>
            <Button type="submit" variant="success" size="sm">
              Add
            </Button>
          </div>
        </Form>
      </Card.Body>
    </Card>
  );
}

function Entries({ entries, onRemove }) {
  if (!entries.length) return <p className="text-muted">Nothing logged yet for this day.</p>;
  return MEALS.filter((m) => entries.some((e) => e.meal === m)).map((meal) => (
    <Card key={meal} className="mb-2">
      <Card.Header className="py-1 small text-uppercase fw-bold">{meal}</Card.Header>
      <ListGroup variant="flush">
        {entries
          .filter((e) => e.meal === meal)
          .map((e) => {
            const t = entryTotals(e);
            return (
              <ListGroup.Item key={e.id} className="d-flex justify-content-between align-items-center">
                <span>
                  <span aria-hidden="true">{SOURCE_ICONS[e.source] ?? ''} </span>
                  {e.items.map((i) => i.name).join(', ')}
                  {e.items[0]?.grams ? <span className="text-muted small"> · {Math.round(e.items[0].grams)} g</span> : null}
                  {e.items[0]?.kcalRange && (
                    <span className="text-muted small">
                      {' '}
                      (range {e.items[0].kcalRange[0]}–{e.items[0].kcalRange[1]})
                    </span>
                  )}
                </span>
                <span className="text-nowrap">
                  <span className="small me-2">
                    {Math.round(t.kcal)} kcal · {Math.round(t.proteinG)} g P
                  </span>
                  <Button variant="link" size="sm" className="text-danger p-0" aria-label="Remove" onClick={() => onRemove(e.id)}>
                    ✕
                  </Button>
                </span>
              </ListGroup.Item>
            );
          })}
      </ListGroup>
    </Card>
  ));
}

function Diary() {
  const { data, addDiaryEntry, removeDiaryEntry } = useAccount();
  const [date, setDate] = useState(today);
  const [snap, setSnap] = useState(null); // 'photo' | 'barcode' | null
  const targets = data.plan;
  const summary = useMemo(() => (targets ? dailySummary(data.diary, date, targets) : null), [data.diary, date, targets]);

  if (!targets) {
    return (
      <Card body className="text-center">
        <p className="mb-3">Set up your plan first so the diary can compare each day with your targets.</p>
        <Button as={Link} to="/plan" variant="success">
          Set up My Plan
        </Button>
      </Card>
    );
  }

  const add = (entry) => safely(() => addDiaryEntry(entry), 'Added to your diary');

  return (
    <Row className="g-3">
      <Col lg={5}>
        <Form.Control type="date" aria-label="Date" value={date} max={today()} onChange={(e) => setDate(e.target.value || today())} className="mb-3" />
        <Totals summary={summary} targets={targets} />
        <div className="d-flex gap-2 mb-3">
          <Button variant="outline-success" className="flex-fill" onClick={() => setSnap('photo')}>
            📷 Snap a meal
          </Button>
          <Button variant="outline-success" className="flex-fill" onClick={() => setSnap('barcode')}>
            🏷️ Scan a barcode
          </Button>
        </div>
      </Col>
      <Col lg={7}>
        <AddFood date={date} onAdd={add} />
        <Entries entries={summary.entries} onRemove={(id) => safely(() => removeDiaryEntry(id))} />
        <MyFoods />
      </Col>
      <SnapMealModal mode={snap} date={date} onHide={() => setSnap(null)} onLog={add} />
    </Row>
  );
}

export default function DiaryPage() {
  return (
    <>
      <h2 className="h4 mb-3">Food Diary</h2>
      <AccountGate needsHealthConsent what="the food diary">
        <Diary />
      </AccountGate>
    </>
  );
}
