function buildPrompt({ mode, problemTitle, problemDescription, language, sourceCode, question }) {
  const modeInstructions = {
    hint: 'Provide a concise, Socratic hint without giving away the full solution code.',
    explain: 'Explain the core algorithm, data structures, and time/space complexity for this problem.',
    review: 'Review the user code for bugs, edge cases, and time/space complexity improvements.',
  };
  const instruction = modeInstructions[mode] || modeInstructions.hint;
  return [
    `You are BrainTrain AI, a senior software engineering tutor.`,
    `Task: ${instruction}`,
    problemTitle ? `Problem: ${problemTitle}` : '',
    problemDescription ? `Description: ${problemDescription.slice(0, 1200)}` : '',
    language ? `Language: ${language}` : '',
    sourceCode ? `Student Code:\n\`\`\`${language || ''}\n${sourceCode.slice(0, 3000)}\n\`\`\`` : '',
    question ? `Student Question: ${question}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

export async function generateLearningAssistance(params, fetchImpl = globalThis.fetch) {
  const prompt = buildPrompt(params);
  const provider = (process.env.AI_PROVIDER || 'openai').toLowerCase();
  const openAiKey = (process.env.OPENAI_API_KEY || '').trim();
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();

  if (provider === 'gemini' && geminiKey) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`;
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
    });
    if (!res.ok) {
      throw new Error(`Gemini API error: HTTP ${res.status}`);
    }
    const data = await res.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || 'No response generated.';
    return { provider: 'gemini', configured: true, reply };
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
    if (!res.ok) {
      throw new Error(`OpenAI API error: HTTP ${res.status}`);
    }
    const data = await res.json();
    const reply = data?.choices?.[0]?.message?.content || 'No response generated.';
    return { provider: 'openai', configured: true, reply };
  }

  return {
    provider: 'unconfigured',
    configured: false,
    reply:
      'AI Tutor API key is not configured (set OPENAI_API_KEY or GEMINI_API_KEY in server/.env). ' +
      'Checklist while offline: (1) Verify base/empty input edge cases, (2) Check time complexity against constraints, and (3) Trace a small example step-by-step.',
  };
}
