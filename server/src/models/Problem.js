import mongoose from 'mongoose';

const testCaseSchema = new mongoose.Schema(
  {
    input: { type: String, default: '' },
    expectedOutput: { type: String, required: true },
    isHidden: { type: Boolean, default: false },
  },
  { _id: false }
);

const exampleSchema = new mongoose.Schema(
  {
    input: { type: String, required: true },
    output: { type: String, required: true },
    explanation: { type: String, default: '' },
  },
  { _id: false }
);

const sourceProvenanceSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'manual', trim: true },
    name: { type: String, default: 'BrainTrain Original', trim: true },
    externalId: { type: String, default: '', trim: true },
    sourceUrl: { type: String, default: '', trim: true },
    licenseName: { type: String, default: 'CC-BY-4.0 / Original', trim: true },
    licenseUrl: { type: String, default: '', trim: true },
    attribution: { type: String, default: 'BrainTrain Platform', trim: true },
    redistributionPermitted: { type: Boolean, default: true },
    importedAt: { type: Date },
  },
  { _id: false }
);

const problemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Easy', index: true },
    category: { type: String, required: true, trim: true, index: true },
    tags: { type: [String], default: [], index: true },
    descriptionMarkdown: { type: String, required: true },
    constraints: { type: [String], default: [] },
    examples: { type: [exampleSchema], default: [] },
    starterCode: {
      type: Map,
      of: String,
      default: {
        python: '# Write your solution here\nimport sys\n',
        javascript: '// Write your solution here\n',
        java: 'import java.util.*;\npublic class Main {\n    public static void main(String[] args) {\n    }\n}\n',
        c: '#include <stdio.h>\nint main(void) {\n    return 0;\n}\n',
        cpp: '#include <iostream>\nusing namespace std;\nint main() {\n    return 0;\n}\n',
      },
    },
    testCases: { type: [testCaseSchema], default: [] },
    timeLimitMs: { type: Number, default: 2000, min: 500, max: 30000 },
    memoryLimitMb: { type: Number, default: 512, min: 64, max: 2048 },
    contentHash: { type: String, index: true },
    source: { type: sourceProvenanceSchema, default: () => ({}) },
    acceptanceCount: { type: Number, default: 0, min: 0 },
    submissionCount: { type: Number, default: 0, min: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const Problem = mongoose.model('Problem', problemSchema);
