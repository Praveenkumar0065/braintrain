import mongoose from 'mongoose';

const datasetSourceSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    homepageUrl: { type: String, required: true, trim: true },
    licenseName: { type: String, required: true, trim: true },
    licenseUrl: { type: String, default: '', trim: true },
    redistributionPermitted: { type: Boolean, default: true },
    testCasesRedistributionPermitted: { type: Boolean, default: true },
    attributionText: { type: String, required: true, trim: true },
    totalImported: { type: Number, default: 0, min: 0 },
    lastImportedAt: { type: Date },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

export const DatasetSource = mongoose.model('DatasetSource', datasetSourceSchema);
