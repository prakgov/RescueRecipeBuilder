import { lazy, Suspense, useEffect, useState } from 'react';
import { Routes, Route, NavLink, Navigate } from 'react-router-dom';
import { Navbar, Nav, NavDropdown, Container, Alert, Badge, Spinner } from 'react-bootstrap';
import { Toaster } from 'react-hot-toast';
import FridgePage from './pages/FridgePage.jsx';
import MatchesPage from './pages/MatchesPage.jsx';
import SavedPage from './pages/SavedPage.jsx';
// Diet pages load on first visit, so the fridge screens stay as light as before.
const AccountPage = lazy(() => import('./pages/AccountPage.jsx'));
const PlanPage = lazy(() => import('./pages/PlanPage.jsx'));
const DiaryPage = lazy(() => import('./pages/DiaryPage.jsx'));
const ProgressPage = lazy(() => import('./pages/ProgressPage.jsx'));
const DietRecipesPage = lazy(() => import('./pages/DietRecipesPage.jsx'));
const HomePage = lazy(() => import('./pages/HomePage.jsx'));
const GuidePage = lazy(() => import('./pages/GuidePage.jsx'));
const FeedbackPage = lazy(() => import('./pages/FeedbackPage.jsx'));
import { apiState } from './api/mealdb.js';
import { useFridge } from './context/FridgeContext.jsx';
import { useAccount } from './context/AccountContext.jsx';
import RecoveryCodesModal from './components/RecoveryCodesModal.jsx';
import { MENU } from './content/menu.js';
import ThemeSwitcher from './components/ThemeSwitcher.jsx';
import UpdatePrompt from './components/UpdatePrompt.jsx';

export default function App() {
  const [offline, setOffline] = useState(apiState.offline);
  const { fridge } = useFridge();
  const { username } = useAccount();

  // Two menu entries show live state: the fridge count and who's signed in.
  const navLabel = (m) => {
    if (m.to === '/fridge') return <>{m.label} <Badge bg="light" text="dark">{fridge.length}</Badge></>;
    if (m.to === '/account') return username ? `👤 ${username}` : 'Sign in';
    return m.label;
  };

  useEffect(() => {
    apiState.listeners.add(setOffline);
    return () => apiState.listeners.delete(setOffline);
  }, []);

  return (
    // Full-height flex column so the footer sits at the bottom even on short pages.
    <div className="d-flex flex-column min-vh-100">
      <Navbar data-bs-theme="dark" expand="md" collapseOnSelect className="mb-4 app-navbar">
        <Container>
          <Navbar.Brand as={NavLink} to="/" end>
            🥕 FridgeSaver
          </Navbar.Brand>
          <Navbar.Toggle aria-controls="main-nav" />
          <Navbar.Collapse id="main-nav">
            <Nav className="ms-auto">
              {MENU.map((m) =>
                m.items ? (
                  <NavDropdown key={m.id} title={m.label} id={m.id} align="end">
                    {m.items.map((it) => (
                      <NavDropdown.Item key={it.to} as={NavLink} to={it.to} eventKey={it.to}>
                        {it.label}
                      </NavDropdown.Item>
                    ))}
                  </NavDropdown>
                ) : (
                  <Nav.Link key={m.to} as={NavLink} to={m.to} eventKey={m.to}>
                    {navLabel(m)}
                  </Nav.Link>
                ),
              )}
              <ThemeSwitcher />
            </Nav>
          </Navbar.Collapse>
        </Container>
      </Navbar>

      <Container className="pb-5 flex-grow-1">
        {offline && (
          <Alert variant="warning" className="small">
            Couldn't reach TheMealDB, so you're seeing a small <strong>offline sample</strong> of recipes.
            Live results will return when the connection does.
          </Alert>
        )}
        <Suspense fallback={<div className="text-center py-5"><Spinner animation="border" variant="success" /></div>}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/guide" element={<GuidePage />} />
          <Route path="/feedback" element={<FeedbackPage />} />
          <Route path="/fridge" element={<FridgePage />} />
          <Route path="/matches" element={<MatchesPage />} />
          <Route path="/matches/:mealId" element={<MatchesPage />} />
          <Route path="/saved" element={<SavedPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/plan" element={<PlanPage />} />
          <Route path="/diary" element={<DiaryPage />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="/diet-recipes" element={<DietRecipesPage />} />
          <Route path="/diet-recipes/:mealId" element={<DietRecipesPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </Container>
      {/* AGPL-3.0 §13: users of a network-served app must be offered the source, hence the link. */}
      <footer className="border-top py-3 text-center text-body-secondary small">
        <Container>
          © 2026 Prakirth Govardhanam ·{' '}
          Licensed under{' '}
          <a
            href="https://github.com/prakgov/RescueRecipeBuilder/blob/main/LICENSE"
            target="_blank"
            rel="noopener noreferrer"
          >
            AGPL-3.0-or-later
          </a>{' '}
          ·{' '}
          <a
            href="https://github.com/prakgov/RescueRecipeBuilder"
            target="_blank"
            rel="noopener noreferrer"
          >
            Source code
          </a>{' '}
          ·{' '}
          <a
            href="https://prakirth-govardhanam.netlify.app/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Broken on purpose
          </a>
        </Container>
      </footer>
      <RecoveryCodesModal />
      <UpdatePrompt />
      <Toaster position="bottom-center" />
    </div>
  );
}
