import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert, Badge, Button, ButtonGroup, Card, Col, ProgressBar, Row, Spinner } from 'react-bootstrap';
import { format } from 'date-fns';
import { useFridge } from '../context/FridgeContext.jsx';
import { useAccount } from '../context/AccountContext.jsx';
import { filterByIngredient, lookupMeal } from '../api/mealdb.js';
import { rankRecipes } from '../lib/matching.js';
import { estimateRecipe } from '../lib/nutrition/recipeNutrition.js';
import { proteinShare, rankForDiet } from '../lib/nutrition/dietRanking.js';
import { dailySummary } from '../lib/nutrition/diary.js';
import { SAMPLE_MEALS } from '../data/sampleMeals.js';
import RecipeModal from '../components/RecipeModal.jsx';
import { safely } from '../components/safely.js';

const CANDIDATES = 12; // full lookups are one request each, so keep this small
/** Used until the user saves a plan: a typical meal for a fat-loss plan. */
const FALLBACK_MEAL = { kcal: 600, proteinG: 35 };
const FILTERS = [
  ['all', 'All'],
  ['high-protein', 'High protein'],
  ['fits-today', 'Fits what’s left today'],
];

/** Recipes to rank: the fridge matches when there are any, else the offline samples. */
function useCandidates(fridge) {
  const [state, setState] = useState({ loading: true, recipes: [] });
  const fridgeKey = fridge.map((i) => i.id).join('|');

  useEffect(() => {
    let cancelled = false;
    setState({ loading: true, recipes: [] });
    (async () => {
      if (!fridge.length) {
        return setState({ loading: false, fromFridge: false, recipes: SAMPLE_MEALS.map((meal) => ({ meal, fridgeScore: 0 })) });
      }
      const pairs = await Promise.all(fridge.map((item) => filterByIngredient(item.name).then((m) => [item.id, m])));
      const ranked = rankRecipes(fridge, Object.fromEntries(pairs)).slice(0, CANDIDATES);
      const top = ranked[0]?.score || 1;
      const meals = await Promise.all(ranked.map((r) => lookupMeal(r.meal.idMeal)));
      const recipes = ranked.map((r, i) => ({ meal: meals[i], fridgeScore: r.score / top })).filter((r) => r.meal);
      if (!cancelled) setState({ loading: false, fromFridge: true, recipes });
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fridgeKey]);
  return state;
}

function RecipeCard({ r, meal, canLog, onOpen, onLog }) {
  const ps = r.perServing;
  const fit = Math.round(r.dietScore * 100);
  return (
    <Card className="h-100 shadow-sm">
      {r.thumb ? (
        <Card.Img variant="top" src={`${r.thumb}/medium`} alt="" loading="lazy" role="button" onClick={onOpen} />
      ) : (
        <div className="recipe-thumb-placeholder card-img-top" role="button" onClick={onOpen}>
          🍲
        </div>
      )}
      <Card.Body>
        <Card.Title className="h6" role="button" onClick={onOpen}>
          {r.name}
        </Card.Title>
        <div className="small mb-2">
          <strong>{Math.round(ps.kcal)} kcal</strong> · {Math.round(ps.proteinG)} g protein · {Math.round(ps.fatG)} g fat ·{' '}
          {Math.round(ps.carbsG)} g carbs
          <div className="text-muted">per serving, if it serves {r.servings}</div>
        </div>
        <div className="d-flex flex-wrap gap-1 mb-2">
          {proteinShare(ps) >= 0.25 && <Badge bg="success">High protein</Badge>}
          {r.fridgeScore > 0 && <Badge bg="light" text="dark" className="border">Uses your fridge</Badge>}
          {r.rough ? (
            <Badge bg="warning" text="dark" title={`Worked out ${Math.round(r.confidence * 100)} % of ingredients`}>
              Rough estimate
            </Badge>
          ) : (
            <Badge bg="light" text="dark" className="border" title="Share of ingredients the estimate covers">
              {Math.round(r.confidence * 100)} % covered
            </Badge>
          )}
        </div>
        <div className="small text-muted d-flex justify-content-between">
          <span>Fit for one meal</span>
          <span>{fit}</span>
        </div>
        <ProgressBar now={fit} variant="success" style={{ height: 6 }} aria-label={`Fit ${fit} out of 100`} />
        {r.notFound.length > 0 && (
          <div className="small text-muted mt-2">Not counted: {r.notFound.join(', ')}</div>
        )}
      </Card.Body>
      <Card.Footer className="d-flex justify-content-between">
        <Button variant="link" size="sm" className="p-0" onClick={onOpen}>
          View recipe
        </Button>
        {canLog && (
          <Button variant="outline-success" size="sm" onClick={onLog}>
            Log 1 serving
          </Button>
        )}
      </Card.Footer>
      <span className="visually-hidden">Meal target {meal.kcal} kcal</span>
    </Card>
  );
}

export default function DietRecipesPage() {
  const { fridge } = useFridge();
  const { data, preferences, signedIn, addDiaryEntry } = useAccount();
  const { mealId } = useParams();
  const navigate = useNavigate();
  const [filter, setFilter] = useState('all');
  const { loading, fromFridge, recipes } = useCandidates(fridge);

  const plan = data?.plan;
  const meal = plan ? { kcal: plan.perMealKcal, proteinG: Math.round(plan.proteinG / plan.mealsPerDay) } : FALLBACK_MEAL;
  const todayKey = format(new Date(), 'yyyy-MM-dd');
  const remainingKcal = plan ? dailySummary(data.diary, todayKey, plan).remaining.kcal : undefined;
  const canLog = signedIn && preferences.healthData && Boolean(plan);

  const ranked = useMemo(() => {
    const estimates = recipes.map(({ meal: m, fridgeScore }) => ({ ...estimateRecipe(m), thumb: m.strMealThumb, fridgeScore }));
    return rankForDiet(estimates, meal, { filter: filter === 'all' ? undefined : filter, remainingKcal });
  }, [recipes, meal.kcal, meal.proteinG, filter, remainingKcal]); // eslint-disable-line react-hooks/exhaustive-deps

  const logServing = (r) =>
    safely(
      () =>
        addDiaryEntry({
          date: todayKey,
          meal: 'dinner',
          source: 'recipe',
          items: [{ name: r.name, kcal: Math.round(r.perServing.kcal), proteinG: Math.round(r.perServing.proteinG), fatG: Math.round(r.perServing.fatG), carbsG: Math.round(r.perServing.carbsG) }],
        }),
      'Logged to today’s diary',
    );

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-baseline mb-3 gap-2">
        <h2 className="h4 mb-0">Diet Recipes</h2>
        <small className="text-muted">
          Ranked for a meal of about {meal.kcal} kcal and {meal.proteinG} g protein
        </small>
      </div>

      {!plan && (
        <Alert variant="light" className="border small">
          Using a typical meal target. <Link to="/plan">Set up My Plan</Link> to rank recipes for your own targets.
        </Alert>
      )}
      {!fromFridge && !loading && (
        <Alert variant="light" className="border small">
          Showing sample recipes. <Link to="/fridge">Add items to your fridge</Link> to rank recipes that use them up.
        </Alert>
      )}

      <ButtonGroup className="mb-3 flex-wrap" aria-label="Filter recipes">
        {FILTERS.map(([key, label]) => (
          <Button
            key={key}
            variant={filter === key ? 'success' : 'outline-success'}
            size="sm"
            disabled={key === 'fits-today' && !plan}
            onClick={() => setFilter(key)}
          >
            {label}
            {key === 'fits-today' && plan ? ` (${Math.max(0, remainingKcal)} kcal)` : ''}
          </Button>
        ))}
      </ButtonGroup>

      {loading ? (
        <div className="text-center py-5">
          <Spinner animation="border" variant="success" />
          <div className="mt-2 text-muted">Estimating calories for your matches…</div>
        </div>
      ) : ranked.length === 0 ? (
        <Alert variant="info">No recipes match this filter.</Alert>
      ) : (
        <Row xs={1} sm={2} lg={3} className="g-3">
          {ranked.map((r) => (
            <Col key={r.id}>
              <RecipeCard
                r={r}
                meal={meal}
                canLog={canLog}
                onOpen={() => navigate(`/diet-recipes/${r.id}`)}
                onLog={() => logServing(r)}
              />
            </Col>
          ))}
        </Row>
      )}

      <p className="small text-muted mt-3">
        Estimates use USDA FoodData Central values and typical gram weights. TheMealDB doesn’t list servings, so each
        recipe is assumed to serve 4.
      </p>
      <RecipeModal mealId={mealId} onHide={() => navigate('/diet-recipes')} />
    </>
  );
}
