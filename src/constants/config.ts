// Paste the Client ID of your Google sign-in between the quotes. It looks like
// 1234567890-abc123.apps.googleusercontent.com and it is not a secret.
// Empty = the "Sign in with MOE account" button is hidden and only the demo accounts work.
const GOOGLE_CLIENT_ID = '265869732257-s7u0tigc4ckk9ub5r45bu1hnm784q0m1.apps.googleusercontent.com';

// Settings you may want to change.
export const CONFIG = {
  codePeriodSeconds: 15, // the attendance code changes this often
  codeGraceSeconds: 5, // the previous code still works this long after a change
  hallRadiusMeters: 100, // how close to the lecture hall a student must be
  signInCodeSeconds: 120, // how long the one-time sign-in code lasts

  // Classroom links point here when they are sent from the phone app.
  // (On the web, links use the address the web app was opened from.)
  webAppUrl: 'https://waikangloh-cloud.github.io/Matrix',

  // Sign in with a real MOE account (a Google Workspace account made by DELIMa).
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
