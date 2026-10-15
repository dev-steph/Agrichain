const { admin, db } = require('./src/firebase');

async function seedAdmin() {
  const email = 'admin@agrochain.com';
  const password = 'Password123!';
  const role = 'SUPER_ADMIN';
  
  try {
    console.log(`Checking if ${email} already exists...`);
    let fbUser;
    
    try {
      fbUser = await admin.auth().getUserByEmail(email);
      console.log('User already exists in Auth. Updating password and role...');
      await admin.auth().updateUser(fbUser.uid, { password });
    } catch (err) {
      if (err.code === 'auth/user-not-found') {
        console.log('Creating new Auth user...');
        fbUser = await admin.auth().createUser({
          email,
          password,
          displayName: 'Super Administrator',
        });
      } else {
        throw err;
      }
    }

    console.log('Setting custom custom claims (role)...');
    await admin.auth().setCustomUserClaims(fbUser.uid, { role });

    console.log('Saving profile to Firestore...');
    const profile = {
      uid: fbUser.uid,
      fullName: 'Super Administrator',
      email: email,
      role: role,
      department: 'Headquarters',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    await db.collection('users').doc(fbUser.uid).set(profile);

    console.log('\n✅ Admin account successfully created!');
    console.log('--------------------------------------------------');
    console.log(`Email:    ${email}`);
    console.log(`Password: ${password}`);
    console.log(`Role:     ${role}`);
    console.log('--------------------------------------------------');
    console.log('You can now log in to the React Admin Portal or the Flutter App using these credentials.');

  } catch (error) {
    console.error('Error creating admin account:', error);
  } finally {
    process.exit(0);
  }
}

seedAdmin();
