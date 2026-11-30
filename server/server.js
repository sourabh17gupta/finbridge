require('dotenv').config();
const { connectDB } = require('./config/db');
const { createApp } = require('./app');

const PORT = Number(process.env.PORT || 5000);

async function start() {
  await connectDB();
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`FinBridge API running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
