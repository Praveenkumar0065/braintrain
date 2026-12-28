import 'dotenv/config';
import { connectDB } from '../config/db.js';
import { Problem } from '../models/Problem.js';
import { DatasetSource } from '../models/DatasetSource.js';
import {
  DATASET_REGISTRY,
  fetchRemoteDatasetSubset,
  importNormalizedProblems,
} from '../services/problemImporter.js';

const DEFAULT_BATCHES = [
  { key: 'apps', limit: 40, offset: 0 },
  { key: 'code_contests', limit: 40, offset: 0 },
  { key: 'codeforces', limit: 40, offset: 0 },
];

async function runImport() {
  await connectDB();

  for (const batch of DEFAULT_BATCHES) {
    try {
      console.log(`Fetching ${batch.limit} records from ${batch.key}...`);
      const rows = await fetchRemoteDatasetSubset(batch.key, {
        limit: batch.limit,
        offset: batch.offset,
      });
      const result = await importNormalizedProblems(rows, DATASET_REGISTRY[batch.key], {
        ProblemModel: Problem,
        DatasetSourceModel: DatasetSource,
      });
      console.log(
        `[${batch.key}] fetched=${rows.length}, imported=${result.importedCount}, duplicates=${result.skippedDuplicates}, invalid=${result.invalidCount}`
      );
    } catch (err) {
      console.warn(`[${batch.key}] import warning: ${err.message}`);
    }
  }

  const total = await Problem.countDocuments();
  console.log(`Total problems in MongoDB: ${total}`);
  process.exit(0);
}

runImport().catch((err) => {
  console.error('Import script failed:', err);
  process.exit(1);
});
