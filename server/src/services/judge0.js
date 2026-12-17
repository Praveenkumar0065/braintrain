const LANGUAGE_IDS = {
  c: 50,
  cpp: 54,
  java: 62,
  python: 71,
  javascript: 93,
};

function toBase64(text = '') {
  return Buffer.from(String(text), 'utf8').toString('base64');
}

function fromBase64(b64) {
  if (!b64) return '';
  return Buffer.from(b64, 'base64').toString('utf8');
}

export function getSupportedLanguages() {
  return Object.keys(LANGUAGE_IDS);
}

export async function executeWithJudge0(
  { language, sourceCode, stdin = '', expectedOutput },
  fetchImpl = globalThis.fetch
) {
  const languageId = LANGUAGE_IDS[language];
  if (!languageId) {
    throw new Error(`Unsupported language: ${language}`);
  }

  const baseUrl = (process.env.JUDGE0_API_URL || 'https://judge0-ce.p.rapidapi.com').replace(/\/$/, '');
  const apiKey = (process.env.JUDGE0_API_KEY || '').trim();
  const apiHost = (process.env.JUDGE0_API_HOST || 'judge0-ce.p.rapidapi.com').trim();

  if (baseUrl.includes('rapidapi.com') && !apiKey) {
    return {
      status: 'Execution Unavailable',
      stdout: '',
      stderr: 'JUDGE0_API_KEY is not configured. Add your RapidAPI Judge0 key or self-hosted JUDGE0_API_URL in .env.',
      runtimeMs: 0,
      passed: false,
    };
  }

  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) {
    headers['X-RapidAPI-Key'] = apiKey;
    headers['X-RapidAPI-Host'] = apiHost;
  }

  const payload = {
    language_id: languageId,
    source_code: toBase64(sourceCode),
    stdin: toBase64(stdin),
  };
  if (expectedOutput !== undefined) {
    payload.expected_output = toBase64(expectedOutput);
  }

  const response = await fetchImpl(`${baseUrl}/submissions?base64_encoded=true&wait=true`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errText = await response.text();
    return {
      status: 'Execution Unavailable',
      stdout: '',
      stderr: `Judge0 API returned HTTP ${response.status}: ${errText.slice(0, 300)}`,
      runtimeMs: 0,
      passed: false,
    };
  }

  const data = await response.json();
  const statusId = data.status?.id;
  const stdout = fromBase64(data.stdout).trim();
  const stderr = (fromBase64(data.stderr) || fromBase64(data.compile_output)).trim();
  const runtimeMs = data.time ? Math.round(parseFloat(data.time) * 1000) : 0;

  let status = 'Runtime Error';
  if (statusId === 3) status = 'Accepted';
  else if (statusId === 4) status = 'Wrong Answer';
  else if (statusId === 5) status = 'Time Limit Exceeded';
  else if (statusId === 6) status = 'Compilation Error';

  return {
    status,
    stdout,
    stderr,
    runtimeMs,
    passed: status === 'Accepted',
  };
}
