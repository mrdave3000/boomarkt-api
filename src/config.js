export const config = {
  port: Number(process.env.PORT ?? 6262),
  mongoUri: process.env.MONGODB_URI ?? 'mongodb://localhost:27017/boomarkt',
  seedDemoData: process.env.SEED_DEMO_DATA === 'true',
};
