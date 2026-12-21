import { useState } from 'react';
import { Button, Card, ListGroup } from 'react-bootstrap';
import CustomFoodForm from './CustomFoodForm.jsx';
import { SHAPE_LABELS } from '../lib/nutrition/customFoods.js';
import { safely } from './safely.js';
import { useAccount } from '../context/AccountContext.jsx';

/** The user's own foods: add, change or remove them. */
export default function MyFoods() {
  const { customFoods, addCustomFood, updateCustomFood, removeCustomFood } = useAccount();
  const [editing, setEditing] = useState(null); // 'new' | food id | null

  return (
    <Card className="mb-3 my-foods">
      <Card.Header className="d-flex justify-content-between align-items-center">
        <h3 className="h6 mb-0">My foods</h3>
        {editing !== 'new' && (
          <Button size="sm" variant="outline-success" onClick={() => setEditing('new')}>
            + Add a food
          </Button>
        )}
      </Card.Header>
      <Card.Body>
        {editing === 'new' && (
          <div className="mb-3">
            <CustomFoodForm
              idPrefix="new-food"
              onCancel={() => setEditing(null)}
              onSave={async (food) => {
                const ok = await safely(() => addCustomFood(food), `Added “${food.name.trim()}” to your foods`);
                if (ok) setEditing(null);
                return ok;
              }}
            />
          </div>
        )}
        {customFoods.length === 0 && editing !== 'new' ? (
          <p className="small text-body-secondary mb-0">
            Eat something the app doesn’t list? Add it here with its calories per 100 g. You can then pick it in{' '}
            <em>Snap a meal</em> or type it above.
          </p>
        ) : (
          <ListGroup variant="flush">
            {customFoods.map((food) => (
              <ListGroup.Item key={food.id} className="px-0">
                {editing === food.id ? (
                  <CustomFoodForm
                    idPrefix={`edit-${food.id}`}
                    initial={food}
                    onCancel={() => setEditing(null)}
                    onSave={async (next) => {
                      const ok = await safely(() => updateCustomFood(food.id, next), 'Food updated');
                      if (ok) setEditing(null);
                      return ok;
                    }}
                  />
                ) : (
                  <div className="d-flex justify-content-between align-items-start gap-2">
                    <div>
                      <div className="fw-semibold">{food.name}</div>
                      <div className="small text-body-secondary">
                        {food.kcal} kcal · {food.proteinG} g protein · {food.fatG} g fat · {food.carbsG} g carbs per 100 g ·{' '}
                        {SHAPE_LABELS[food.shape].split(' (')[0].toLowerCase()}
                      </div>
                    </div>
                    <div className="d-flex gap-1 flex-shrink-0">
                      <Button size="sm" variant="link" onClick={() => setEditing(food.id)}>
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="link"
                        className="text-danger"
                        aria-label={`Remove ${food.name}`}
                        onClick={() => safely(() => removeCustomFood(food.id), `Removed “${food.name}”. Meals you already logged stay as they are.`)}
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                )}
              </ListGroup.Item>
            ))}
          </ListGroup>
        )}
      </Card.Body>
    </Card>
  );
}
