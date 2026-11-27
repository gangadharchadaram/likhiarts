# Likki Arts — React storefront + Firebase-ready Admin Studio

A premium responsive devotional art storefront. Original artwork uses fixed prices; custom commissions are priced by size. Orders are submitted for manual confirmation. **No payment gateway is included.**

## Run locally

```bash
npm install
cp .env.example .env
npm run dev
```

## Demo mode
When Firebase variables are blank, the site runs in local demo mode. Admin password: `likki-admin-demo`. Demo orders/catalogue/pricing are stored in browser localStorage and are not shared between devices. Do not publish demo mode as a production admin system.

## Firebase integration

The app supports Firebase Auth (email/password), Firestore and Storage. Configure these in `.env` from Firebase Console > Project settings > Your apps:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`

Then restart Vite. Firebase mode uses Firestore for `artworks`, `settings/pricing`, and `orders`, and Storage for artwork images and customer reference uploads.

### Firebase Console setup

1. Create a Firebase project and register a Web app; copy its configuration into `.env`.
2. Authentication > Sign-in method: enable **Email/Password**.
3. Authentication > Users: create the admin user.
4. Build > Firestore Database: create the database.
5. Build > Storage: enable the bucket.
6. Install Firebase CLI if needed: `npm install -g firebase-tools`, then `firebase login` and `firebase init` (select Firestore and Storage, use the rules files included here).
7. Deploy rules from this project folder:

```bash
firebase deploy --only firestore:rules,storage
```

8. **Grant the admin claim**. The included Firestore/Storage rules require a trusted custom claim `admin: true`. Download a service-account JSON from Firebase Console > Project settings > Service accounts (keep it private; never put it in this repo), install the admin SDK temporarily with `npm install firebase-admin`, then run:

```bash
GOOGLE_APPLICATION_CREDENTIALS=/absolute/path/service-account.json node tools/set-admin-claim.cjs admin@example.com
```

Sign out and sign back in to refresh the token. The claim script is a trusted server-side utility; never expose service-account keys in the browser or deploy them publicly.

### Rules behavior

- Artwork and pricing are readable by customers; writes require the admin custom claim.
- Customers can submit new orders but cannot read, modify, or delete orders.
- Admins can read/manage orders.
- Customer reference uploads can be created as image files (size-limited); only admins can read them.
- Artwork images are public-read; admin-only write.

Review the included rules before production. Public order creation may need additional anti-spam protection (e.g. App Check, rate-limiting through a trusted backend, and CAPTCHA) before public launch.

## Included functionality

- Home, shop, category filters, About, custom artwork page
- Fixed-price original artwork catalog
- Custom uploads (up to 5 reference images), size pricing and order notes
- Cart and checkout form with name, phone, email and delivery address
- No payment; submit order and Likki Arts contacts customer
- Admin dashboard, order statuses, artwork CRUD and custom size pricing
- Local demo persistence, or Firebase cloud persistence when configured

## Files

- `src/main.jsx` — React storefront/admin and order flow
- `src/styles.css` — responsive styling
- `src/firebase.js` — Firebase client and data/storage operations
- `firestore.rules`, `storage.rules` — Firebase security rules
- `.env.example` — config template
- `tools/set-admin-claim.cjs` — trusted one-time admin claim utility
