import { useState } from 'react';
import { Alert, Button, Card, Col, Form, Modal, Row, Spinner, Tab, Tabs } from 'react-bootstrap';
import toast from 'react-hot-toast';
import { ACCOUNT_MESSAGES, accountMessage, useAccount } from '../context/AccountContext.jsx';
import { MIN_PASSWORD_LENGTH } from '../lib/accounts/localAccountStore.js';
import { safely } from '../components/safely.js';

function CredentialsForm({ mode, onSubmit, busy }) {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [remember, setRemember] = useState(true);
  const creating = mode === 'create';
  const mismatch = creating && confirm && confirm !== password;

  return (
    <Form
      onSubmit={(e) => {
        e.preventDefault();
        if (!mismatch) onSubmit(name, password, { remember });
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
      <Form.Group className="mb-3" controlId={`${mode}-remember`}>
        <Form.Check
          className="remember-me"
          checked={remember}
          onChange={(e) => setRemember(e.target.checked)}
          label="Keep me signed in on this device"
        />
        <Form.Text>Until you sign out or don’t use FridgeSaver for a week. Untick this on a shared device.</Form.Text>
      </Form.Group>
      <Button type="submit" variant="success" disabled={busy}>
        {busy && <Spinner size="sm" className="me-2" />}
        {creating ? 'Create account' : 'Sign in'}
      </Button>
    </Form>
  );
}

function RecoverForm({ onRecover, busy }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const mismatch = confirm && confirm !== password;

  return (
    <Form
      onSubmit={(e) => {
        e.preventDefault();
        if (!mismatch) onRecover(name, code, password);
      }}
    >
      <p className="small text-muted">
        Use one of the recovery codes you saved when you made the account. It works once, and you’ll get a new one to
        replace it.
      </p>
      <Form.Group className="mb-3" controlId="recover-name">
        <Form.Label>Account name</Form.Label>
        <Form.Control value={name} onChange={(e) => setName(e.target.value)} autoComplete="username" required />
      </Form.Group>
      <Form.Group className="mb-3" controlId="recover-code">
        <Form.Label>Recovery code</Form.Label>
        <Form.Control
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="XXXX-XXXX-XXXX-XXXX"
          className="font-monospace"
          autoComplete="off"
          spellCheck={false}
          required
        />
      </Form.Group>
      <Form.Group className="mb-3" controlId="recover-password">
        <Form.Label>New password</Form.Label>
        <Form.Control
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          required
        />
        <Form.Text>At least {MIN_PASSWORD_LENGTH} characters.</Form.Text>
      </Form.Group>
      <Form.Group className="mb-3" controlId="recover-confirm">
        <Form.Label>Confirm new password</Form.Label>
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
      <Button type="submit" variant="success" disabled={busy}>
        {busy && <Spinner size="sm" className="me-2" />}
        Recover account
      </Button>
    </Form>
  );
}

function SignedOut() {
  const { create, signIn, recover, busy } = useAccount();
  const [tab, setTab] = useState('signin');
  const handle = (action, success) => async (...args) => {
    try {
      await action(...args);
      toast.success(success);
    } catch (e) {
      // A wrong code gets its own wording; wrong name or code look the same on purpose.
      toast.error(action === recover && e.code === 'invalid-credentials' ? ACCOUNT_MESSAGES['invalid-recovery'] : accountMessage(e));
    }
  };

  return (
    <Row className="justify-content-center">
      <Col md={8} lg={6}>
        <Card body>
          <Tabs activeKey={tab} onSelect={(k) => setTab(k)} className="mb-3" fill>
            <Tab eventKey="signin" title="Sign in">
              <CredentialsForm mode="signin" busy={busy} onSubmit={handle(signIn, 'Signed in')} />
              <Button variant="link" size="sm" className="px-0 mt-2" onClick={() => setTab('recover')}>
                Forgot your password?
              </Button>
            </Tab>
            <Tab eventKey="create" title="Create account">
              <CredentialsForm mode="create" busy={busy} onSubmit={handle(create, 'Account created')} />
            </Tab>
            <Tab eventKey="recover" title="Forgot password">
              <RecoverForm busy={busy} onRecover={handle(recover, 'Password changed. You’re signed in.')} />
            </Tab>
          </Tabs>
        </Card>
        <Alert variant="light" className="border small mt-3">
          <strong>Your account stays on this device.</strong> Your plan, diary, weigh-ins and permission choices are
          encrypted. When you create the account you get 8 one-time recovery codes: keep them offline, and if you forget
          your password, a code lets you set a new one. Without your password or a code, the data can’t be recovered.
          If you choose to stay signed in, the device remembers you until you sign out or a week passes without using
          the app; otherwise closing the tab locks your data again.
        </Alert>
      </Col>
    </Row>
  );
}

function RecoveryCodesCard() {
  const { recoveryCodeCount, regenerateCodes, busy } = useAccount();
  const [confirm, setConfirm] = useState(false);

  return (
    <Card className="mb-3">
      <Card.Header as="h2" className="h6 mb-0">
        Recovery codes
      </Card.Header>
      <Card.Body>
        <p className="small mb-2">
          <strong>{recoveryCodeCount}</strong> one-time codes can reset your password. A used code is replaced
          automatically.
        </p>
        <Button variant="outline-secondary" size="sm" onClick={() => setConfirm(true)} disabled={busy}>
          Make a new set of codes
        </Button>
      </Card.Body>
      <Modal show={confirm} onHide={() => setConfirm(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="h5">Make new recovery codes?</Modal.Title>
        </Modal.Header>
        <Modal.Body>Your current codes will stop working. Do this if you’ve lost them or think someone saw them.</Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setConfirm(false)}>
            Cancel
          </Button>
          <Button
            variant="success"
            onClick={() => {
              setConfirm(false);
              safely(regenerateCodes);
            }}
          >
            Make new codes
          </Button>
        </Modal.Footer>
      </Modal>
    </Card>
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

function RememberSwitch() {
  const { rememberedUntil, setRemember } = useAccount();
  const until = rememberedUntil ? new Date(rememberedUntil).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : null;
  return (
    <div className="mt-2">
      <Form.Check
        type="switch"
        id="remember-switch"
        checked={Boolean(rememberedUntil)}
        onChange={(e) => safely(() => setRemember(e.target.checked), e.target.checked ? 'This device will keep you signed in' : 'This device won’t keep you signed in')}
        label="Keep me signed in on this device"
      />
      <div className="small text-body-secondary ms-4 ps-2">
        {until
          ? `Using the app keeps you signed in. If you don’t use it until ${until}, you’ll be signed out.`
          : 'Off: closing or reloading the tab signs you out.'}
      </div>
    </div>
  );
}

export default function AccountPage() {
  const { signedIn, username, signOut, restoring } = useAccount();

  return (
    <>
      <h2 className="h4 mb-3">Account</h2>
      {restoring ? (
        <div className="text-center py-5">
          <Spinner animation="border" variant="success" role="status" aria-label="Opening your account" />
        </div>
      ) : !signedIn ? (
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
              <RememberSwitch />
            </Card>
            <Permissions />
            <RecoveryCodesCard />
            <div className="text-end">
              <DeleteAccount />
            </div>
          </Col>
        </Row>
      )}
    </>
  );
}
