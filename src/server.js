import mongoose from 'mongoose';

import { createApp } from './app.js';
import { config } from './config.js';
import { Establishment } from './models.js';
import { seedDatabase } from '../seed/seed.js';

async function main() {
  await mongoose.connect(config.mongoUri);
  console.log(`Connected to MongoDB at ${mongoose.connection.host}`);

  if (config.seedDemoData && (await Establishment.estimatedDocumentCount()) === 0) {
    const counts = await seedDatabase();
    console.log('Seeded demo data:', counts);
  }

  const server = createApp().listen(config.port, () => {
    console.log(`Boomarkt API listening on http://localhost:${config.port}`);
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
