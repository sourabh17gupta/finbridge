require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('./config/db');
const User = require('./models/User');
const Application = require('./models/Application');
const AuditEntry = require('./models/AuditEntry');

async function seed() {
  await connectDB();

  const employeeEmail = 'employee@finbridge.test';
  const customerEmail = 'customer@finbridge.test';

  let employee = await User.findOne({ email: employeeEmail });
  if (!employee) {
    employee = await User.create({
      name: 'Priya Nair (Reviewer)',
      email: employeeEmail,
      passwordHash: await User.hashPassword('Employee@123'),
      role: 'employee',
    });
  }

  let customer = await User.findOne({ email: customerEmail });
  if (!customer) {
    customer = await User.create({
      name: 'Aarav Sharma',
      email: customerEmail,
      passwordHash: await User.hashPassword('Customer@123'),
      role: 'customer',
    });
  }

  const existingApps = await Application.countDocuments({ customer: customer._id });
  if (existingApps === 0) {
    const app = new Application({
      customer: customer._id,
      applicantDetails: {
        fullName: 'Aarav Sharma',
        dob: '1995-08-15',
        email: customerEmail,
        phone: '9876543210',
        aadhaarNumber: '123456789012',
        panNumber: 'ABCDE1234F',
        address: '42 MG Road, Bengaluru, Karnataka 560001',
      },
      status: 'DRAFT',
    });

    const auditEntry = await AuditEntry.create({
      application: app._id,
      action: 'APPLICATION_CREATED',
      actor: customer._id,
      actorRole: 'customer',
      reason: 'Seeded synthetic demo application',
    });

    app.auditTrail.push(auditEntry._id);
    await app.save();
  }

  console.log('Seed completed:');
  console.log('  Employee:', employeeEmail, '/ Employee@123');
  console.log('  Customer:', customerEmail, '/ Customer@123');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
