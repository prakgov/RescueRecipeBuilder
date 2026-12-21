import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Card, Col, Form, Row } from 'react-bootstrap';
import AccountGate from '../components/AccountGate.jsx';
import { safely } from '../components/safely.js';
import { useAccount } from '../context/AccountContext.jsx';
import { ACTIVITY_FACTORS, LIMITS, calculateTargets, checkEligibility } from '../lib/nutrition/targets.js';

const ACTIVITY_LABELS = {
  sedentary: 'Sedentary: desk job, little exercise',
  light: 'Light: exercise 1–3 days a week',
  moderate: 'Moderate: exercise 3–5 days a week',
  active: 'Active: hard exercise 6–7 days a week',
};

const REASONS = {
  'under-18': 'Diet plans here are for adults (18 and over).',
  pregnancy: 'Calorie deficits aren’t recommended during pregnancy.',
  breastfeeding: 'Calorie deficits aren’t recommended while breastfeeding.',
  'eating-disorder': 'Calorie counting can be harmful with a history of eating disorders.',
  underweight: 'Your BMI is under 18.5, so losing weight isn’t recommended.',
};

const NOTES = {
  'bmr-floor': 'Raised to your resting energy (BMR): the app never sets a target below it.',
  'loss-cap': 'Limited so you lose at most 1 % of your body weight a week.',
};

const DEFAULT_FORM = {
  sex: 'female',
  age: '',
  heightCm: '',
  weightKg: '',
  activity: 'moderate',
  mealsPerDay: 3,
  deficitPct: LIMITS.deficitPct.default,
  proteinPerKg: LIMITS.proteinPerKg.default,
  pregnant: false,
  breastfeeding: false,
  eatingDisorder: false,
};

function toProfile(f) {
  return {
    sex: f.sex,
    age: Number(f.age),
    heightCm: Number(f.heightCm),
    weightKg: Number(f.weightKg),
    activity: f.activity,
    screening: [f.pregnant && 'pregnant', f.breastfeeding && 'breastfeeding', f.eatingDisorder && 'eating-disorder'].filter(Boolean),
  };
}

function Stat({ label, value, unit, sub }) {
  return (
    <Col xs={6} md={3}>
      <Card body className="text-center h-100">
        <div className="small text-muted">{label}</div>
        <div className="fs-4 fw-bold">
          {value}
          <span className="fs-6 fw-normal"> {unit}</span>
        </div>
        {sub && <div className="small text-muted">{sub}</div>}
      </Card>
    </Col>
  );
}

function PlanForm() {
  const { data, saveDietPlan } = useAccount();
  const [form, setForm] = useState(() => ({ ...DEFAULT_FORM, ...data.profile?.form }));
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const complete = form.age && form.heightCm && form.weightKg;
  const profile = toProfile(form);
  const eligibility = complete ? checkEligibility(profile) : null;
  const options = { deficitPct: Number(form.deficitPct), proteinPerKg: Number(form.proteinPerKg), mealsPerDay: Number(form.mealsPerDay) };
  const targets = useMemo(
    () => (eligibility?.eligible ? calculateTargets({ ...profile, screening: undefined }, options) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [JSON.stringify(form), eligibility?.eligible],
  );

  const save = () =>
    safely(
      () => saveDietPlan({ profile: { ...profile, form }, plan: { ...targets, options } }),
      'Diet plan saved',
    );

  return (
    <>
      <Card className="mb-3">
        <Card.Body>
          <Row className="g-3">
            <Col sm={6} md={3}>
              <Form.Group controlId="plan-sex">
                <Form.Label>Sex (for the BMR formula)</Form.Label>
                <Form.Select value={form.sex} onChange={set('sex')}>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                </Form.Select>
              </Form.Group>
            </Col>
            <Col xs={4} md={3}>
              <Form.Group controlId="plan-age">
                <Form.Label>Age</Form.Label>
                <Form.Control type="number" min="1" max="120" value={form.age} onChange={set('age')} />
              </Form.Group>
            </Col>
            <Col xs={4} md={3}>
              <Form.Group controlId="plan-height">
                <Form.Label>Height (cm)</Form.Label>
                <Form.Control type="number" min="100" max="250" value={form.heightCm} onChange={set('heightCm')} />
              </Form.Group>
            </Col>
            <Col xs={4} md={3}>
              <Form.Group controlId="plan-weight">
                <Form.Label>Weight (kg)</Form.Label>
                <Form.Control type="number" min="25" max="350" step="0.1" value={form.weightKg} onChange={set('weightKg')} />
              </Form.Group>
            </Col>
            <Col md={8}>
              <Form.Group controlId="plan-activity">
                <Form.Label>Activity</Form.Label>
                <Form.Select value={form.activity} onChange={set('activity')}>
                  {Object.keys(ACTIVITY_FACTORS).map((k) => (
                    <option key={k} value={k}>
                      {ACTIVITY_LABELS[k]}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group controlId="plan-meals">
                <Form.Label>Meals a day</Form.Label>
                <Form.Select value={form.mealsPerDay} onChange={set('mealsPerDay')}>
                  {[2, 3, 4, 5].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group controlId="plan-deficit">
                <Form.Label>
                  Calorie deficit: <strong>{form.deficitPct} %</strong>
                </Form.Label>
                <Form.Range
                  min={LIMITS.deficitPct.min}
                  max={LIMITS.deficitPct.max}
                  value={form.deficitPct}
                  onChange={set('deficitPct')}
                />
                <Form.Text>Smaller deficits make it easier to keep muscle.</Form.Text>
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group controlId="plan-protein">
                <Form.Label>
                  Protein: <strong>{Number(form.proteinPerKg).toFixed(1)} g per kg</strong>
                </Form.Label>
                <Form.Range
                  min={LIMITS.proteinPerKg.min}
                  max={LIMITS.proteinPerKg.max}
                  step={0.1}
                  value={form.proteinPerKg}
                  onChange={set('proteinPerKg')}
                />
                <Form.Text>Pair with strength training 2–4 times a week to build muscle.</Form.Text>
              </Form.Group>
            </Col>
            <Col xs={12}>
              <Form.Label className="mb-1">Do any of these apply?</Form.Label>
              <div>
                <Form.Check inline id="plan-pregnant" label="Pregnant" checked={form.pregnant} onChange={set('pregnant')} />
                <Form.Check inline id="plan-breastfeeding" label="Breastfeeding" checked={form.breastfeeding} onChange={set('breastfeeding')} />
                <Form.Check
                  inline
                  id="plan-ed"
                  label="History of an eating disorder"
                  checked={form.eatingDisorder}
                  onChange={set('eatingDisorder')}
                />
              </div>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {eligibility && !eligibility.eligible && (
        <Alert variant="warning">
          <Alert.Heading className="h6">A calorie-deficit plan isn’t a good fit right now</Alert.Heading>
          <ul className="mb-2">
            {eligibility.reasons.map((r) => (
              <li key={r}>{REASONS[r]}</li>
            ))}
          </ul>
          Please talk to a doctor or registered dietitian. You can still use the fridge and recipe features.
        </Alert>
      )}

      {targets && (
        <>
          <Row className="g-3 mb-3">
            <Stat label="Daily calories" value={targets.kcal} unit="kcal" sub={`uses ${targets.tdee} · BMR ${targets.bmr}`} />
            <Stat label="Protein" value={targets.proteinG} unit="g" sub={`${targets.proteinPerKg} g/kg`} />
            <Stat label="Fat" value={targets.fatG} unit="g" />
            <Stat label="Carbs" value={targets.carbsG} unit="g" />
          </Row>
          <p className="small">
            About <strong>{targets.perMealKcal} kcal</strong> per meal · expected loss about{' '}
            <strong>{targets.expectedWeeklyLossKg} kg a week</strong>.
          </p>
          {targets.notes.map((n) => (
            <Alert key={n} variant="info" className="py-2 small">
              {NOTES[n]}
            </Alert>
          ))}
          <Button variant="success" onClick={save}>
            Save my plan
          </Button>
        </>
      )}
      <p className="small text-muted mt-3 mb-0">
        Estimates from the Mifflin-St Jeor equation, not medical advice. Check with a professional if you have a health
        condition.
      </p>
    </>
  );
}

export default function PlanPage() {
  const { data } = useAccount();
  return (
    <>
      <div className="d-flex justify-content-between align-items-baseline mb-3">
        <h2 className="h4 mb-0">My Plan</h2>
        {data?.plan && (
          <Link to="/diary" className="small">
            Go to today’s diary →
          </Link>
        )}
      </div>
      <AccountGate needsHealthConsent what="a diet plan">
        <PlanForm />
      </AccountGate>
    </>
  );
}
