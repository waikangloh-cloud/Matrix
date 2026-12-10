// ---- Online accounts (Firebase) ----
// Two values from the Firebase console. Neither is a secret: they only say which project to talk
// to. The rules in database.rules.json decide who may read and write what.
//   apiKey       Project settings > General > "Web API Key" (starts with AIza)
//   databaseUrl  Realtime Database > Data tab, the address at the top
// Either one empty = no online sign-in yet, only the demo accounts work.
const FIREBASE_API_KEY = 'AIzaSyBzEEuiuNuz5uMKwZP5vzdXb0ZBjm0_JP8';
const FIREBASE_DATABASE_URL = 'https://matrix-77da1-default-rtdb.asia-southeast1.firebasedatabase.app';

// Sign in with a Google (MOE) account is switched off: while the Google app is in "Testing", only
// people on its test-user list can sign in, and publishing it needs a website domain you own.
// To switch it on again, paste the Client ID between the quotes (it is not a secret). The one made
// for this project was 265869732257-s7u0tigc4ckk9ub5r45bu1hnm784q0m1.apps.googleusercontent.com
const GOOGLE_CLIENT_ID = '';

// Settings you may want to change.
export const CONFIG = {
  codePeriodSeconds: 15, // the attendance code changes this often
  codeGraceSeconds: 5, // the previous code still works this long after a change
  hallRadiusMeters: 100, // how close to the lecture hall a student must be
  signInCodeSeconds: 120, // how long the one-time sign-in code lasts

  // Classroom links point here when they are sent from the phone app.
  // (On the web, links use the address the web app was opened from.)
  webAppUrl: 'https://waikangloh-cloud.github.io/Matrix',

  // Sign in with matric no. or lecturer code + password, kept online by Firebase.
  firebaseApiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || FIREBASE_API_KEY,
  firebaseDatabaseUrl: process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL || FIREBASE_DATABASE_URL,

  // Sign in with a real MOE account (a Google Workspace account made by DELIMa). Off for now, see above.
  googleClientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID,
  // Only accounts whose Google domain is in this list can sign in.
  moeDomains: ['moe-dl.edu.my', 'moe.gov.my'],

  // Demo options
  allowCheckInAnyTime: true, // false = students can only check in while the class is on
  showTestTools: true, // false = hide the demo buttons

  // On only in the phone preview (npm run preview:web). A preview page cannot
  // read GPS, so it pretends the phone is standing in the lecture hall.
  simulateLocation: process.env.EXPO_PUBLIC_SIMULATE_LOCATION === '1',
};

// The pretend spot used by the phone preview.
export const SIMULATED_SPOT = { latitude: 3.1, longitude: 101.6 };
