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

const problemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Easy' },
    category: { type: String, required: true, trim: true },
    tags: { type: [String], default: [] },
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
        cpp: '#include <iostream>\nusing namespace std;\nint main() {\n    return 0;\n}\n',
      },
    },
    testCases: { type: [testCaseSchema], required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const Problem = mongoose.model('Problem', problemSchema);
