// Feedback by email. There's no backend, so the form drafts an email in the
// user's mail app. The address is a placeholder until a real inbox exists.

/** Placeholder address (example.com is reserved for examples by RFC 2606). */
export const FEEDBACK_EMAIL = 'feedback@example.com';
export const FEEDBACK_TYPES = ['Bug', 'Idea', 'Question', 'Other'];
export const MAX_MESSAGE = 2000;
const SUBJECT_PREVIEW = 40;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class FeedbackError extends Error {
  constructor(code) {
    super(code);
    this.name = 'FeedbackError';
    this.code = code;
  }
}

function preview(text) {
  const oneLine = text.replace(/\s+/g, ' ').trim();
  if (oneLine.length <= SUBJECT_PREVIEW) return oneLine;
  const cut = oneLine.slice(0, SUBJECT_PREVIEW);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : SUBJECT_PREVIEW)}…`;
}

/**
 * @param form    { type, message, rating?, replyTo?, includeDetails? }
 * @param context { page, userAgent, language, screen } — anything else (such as an account name) is ignored
 * @returns { to, subject, body, href }
 */
export function buildFeedbackEmail(form, context = {}) {
  const message = String(form.message ?? '').trim();
  const replyTo = String(form.replyTo ?? '').trim();
  if (!message) throw new FeedbackError('message-required');
  if (message.length > MAX_MESSAGE) throw new FeedbackError('message-too-long');
  if (replyTo && !EMAIL_RE.test(replyTo)) throw new FeedbackError('invalid-email');

  const type = FEEDBACK_TYPES.includes(form.type) ? form.type : 'Other';
  const subject = `[FridgeSaver] ${type}: ${preview(message)}`;
  const lines = [`Type: ${type}`];
  if (form.rating) lines.push(`Rating: ${form.rating}/5`);
  if (replyTo) lines.push(`Reply to: ${replyTo}`);
  lines.push('', message);
  if (form.includeDetails) {
    // Only these technical details; never account names or health data.
    lines.push('', '---', `Page: ${context.page ?? ''}`, `Browser: ${context.userAgent ?? ''}`);
    if (context.language) lines.push(`Language: ${context.language}`);
    if (context.screen) lines.push(`Screen: ${context.screen}`);
  }
  const body = lines.join('\n');
  const href = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { to: FEEDBACK_EMAIL, subject, body, href };
}
