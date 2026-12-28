import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import { createApp } from '../src/app.js';
import { signToken } from '../src/middleware/auth.js';
import { executeCode, getSupportedLanguages } from '../src/services/codeExecutor.js';
import { generateLearningAssistance, getSupportedAiModes } from '../src/services/aiTutor.js';
import {
  DATASET_REGISTRY,
  importNormalizedProblems,
  normalizeProblemRecord,
  parseCsv,
  parseJsonOrJsonl,
} from '../src/services/problemImporter.js';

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

test('[Mock] OnlineCompiler.io reports Execution Unavailable when ONLINECOMPILER_API_KEY is missing', async () => {
  const prevKey = process.env.ONLINECOMPILER_API_KEY;
  process.env.ONLINECOMPILER_API_KEY = '';

  const result = await executeCode({
    language: 'python',
    sourceCode: 'print(42)',
    stdin: '',
    expectedOutput: '42',
  });
  assert.equal(result.status, 'Execution Unavailable');
  assert.equal(result.passed, false);
  assert.match(result.stderr, /ONLINECOMPILER_API_KEY/);

  process.env.ONLINECOMPILER_API_KEY = prevKey;
});

test('[Mock] OnlineCompiler.io executes Python/Java/C/C++ payloads and classifies Accepted, Compilation Error, and 429 Rate Limit', async () => {
  process.env.ONLINECOMPILER_API_KEY = 'oc-mock-key';
  assert.deepEqual(getSupportedLanguages(), ['python', 'java', 'c', 'cpp']);

  const mockAccepted = async (url, init) => {
    assert.equal(url, 'https://api.onlinecompiler.io/api/run-code-sync/');
    assert.equal(init.headers.Authorization, 'oc-mock-key');
    const body = JSON.parse(init.body);
    assert.equal(body.compiler, 'openjdk-25');
    assert.equal(body.input, 'Alice');
    return {
      ok: true,
      status: 200,
      json: async () => ({
        output: 'Hello, Alice\n',
        error: '',
        status: 'success',
        exit_code: 0,
        time: '0.120',
        memory: '32768',
        time_limit: 30,
        memory_limit: 512,
      }),
    };
  };

  const okRes = await executeCode(
    { language: 'java', sourceCode: 'class Main {}', stdin: 'Alice', expectedOutput: 'Hello, Alice' },
    mockAccepted
  );
  assert.equal(okRes.status, 'Accepted');
  assert.equal(okRes.passed, true);
  assert.equal(okRes.runtimeMs, 120);
  assert.equal(okRes.memoryKb, 32768);

  const mockCompileErr = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      output: '',
      error: "Main.java:3: error: ';' expected",
      status: 'error',
      exit_code: 1,
    }),
  });
  const errRes = await executeCode({ language: 'java', sourceCode: 'bad code' }, mockCompileErr);
  assert.equal(errRes.status, 'Compilation Error');
  assert.equal(errRes.passed, false);

  const mockRateLimit = async () => ({ ok: false, status: 429, text: async () => 'Too Many Requests' });
  const rateRes = await executeCode({ language: 'c', sourceCode: 'int main(){}' }, mockRateLimit);
  assert.equal(rateRes.status, 'Rate Limited');
  assert.equal(rateRes.passed, false);

  process.env.ONLINECOMPILER_API_KEY = '';
});

test('[Mock] Gemini AI Tutor returns unconfigured notice without key and parses Gemini response + 429', async () => {
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevOpenAi = process.env.OPENAI_API_KEY;
  process.env.GEMINI_API_KEY = '';
  process.env.OPENAI_API_KEY = '';

  assert.ok(getSupportedAiModes().includes('practice_questions'));
  assert.ok(getSupportedAiModes().includes('debug'));

  const unconf = await generateLearningAssistance({ mode: 'hint', problemTitle: 'Two Sum' });
  assert.equal(unconf.configured, false);
  assert.equal(unconf.provider, 'unconfigured');

  process.env.GEMINI_API_KEY = 'gem-mock-key';
  const mockGeminiOk = async (url) => {
    assert.ok(url.includes('generativelanguage.googleapis.com'));
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: 'Use a hash map for O(n) lookup.' }] } }],
      }),
    };
  };
  const online = await generateLearningAssistance(
    { mode: 'hint', problemTitle: 'Two Sum', language: 'python' },
    mockGeminiOk
  );
  assert.equal(online.configured, true);
  assert.equal(online.provider, 'gemini');
  assert.match(online.reply, /hash map/i);

  await assert.rejects(
    () =>
      generateLearningAssistance({ mode: 'debug' }, async () => ({
        ok: false,
        status: 429,
        text: async () => 'Quota exceeded',
      })),
    /rate limit/i
  );

  process.env.GEMINI_API_KEY = prevGemini;
  process.env.OPENAI_API_KEY = prevOpenAi;
});

test('Dataset importer parses CSV/JSONL, validates fields, enforces licensing, and detects duplicates', async () => {
  const csv = [
    'title,description,difficulty,tags,input,expectedOutput',
    '"Sum Two Numbers","Read two integers and print their sum.",Easy,"math,implementation","2 3","5"',
    '"Sum Two Numbers","Read two integers and print their sum.",Easy,"math,implementation","2 3","5"',
  ].join('\n');

  const csvRows = parseCsv(csv);
  assert.equal(csvRows.length, 2);

  const summary = await importNormalizedProblems(csvRows, DATASET_REGISTRY.custom_upload);
  assert.equal(summary.importedCount, 1);
  assert.equal(summary.skippedDuplicates, 1);
  assert.equal(summary.invalidCount, 0);

  const jsonl = [
    JSON.stringify({
      problem_id: 101,
      question: 'Print Square\nGiven N, print N*N.',
      difficulty: 'introductory',
      input_output: JSON.stringify({ inputs: ['4', '5'], outputs: ['16', '25'] }),
      url: 'https://huggingface.co/datasets/codeparrot/apps',
    }),
    JSON.stringify({
      title: 'Blocked LeetCode',
      description: 'Should be rejected due to copyright restriction.',
      sourceUrl: 'https://leetcode.com/problems/two-sum/',
    }),
  ].join('\n');

  const jsonlRows = parseJsonOrJsonl(jsonl);
  assert.equal(jsonlRows.length, 2);

  const appsNorm = normalizeProblemRecord(jsonlRows[0], DATASET_REGISTRY.apps);
  assert.equal(appsNorm.valid, true);
  assert.equal(appsNorm.problem.difficulty, 'Easy');
  assert.equal(appsNorm.problem.testCases.length, 2);
  assert.equal(appsNorm.problem.source.licenseName, 'MIT License');

  const blockedNorm = normalizeProblemRecord(jsonlRows[1], DATASET_REGISTRY.custom_upload);
  assert.equal(blockedNorm.valid, false);
  assert.match(blockedNorm.error, /LeetCode/i);

  const cfNorm = normalizeProblemRecord(
    {
      contestId: 1900,
      index: 'A',
      name: 'Cover in Water',
      rating: 800,
      tags: ['greedy', 'implementation'],
      testCases: [{ input: '1', expectedOutput: '1' }],
    },
    DATASET_REGISTRY.codeforces
  );
  assert.equal(cfNorm.valid, true);
  assert.equal(cfNorm.problem.difficulty, 'Easy');
  assert.equal(cfNorm.problem.testCases.length, 0);
  assert.match(cfNorm.problem.source.sourceUrl, /codeforces\.com\/problemset\/problem\/1900\/A/);
});

test('Admin endpoints reject student role with 403', async () => {
  const studentToken = signToken({ _id: '507f1f77bcf86cd799439011', role: 'student', email: 's@test.com' });
  const res = await request(app)
    .get('/api/admin/sources')
    .set('Authorization', `Bearer ${studentToken}`);
  assert.equal(res.status, 403);
});
