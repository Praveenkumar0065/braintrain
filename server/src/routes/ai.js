import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { Problem } from '../models/Problem.js';
import { generateLearningAssistance, getSupportedAiModes } from '../services/aiTutor.js';

const router = Router();

router.post('/assist', requireAuth, async (req, res, next) => {
  try {
    const { mode = 'assist', problemId, language, sourceCode, errorOutput, question } = req.body || {};
    if (!getSupportedAiModes().includes(mode)) {
      return res.status(400).json({
        error: `Unsupported AI mode: ${mode}. Supported: ${getSupportedAiModes().join(', ')}`,
      });
    }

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
      errorOutput,
      question,
    });

    return res.json(assistance);
  } catch (err) {
    return next(err);
  }
});

export default router;
