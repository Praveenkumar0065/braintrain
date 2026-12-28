import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = Router();

router.post('/register', async (req, res, next) => {
  try {
    const { name, username, email, password, role } = req.body || {};
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({ error: 'Name must be at least 2 characters' });
    }

    let normalizedUsername;
    if (username !== undefined && username !== null && String(username).trim() !== '') {
      normalizedUsername = String(username).toLowerCase().trim();
      if (!/^[a-z0-9_.-]{3,30}$/.test(normalizedUsername)) {
        return res.status(400).json({
          error: 'Username must be 3-30 characters (letters, numbers, _, ., -)',
        });
      }
      const existingUsername = await User.findOne({ username: normalizedUsername });
      if (existingUsername) {
        return res.status(409).json({ error: 'Username is already taken' });
      }
    }

    if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Valid email is required' });
    }
    if (!password || typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ error: 'Email is already registered' });
    }

    const safeRole = role === 'instructor' ? 'instructor' : 'student';
    const passwordHash = await bcrypt.hash(password, 10);
    const userPayload = {
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: safeRole,
    };
    if (normalizedUsername) {
      userPayload.username = normalizedUsername;
    }
    const user = await User.create(userPayload);

    const token = signToken(user);
    return res.status(201).json({ token, user: user.toSafeJSON() });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { identifier, username, email, password } = req.body || {};
    const rawLogin = String(identifier || username || email || '').toLowerCase().trim();
    if (!rawLogin || !password) {
      return res.status(400).json({ error: 'Username or email and password are required' });
    }

    const user = await User.findOne({
      $or: [{ email: rawLogin }, { username: rawLogin }],
    });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const valid = await bcrypt.compare(String(password), user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    user.lastActiveAt = new Date();
    await user.save();

    const token = signToken(user);
    return res.json({ token, user: user.toSafeJSON() });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.sub)
      .populate('completedModules', 'title slug category')
      .populate('solvedProblems', 'title slug difficulty');
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.json({ user: user.toSafeJSON() });
  } catch (err) {
    return next(err);
  }
});

export default router;
