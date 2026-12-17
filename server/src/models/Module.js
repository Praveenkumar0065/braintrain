import mongoose from 'mongoose';

const lessonSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    contentMarkdown: { type: String, required: true },
    codeSnippet: { type: String, default: '' },
    order: { type: Number, required: true },
  },
  { _id: true }
);

const moduleSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    category: {
      type: String,
      enum: ['Data Structures', 'Algorithms', 'System Design', 'AI & ML', 'Web Engineering'],
      required: true,
    },
    difficulty: { type: String, enum: ['Beginner', 'Intermediate', 'Advanced'], default: 'Beginner' },
    estimatedMinutes: { type: Number, default: 30, min: 5 },
    summary: { type: String, required: true, maxlength: 400 },
    lessons: { type: [lessonSchema], default: [] },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Module = mongoose.model('Module', moduleSchema);
