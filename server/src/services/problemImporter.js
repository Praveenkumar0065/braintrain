import crypto from 'node:crypto';

export const DATASET_REGISTRY = {
  apps: {
    key: 'apps',
    name: 'APPS (Automated Programming Progress Standard)',
    homepageUrl: 'https://huggingface.co/datasets/codeparrot/apps',
    licenseName: 'MIT License',
    licenseUrl: 'https://huggingface.co/datasets/codeparrot/apps',
    redistributionPermitted: true,
    testCasesRedistributionPermitted: true,
    attributionText: 'Hendrycks et al., APPS Dataset (codeparrot/apps), MIT License',
    notes: 'Supports introductory, interview, and competition programming tasks with stdin/stdout test cases.',
  },
  taco: {
    key: 'taco',
    name: 'TACO (Topics in Algorithmic Code Generation)',
    homepageUrl: 'https://huggingface.co/datasets/BAAI/TACO',
    licenseName: 'MIT License',
    licenseUrl: 'https://huggingface.co/datasets/BAAI/TACO',
    redistributionPermitted: true,
    testCasesRedistributionPermitted: true,
    attributionText: 'BAAI TACO Dataset (BAAI/TACO), MIT License',
    notes: 'Algorithmic coding problems with topic tags, difficulty tiers, and stdin/stdout test cases.',
  },
  code_contests: {
    key: 'code_contests',
    name: 'DeepMind CodeContests',
    homepageUrl: 'https://github.com/google-deepmind/code_contests',
    licenseName: 'Apache-2.0 License',
    licenseUrl: 'https://github.com/google-deepmind/code_contests/blob/main/LICENSE',
    redistributionPermitted: true,
    testCasesRedistributionPermitted: true,
    attributionText: 'Google DeepMind CodeContests (Apache-2.0)',
    notes: 'Competitive programming problems with public and private test cases under Apache-2.0.',
  },
  codeforces: {
    key: 'codeforces',
    name: 'Codeforces Public API',
    homepageUrl: 'https://codeforces.com/apiHelp',
    licenseName: 'Codeforces API Metadata (Attribution Required; No Test-Case Redistribution)',
    licenseUrl: 'https://codeforces.com/apiHelp',
    redistributionPermitted: true,
    testCasesRedistributionPermitted: false,
    attributionText: 'Codeforces Problemset API (https://codeforces.com/apiHelp)',
    notes: 'Imports official problem metadata, tags, rating-based difficulty, and canonical problem URLs without scraping statements or restricted test cases.',
  },
  custom_upload: {
    key: 'custom_upload',
    name: 'Admin Dataset Upload',
    homepageUrl: '',
    licenseName: 'Custom / Admin Verified',
    licenseUrl: '',
    redistributionPermitted: true,
    testCasesRedistributionPermitted: true,
    attributionText: 'Uploaded via BrainTrain Admin Studio',
    notes: 'CSV, JSON, or JSONL datasets uploaded and verified by an administrator.',
  },
  manual: {
    key: 'manual',
    name: 'BrainTrain Original',
    homepageUrl: '',
    licenseName: 'Original Content',
    licenseUrl: '',
    redistributionPermitted: true,
    testCasesRedistributionPermitted: true,
    attributionText: 'BrainTrain Platform',
    notes: 'Problems authored directly inside BrainTrain.',
  },
};

export function slugifyTitle(title, suffix = '') {
  const base = String(title || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  const cleanSuffix = String(suffix || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!base) return cleanSuffix || 'problem';
  return cleanSuffix ? `${base}-${cleanSuffix}` : base;
}

export function computeContentHash(title, descriptionMarkdown) {
  const normTitle = String(title || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const normDesc = String(descriptionMarkdown || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 400);
  return crypto.createHash('sha256').update(`${normTitle}::${normDesc}`).digest('hex');
}

export function mapDifficulty(rawDifficulty, cfRating) {
  if (typeof cfRating === 'number' && !Number.isNaN(cfRating)) {
    if (cfRating <= 1200) return 'Easy';
    if (cfRating <= 1800) return 'Medium';
    return 'Hard';
  }
  const val = String(rawDifficulty || '').trim().toLowerCase();
  if (['easy', 'introductory', 'beginner', '1', '2', '3'].includes(val)) return 'Easy';
  if (['medium', 'interview', 'intermediate', 'medium_hard', '4', '5', '6'].includes(val)) return 'Medium';
  if (['hard', 'competition', 'very_hard', 'advanced', '7', '8', '9', '10'].includes(val)) return 'Hard';
  return 'Medium';
}

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const input = String(text || '').replace(/^\uFEFF/, '');

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  const nonEmpty = rows.filter((r) => r.some((cell) => String(cell).trim() !== ''));
  if (nonEmpty.length < 2) return [];

  const headers = nonEmpty[0].map((h) => String(h).trim());
  return nonEmpty.slice(1).map((values) => {
    const obj = {};
    headers.forEach((header, idx) => {
      if (header) obj[header] = values[idx] !== undefined ? values[idx] : '';
    });
    return obj;
  });
}

export function parseJsonOrJsonl(text) {
  const trimmed = String(text || '').replace(/^\uFEFF/, '').trim();
  if (!trimmed) return [];

  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) return parsed;
    if (Array.isArray(parsed.problems)) return parsed.problems;
    if (Array.isArray(parsed.rows)) return parsed.rows.map((r) => r.row || r);
    if (parsed && typeof parsed === 'object') return [parsed];
  } catch {
    // Fall through to JSONL parsing
  }

  const lines = trimmed.split(/\r?\n/).filter((line) => line.trim().length > 0);
  const records = [];
  for (let i = 0; i < lines.length; i += 1) {
    try {
      const item = JSON.parse(lines[i]);
      records.push(item.row || item);
    } catch (err) {
      throw new Error(`Invalid JSON/JSONL at line ${i + 1}: ${err.message}`);
    }
  }
  return records;
}

function safeJsonParse(value) {
  if (!value) return null;
  if (typeof value === 'object') return value;
  if (typeof value !== 'string') return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function extractIoTestCases(raw) {
  const cases = [];

  // Format 1: Explicit testCases / test_cases array
  const explicit = safeJsonParse(raw.testCases) || safeJsonParse(raw.test_cases);
  if (Array.isArray(explicit)) {
    for (const tc of explicit) {
      if (tc && tc.expectedOutput !== undefined) {
        cases.push({
          input: String(tc.input ?? ''),
          expectedOutput: String(tc.expectedOutput),
          isHidden: Boolean(tc.isHidden),
        });
      } else if (tc && tc.output !== undefined) {
        cases.push({
          input: String(tc.input ?? ''),
          expectedOutput: String(tc.output),
          isHidden: Boolean(tc.isHidden),
        });
      }
    }
  }

  // Format 2: APPS / TACO `input_output` JSON object { inputs: [...], outputs: [...] }
  const ioObj = safeJsonParse(raw.input_output);
  if (ioObj && Array.isArray(ioObj.inputs) && Array.isArray(ioObj.outputs)) {
    const count = Math.min(ioObj.inputs.length, ioObj.outputs.length, 10);
    for (let i = 0; i < count; i += 1) {
      const inp = Array.isArray(ioObj.inputs[i]) ? ioObj.inputs[i].join('\n') : String(ioObj.inputs[i] ?? '');
      const out = Array.isArray(ioObj.outputs[i]) ? ioObj.outputs[i].join('\n') : String(ioObj.outputs[i] ?? '');
      if (out.trim() !== '') {
        cases.push({
          input: inp,
          expectedOutput: out.trim(),
          isHidden: i >= 2,
        });
      }
    }
  }

  // Format 3: CodeContests `public_tests` / `private_tests`
  for (const [field, hidden] of [
    ['public_tests', false],
    ['private_tests', true],
  ]) {
    const block = safeJsonParse(raw[field]);
    if (block && Array.isArray(block.input) && Array.isArray(block.output)) {
      const count = Math.min(block.input.length, block.output.length, 6);
      for (let i = 0; i < count; i += 1) {
        const out = String(block.output[i] ?? '').trim();
        if (out !== '') {
          cases.push({
            input: String(block.input[i] ?? ''),
            expectedOutput: out,
            isHidden: hidden,
          });
        }
      }
    }
  }

  // Format 4: Flat CSV columns `sample_input` / `sample_output` or `input` / `expectedOutput`
  if (cases.length === 0 && (raw.expectedOutput !== undefined || raw.sample_output !== undefined || raw.output !== undefined)) {
    const out = String(raw.expectedOutput ?? raw.sample_output ?? raw.output ?? '').trim();
    if (out !== '') {
      cases.push({
        input: String(raw.input ?? raw.sample_input ?? ''),
        expectedOutput: out,
        isHidden: false,
      });
    }
  }

  return cases;
}

function normalizeTags(rawTags) {
  if (Array.isArray(rawTags)) {
    return rawTags.map((t) => String(t).trim()).filter(Boolean).slice(0, 12);
  }
  if (typeof rawTags === 'string') {
    const parsed = safeJsonParse(rawTags);
    if (Array.isArray(parsed)) {
      return parsed.map((t) => String(t).trim()).filter(Boolean).slice(0, 12);
    }
    return rawTags
      .split(/[;|,]/)
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 12);
  }
  return [];
}

export function normalizeProblemRecord(raw, sourceOverride = {}) {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Record must be a JSON object' };
  }

  const sourceKey = (sourceOverride.key || raw.sourceKey || raw.source_key || 'custom_upload').toLowerCase();
  const baseSource = DATASET_REGISTRY[sourceKey] || DATASET_REGISTRY.custom_upload;
  const sourceConfig = {
    ...baseSource,
    ...sourceOverride,
  };

  const sourceUrl = String(raw.sourceUrl || raw.source_url || raw.url || '').trim();
  if (/leetcode\.com/i.test(sourceUrl)) {
    return {
      valid: false,
      error: 'Rejected: scraping or redistributing LeetCode copyrighted problems is not permitted.',
    };
  }

  // Codeforces API record detection (contestId + index + name)
  const isCodeforcesApi = sourceKey === 'codeforces' && raw.contestId && raw.index && raw.name;
  const externalId = String(
    raw.externalId ||
      raw.external_id ||
      raw.problem_id ||
      raw.id ||
      (isCodeforcesApi ? `${raw.contestId}${raw.index}` : '')
  ).trim();

  const rawTitle =
    raw.title ||
    raw.name ||
    (raw.question ? String(raw.question).split(/\r?\n/)[0].replace(/^#+\s*/, '').slice(0, 90) : '');
  const title = String(rawTitle || '').trim();
  if (!title || title.length < 2) {
    return { valid: false, error: 'Missing or invalid problem title' };
  }

  let descriptionMarkdown = String(
    raw.descriptionMarkdown || raw.description || raw.question || ''
  ).trim();

  if (!descriptionMarkdown && isCodeforcesApi) {
    const cfUrl = `https://codeforces.com/problemset/problem/${raw.contestId}/${raw.index}`;
    descriptionMarkdown = [
      `Official Codeforces problem **${raw.contestId}${raw.index} — ${title}**.`,
      '',
      `- **Rating**: ${raw.rating || 'Unrated'}`,
      `- **Topics**: ${(raw.tags || []).join(', ') || 'General'}`,
      `- **Original Problem Statement**: [View on Codeforces](${cfUrl})`,
      '',
      '> Note: Imported via the official Codeforces API (`problemset.problems`) with attribution. Full problem statements and hidden judge tests are hosted directly on Codeforces.',
    ].join('\n');
  }

  if (!descriptionMarkdown || descriptionMarkdown.length < 10) {
    return { valid: false, error: `Missing or too short description for "${title}"` };
  }

  const tags = normalizeTags(raw.tags || raw.cf_tags || raw.skill_types);
  const category = String(raw.category || tags[0] || 'Algorithms').trim();
  const difficulty = mapDifficulty(raw.difficulty, raw.rating);

  const testCasesAllowed = Boolean(sourceConfig.testCasesRedistributionPermitted);
  const extractedTests = testCasesAllowed ? extractIoTestCases(raw) : [];

  const examples = [];
  if (Array.isArray(raw.examples) && raw.examples.length > 0) {
    for (const ex of raw.examples.slice(0, 3)) {
      if (ex && ex.input !== undefined && ex.output !== undefined) {
        examples.push({
          input: String(ex.input),
          output: String(ex.output),
          explanation: String(ex.explanation || ''),
        });
      }
    }
  } else {
    for (const tc of extractedTests.filter((t) => !t.isHidden).slice(0, 2)) {
      examples.push({
        input: tc.input,
        output: tc.expectedOutput,
        explanation: '',
      });
    }
  }

  const slug = slugifyTitle(title, externalId ? `${sourceKey}-${externalId}` : sourceKey !== 'manual' ? sourceKey : '');
  const contentHash = computeContentHash(title, descriptionMarkdown);

  const finalSourceUrl =
    sourceUrl ||
    (isCodeforcesApi
      ? `https://codeforces.com/problemset/problem/${raw.contestId}/${raw.index}`
      : sourceConfig.homepageUrl);

  return {
    valid: true,
    problem: {
      title: title.slice(0, 140),
      slug,
      difficulty,
      category,
      tags,
      descriptionMarkdown,
      constraints: Array.isArray(raw.constraints)
        ? raw.constraints.map((c) => String(c)).filter(Boolean)
        : [],
      examples,
      testCases: extractedTests,
      timeLimitMs: Number(raw.timeLimitMs) || 2000,
      memoryLimitMb: Number(raw.memoryLimitMb) || 512,
      contentHash,
      source: {
        key: sourceKey,
        name: sourceConfig.name,
        externalId,
        sourceUrl: finalSourceUrl,
        licenseName: raw.licenseName || raw.license || sourceConfig.licenseName,
        licenseUrl: sourceConfig.licenseUrl || '',
        attribution: raw.attribution || sourceConfig.attributionText,
        redistributionPermitted: Boolean(sourceConfig.redistributionPermitted),
        importedAt: new Date(),
      },
    },
  };
}

export async function fetchRemoteDatasetSubset(
  sourceKey,
  { limit = 40, offset = 0 } = {},
  fetchImpl = globalThis.fetch
) {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 40, 100));
  const safeOffset = Math.max(0, Number(offset) || 0);

  if (sourceKey === 'apps') {
    const url = 'https://huggingface.co/datasets/codeparrot/apps/resolve/main/test.jsonl';
    const controller = new AbortController();
    const res = await fetchImpl(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`Hugging Face APPS file returned HTTP ${res.status}`);

    const targetCount = safeOffset + safeLimit;
    const rows = [];
    let buffer = '';

    if (res.body && typeof res.body.getReader === 'function') {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (rows.length < targetCount) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          rows.push(JSON.parse(trimmed));
          if (rows.length >= targetCount) break;
        }
      }
      controller.abort();
    } else {
      const text = await res.text();
      for (const line of text.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        rows.push(JSON.parse(trimmed));
        if (rows.length >= targetCount) break;
      }
    }
    return rows.slice(safeOffset, targetCount);
  }

  if (sourceKey === 'taco') {
    const url = `https://datasets-server.huggingface.co/rows?dataset=BAAI%2FTACO&config=ALL&split=train&offset=${safeOffset}&length=${safeLimit}`;
    const res = await fetchImpl(url);
    if (!res.ok) throw new Error(`Hugging Face TACO API returned HTTP ${res.status}`);
    const data = await res.json();
    return (data.rows || []).map((r) => r.row);
  }

  if (sourceKey === 'code_contests') {
    const url = `https://datasets-server.huggingface.co/rows?dataset=deepmind%2Fcode_contests&config=default&split=valid&offset=${safeOffset}&length=${safeLimit}`;
    const res = await fetchImpl(url);
    if (!res.ok) throw new Error(`Hugging Face CodeContests API returned HTTP ${res.status}`);
    const data = await res.json();
    return (data.rows || []).map((r) => r.row);
  }

  if (sourceKey === 'codeforces') {
    const res = await fetchImpl('https://codeforces.com/api/problemset.problems');
    if (!res.ok) throw new Error(`Codeforces API returned HTTP ${res.status}`);
    const data = await res.json();
    if (data.status !== 'OK' || !data.result?.problems) {
      throw new Error(`Codeforces API error: ${data.comment || 'Unexpected payload'}`);
    }
    return data.result.problems.slice(safeOffset, safeOffset + safeLimit);
  }

  throw new Error(`Unsupported remote dataset source: ${sourceKey}`);
}

export async function importNormalizedProblems(
  rawRecords,
  sourceOverride = {},
  { ProblemModel, DatasetSourceModel, createdBy } = {}
) {
  const sourceKey = (sourceOverride.key || 'custom_upload').toLowerCase();
  const baseSource = DATASET_REGISTRY[sourceKey] || DATASET_REGISTRY.custom_upload;
  const sourceConfig = { ...baseSource, ...sourceOverride };

  const seenHashes = new Set();
  const seenSlugs = new Set();
  const toInsert = [];
  const errors = [];
  let skippedDuplicates = 0;

  for (let i = 0; i < rawRecords.length; i += 1) {
    const norm = normalizeProblemRecord(rawRecords[i], sourceConfig);
    if (!norm.valid) {
      errors.push({ index: i, error: norm.error });
      continue;
    }

    const doc = norm.problem;
    if (seenHashes.has(doc.contentHash) || seenSlugs.has(doc.slug)) {
      skippedDuplicates += 1;
      continue;
    }
    seenHashes.add(doc.contentHash);
    seenSlugs.add(doc.slug);

    if (createdBy) doc.createdBy = createdBy;
    toInsert.push(doc);
  }

  if (!ProblemModel) {
    return {
      importedCount: toInsert.length,
      skippedDuplicates,
      invalidCount: errors.length,
      errors,
      preview: toInsert,
    };
  }

  let importedCount = 0;
  const insertedIds = [];

  for (const doc of toInsert) {
    const existing = await ProblemModel.findOne({
      $or: [
        { slug: doc.slug },
        { contentHash: doc.contentHash },
        ...(doc.source?.externalId
          ? [{ 'source.key': doc.source.key, 'source.externalId': doc.source.externalId }]
          : []),
      ],
    }).select('_id');

    if (existing) {
      skippedDuplicates += 1;
      continue;
    }

    const created = await ProblemModel.create(doc);
    importedCount += 1;
    insertedIds.push(created._id);
  }

  if (DatasetSourceModel) {
    await DatasetSourceModel.findOneAndUpdate(
      { key: sourceKey },
      {
        $set: {
          name: sourceConfig.name,
          homepageUrl: sourceConfig.homepageUrl || '',
          licenseName: sourceConfig.licenseName,
          licenseUrl: sourceConfig.licenseUrl || '',
          redistributionPermitted: Boolean(sourceConfig.redistributionPermitted),
          testCasesRedistributionPermitted: Boolean(sourceConfig.testCasesRedistributionPermitted),
          attributionText: sourceConfig.attributionText,
          lastImportedAt: new Date(),
          notes: sourceConfig.notes || '',
        },
        $inc: { totalImported: importedCount },
      },
      { upsert: true, new: true }
    );
  }

  return {
    importedCount,
    skippedDuplicates,
    invalidCount: errors.length,
    errors: errors.slice(0, 20),
    insertedIds,
  };
}
