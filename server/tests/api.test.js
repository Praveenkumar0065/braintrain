import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import { createApp } from '../src/app.js';
import { signToken } from '../src/middleware/auth.js';
import { executeWithJudge0, getSupportedLanguages } from '../src/services/judge0.js';
import { generateLearningAssistance } from '../src/services/aiTutor.js';

const app = createApp();

test('GET /api/health returns service ok', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
  assert.equal(res.body.service, 'braintrain-api');
});

test('Protected routes reject unauthenticated requests with 401', async () => {
  const meRes = await request(app).get('/api/auth/me');
  assert.equal(meRes.status, 401);

  const runRes = await request(app)
    .post('/api/submissions/run')
    .send({ language: 'python', sourceCode: 'print(1)' });
  assert.equal(runRes.status, 401);

  const aiRes = await request(app).post('/api/ai/assist').send({ mode: 'hint' });
  assert.equal(aiRes.status, 401);
});

test('Role-guarded problem creation rejects student role with 403', async () => {
  const studentToken = signToken({ _id: '507f1f77bcf86cd799439011', role: 'student', email: 's@test.com' });
  const res = await request(app)
    .post('/api/problems')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ title: 'Test' });
  assert.equal(res.status, 403);
});

test('Judge0 service reports Execution Unavailable when RapidAPI key is missing', async () => {
  const prevUrl = process.env.JUDGE0_API_URL;
  const prevKey = process.env.JUDGE0_API_KEY;
  process.env.JUDGE0_API_URL = 'https://judge0-ce.p.rapidapi.com';
  process.env.JUDGE0_API_KEY = '';

  const result = await executeWithJudge0({
    language: 'python',
    sourceCode: 'print(42)',
    stdin: '',
    expectedOutput: '42',
  });
  assert.equal(result.status, 'Execution Unavailable');
  assert.equal(result.passed, false);
  assert.match(result.stderr, /JUDGE0_API_KEY/);

  process.env.JUDGE0_API_URL = prevUrl;
  process.env.JUDGE0_API_KEY = prevKey;
});

test('Judge0 service encodes payload and parses Accepted response', async () => {
  process.env.JUDGE0_API_URL = 'https://judge0.local';
  process.env.JUDGE0_API_KEY = '';

  const mockFetch = async (url, init) => {
    assert.ok(url.includes('/submissions?base64_encoded=true&wait=true'));
    const body = JSON.parse(init.body);
    assert.equal(body.language_id, 71);
    return {
      ok: true,
      json: async () => ({
        status: { id: 3, description: 'Accepted' },
        stdout: Buffer.from('0 1\n').toString('base64'),
        stderr: '',
        time: '0.025',
      }),
    };
  };

  const result = await executeWithJudge0(
    { language: 'python', sourceCode: 'print("0 1")', stdin: '2 7\n9', expectedOutput: '0 1' },
    mockFetch
  );
  assert.equal(result.status, 'Accepted');
  assert.equal(result.passed, true);
  assert.equal(result.stdout, '0 1');
  assert.equal(result.runtimeMs, 25);
  assert.ok(getSupportedLanguages().includes('python'));
});

test('AI Tutor returns honest unconfigured guidance when no API key is set, and parses OpenAI response', async () => {
  const prevOpenAi = process.env.OPENAI_API_KEY;
  const prevGemini = process.env.GEMINI_API_KEY;
  process.env.OPENAI_API_KEY = '';
  process.env.GEMINI_API_KEY = '';

  const offline = await generateLearningAssistance({ mode: 'hint', problemTitle: 'Two Sum' });
  assert.equal(offline.configured, false);
  assert.equal(offline.provider, 'unconfigured');

  process.env.OPENAI_API_KEY = 'sk-test-mock';
  const mockFetch = async () => ({
    ok: true,
    json: async () => ({
      choices: [{ message: { content: 'Use a hash map to store seen values.' } }],
    }),
  });
  const online = await generateLearningAssistance(
    { mode: 'hint', problemTitle: 'Two Sum', language: 'python' },
    mockFetch
  );
  assert.equal(online.configured, true);
  assert.equal(online.provider, 'openai');
  assert.match(online.reply, /hash map/i);

  process.env.OPENAI_API_KEY = prevOpenAi;
  process.env.GEMINI_API_KEY = prevGemini;
});
