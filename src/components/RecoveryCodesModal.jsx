import { useState } from 'react';
import { Alert, Button, Form, Modal } from 'react-bootstrap';
import toast from 'react-hot-toast';
import { useAccount } from '../context/AccountContext.jsx';

function download(username, codes) {
  const text = [
    `FridgeSaver recovery codes for "${username}"`,
    `Made ${new Date().toLocaleString()}`,
    '',
    'Each code works once. After you use one, the app gives you a new one to replace it.',
    'Keep these somewhere safe and offline, away from this device.',
    '',
    ...codes,
    '',
  ].join('\n');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `fridgesaver-recovery-${username}.txt` });
  a.click();
  URL.revokeObjectURL(url);
}

/** Shows newly made recovery codes once, until the user says they've saved them. */
export default function RecoveryCodesModal() {
  const { username, newRecoveryCodes: codes, dismissCodes } = useAccount();
  const [saved, setSaved] = useState(false);
  if (!codes?.length) return null;
  const single = codes.length === 1;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(codes.join('\n'));
      toast.success('Copied');
    } catch {
      toast.error('Couldn’t copy. Select the codes and copy them instead.');
    }
  };

  return (
    <Modal show backdrop="static" keyboard={false} centered>
      <Modal.Header>
        <Modal.Title className="h5">{single ? 'Your replacement recovery code' : 'Save your recovery codes'}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p className="small">
          {single
            ? 'The code you just used no longer works. Here’s a new one to replace it, so you still have 8.'
            : 'If you forget your password, one of these codes lets you set a new one without losing anything. Each code works once, and a used code is replaced with a fresh one.'}
        </p>
        <ol className={`recovery-codes font-monospace ${single ? 'list-unstyled' : ''}`} aria-label="Recovery codes">
          {codes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ol>
        <Alert variant="warning" className="small py-2">
          This is the only time {single ? 'this code is' : 'these codes are'} shown. Store {single ? 'it' : 'them'} offline,
          for example printed or in a password manager.
        </Alert>
        <div className="d-flex gap-2 mb-3">
          <Button variant="outline-secondary" size="sm" onClick={copy}>
            Copy
          </Button>
          <Button variant="outline-secondary" size="sm" onClick={() => download(username, codes)}>
            Download .txt
          </Button>
        </div>
        <Form.Check
          id="codes-saved"
          label={single ? 'I’ve saved this code' : 'I’ve saved these codes'}
          checked={saved}
          onChange={(e) => setSaved(e.target.checked)}
        />
      </Modal.Body>
      <Modal.Footer>
        <Button
          variant="success"
          disabled={!saved}
          onClick={() => {
            setSaved(false);
            dismissCodes();
          }}
        >
          Done
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
