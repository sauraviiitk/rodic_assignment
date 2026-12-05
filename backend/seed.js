require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./src/models/userModel');
const RFI = require('./src/models/rfiModel');
const Holiday = require('./src/models/holidayModel');

const sampleRFIs = [
  { package: 'Package A - Northern Section', chainageFrom: 0, chainageTo: 5, layer: 'Subgrade', description: 'Subgrade layer inspection', status: 'Draft' },
  { package: 'Package A - Northern Section', chainageFrom: 5, chainageTo: 10, layer: 'GSB', description: 'GSB layer inspection', status: 'Submitted' },
  { package: 'Package B - Central Section', chainageFrom: 0, chainageTo: 3, layer: 'Embankment', description: 'Embankment layer inspection', status: 'Inspected' },
  { package: 'Package B - Central Section', chainageFrom: 3, chainageTo: 6, layer: 'WMM', description: 'WMM layer inspection', status: 'Approved', decision: 'Approved' },
  { package: 'Package C - Southern Section', chainageFrom: 10, chainageTo: 12, layer: 'DBM', description: 'DBM layer inspection', status: 'Rejected', decision: 'Rejected', decisionReason: 'Compaction below specification' },
];

// Variant C: holiday list stored in the database. Dates are the Indian
// national holidays used by the demo; add/remove rows to change overdue maths.
const sampleHolidays = [
  { date: '2026-01-26', name: 'Republic Day' },
  { date: '2026-03-04', name: 'Holi' },
  { date: '2026-08-15', name: 'Independence Day' },
  { date: '2026-10-02', name: 'Gandhi Jayanti' },
  { date: '2026-11-08', name: 'Diwali' },
  { date: '2026-12-25', name: 'Christmas' },
];

const engineerNames = [
  'Er. Rajesh Kulkarni',
  'Er. Ananya Deshmukh',
  'Er. Suresh Nair',
];

async function findOrCreateUser(email, values) {
  let user = await User.findOne({ email }).select('+password');
  if (!user) user = await User.create(values);
  else {
    let changed = false;
    if (user.name !== values.name) {
      user.name = values.name;
      changed = true;
    }
    if (!user.password) {
      user.password = values.password;
      changed = true;
    }
    if (changed) await user.save();
  }
  return user;
}

async function seedDatabase() {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/rodic_assignment';
  await mongoose.connect(uri);

  const contractor = await findOrCreateUser('contractor@rodic.com', {
    name: 'John Smith - Contractor',
    email: 'contractor@rodic.com',
    password: 'ChangeMe123!',
    role: 'contractor',
    phone: '+1-555-0101',
  });
  const engineers = [];
  for (let index = 1; index <= 3; index += 1) {
    engineers.push(await findOrCreateUser(`engineer${index}@rodic.com`, {
      name: engineerNames[index - 1],
      email: `engineer${index}@rodic.com`,
      password: 'ChangeMe123!',
      role: 'engineer',
      phone: `+1-555-0${index}01`,
    }));
  }

  for (let index = 0; index < sampleRFIs.length; index += 1) {
    const sample = sampleRFIs[index];
    await RFI.updateOne(
      { package: sample.package, description: sample.description, contractor: contractor._id },
      {
        $set: {
          assignedEngineer: engineers[index % engineers.length]._id,
          assignedEngineerName: engineers[index % engineers.length].name,
          assignedEngineerEmail: engineers[index % engineers.length].email,
        },
        $setOnInsert: {
          ...sample,
          contractor: contractor._id,
          submittedAt: ['Draft'].includes(sample.status) ? undefined : new Date(),
          inspectedAt: ['Inspected', 'Approved', 'Rejected'].includes(sample.status) ? new Date() : undefined,
          decidedBy: sample.decision ? engineers[index % engineers.length]._id : undefined,
          decidedAt: sample.decision ? new Date() : undefined,
        },
      },
      { upsert: true }
    );
  }

  for (const holiday of sampleHolidays) {
    await Holiday.updateOne(
      { date: new Date(`${holiday.date}T00:00:00.000Z`) },
      { $set: { name: holiday.name } },
      { upsert: true }
    );
  }

  console.log('Sample users, RFIs and holidays are ready. Seed login password: ChangeMe123!');
}

seedDatabase()
  .catch((err) => {
    console.error('Error seeding database:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
