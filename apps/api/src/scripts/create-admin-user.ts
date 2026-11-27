import 'dotenv/config';
import { getFirebaseAuth, isFirebaseConfigured, initializeFirebase } from '../config/firebase.js';
import { provisionAdminUser } from './provision-admin.js';
import { prisma } from '../config/database.js';

async function main() {
  console.log('================================================================');
  console.log('        CREATING HOUSE BOY ADMIN USER CREDENTIALS               ');
  console.log('================================================================');

  initializeFirebase();
  if (!isFirebaseConfigured()) {
    throw new Error('Firebase Admin SDK is not configured. Please check FIREBASE_* env variables in apps/api/.env');
  }

  const auth = getFirebaseAuth();
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@houseboy.com';
  const adminPassword = process.env.ADMIN_PASSWORD || 'HouseBoy@Admin2026!';
  const adminName = 'HouseBoy Administrator';

  let firebaseUser;
  try {
    firebaseUser = await auth.getUserByEmail(adminEmail);
    console.log(`Firebase user '${adminEmail}' already exists (UID: ${firebaseUser.uid}). Updating password...`);
    await auth.updateUser(firebaseUser.uid, {
      password: adminPassword,
      displayName: adminName,
      emailVerified: true,
    });
    console.log(`Password updated successfully in Firebase Auth.`);
  } catch (err: any) {
    if (err.code === 'auth/user-not-found') {
      console.log(`Creating new user '${adminEmail}' in Firebase Auth...`);
      firebaseUser = await auth.createUser({
        email: adminEmail,
        password: adminPassword,
        displayName: adminName,
        emailVerified: true,
      });
      console.log(`Firebase user created successfully (UID: ${firebaseUser.uid}).`);
    } else {
      throw err;
    }
  }

  console.log(`Provisioning 'admin' role in MySQL database...`);
  const result = await provisionAdminUser({
    uid: firebaseUser.uid,
    confirm: true,
    email: adminEmail,
    name: adminName,
    prisma,
    auth,
  });

  console.log('\n================================================================');
  console.log('                 ADMIN ACCOUNT READY!                           ');
  console.log('================================================================');
  console.log(`Email    : ${adminEmail}`);
  console.log(`Password : ${adminPassword}`);
  console.log(`Name     : ${adminName}`);
  console.log(`UID      : ${firebaseUser.uid}`);
  console.log(`DB ID    : ${result.userId}`);
  console.log(`Status   : ${result.message}`);
  console.log('================================================================\n');
}

main()
  .catch((err) => {
    console.error('Fatal error creating admin:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
