import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { parseEnv } = require('../dist/config/env.js');
const { createApp } = require('../dist/app.js');

describe('Zisti Backend Foundation (Task 04B)', () => {
  let server;
  let baseUrl;

  before(async () => {
    const config = parseEnv({
      NODE_ENV: 'test',
      PORT: '4000',
      CORS_ORIGINS: 'https://app.zisti.in,http://localhost:8081',
      DATABASE_URL: '',
      JWT_SECRET: '',
    });
    const app = createApp(config);
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('rejects invalid environment configurations', () => {
    assert.throws(
      () =>
        parseEnv({
          NODE_ENV: 'production',
          PORT: '4000',
          CORS_ORIGINS: 'https://app.zisti.in',
          DATABASE_URL: '',
          JWT_SECRET: 'a'.repeat(32),
        }),
      /DATABASE_URL is required/
    );

    assert.throws(
      () =>
        parseEnv({
          NODE_ENV: 'production',
          PORT: '4000',
          CORS_ORIGINS: '*',
          DATABASE_URL: 'postgresql://localhost:5432/zisti',
          JWT_SECRET: 'a'.repeat(32),
        }),
      /non-wildcard/
    );

    assert.throws(
      () =>
        parseEnv({
          NODE_ENV: 'production',
          PORT: '4000',
          CORS_ORIGINS: 'https://app.zisti.in',
          DATABASE_URL: 'postgresql://localhost:5432/zisti',
          JWT_SECRET: 'short',
        }),
      /at least 32 characters/
    );

    assert.throws(
      () =>
        parseEnv({
          NODE_ENV: 'production',
          PORT: '4000',
          CORS_ORIGINS: 'https://app.zisti.in',
          DATABASE_URL: 'postgresql://localhost:5432/zisti',
          JWT_SECRET: 'a'.repeat(32),
          PARTNER_BANK_ENCRYPTION_KEY: '',
        }),
      /PARTNER_BANK_ENCRYPTION_KEY/
    );

    assert.throws(
      () =>
        parseEnv({
          NODE_ENV: 'development',
          PORT: '4000',
          PARTNER_BANK_ENCRYPTION_KEY: 'too-short',
        }),
      /PARTNER_BANK_ENCRYPTION_KEY/
    );

    const validProd = parseEnv({
      NODE_ENV: 'production',
      PORT: '4000',
      CORS_ORIGINS: 'https://app.zisti.in',
      DATABASE_URL: 'postgresql://localhost:5432/zisti',
      JWT_SECRET: 'a'.repeat(32),
      PARTNER_BANK_ENCRYPTION_KEY: 'b'.repeat(64),
    });
    assert.equal(validProd.partnerBankEncryptionKey, 'b'.repeat(64));

    assert.throws(
      () =>
        parseEnv({
          NODE_ENV: 'development',
          PORT: '99999',
        }),
      /PORT/
    );
  });

  it('serves sanitized health status on GET /health and GET /api/v1/health', async () => {
    for (const path of ['/health', '/api/v1/health']) {
      const res = await fetch(`${baseUrl}${path}`);
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.success, true);
      assert.equal(body.status, 'ok');
      assert.equal(body.service, 'zisti-backend');
      assert.deepEqual(body.database, {
        configured: false,
        status: 'not_configured',
      });
      assert.equal(JSON.stringify(body).includes('password'), false);
    }
  });

  it('enforces environment-based CORS origins and blocks disallowed origins', async () => {
    const allowedRes = await fetch(`${baseUrl}/health`, {
      headers: { Origin: 'https://app.zisti.in' },
    });
    assert.equal(allowedRes.status, 200);
    assert.equal(allowedRes.headers.get('access-control-allow-origin'), 'https://app.zisti.in');

    const deniedRes = await fetch(`${baseUrl}/health`, {
      headers: { Origin: 'https://evil.example.com' },
    });
    assert.equal(deniedRes.status, 403);
    const body = await deniedRes.json();
    assert.equal(body.success, false);
    assert.equal(body.error.code, 'CORS_ORIGIN_DENIED');
  });

  it('returns centralized 404 JSON without stack traces for unknown routes', async () => {
    const res = await fetch(`${baseUrl}/api/v1/does-not-exist`);
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.equal(body.success, false);
    assert.equal(body.error.code, 'NOT_FOUND');
    assert.equal('stack' in body.error, false);
  });
});
