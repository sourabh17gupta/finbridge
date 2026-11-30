const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const applicationRoutes = require('./routes/applicationRoutes');
const employeeRoutes = require('./routes/employeeRoutes');

function createApp(testHooks = null) {
  const app = express();

  if (testHooks) {
    app.locals.testHooks = testHooks;
  }

  app.use(
    cors({
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      credentials: true,
    })
  );
  app.use(express.json());

  app.get('/api/health', (req, res) => {
    res.json({ ok: true, service: 'finbridge-api' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/applications', applicationRoutes);
  app.use('/api/employee', employeeRoutes);

  return app;
}

module.exports = { createApp };
