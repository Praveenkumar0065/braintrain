import { Router } from 'express';
import { Problem } from '../models/Problem.js';
import { Submission } from '../models/Submission.js';
import { User } from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { executeCode, getSupportedLanguages } from '../services/codeExecutor.js';

const router = Router();

router.post('/run', requireAuth, async (req, res, next) => {
  try {
    const { problemId, language, sourceCode, customInput } = req.body || {};
    if (!language || !sourceCode || typeof sourceCode !== 'string') {
      return res.status(400).json({ error: 'language and sourceCode are required' });
    }
    if (sourceCode.length > 50000) {
      return res.status(400).json({ error: 'sourceCode exceeds 50KB limit' });
    }
    if (!getSupportedLanguages().includes(language)) {
      return res.status(400).json({
        error: `Unsupported language: ${language}. Supported: ${getSupportedLanguages().join(', ')}`,
      });
    }

    let stdin = customInput !== undefined ? String(customInput) : '';
    let expectedOutput;
    if (problemId && customInput === undefined) {
      const problem = await Problem.findById(problemId);
      if (!problem) return res.status(404).json({ error: 'Problem not found' });
      const firstVisible = problem.testCases.find((tc) => !tc.isHidden) || problem.testCases[0];
      if (firstVisible) {
        stdin = firstVisible.input;
        expectedOutput = firstVisible.expectedOutput;
      }
    }

    const result = await executeCode({ language, sourceCode, stdin, expectedOutput });
    return res.json({ result });
  } catch (err) {
    return next(err);
  }
});

router.post('/submit', requireAuth, async (req, res, next) => {
  try {
    const { problemId, language, sourceCode } = req.body || {};
    if (!problemId || !language || !sourceCode || typeof sourceCode !== 'string') {
      return res.status(400).json({ error: 'problemId, language, and sourceCode are required' });
    }
    if (!getSupportedLanguages().includes(language)) {
      return res.status(400).json({
        error: `Unsupported language: ${language}. Supported: ${getSupportedLanguages().join(', ')}`,
      });
    }

    const problem = await Problem.findById(problemId);
    if (!problem) return res.status(404).json({ error: 'Problem not found' });

    let passedTests = 0;
    let totalRuntimeMs = 0;
    let finalStatus = 'Accepted';
    let lastStdout = '';
    let lastStderr = '';

    for (const tc of problem.testCases) {
      const execResult = await executeCode({
        language,
        sourceCode,
        stdin: tc.input,
        expectedOutput: tc.expectedOutput,
      });
      totalRuntimeMs += execResult.runtimeMs;
      lastStdout = execResult.stdout;
      lastStderr = execResult.stderr;

      if (execResult.passed) {
        passedTests += 1;
      } else {
        finalStatus = execResult.status;
        break;
      }
    }

    const submission = await Submission.create({
      userId: req.user.sub,
      problemId: problem._id,
      language,
      sourceCode,
      status: finalStatus,
      passedTests,
      totalTests: problem.testCases.length,
      runtimeMs: totalRuntimeMs,
      stdout: lastStdout,
      stderr: lastStderr,
    });

    if (finalStatus === 'Accepted') {
      const user = await User.findById(req.user.sub);
      if (user && !user.solvedProblems.some((id) => String(id) === String(problem._id))) {
        user.solvedProblems.push(problem._id);
        user.xp += problem.difficulty === 'Hard' ? 100 : problem.difficulty === 'Medium' ? 60 : 30;
        await user.save();
      }
    }

    return res.status(201).json({ submission });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const submissions = await Submission.find({ userId: req.user.sub })
      .populate('problemId', 'title slug difficulty')
      .sort({ createdAt: -1 })
      .limit(30);
    return res.json({ submissions });
  } catch (err) {
    return next(err);
  }
});

export default router;
