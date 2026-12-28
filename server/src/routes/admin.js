import { Router } from 'express';
import { Problem } from '../models/Problem.js';
import { DatasetSource } from '../models/DatasetSource.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  DATASET_REGISTRY,
  computeContentHash,
  fetchRemoteDatasetSubset,
  importNormalizedProblems,
  parseCsv,
  parseJsonOrJsonl,
  slugifyTitle,
} from '../services/problemImporter.js';

const router = Router();

router.use(requireAuth, requireRole('admin', 'instructor'));

router.get('/sources', async (_req, res, next) => {
  try {
    const stored = await DatasetSource.find().lean();
    const storedMap = new Map(stored.map((s) => [s.key, s]));
    const counts = await Problem.aggregate([
      { $group: { _id: '$source.key', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [c._id || 'manual', c.count]));

    const merged = Object.values(DATASET_REGISTRY).map((reg) => {
      const dbDoc = storedMap.get(reg.key);
      return {
        ...reg,
        ...(dbDoc || {}),
        problemCount: countMap.get(reg.key) || 0,
      };
    });
    return res.json({ sources: merged });
  } catch (err) {
    return next(err);
  }
});

router.get('/problems', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.source && req.query.source !== 'All') {
      filter['source.key'] = req.query.source;
    }
    if (req.query.search) {
      const rx = new RegExp(String(req.query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: rx }, { tags: rx }, { slug: rx }];
    }

    const limit = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 100));
    const docs = await Problem.find(filter)
      .sort({ updatedAt: -1 })
      .limit(limit)
      .lean();

    const problems = docs.map((p) => ({
      _id: p._id,
      title: p.title,
      slug: p.slug,
      difficulty: p.difficulty,
      category: p.category,
      tags: p.tags,
      source: p.source,
      contentHash: p.contentHash,
      visibleTestCount: (p.testCases || []).filter((t) => !t.isHidden).length,
      hiddenTestCount: (p.testCases || []).filter((t) => t.isHidden).length,
      totalTestCount: (p.testCases || []).length,
      submissionCount: p.submissionCount || 0,
      acceptanceCount: p.acceptanceCount || 0,
      updatedAt: p.updatedAt,
    }));

    return res.json({ problems });
  } catch (err) {
    return next(err);
  }
});

router.get('/problems/:id', async (req, res, next) => {
  try {
    const problem = await Problem.findById(req.params.id);
    if (!problem) return res.status(404).json({ error: 'Problem not found' });
    return res.json({ problem });
  } catch (err) {
    return next(err);
  }
});

router.post('/problems', async (req, res, next) => {
  try {
    const {
      title,
      slug,
      difficulty,
      category,
      tags,
      descriptionMarkdown,
      constraints,
      examples,
      testCases,
      timeLimitMs,
      memoryLimitMb,
    } = req.body || {};

    if (!title || !category || !descriptionMarkdown) {
      return res.status(400).json({ error: 'title, category, and descriptionMarkdown are required' });
    }

    const cleanSlug = slug ? slugifyTitle(slug) : slugifyTitle(title, Date.now().toString(36));
    const contentHash = computeContentHash(title, descriptionMarkdown);

    const problem = await Problem.create({
      title: String(title).trim(),
      slug: cleanSlug,
      difficulty: ['Easy', 'Medium', 'Hard'].includes(difficulty) ? difficulty : 'Easy',
      category: String(category).trim(),
      tags: Array.isArray(tags) ? tags : [],
      descriptionMarkdown,
      constraints: Array.isArray(constraints) ? constraints : [],
      examples: Array.isArray(examples) ? examples : [],
      testCases: Array.isArray(testCases) ? testCases : [],
      timeLimitMs: Number(timeLimitMs) || 2000,
      memoryLimitMb: Number(memoryLimitMb) || 512,
      contentHash,
      source: {
        key: 'manual',
        name: DATASET_REGISTRY.manual.name,
        licenseName: DATASET_REGISTRY.manual.licenseName,
        attribution: DATASET_REGISTRY.manual.attributionText,
        redistributionPermitted: true,
        importedAt: new Date(),
      },
      createdBy: req.user.sub,
    });

    return res.status(201).json({ problem });
  } catch (err) {
    return next(err);
  }
});

router.put('/problems/:id', async (req, res, next) => {
  try {
    const payload = { ...req.body };
    if (payload.title && payload.descriptionMarkdown) {
      payload.contentHash = computeContentHash(payload.title, payload.descriptionMarkdown);
    }
    const updated = await Problem.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true,
    });
    if (!updated) return res.status(404).json({ error: 'Problem not found' });
    return res.json({ problem: updated });
  } catch (err) {
    return next(err);
  }
});

router.delete('/problems/:id', async (req, res, next) => {
  try {
    const deleted = await Problem.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Problem not found' });
    return res.json({ deleted: true });
  } catch (err) {
    return next(err);
  }
});

router.post('/import/file', async (req, res, next) => {
  try {
    const {
      format = 'json',
      content,
      sourceKey = 'custom_upload',
      licenseName,
      attribution,
      testCasesRedistributionPermitted = true,
    } = req.body || {};

    if (!content || typeof content !== 'string') {
      return res.status(400).json({ error: 'Dataset file content is required' });
    }
    if (content.length > 2_000_000) {
      return res.status(400).json({ error: 'Upload exceeds 2MB limit per batch' });
    }

    const fmt = String(format).toLowerCase();
    const records = fmt === 'csv' ? parseCsv(content) : parseJsonOrJsonl(content);
    if (records.length === 0) {
      return res.status(400).json({ error: 'No valid records found in uploaded dataset' });
    }

    const base = DATASET_REGISTRY[sourceKey] || DATASET_REGISTRY.custom_upload;
    const summary = await importNormalizedProblems(
      records,
      {
        ...base,
        key: sourceKey,
        ...(licenseName ? { licenseName } : {}),
        ...(attribution ? { attributionText: attribution } : {}),
        testCasesRedistributionPermitted: Boolean(testCasesRedistributionPermitted),
      },
      {
        ProblemModel: Problem,
        DatasetSourceModel: DatasetSource,
        createdBy: req.user.sub,
      }
    );

    return res.status(201).json({ summary });
  } catch (err) {
    return next(err);
  }
});

router.post('/import/remote', async (req, res, next) => {
  try {
    const { sourceKey, limit = 25, offset = 0 } = req.body || {};
    if (!['apps', 'taco', 'code_contests', 'codeforces'].includes(sourceKey)) {
      return res.status(400).json({
        error: 'sourceKey must be one of: apps, taco, code_contests, codeforces',
      });
    }

    const rows = await fetchRemoteDatasetSubset(sourceKey, { limit, offset });
    const summary = await importNormalizedProblems(rows, DATASET_REGISTRY[sourceKey], {
      ProblemModel: Problem,
      DatasetSourceModel: DatasetSource,
      createdBy: req.user.sub,
    });

    return res.status(201).json({ fetched: rows.length, summary });
  } catch (err) {
    return next(err);
  }
});

router.post('/problems/deduplicate', async (_req, res, next) => {
  try {
    const all = await Problem.find().sort({ createdAt: 1 }).select('_id title slug contentHash').lean();
    const seenHashes = new Set();
    const seenTitles = new Set();
    const duplicateIds = [];
    const removedSlugs = [];

    for (const p of all) {
      const normTitle = String(p.title || '').toLowerCase().replace(/\s+/g, ' ').trim();
      const hash = p.contentHash || computeContentHash(p.title, '');
      if (seenHashes.has(hash) || seenTitles.has(normTitle)) {
        duplicateIds.push(p._id);
        removedSlugs.push(p.slug);
      } else {
        seenHashes.add(hash);
        seenTitles.add(normTitle);
      }
    }

    if (duplicateIds.length > 0) {
      await Problem.deleteMany({ _id: { $in: duplicateIds } });
    }

    return res.json({ removedCount: duplicateIds.length, removedSlugs });
  } catch (err) {
    return next(err);
  }
});

export default router;
