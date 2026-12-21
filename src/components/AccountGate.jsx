import { Link } from 'react-router-dom';
import { Button, Card, Spinner } from 'react-bootstrap';
import { useAccount } from '../context/AccountContext.jsx';

/** Shows its children only when signed in (and, if asked, with health data consent). */
export default function AccountGate({ children, needsHealthConsent = false, what = 'this' }) {
  const { signedIn, preferences, restoring } = useAccount();
  if (restoring) {
    return (
      <div className="text-center py-5">
        <Spinner animation="border" variant="success" role="status" aria-label="Opening your account" />
      </div>
    );
  }
  if (!signedIn) {
    return (
      <Card body className="text-center">
        <p className="mb-3">Sign in or create an account on this device to use {what}.</p>
        <Button as={Link} to="/account" variant="success">
          Go to Account
        </Button>
      </Card>
    );
  }
  if (needsHealthConsent && !preferences.healthData) {
    return (
      <Card body className="text-center">
        <p className="mb-2">
          {what[0].toUpperCase() + what.slice(1)} stores health data (your body measurements, meals and weight).
        </p>
        <p className="mb-3 text-muted small">It stays encrypted on this device. You can turn it off any time, which deletes it.</p>
        <Button as={Link} to="/account" variant="success">
          Review permissions in Account
        </Button>
      </Card>
    );
  }
  return children;
}
