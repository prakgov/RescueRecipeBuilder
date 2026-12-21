import { useState } from 'react';
import { Alert, Button, Card, Col, Form, Modal, Row, Spinner, Tab, Tabs } from 'react-bootstrap';
import toast from 'react-hot-toast';
import { accountMessage, useAccount } from '../context/AccountContext.jsx';
import { MIN_PASSWORD_LENGTH } from '../lib/accounts/localAccountStore.js';
import { safely } from '../components/safely.js';

function CredentialsForm({ mode, onSubmit, busy }) {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const creating = mode === 'create';
  const mismatch = creating && confirm && confirm !== password;

  return (
    <Form
      onSubmit={(e) => {
        e.preventDefault();
        if (!mismatch) onSubmit(name, password);
      }}
    >
      <Form.Group className="mb-3" controlId={`${mode}-name`}>
        <Form.Label>Account name</Form.Label>
        <Form.Control value={name} onChange={(e) => setName(e.target.value)} autoComplete="username" required />
      </Form.Group>
      <Form.Group className="mb-3" controlId={`${mode}-password`}>
        <Form.Label>Password</Form.Label>
        <Form.Control
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={creating ? 'new-password' : 'current-password'}
          minLength={creating ? MIN_PASSWORD_LENGTH : undefined}
          required
        />
        {creating && <Form.Text>At least {MIN_PASSWORD_LENGTH} characters.</Form.Text>}
      </Form.Group>
      {creating && (
        <Form.Group className="mb-3" controlId="create-confirm">
          <Form.Label>Confirm password</Form.Label>
          <Form.Control
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            isInvalid={Boolean(mismatch)}
            required
          />
          <Form.Control.Feedback type="invalid">The passwords don’t match.</Form.Control.Feedback>
        </Form.Group>
      )}
      <Button type="submit" variant="success" disabled={busy}>
        {busy && <Spinner size="sm" className="me-2" />}
        {creating ? 'Create account' : 'Sign in'}
      </Button>
    </Form>
  );
}

function SignedOut() {
  const { create, signIn, busy } = useAccount();
  const handle = (action, success) => async (name, password) => {
    try {
      await action(name, password);
      toast.success(success);
    } catch (e) {
      toast.error(accountMessage(e));
    }
  };

  return (
    <Row className="justify-content-center">
      <Col md={8} lg={6}>
        <Card body>
          <Tabs defaultActiveKey="signin" className="mb-3" fill>
            <Tab eventKey="signin" title="Sign in">
              <CredentialsForm mode="signin" busy={busy} onSubmit={handle(signIn, 'Signed in')} />
            </Tab>
            <Tab eventKey="create" title="Create account">
              <CredentialsForm mode="create" busy={busy} onSubmit={handle(create, 'Account created')} />
            </Tab>
          </Tabs>
        </Card>
        <Alert variant="light" className="border small mt-3">
          <strong>Your account stays on this device.</strong> Your plan, diary, weigh-ins and permission choices are
          encrypted with a key made from your password. There’s no password reset: if you forget it, the data can’t be
          recovered. Signing out or closing the tab locks it again.
        </Alert>
      </Col>
    </Row>
  );
}

function Permissions() {
  const { preferences, setPreference } = useAccount();
  const [confirmOff, setConfirmOff] = useState(false);

  const setHealth = (on) => {
    if (!on) return setConfirmOff(true);
    safely(() => setPreference('healthData', true), 'Health data storage turned on');
  };

  return (
    <Card className="mb-3">
      <Card.Header as="h2" className="h6 mb-0">
        Permissions
      </Card.Header>
      <Card.Body>
        <Form.Check
          type="switch"
          id="pref-health"
          className="mb-1"
          label={<strong>Store my health data</strong>}
          checked={preferences.healthData}
          onChange={(e) => setHealth(e.target.checked)}
        />
        <p className="small text-muted ms-4">
          Needed for My Plan, Diary and Progress: your age, height, weight, meals and weigh-ins. Turning it off deletes
          them.
        </p>

        <Form.Group className="mb-1" controlId="pref-camera">
          <Form.Label className="fw-bold mb-1">Camera for “Snap a meal”</Form.Label>
          <Form.Select
            value={preferences.camera}
            onChange={(e) => safely(() => setPreference('camera', e.target.value), 'Camera choice saved')}
          >
            <option value="ask">Ask me each time</option>
            <option value="allowed">Allowed: open the camera straight away</option>
            <option value="never">Never: I’ll upload a photo instead</option>
          </Form.Select>
        </Form.Group>
        <p className="small text-muted">
          Photos are analysed on this device and never uploaded. Your browser will still ask for its own permission.
        </p>

        <Form.Check
          type="switch"
          id="pref-barcode"
          className="mb-1"
          label={<strong>Look up barcodes online</strong>}
          checked={preferences.barcodeLookup}
          onChange={(e) =>
            safely(() => setPreference('barcodeLookup', e.target.checked), e.target.checked ? 'Online lookup on' : 'Online lookup off')
          }
        />
        <p className="small text-muted ms-4 mb-0">
          Sends only the barcode number to Open Food Facts to get the product’s nutrition.
        </p>
      </Card.Body>

      <Modal show={confirmOff} onHide={() => setConfirmOff(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="h5">Turn off health data?</Modal.Title>
        </Modal.Header>
        <Modal.Body>This deletes your diet plan, diary and weigh-ins from this account. It can’t be undone.</Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setConfirmOff(false)}>
            Keep it
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setConfirmOff(false);
              safely(() => setPreference('healthData', false), 'Health data deleted');
            }}
          >
            Turn off and delete
          </Button>
        </Modal.Footer>
      </Modal>
    </Card>
  );
}

function DeleteAccount() {
  const { remove, busy } = useAccount();
  const [show, setShow] = useState(false);
  const [password, setPassword] = useState('');

  return (
    <>
      <Button variant="outline-danger" size="sm" onClick={() => setShow(true)}>
        Delete account
      </Button>
      <Modal show={show} onHide={() => setShow(false)} centered>
        <Form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await safely(() => remove(password), 'Account deleted')) setShow(false);
          }}
        >
          <Modal.Header closeButton>
            <Modal.Title className="h5">Delete this account?</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <p>Everything in it is removed from this device. Enter your password to confirm.</p>
            <Form.Control
              type="password"
              aria-label="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShow(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" disabled={busy}>
              Delete
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </>
  );
}

export default function AccountPage() {
  const { signedIn, username, signOut } = useAccount();

  return (
    <>
      <h2 className="h4 mb-3">Account</h2>
      {!signedIn ? (
        <SignedOut />
      ) : (
        <Row className="justify-content-center">
          <Col md={8} lg={6}>
            <Card body className="mb-3 d-flex">
              <div className="d-flex justify-content-between align-items-center">
                <span>
                  Signed in as <strong>{username}</strong>
                </span>
                <Button variant="outline-secondary" size="sm" onClick={signOut}>
                  Sign out
                </Button>
              </div>
            </Card>
            <Permissions />
            <div className="text-end">
              <DeleteAccount />
            </div>
          </Col>
        </Row>
      )}
    </>
  );
}
