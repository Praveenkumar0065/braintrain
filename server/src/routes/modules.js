import { Router } from 'express';
import { Module } from '../models/Module.js';
import { User } from '../models/User.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.category) filter.category = req.query.category;
    if (req.query.difficulty) filter.difficulty = req.query.difficulty;
    const modules = await Module.find(filter).sort({ order: 1, createdAt: 1 });
    return res.json({ modules });
  } catch (err) {
    return next(err);
  }
});

router.get('/:slug', async (req, res, next) => {
  try {
    const mod = await Module.findOne({ slug: req.params.slug.toLowerCase() });
    if (!mod) return res.status(404).json({ error: 'Module not found' });
    return res.json({ module: mod });
  } catch (err) {
    return next(err);
  }
});

router.post('/', requireAuth, requireRole('instructor', 'admin'), async (req, res, next) => {
  try {
    const mod = await Module.create(req.body);
    return res.status(201).json({ module: mod });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/complete', requireAuth, async (req, res, next) => {
  try {
    const mod = await Module.findById(req.params.id);
    if (!mod) return res.status(404).json({ error: 'Module not found' });

    const user = await User.findById(req.user.sub);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const alreadyDone = user.completedModules.some((id) => String(id) === String(mod._id));
    if (!alreadyDone) {
      user.completedModules.push(mod._id);
      user.xp += 50;
      await user.save();
    }

    return res.json({
      completedModules: user.completedModules,
      xp: user.xp,
      newlyCompleted: !alreadyDone,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
