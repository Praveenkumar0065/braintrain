import mongoose from 'mongoose';

const userProgressSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    problemId: { type: mongoose.Schema.Types.ObjectId, ref: 'Problem', required: true, index: true },
    status: {
      type: String,
      enum: ['attempted', 'solved'],
      required: true,
    },
    attemptsCount: { type: Number, default: 1, min: 1 },
    bestStatus: { type: String, default: 'Wrong Answer' },
    lastLanguage: { type: String, default: 'python' },
    lastSubmittedAt: { type: Date, default: Date.now },
    solvedAt: { type: Date },
  },
  { timestamps: true }
);

userProgressSchema.index({ userId: 1, problemId: 1 }, { unique: true });

export const UserProgress = mongoose.model('UserProgress', userProgressSchema);
