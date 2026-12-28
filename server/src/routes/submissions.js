import { Router } from 'express';
import { Problem } from '../models/Problem.js';
import { Submission } from '../models/Submission.js';
import { User } from '../models/User.js';
import { UserProgress } from '../models/UserProgress.js';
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
      const firstVisible = problem.testCases.find((tc) => !tc.isHidden);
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
    if (sourceCode.length > 50000) {
      return res.status(400).json({ error: 'sourceCode exceeds 50KB limit' });
    }
    if (!getSupportedLanguages().includes(language)) {
      return res.status(400).json({
        error: `Unsupported language: ${language}. Supported: ${getSupportedLanguages().join(', ')}`,
      });
    }

    const problem = await Problem.findById(problemId);
    if (!problem) return res.status(404).json({ error: 'Problem not found' });

    if (!Array.isArray(problem.testCases) || problem.testCases.length === 0) {
      return res.status(400).json({
        error:
          'This problem is metadata-only (no local test cases permitted for redistribution). Use Run Code with custom stdin or add test cases in the Admin studio.',
      });
    }

    let passedTests = 0;
    let totalRuntimeMs = 0;
    let maxMemoryKb = 0;
    let finalStatus = 'Accepted';
    let lastStdout = '';
    let lastStderr = '';
    let failedOnHidden = false;

    for (const tc of problem.testCases) {
      const execResult = await executeCode({
        language,
        sourceCode,
        stdin: tc.input,
        expectedOutput: tc.expectedOutput,
      });
      totalRuntimeMs += execResult.runtimeMs || 0;
      maxMemoryKb = Math.max(maxMemoryKb, execResult.memoryKb || 0);
      lastStderr = execResult.stderr || '';

      if (execResult.passed) {
        passedTests += 1;
        lastStdout = tc.isHidden ? '[Hidden test case passed]' : execResult.stdout;
      } else {
        finalStatus = execResult.status;
        failedOnHidden = Boolean(tc.isHidden);
        lastStdout = failedOnHidden ? '[Hidden test case output redacted]' : execResult.stdout;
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
      memoryKb: maxMemoryKb,
      stdout: lastStdout,
      stderr: lastStderr,
    });

    await Problem.findByIdAndUpdate(problem._id, {
      $inc: {
        submissionCount: 1,
        acceptanceCount: finalStatus === 'Accepted' ? 1 : 0,
      },
    });

    const existingProgress = await UserProgress.findOne({
      userId: req.user.sub,
      problemId: problem._id,
    });

    const alreadySolved = existingProgress?.status === 'solved';
    const nextStatus = finalStatus === 'Accepted' || alreadySolved ? 'solved' : 'attempted';

    await UserProgress.findOneAndUpdate(
      { userId: req.user.sub, problemId: problem._id },
      {
        $set: {
          status: nextStatus,
          bestStatus: finalStatus === 'Accepted' || alreadySolved ? 'Accepted' : finalStatus,
          lastLanguage: language,
          lastSubmittedAt: new Date(),
          ...(finalStatus === 'Accepted' && !existingProgress?.solvedAt ? { solvedAt: new Date() } : {}),
        },
        $inc: { attemptsCount: 1 },
      },
      { upsert: true, new: true }
    );

    if (finalStatus === 'Accepted') {
      const user = await User.findById(req.user.sub);
      if (user && !user.solvedProblems.some((id) => String(id) === String(problem._id))) {
        user.solvedProblems.push(problem._id);
        user.xp += problem.difficulty === 'Hard' ? 100 : problem.difficulty === 'Medium' ? 60 : 30;
        await user.save();
      }
    }

    return res.status(201).json({ submission, failedOnHidden });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const query = { userId: req.user.sub };
    if (req.query.problemId) {
      query.problemId = req.query.problemId;
    }
    const submissions = await Submission.find(query)
      .populate('problemId', 'title slug difficulty')
      .sort({ createdAt: -1 })
      .limit(50);
    return res.json({ submissions });
  } catch (err) {
    return next(err);
  }
});

export default router;
