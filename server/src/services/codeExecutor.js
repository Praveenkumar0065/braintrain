const COMPILER_IDS = {
  python: 'python-3.14',
  java: 'openjdk-25',
  c: 'gcc-15',
  cpp: 'g++-15',
};

export function getSupportedLanguages() {
  return Object.keys(COMPILER_IDS);
}

export function getCompilerId(language) {
  return COMPILER_IDS[language] || null;
}

function classifyExecution({ output, error, status, exitCode, signal, expectedOutput }) {
  const errText = (error || '').trim();
  const outText = (output || '').trim();

  if (signal === 'SIGKILL' || signal === 'SIGXCPU' || /time\s*limit|timed\s*out/i.test(errText)) {
    return { status: 'Time Limit Exceeded', passed: false };
  }
  if (
    exitCode !== 0 &&
    /(syntaxerror|compile|compilation|javac|error:|ld returned|undefined reference)/i.test(errText) &&
    !/traceback \(most recent call last\)/i.test(errText)
  ) {
    return { status: 'Compilation Error', passed: false };
  }
  if (exitCode !== 0 || (status && status.toLowerCase() !== 'success')) {
    return { status: 'Runtime Error', passed: false };
  }

  if (expectedOutput !== undefined) {
    const matches = outText === String(expectedOutput).trim();
    return { status: matches ? 'Accepted' : 'Wrong Answer', passed: matches };
  }

  return { status: 'Accepted', passed: true };
}

export async function executeCode(
  { language, sourceCode, stdin = '', expectedOutput },
  fetchImpl = globalThis.fetch
) {
  const compiler = getCompilerId(language);
  if (!compiler) {
    throw new Error(`Unsupported language: ${language}. Supported: ${getSupportedLanguages().join(', ')}`);
  }

  const baseUrl = (process.env.ONLINECOMPILER_API_URL || 'https://api.onlinecompiler.io').replace(/\/$/, '');
  const apiKey = (process.env.ONLINECOMPILER_API_KEY || '').trim();
  const timeoutMs = Number(process.env.ONLINECOMPILER_TIMEOUT_MS || 25000);

  if (!apiKey) {
    return {
      status: 'Execution Unavailable',
      stdout: '',
      stderr:
        'ONLINECOMPILER_API_KEY is not configured. Register for the free OnlineCompiler.io plan and set ONLINECOMPILER_API_KEY in server/.env.',
      exitCode: null,
      runtimeMs: 0,
      memoryKb: 0,
      timeLimitSec: 30,
      memoryLimitMb: 512,
      passed: false,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(`${baseUrl}/api/run-code-sync/`, {
      method: 'POST',
      headers: {
        Authorization: apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        compiler,
        code: sourceCode,
        input: stdin,
      }),
      signal: controller.signal,
    });

    if (response.status === 429) {
      return {
        status: 'Rate Limited',
        stdout: '',
        stderr: 'OnlineCompiler.io rate limit reached (HTTP 429). Please retry shortly.',
        exitCode: null,
        runtimeMs: 0,
        memoryKb: 0,
        timeLimitSec: 30,
        memoryLimitMb: 512,
        passed: false,
      };
    }

    if (!response.ok) {
      const errText = await response.text();
      return {
        status: 'Execution Unavailable',
        stdout: '',
        stderr: `OnlineCompiler.io returned HTTP ${response.status}: ${errText.slice(0, 300)}`,
        exitCode: null,
        runtimeMs: 0,
        memoryKb: 0,
        timeLimitSec: 30,
        memoryLimitMb: 512,
        passed: false,
      };
    }

    const data = await response.json();
    const stdout = (data.output || '').trim();
    const stderr = (data.error || '').trim();
    const exitCode = typeof data.exit_code === 'number' ? data.exit_code : 0;
    const runtimeMs = data.time ? Math.round(parseFloat(data.time) * 1000) : 0;
    const memoryKb = data.memory ? parseInt(data.memory, 10) || 0 : 0;

    const classification = classifyExecution({
      output: stdout,
      error: stderr,
      status: data.status,
      exitCode,
      signal: data.signal,
      expectedOutput,
    });

    return {
      status: classification.status,
      stdout,
      stderr,
      exitCode,
      runtimeMs,
      memoryKb,
      timeLimitSec: data.time_limit || 30,
      memoryLimitMb: data.memory_limit || 512,
      passed: classification.passed,
    };
  } catch (err) {
    const isAbort = err?.name === 'AbortError';
    return {
      status: isAbort ? 'Time Limit Exceeded' : 'Execution Unavailable',
      stdout: '',
      stderr: isAbort
        ? `Code execution request timed out after ${timeoutMs} ms.`
        : `Code execution request failed: ${err?.message || 'Unknown network error'}`,
      exitCode: null,
      runtimeMs: 0,
      memoryKb: 0,
      timeLimitSec: 30,
      memoryLimitMb: 512,
      passed: false,
    };
  } finally {
    clearTimeout(timer);
  }
}
