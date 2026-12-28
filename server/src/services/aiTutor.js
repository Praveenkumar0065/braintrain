const MODE_INSTRUCTIONS = {
  assist: 'Act as a coding assistant: help the student make progress on their implementation cleanly.',
  explain_code: 'Explain what the student code does line by line, including time and space complexity.',
  hint: 'Provide a concise Socratic hint without giving away the complete solution code.',
  debug: 'Diagnose the bug or compiler/runtime error in the code and explain how to fix it.',
  concept: 'Explain the requested programming concept clearly with a short, practical example.',
  practice_questions: 'Generate 3 progressive practice questions (Easy, Medium, Hard) on the topic or problem.',
};

export function getSupportedAiModes() {
  return Object.keys(MODE_INSTRUCTIONS);
}

function buildPrompt({ mode, problemTitle, problemDescription, language, sourceCode, errorOutput, question }) {
  const instruction = MODE_INSTRUCTIONS[mode] || MODE_INSTRUCTIONS.assist;
  return [
    'You are BrainTrain AI, a senior software engineering tutor.',
    `Task: ${instruction}`,
    problemTitle ? `Problem: ${problemTitle}` : '',
    problemDescription ? `Description: ${problemDescription.slice(0, 1200)}` : '',
    language ? `Language: ${language}` : '',
    sourceCode ? `Student Code:\n\`\`\`${language || ''}\n${sourceCode.slice(0, 3000)}\n\`\`\`` : '',
    errorOutput ? `Compiler / Runtime Output:\n\`\`\`\n${errorOutput.slice(0, 1500)}\n\`\`\`` : '',
    question ? `Student Request / Concept: ${question.slice(0, 800)}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

export async function generateLearningAssistance(params, fetchImpl = globalThis.fetch) {
  const prompt = buildPrompt(params);
  const provider = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const openAiKey = (process.env.OPENAI_API_KEY || '').trim();

  if ((provider === 'gemini' || !openAiKey) && geminiKey) {
    const primaryModel = process.env.GEMINI_MODEL || 'gemini-flash-latest';
    const candidateModels = [...new Set([primaryModel, 'gemini-3.5-flash-lite', 'gemini-2.0-flash'])];
    let lastError = null;

    for (const model of candidateModels) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent`;

      const res = await fetchImpl(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-goog-api-key': geminiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.4 },
        }),
      });

      if (res.status === 429) {
        const err = new Error('Google Gemini rate limit exceeded (HTTP 429). Please retry shortly.');
        err.statusCode = 429;
        throw err;
      }
      if (res.status === 500 || res.status === 502 || res.status === 503 || res.status === 404) {
        const text = await res.text();
        lastError = new Error(`Google Gemini unavailable (HTTP ${res.status} on ${model}): ${text.slice(0, 150)}`);
        lastError.statusCode = res.status;
        continue;
      }
      if (!res.ok) {
        const text = await res.text();
        const err = new Error(`Google Gemini API error (HTTP ${res.status}): ${text.slice(0, 200)}`);
        err.statusCode = 502;
        throw err;
      }

      const data = await res.json();
      const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || 'No response generated.';
      return { provider: 'gemini', model, configured: true, reply };
    }

    throw lastError;
  }

  if (openAiKey) {
    const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
    const res = await fetchImpl('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openAiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: 'You are a helpful computer science & coding tutor.' },
          { role: 'user', content: prompt },
        ],
        temperature: 0.4,
      }),
    });
    if (res.status === 429) {
      const err = new Error('OpenAI rate limit exceeded (HTTP 429). Please retry shortly.');
      err.statusCode = 429;
      throw err;
    }
    if (!res.ok) {
      const err = new Error(`OpenAI API error (HTTP ${res.status})`);
      err.statusCode = 502;
      throw err;
    }
    const data = await res.json();
    const reply = data?.choices?.[0]?.message?.content || 'No response generated.';
    return { provider: 'openai', model, configured: true, reply };
  }

  return {
    provider: 'unconfigured',
    model: null,
    configured: false,
    reply:
      'Google Gemini API key is not configured (set GEMINI_API_KEY in server/.env). ' +
      'Get a free key at https://aistudio.google.com/apikey.',
  };
}
