import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from './app.js';

it('returns a consistent JSON error envelope', async () => {
  const response = await request(app).get('/api/events');

  expect(response.status).toBe(401);
  expect(response.body.error).toMatchObject({
    code: 'AUTHENTICATION_REQUIRED',
    message: 'Authentication required',
    details: null,
  });
});

describe('GET /api/health', () => {
  it('returns a successful health response', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });
});
