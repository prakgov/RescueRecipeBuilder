import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Card, Col, Form, Row, Table } from 'react-bootstrap';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { format, parseISO, subDays } from 'date-fns';
import AccountGate from '../components/AccountGate.jsx';
import { safely } from '../components/safely.js';
import { useAccount } from '../context/AccountContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { chartColors } from '../lib/theme.js';
import { MIN_DAYS, suggestAdjustment } from '../lib/nutrition/adaptive.js';
import { dailySummary } from '../lib/nutrition/diary.js';

const today = () => format(new Date(), 'yyyy-MM-dd');

const SUGGESTION_TEXT = {
  keep: (s) => `You’re losing about ${Math.abs(s.trendKgPerWeek)} kg a week, close to the plan’s ${s.expectedKgPerWeek} kg. Keep going.`,
  'eat-less': (s) =>
    `Your weight trend is ${s.trendKgPerWeek > 0 ? '+' : ''}${s.trendKgPerWeek} kg a week, slower than the plan’s −${s.expectedKgPerWeek} kg. Eating 100 kcal less a day may help.`,
  'eat-more': (s) =>
    `You’re losing about ${Math.abs(s.trendKgPerWeek)} kg a week, faster than planned. Losing too fast costs muscle, so eating 100 kcal more a day is suggested.`,
  'at-bmr-floor': () =>
    'Progress has slowed, but your target is already at your resting energy, so the app won’t suggest eating less. More daily movement or a chat with a dietitian may help.',
};

function WeighIn() {
  const { addWeighIn } = useAccount();
  const [date, setDate] = useState(today);
  const [kg, setKg] = useState('');
  return (
    <Form
      onSubmit={async (e) => {
        e.preventDefault();
        if (await safely(() => addWeighIn({ date, kg: Number(kg) }), 'Weigh-in saved')) setKg('');
      }}
    >
      <Row className="g-2">
        <Col xs={6}>
          <Form.Control type="date" aria-label="Date" value={date} max={today()} onChange={(e) => setDate(e.target.value || today())} />
        </Col>
        <Col xs={3}>
          <Form.Control type="number" step="0.1" min="20" max="400" placeholder="kg" aria-label="Weight in kg" value={kg} onChange={(e) => setKg(e.target.value)} required />
        </Col>
        <Col xs={3}>
          <Button type="submit" variant="success" className="w-100">
            Save
          </Button>
        </Col>
      </Row>
      <Form.Text>Weigh at the same time each day, ideally in the morning. A weekly trend matters more than any one day.</Form.Text>
    </Form>
  );
}

function Progress() {
  const colors = chartColors(useTheme().theme);
  const { data, updatePlan } = useAccount();
  const plan = data.plan;
  const suggestion = useMemo(() => (plan ? suggestAdjustment(data.weighIns, plan) : null), [data.weighIns, plan]);
  const chart = data.weighIns.map((w) => ({ ...w, label: format(parseISO(w.date), 'd MMM') }));
  const lastWeek = Array.from({ length: 7 }, (_, i) => format(subDays(new Date(), 6 - i), 'yyyy-MM-dd')).map((d) =>
    plan ? dailySummary(data.diary, d, plan) : null,
  );

  if (!plan) {
    return (
      <Card body className="text-center">
        <p className="mb-3">Set up your plan first, then log your weight here to track progress.</p>
        <Button as={Link} to="/plan" variant="success">
          Set up My Plan
        </Button>
      </Card>
    );
  }

  const apply = () => {
    const diff = suggestion.suggestedKcal - plan.kcal;
    safely(
      () =>
        updatePlan({
          kcal: suggestion.suggestedKcal,
          carbsG: Math.max(0, Math.round(plan.carbsG + diff / 4)), // protein and fat stay put
          perMealKcal: Math.round(suggestion.suggestedKcal / plan.mealsPerDay),
          adjustedAt: new Date().toISOString(),
        }),
      `Daily target is now ${suggestion.suggestedKcal} kcal`,
    );
  };

  return (
    <Row className="g-3">
      <Col lg={7}>
        <Card className="mb-3">
          <Card.Header as="h3" className="h6 mb-0">
            Weight
          </Card.Header>
          <Card.Body>
            <WeighIn />
            {chart.length > 1 ? (
              <div style={{ height: 240 }} className="mt-3">
                <ResponsiveContainer>
                  <LineChart data={chart} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke={colors.grid} />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: colors.text }} tickLine={false} axisLine={{ stroke: colors.axis }} />
                    <YAxis domain={['dataMin - 1', 'dataMax + 1']} tick={{ fontSize: 12, fill: colors.text }} tickLine={false} axisLine={false} />
                    <Tooltip formatter={(v) => [`${v} kg`, 'Weight']} contentStyle={{ background: colors.tooltipBg, borderColor: colors.tooltipBorder, color: 'var(--bs-body-color)' }} />
                    <Line type="monotone" dataKey="kg" stroke={colors.line} strokeWidth={2} dot={{ r: 3, fill: colors.line }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-muted small mt-3 mb-0">Log at least two weigh-ins to see a chart.</p>
            )}
          </Card.Body>
        </Card>
      </Col>
      <Col lg={5}>
        <Card className="mb-3">
          <Card.Header as="h3" className="h6 mb-0">
            Suggestion
          </Card.Header>
          <Card.Body>
            {suggestion.status === 'not-enough-data' ? (
              <p className="mb-0 small">
                After {MIN_DAYS} days and 3 weigh-ins, the app compares your real trend with the plan and may suggest a
                small change. {suggestion.daysNeeded > 0 && `About ${suggestion.daysNeeded} more days to go.`}
              </p>
            ) : (
              <>
                <p className="small">{SUGGESTION_TEXT[suggestion.status](suggestion)}</p>
                {suggestion.suggestedKcal !== plan.kcal && (
                  <Button variant="outline-success" size="sm" onClick={apply}>
                    Change my target to {suggestion.suggestedKcal} kcal
                  </Button>
                )}
              </>
            )}
            <p className="small text-muted mt-2 mb-0">Suggestions are never applied without you.</p>
          </Card.Body>
        </Card>
        <Card>
          <Card.Header as="h3" className="h6 mb-0">
            Last 7 days
          </Card.Header>
          <Table size="sm" className="mb-0 small">
            <thead>
              <tr>
                <th>Day</th>
                <th className="text-end">kcal</th>
                <th className="text-end">Protein</th>
              </tr>
            </thead>
            <tbody>
              {lastWeek.map((s) => (
                <tr key={s.date}>
                  <td>{format(parseISO(s.date), 'EEE d')}</td>
                  <td className={`text-end ${s.status === 'over' ? 'text-danger' : ''}`}>{s.entries.length ? s.totals.kcal : '–'}</td>
                  <td className="text-end">{s.entries.length ? `${s.totals.proteinG} g` : '–'}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Card.Footer className="small text-muted">
            Target {plan.kcal} kcal and {plan.proteinG} g protein a day.
          </Card.Footer>
        </Card>
        {plan.adjustedAt && (
          <Alert variant="light" className="border small mt-3">
            Target last changed {format(parseISO(plan.adjustedAt), 'd MMM yyyy')}.
          </Alert>
        )}
      </Col>
    </Row>
  );
}

export default function ProgressPage() {
  return (
    <>
      <h2 className="h4 mb-3">Progress</h2>
      <AccountGate needsHealthConsent what="progress tracking">
        <Progress />
      </AccountGate>
    </>
  );
}
