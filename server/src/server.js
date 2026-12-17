import 'dotenv/config';
import { createApp } from './app.js';
import { connectDB } from './config/db.js';

const PORT = Number(process.env.PORT || 5000);

async function start() {
  await connectDB();
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`BrainTrain API listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start BrainTrain API:', err);
  process.exit(1);
});
