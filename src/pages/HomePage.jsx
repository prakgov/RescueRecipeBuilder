import { Link } from 'react-router-dom';
import { Row, Col, Card, Button } from 'react-bootstrap';
import { HOME_FEATURES } from '../content/features.js';
import { useAccount } from '../context/AccountContext.jsx';

export default function HomePage() {
  const { username } = useAccount();

  return (
    <>
      <section className="home-hero text-center py-4 mb-4">
        <h1 className="display-6 fw-semibold">
          {username ? `Welcome back, ${username}` : 'Cook more, waste less, eat to your goals'}
        </h1>
        <p className="lead text-body-secondary mb-0">
          FridgeSaver turns what’s in your fridge into meals, and helps you plan and count what you eat.
        </p>
      </section>

      <Row xs={1} md={3} className="g-4 mb-4">
        {HOME_FEATURES.map((f) => (
          <Col key={f.id}>
            <Card className="h-100 shadow-sm feature-card" data-feature={f.id}>
              <Card.Body className="d-flex flex-column">
                <div className="feature-icon" aria-hidden="true">{f.icon}</div>
                <Card.Title as="h2" className="h5">{f.name}</Card.Title>
                <Card.Subtitle className="mb-3 text-body-secondary">{f.tagline}</Card.Subtitle>
                <ul className="small ps-3 flex-grow-1">
                  {f.points.map((p) => <li key={p}>{p}</li>)}
                </ul>
                <div className="d-flex flex-wrap gap-2">
                  <Button as={Link} to={f.route} variant="success">{f.cta}</Button>
                  <Button as={Link} to={`/guide#${f.guide}`} variant="outline-secondary">How it works</Button>
                </div>
              </Card.Body>
            </Card>
          </Col>
        ))}
      </Row>

      <p className="text-center small text-body-secondary">
        New here? Read the <Link to="/guide">guide book</Link>. Got an idea or found a bug?{' '}
        <Link to="/feedback">Send feedback</Link>.
      </p>
    </>
  );
}
