import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, Form, Button, ButtonGroup, ToggleButton, Alert } from 'react-bootstrap';
import toast from 'react-hot-toast';
import { buildFeedbackEmail, FeedbackError, FEEDBACK_EMAIL, FEEDBACK_TYPES, MAX_MESSAGE } from '../lib/feedback.js';

const ERRORS = {
  'message-required': 'Please write a message.',
  'message-too-long': `Please keep it under ${MAX_MESSAGE} characters.`,
  'invalid-email': 'That reply address doesn’t look like an email. Leave it empty if you don’t want a reply.',
};

const EMPTY = { type: 'Idea', message: '', rating: null, replyTo: '', includeDetails: false };

function techContext() {
  return {
    page: window.location.hash || '#/',
    userAgent: navigator.userAgent,
    language: navigator.language,
    screen: `${window.screen.width}x${window.screen.height}`,
  };
}

export default function FeedbackPage() {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState(null);
  const [draft, setDraft] = useState(null);
  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setError(null); };

  function submit(e) {
    e.preventDefault();
    try {
      const email = buildFeedbackEmail(form, techContext());
      setDraft(email);
      window.location.href = email.href;
    } catch (err) {
      if (err instanceof FeedbackError) setError(ERRORS[err.code]);
      else throw err;
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(`To: ${draft.to}\nSubject: ${draft.subject}\n\n${draft.body}`);
      toast.success('Copied. Paste it into an email.');
    } catch {
      toast.error('Couldn’t copy. Select the text and copy it yourself.');
    }
  }

  return (
    <Card className="mx-auto shadow-sm" style={{ maxWidth: '40rem' }}>
      <Card.Body>
        <h1 className="h4">Send feedback</h1>
        <p className="small text-body-secondary">
          Tell us what works, what doesn’t, or what you’d like next. This opens an email in your mail app,
          addressed to <code>{FEEDBACK_EMAIL}</code>, for you to check and send. Nothing is sent from the app.
        </p>

        <Form noValidate onSubmit={submit}>
          <Form.Group className="mb-3">
            <Form.Label id="fb-type-label">What is it about?</Form.Label>
            <div>
              <ButtonGroup aria-labelledby="fb-type-label">
                {FEEDBACK_TYPES.map((t) => (
                  <ToggleButton
                    key={t} id={`fb-type-${t}`} type="radio" name="fb-type" value={t}
                    variant="outline-success" checked={form.type === t}
                    onChange={() => set({ type: t })}
                  >{t}</ToggleButton>
                ))}
              </ButtonGroup>
            </div>
          </Form.Group>

          <Form.Group className="mb-3" controlId="fb-message">
            <Form.Label>Message</Form.Label>
            <Form.Control
              as="textarea" rows={5} value={form.message} maxLength={MAX_MESSAGE}
              onChange={(e) => set({ message: e.target.value })}
              isInvalid={error === ERRORS['message-required'] || error === ERRORS['message-too-long']}
            />
            <Form.Text>{form.message.length}/{MAX_MESSAGE}</Form.Text>
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label id="fb-rating-label">How do you like FridgeSaver? <span className="text-body-secondary">(optional)</span></Form.Label>
            <div role="radiogroup" aria-labelledby="fb-rating-label" className="d-flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <Button
                  key={n} size="sm" role="radio" aria-checked={form.rating === n}
                  aria-label={`${n} out of 5`}
                  variant={form.rating >= n ? 'warning' : 'outline-secondary'}
                  onClick={() => set({ rating: form.rating === n ? null : n })}
                >★</Button>
              ))}
            </div>
          </Form.Group>

          <Form.Group className="mb-3" controlId="fb-reply">
            <Form.Label>Your email, if you’d like a reply <span className="text-body-secondary">(optional)</span></Form.Label>
            <Form.Control
              type="email" value={form.replyTo} onChange={(e) => set({ replyTo: e.target.value })}
              isInvalid={error === ERRORS['invalid-email']}
            />
          </Form.Group>

          <Form.Check
            className="mb-3" id="fb-details"
            label="Include technical details (the page and your browser). Never your account or health data."
            checked={form.includeDetails} onChange={(e) => set({ includeDetails: e.target.checked })}
          />

          {error && <Alert variant="danger" className="py-2 small">{error}</Alert>}

          <Button type="submit" variant="success">Write email</Button>
        </Form>

        {draft && (
          <Alert variant="info" className="mt-3 small mb-0">
            <p className="mb-2">
              Didn’t your mail app open? Copy the message and email it to <code>{draft.to}</code>.
            </p>
            <pre className="feedback-draft small mb-2">{`Subject: ${draft.subject}\n\n${draft.body}`}</pre>
            <Button size="sm" variant="primary" href={draft.href} className="feedback-mailto">Open email again</Button>{' '}
            <Button size="sm" variant="outline-primary" onClick={copy}>Copy message</Button>{' '}
            <Button size="sm" variant="link" onClick={() => { setForm(EMPTY); setDraft(null); }}>Start again</Button>
          </Alert>
        )}

        <p className="small mt-3 mb-0">
          Looking for help? Try the <Link to="/guide">guide book</Link> first.
        </p>
      </Card.Body>
    </Card>
  );
}
