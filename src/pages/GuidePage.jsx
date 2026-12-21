import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Accordion, Row, Col, Nav } from 'react-bootstrap';
import { GUIDE_SECTIONS, FAQ } from '../content/guide.js';
import { MENU } from '../content/menu.js';

const LABELS = Object.fromEntries(MENU.flatMap((m) => (m.items ? m.items : [m])).map((m) => [m.to, m.label]));

export default function GuidePage() {
  const { hash } = useLocation();
  const target = hash.replace('#', '');
  const [open, setOpen] = useState(target || GUIDE_SECTIONS[0].id);

  // HashRouter owns the URL's own hash, so a link like /guide#diet-planner
  // arrives as location.hash; open that section and scroll it into view.
  useEffect(() => {
    if (!target) return;
    setOpen(target);
    const el = document.getElementById(target);
    if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  }, [target]);

  return (
    <Row className="g-4">
      <Col lg={3}>
        <nav aria-label="Guide contents" className="guide-toc position-sticky">
          <h1 className="h4">Guide book</h1>
          <Nav className="flex-column small">
            {GUIDE_SECTIONS.map((s) => (
              <Nav.Link key={s.id} as={Link} to={`/guide#${s.id}`} className="px-0 py-1" active={open === s.id}>
                {s.icon} {s.title}
              </Nav.Link>
            ))}
            <Nav.Link as={Link} to="/guide#faq" className="px-0 py-1">❓ Questions</Nav.Link>
          </Nav>
        </nav>
      </Col>
      <Col lg={9}>
        <Accordion activeKey={open} onSelect={(k) => setOpen(k)}>
          {GUIDE_SECTIONS.map((s) => (
            <Accordion.Item eventKey={s.id} key={s.id} id={s.id} className="guide-section">
              <Accordion.Header as="h2">
                <span aria-hidden="true" className="me-2">{s.icon}</span>{s.title}
              </Accordion.Header>
              <Accordion.Body>
                <p className="lead fs-6">{s.summary}</p>
                <ol>
                  {s.steps.map((t) => <li key={t} className="mb-1">{t}</li>)}
                </ol>
                {s.tips.length > 0 && (
                  <div className="guide-tips small rounded p-2 mb-2">
                    {s.tips.map((t) => <p key={t} className="mb-1">💡 {t}</p>)}
                  </div>
                )}
                {s.routes.length > 0 && (
                  <p className="small mb-0">
                    Go to:{' '}
                    {s.routes.map((r, i) => (
                      <span key={r}>{i > 0 && ' · '}<Link to={r}>{LABELS[r]}</Link></span>
                    ))}
                  </p>
                )}
              </Accordion.Body>
            </Accordion.Item>
          ))}
        </Accordion>

        <section id="faq" className="mt-4">
          <h2 className="h5">Questions</h2>
          {FAQ.map((f) => (
            <details key={f.q} className="mb-2">
              <summary className="fw-semibold">{f.q}</summary>
              <p className="mt-1 mb-0 small">{f.a}</p>
            </details>
          ))}
        </section>
      </Col>
    </Row>
  );
}
