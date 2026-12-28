import mongoose from 'mongoose';

const submissionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    problemId: { type: mongoose.Schema.Types.ObjectId, ref: 'Problem', required: true, index: true },
    language: { type: String, enum: ['python', 'javascript', 'java', 'cpp', 'c'], required: true },
    sourceCode: { type: String, required: true },
    status: {
      type: String,
      enum: [
        'Accepted',
        'Wrong Answer',
        'Runtime Error',
        'Compilation Error',
        'Time Limit Exceeded',
        'Rate Limited',
        'Execution Unavailable',
      ],
      required: true,
    },
    passedTests: { type: Number, default: 0 },
    totalTests: { type: Number, default: 0 },
    runtimeMs: { type: Number, default: 0 },
    memoryKb: { type: Number, default: 0 },
    stdout: { type: String, default: '' },
    stderr: { type: String, default: '' },
  },
  { timestamps: true }
);

export const Submission = mongoose.model('Submission', submissionSchema);
