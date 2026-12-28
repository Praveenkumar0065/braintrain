import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    username: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
      minlength: 3,
      maxlength: 30,
      match: /^[a-zA-Z0-9_.-]+$/,
    },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['student', 'instructor', 'admin'], default: 'student' },
    xp: { type: Number, default: 0, min: 0 },
    streakDays: { type: Number, default: 1, min: 0 },
    completedModules: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Module' }],
    solvedProblems: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Problem' }],
    lastActiveAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

userSchema.methods.toSafeJSON = function () {
  return {
    id: this._id,
    name: this.name,
    username: this.username || null,
    email: this.email,
    role: this.role,
    xp: this.xp,
    streakDays: this.streakDays,
    completedModules: this.completedModules,
    solvedProblems: this.solvedProblems,
    lastActiveAt: this.lastActiveAt,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
