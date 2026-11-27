// Run this trusted one-time script on your own machine after installing firebase-admin.
// Usage: GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json node tools/set-admin-claim.cjs admin@example.com
const admin = require('firebase-admin');
const email = process.argv[2];
if (!email) { console.error('Usage: node tools/set-admin-claim.cjs admin@example.com'); process.exit(1); }
admin.initializeApp({ credential: admin.credential.applicationDefault() });
(async () => {
  const user = await admin.auth().getUserByEmail(email);
  await admin.auth().setCustomUserClaims(user.uid, { admin: true });
  console.log(`Admin claim set for ${email} (${user.uid}). Sign out and sign in again to refresh the token.`);
  process.exit(0);
})().catch(err => { console.error(err); process.exit(1); });
