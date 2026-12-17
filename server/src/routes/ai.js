import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { Problem } from '../models/Problem.js';
import { generateLearningAssistance } from '../services/aiTutor.js';

const router = Router();

router.post('/assist', requireAuth, async (req, res, next) => {
  try {
    const { mode = 'hint', problemId, language, sourceCode, question } = req.body || {};
    let problemTitle = '';
    let problemDescription = '';

    if (problemId) {
      const problem = await Problem.findById(problemId);
      if (problem) {
        problemTitle = problem.title;
        problemDescription = problem.descriptionMarkdown;
      }
    }

    const assistance = await generateLearningAssistance({
      mode,
      problemTitle,
      problemDescription,
      language,
      sourceCode,
      question,
    });

    return res.json(assistance);
  } catch (err) {
    return next(err);
  }
});

export default router;
