const { admin, db } = require('./src/firebase');

const ACCOUNTS = [
  {
    email: 'fra.admin@agrochain.com',
    password: 'agro1234!',
    role: 'FRA_ADMIN',
    fullName: 'FRA Administrator',
    department: 'Food Reserve Agency',
  },
  {
    email: 'fisp.officer@agrochain.com',
    password: 'agro1234!',
    role: 'FISP_OFFICER',
    fullName: 'FISP Officer',
    department: 'Subsidy Management',
  },
];

async function seedRoles() {
  for (const account of ACCOUNTS) {
    try {
      let fbUser;
      try {
        fbUser = await admin.auth().getUserByEmail(account.email);
        await admin.auth().updateUser(fbUser.uid, { password: account.password });
        console.log(`↻  Updated: ${account.email}`);
      } catch (e) {
        if (e.code === 'auth/user-not-found') {
          fbUser = await admin.auth().createUser({
            email: account.email,
            password: account.password,
            displayName: account.fullName,
          });
          console.log(`✚  Created: ${account.email}`);
        } else throw e;
      }

      await admin.auth().setCustomUserClaims(fbUser.uid, { role: account.role });

      await db.collection('users').doc(fbUser.uid).set({
        uid: fbUser.uid,
        fullName: account.fullName,
        email: account.email,
        role: account.role,
        department: account.department,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      console.log(`   Role: ${account.role} | Password: ${account.password}`);
    } catch (err) {
      console.error(`✗  Failed for ${account.email}:`, err.message);
    }
  }

  console.log('\n--------------------------------------------------');
  console.log('FRA Admin:    fra.admin@agrochain.com  /  agro1234!');
  console.log('FISP Officer: fisp.officer@agrochain.com  /  agro1234!');
  console.log('--------------------------------------------------');
  process.exit(0);
}

seedRoles();
