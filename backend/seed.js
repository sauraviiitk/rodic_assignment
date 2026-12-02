require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./src/models/userModel');
const RFI = require('./src/models/rfiModel');

const sampleRFIs = [
  { package: 'Package A - Northern Section', chainageFrom: 0, chainageTo: 5, layer: 'Subgrade', description: 'Subgrade layer inspection', status: 'Draft' },
  { package: 'Package A - Northern Section', chainageFrom: 5, chainageTo: 10, layer: 'GSB', description: 'GSB layer inspection', status: 'Submitted' },
  { package: 'Package B - Central Section', chainageFrom: 0, chainageTo: 3, layer: 'Embankment', description: 'Embankment layer inspection', status: 'Inspected' },
  { package: 'Package B - Central Section', chainageFrom: 3, chainageTo: 6, layer: 'WMM', description: 'WMM layer inspection', status: 'Approved', decision: 'Approved' },
  { package: 'Package C - Southern Section', chainageFrom: 10, chainageTo: 12, layer: 'DBM', description: 'DBM layer inspection', status: 'Rejected', decision: 'Rejected', decisionReason: 'Compaction below specification' },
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

  console.log('Sample users and RFIs are ready. Seed login password: ChangeMe123!');
}

seedDatabase()
  .catch((err) => {
    console.error('Error seeding database:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
