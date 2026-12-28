import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { Problem } from '../models/Problem.js';
import { UserProgress } from '../models/UserProgress.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

function getOptionalUserId(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  try {
    const payload = jwt.verify(header.slice(7), process.env.JWT_SECRET || 'dev-secret-change-me');
    return payload.sub || null;
  } catch {
    return null;
  }
}

router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.difficulty && req.query.difficulty !== 'All') {
      filter.difficulty = req.query.difficulty;
    }
    if (req.query.category && req.query.category !== 'All') {
      filter.category = req.query.category;
    }
    if (req.query.tag && req.query.tag !== 'All') {
      filter.tags = req.query.tag;
    }
    if (req.query.source && req.query.source !== 'All') {
      filter['source.key'] = req.query.source;
    }
    if (req.query.search) {
      const rx = new RegExp(String(req.query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: rx }, { tags: rx }, { category: rx }];
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));
    const skip = (page - 1) * limit;

    const [rawProblems, total, categories, tags, sources] = await Promise.all([
      Problem.find(filter)
        .select('-testCases')
        .sort({ createdAt: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Problem.countDocuments(filter),
      Problem.distinct('category'),
      Problem.distinct('tags'),
      Problem.distinct('source.key'),
    ]);

    const userId = getOptionalUserId(req);
    let progressMap = new Map();
    if (userId && rawProblems.length > 0) {
      const progressDocs = await UserProgress.find({
        userId,
        problemId: { $in: rawProblems.map((p) => p._id) },
      }).lean();
      progressMap = new Map(progressDocs.map((d) => [String(d.problemId), d.status]));
    }

    const problems = rawProblems.map((p) => ({
      ...p,
      userStatus: progressMap.get(String(p._id)) || 'unattempted',
    }));

    return res.json({
      problems,
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      facets: {
        categories: categories.filter(Boolean).sort(),
        tags: tags.filter(Boolean).sort().slice(0, 40),
        sources: sources.filter(Boolean).sort(),
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:slug', async (req, res, next) => {
  try {
    const problem = await Problem.findOne({ slug: req.params.slug.toLowerCase() });
    if (!problem) return res.status(404).json({ error: 'Problem not found' });

    const obj = problem.toObject();
    const allTests = obj.testCases || [];
    obj.visibleTestCases = allTests.filter((tc) => !tc.isHidden);
    obj.hiddenTestCount = allTests.filter((tc) => tc.isHidden).length;
    obj.totalTestCount = allTests.length;
    delete obj.testCases;

    const userId = getOptionalUserId(req);
    if (userId) {
      const progress = await UserProgress.findOne({ userId, problemId: problem._id }).lean();
      obj.userProgress = progress || { status: 'unattempted', attemptsCount: 0 };
    }

    return res.json({ problem: obj });
  } catch (err) {
    return next(err);
  }
});

router.post('/', requireAuth, requireRole('instructor', 'admin'), async (req, res, next) => {
  try {
    const { title, slug, category, descriptionMarkdown, testCases } = req.body || {};
    if (!title || !slug || !category || !descriptionMarkdown || !Array.isArray(testCases) || testCases.length === 0) {
      return res.status(400).json({ error: 'Missing required problem fields or testCases' });
    }
    const problem = await Problem.create({ ...req.body, createdBy: req.user.sub });
    return res.status(201).json({ problem });
  } catch (err) {
    return next(err);
  }
});

router.put('/:id', requireAuth, requireRole('instructor', 'admin'), async (req, res, next) => {
  try {
    const updated = await Problem.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!updated) return res.status(404).json({ error: 'Problem not found' });
    return res.json({ problem: updated });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', requireAuth, requireRole('instructor', 'admin'), async (req, res, next) => {
  try {
    const deleted = await Problem.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Problem not found' });
    return res.json({ deleted: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
