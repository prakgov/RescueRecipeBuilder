import { expect } from 'vitest';
import { runFeature } from './support/gherkin.js';
import { HOME_FEATURES } from '../src/content/features.js';
import { GUIDE_SECTIONS } from '../src/content/guide.js';
import { MENU, ROUTES } from '../src/content/menu.js';
import { FEEDBACK_EMAIL, buildFeedbackEmail } from '../src/lib/feedback.js';

const menuRoutes = () => MENU.flatMap((m) => (m.items ? m.items : [m])).map((m) => m.to);

/** The body as a mail app would see it, decoded from the mailto link. */
function decodedBody(w) {
  const query = w.email.href.split('?')[1];
  const body = query.split('&').find((p) => p.startsWith('body='));
  return decodeURIComponent(body.slice(5));
}

runFeature(
  'features/home-guide-feedback.feature',
  [
    ['I look at the home page features', (w) => (w.features = HOME_FEATURES)],
    [
      'I see {string}, {string} and {string}',
      (w, a, b, c) => expect(w.features.map((f) => f.name)).toEqual([a, b, c]),
    ],
    [
      'each feature links to a screen of the app',
      (w) => {
        for (const f of w.features) expect(ROUTES, f.name).toContain(f.route);
      },
    ],
    [
      'each feature links to its section of the guide',
      (w) => {
        const ids = GUIDE_SECTIONS.map((s) => s.id);
        for (const f of w.features) expect(ids, f.name).toContain(f.guide);
      },
    ],

    ["I look at the guide's sections", (w) => (w.sections = GUIDE_SECTIONS)],
    [
      'every screen in the menu is explained in the guide',
      (w) => {
        const covered = new Set(w.sections.flatMap((s) => s.routes ?? []));
        for (const route of menuRoutes()) expect([...covered], route).toContain(route);
      },
    ],
    [
      'every guide section has a unique link name',
      (w) => {
        const ids = w.sections.map((s) => s.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
      },
    ],
    [
      'the guide has a section about {string}',
      (w, topic) => expect(w.sections.some((s) => s.title.toLowerCase().includes(topic))).toBe(true),
    ],

    ['I am signed in as {string}', (w, name) => (w.context.username = name)],
    ['I choose the feedback type {string}', (w, type) => (w.form.type = type)],
    [
      'I write {string}',
      (w, text) => (w.form.message = text === '2001 characters' ? 'x'.repeat(2001) : text),
    ],
    ['I rate the app {int} out of 5', (w, n) => (w.form.rating = n)],
    ['I leave {string} for a reply', (w, email) => (w.form.replyTo = email)],
    ['I agree to include app details', (w) => (w.form.includeDetails = true)],
    [
      'I send the feedback',
      (w) => {
        w.error = null;
        try {
          w.email = buildFeedbackEmail(w.form, w.context);
        } catch (e) {
          w.error = e;
        }
      },
    ],

    ['an email is drafted to the feedback address', (w) => expect(w.email.href.startsWith(`mailto:${FEEDBACK_EMAIL}?`)).toBe(true)],
    ['its subject is {string}', (w, subject) => expect(w.email.subject).toBe(subject)],
    ['its body includes {string}', (w, text) => expect(decodedBody(w)).toContain(text)],
    ['its body does not include {string}', (w, text) => expect(decodedBody(w)).not.toContain(text)],
    ['sending fails with {string}', (w, code) => expect(w.error?.code).toBe(code)],
  ],
  {
    world: () => ({
      form: { type: 'Other', message: '', rating: null, replyTo: '', includeDetails: false },
      context: { page: '#/feedback', userAgent: 'TestBrowser/1.0', language: 'en-GB', screen: '1200x900' },
    }),
  },
);
