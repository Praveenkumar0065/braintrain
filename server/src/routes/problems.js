import { Router } from 'express';
import { Problem } from '../models/Problem.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.difficulty) filter.difficulty = req.query.difficulty;
    if (req.query.category) filter.category = req.query.category;

    const problems = await Problem.find(filter)
      .select('-testCases')
      .sort({ createdAt: 1 });
    return res.json({ problems });
  } catch (err) {
    return next(err);
  }
});

router.get('/:slug', async (req, res, next) => {
  try {
    const problem = await Problem.findOne({ slug: req.params.slug.toLowerCase() });
    if (!problem) return res.status(404).json({ error: 'Problem not found' });

    const obj = problem.toObject();
    obj.visibleTestCases = (obj.testCases || []).filter((tc) => !tc.isHidden);
    delete obj.testCases;
    return res.json({ problem: obj });
  } catch (err) {
    return next(err);
  }
});

router.post('/', requireAuth, requireRole('instructor', 'admin'), async (req, res, next) => {
  try {
    const { title, slug, difficulty, category, descriptionMarkdown, testCases } = req.body || {};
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
