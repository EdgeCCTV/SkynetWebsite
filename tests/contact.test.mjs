import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import {
  buildEmailContent,
  createHandler,
  resetRateLimitsForTest,
} from '../api/contact.js';

function makeRes() {
  const headers = new Map();
  let statusCode = 200;
  let body = undefined;
  let ended = false;
  return {
    setHeader(k, v) {
      headers.set(String(k).toLowerCase(), String(v));
    },
    getHeader(k) {
      return headers.get(String(k).toLowerCase());
    },
    status(code) {
      statusCode = code;
      return this;
    },
    json(obj) {
      body = obj;
      ended = true;
      return this;
    },
    send(val) {
      body = val;
      ended = true;
      return this;
    },
    end() {
      ended = true;
      return this;
    },
    get statusCode() {
      return statusCode;
    },
    get body() {
      return body;
    },
    get ended() {
      return ended;
    },
  };
}

function makeReq({ method = 'POST', headers = {}, body = {} } = {}) {
  const normalized = {};
  for (const [k, v] of Object.entries(headers)) normalized[k.toLowerCase()] = v;
  return {
    method,
    headers: {
      host: 'skynetmonitoring.com',
      origin: 'https://skynetmonitoring.com',
      'content-type': 'application/json',
      accept: 'application/json',
      'x-forwarded-for': '203.0.113.10',
      ...normalized,
    },
    body,
    socket: { remoteAddress: '203.0.113.10' },
  };
}

const VALID_ENV = {
  SMTP_USER: 'noreply@example.com',
  SMTP_PASS: 'app-password-placeholder',
};

const VALID_BODY = {
  name: 'Jane Doe',
  company: 'Acme Security',
  email: 'jane@acme.example',
  phone: '(678) 555-0199',
  property_type: 'commercial',
  message: 'Need 24/7 monitoring for 12 cameras.',
  source_page: '/about/',
  _honey: '',
};

beforeEach(() => {
  resetRateLimitsForTest();
});

test('rejects non-POST with 405 and Allow: POST', async () => {
  const handler = createHandler({ env: VALID_ENV });
  const res = makeRes();
  await handler(makeReq({ method: 'GET' }), res);
  assert.equal(res.statusCode, 405);
  assert.equal(res.getHeader('allow'), 'POST');
  assert.equal(res.getHeader('cache-control'), 'no-store');
  assert.equal(res.body.ok, false);
});

test('rejects cross-origin Origin and sec-fetch-site: cross-site with 403', async () => {
  const handler = createHandler({ env: VALID_ENV });
  const r1 = makeRes();
  await handler(makeReq({ headers: { origin: 'https://evil.example' }, body: VALID_BODY }), r1);
  assert.equal(r1.statusCode, 403);

  const r2 = makeRes();
  await handler(makeReq({ headers: { 'sec-fetch-site': 'cross-site' }, body: VALID_BODY }), r2);
  assert.equal(r2.statusCode, 403);
});

test('honeypot returns 200 ok without calling sendMail', async () => {
  let called = false;
  const handler = createHandler({
    env: VALID_ENV,
    createTransport: () => ({ sendMail: async () => { called = true; } }),
  });
  const res = makeRes();
  await handler(makeReq({ body: { ...VALID_BODY, _honey: 'spam-bot' } }), res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { ok: true });
  assert.equal(called, false);
});

test('validates required fields and rejects CRLF in email', async () => {
  const handler = createHandler({ env: VALID_ENV });
  for (const patch of [
    { name: 'A' },
    { email: 'not-an-email' },
    { email: 'jane@acme.example\r\nBcc: evil@example.com' },
    { phone: '123' },
  ]) {
    const res = makeRes();
    await handler(makeReq({ body: { ...VALID_BODY, ...patch } }), res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.ok, false);
  }
});

test('sanitizes source_page, escapes HTML, and strips CRLF in headers', () => {
  const content = buildEmailContent({
    name: 'Jane\r\nBcc: evil@x.test',
    company: '<script>alert(1)</script>',
    email: 'jane@acme.example',
    phone: '(678) 555-0199',
    propertyType: 'commercial',
    propertyTypeLabel: 'Commercial Property',
    message: '<img src=x onerror=alert(1)>',
    sourcePage: '/',
    pageLabel: 'Home',
  }, { submittedAt: '2026-12-25T22:00:00.000Z' });

  assert.ok(!/[\r\n]/.test(content.subject));
  assert.ok(!/[\r\n]/.test(content.replyTo));
  assert.ok(!content.html.includes('<script>'));
  assert.ok(!content.html.includes('<img src=x'));
  assert.ok(content.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
});

test('coerces unknown source_page to / and sends expected email payload', async () => {
  let sent = null;
  const handler = createHandler({
    env: VALID_ENV,
    createTransport: () => ({
      sendMail: async (mail) => {
        sent = mail;
        return { messageId: 'msg-123' };
      },
    }),
  });
  const res = makeRes();
  await handler(makeReq({ body: { ...VALID_BODY, source_page: 'https://evil.example/phish' } }), res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { ok: true });
  assert.equal(sent.to, 'sales@skynetmonitoring.com');
  assert.ok(sent.subject.includes('(Home)'));
  assert.ok(sent.text.includes('Source Page:   /'));
});

test('enforces per-IP rate limit with 429 and Retry-After', async () => {
  const handler = createHandler({
    env: VALID_ENV,
    createTransport: () => ({ sendMail: async () => ({ messageId: 'ok' }) }),
  });

  for (let i = 0; i < 5; i++) {
    const res = makeRes();
    await handler(makeReq({ body: { ...VALID_BODY, email: `user${i}@acme.example` } }), res);
    assert.equal(res.statusCode, 200);
  }
  const blocked = makeRes();
  await handler(makeReq({ body: { ...VALID_BODY, email: 'user9@acme.example' } }), blocked);
  assert.equal(blocked.statusCode, 429);
  assert.ok(Number(blocked.getHeader('retry-after')) >= 1);
});

test('returns 503 when SMTP env is missing and 502 on SMTP failure', async () => {
  const missingEnvHandler = createHandler({ env: {} });
  const r1 = makeRes();
  await missingEnvHandler(makeReq({ body: VALID_BODY }), r1);
  assert.equal(r1.statusCode, 503);
  assert.equal(r1.body.ok, false);

  resetRateLimitsForTest();
  const failingHandler = createHandler({
    env: VALID_ENV,
    createTransport: () => ({
      sendMail: async () => {
        const err = new Error('auth failed');
        err.code = 'EAUTH';
        throw err;
      },
    }),
  });
  const r2 = makeRes();
  await failingHandler(makeReq({ body: VALID_BODY }), r2);
  assert.equal(r2.statusCode, 502);
  assert.equal(r2.body.ok, false);
});

test('redirects native form POST on success with 303 to source_page?submitted=1#contact', async () => {
  const handler = createHandler({
    env: VALID_ENV,
    createTransport: () => ({ sendMail: async () => ({ messageId: 'ok' }) }),
  });
  const res = makeRes();
  await handler(makeReq({
    headers: {
      accept: 'text/html',
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(VALID_BODY).toString(),
  }), res);
  assert.equal(res.statusCode, 303);
  assert.equal(res.getHeader('location'), '/about/?submitted=1#contact');
});
