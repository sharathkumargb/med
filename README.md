# MediGuard — Medicine Expiry Reminder

A bilingual (English/Kannada) student project prototype built with HTML, CSS, JavaScript and Firebase Authentication + Cloud Firestore.

## Included
- Email/password registration and login
- User-specific medicine records in Firestore
- Add, edit, delete and search medicine records
- Expiry status: expired, expiring within 30 days, safe
- CSV export
- English/Kannada interface
- Browser notification permission and in-page expiry alerts
- Firestore security rules

## 1. Configure Firebase
1. Open https://console.firebase.google.com/ and select your MediGuard project.
2. Go to Project settings (gear icon) > General > Your apps > Web app.
3. Copy the Firebase web configuration.
4. Open `firebase-config.js` and replace every `PASTE_...` placeholder with the exact values from Firebase.
5. In Firebase Console, open Authentication > Sign-in method and enable Email/Password.
6. Open Firestore Database and create a Standard edition database.
7. Open Firestore > Rules, replace the rules with the contents of `firestore.rules`, then click Publish.

Important: Do not use test mode or public rules. Never put service-account credentials or private server keys in this website.

## 2. Run locally
Firebase browser modules require a local web server (not opening index.html directly).
- Open this folder in VS Code.
- Install the Live Server extension if needed.
- Right-click `index.html` > Open with Live Server.
- Use the same browser to test registration, login and medicine records.

## 3. Publish frontend with GitHub Pages
1. Create a GitHub repository, for example `MediGuard`.
2. Upload the contents of this folder (index.html, app.js, styles.css, firebase-config.js, etc.) to the repository root.
3. Open repository Settings > Pages.
4. Under Build and deployment, select Deploy from a branch.
5. Choose `main` and `/ (root)`, then Save.
6. Wait for GitHub Pages to publish and open the URL shown there.
7. In Firebase Authentication > Settings > Authorized domains, add your GitHub Pages hostname if Firebase asks for it.

GitHub Pages hosts the frontend only. Firestore and Authentication are Firebase cloud services.

## 4. Notifications — current limitation
The included notification feature asks the browser for permission and can show reminders when the user opens/uses the website. It is NOT a scheduled background push system and cannot reliably send alerts while the site is closed. For that, add a service worker, Firebase Cloud Messaging and a trusted server-side scheduler/Cloud Function. Do not put server credentials in frontend code.

## 5. Data structure
Each user has a private path:
`users/{userId}/medicines/{medicineId}`

Fields: `name`, `batch`, `quantity`, `expiryDate` (YYYY-MM-DD), `notes`, `createdAt`, `updatedAt`.

## Safety note
This project tracks user-entered expiry dates; it does not validate medicines, diagnose, prescribe, or guarantee storage safety. Never use expired medicines. Ask a pharmacist about safe disposal.

## Troubleshooting
- "First add your Firebase web configuration": `firebase-config.js` still has placeholders.
- `auth/unauthorized-domain`: add your website hostname under Firebase Authentication > Settings > Authorized domains.
- Permission denied in Firestore: publish the supplied `firestore.rules` and ensure you are logged in.
- Missing/incorrect Firebase app settings: check that `projectId`, `authDomain`, `apiKey`, and `appId` match your Firebase web app.
