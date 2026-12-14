export interface FirebaseWebEnv {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
  databaseURL?: string;
}

const REQUIRED_KEYS: Array<keyof FirebaseWebEnv> = [
  'apiKey',
  'authDomain',
  'projectId',
  'storageBucket',
  'messagingSenderId',
  'appId',
];

export function readFirebaseEnv(env: Record<string, string | undefined>): {
  config: FirebaseWebEnv;
  missing: string[];
  useEmulators: boolean;
} {
  const useEmulators = String(env.VITE_USE_FIREBASE_EMULATORS ?? '').toLowerCase() === 'true';

  const config: FirebaseWebEnv = {
    apiKey: env.VITE_FIREBASE_API_KEY || (useEmulators ? 'demo-api-key' : ''),
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || (useEmulators ? 'demo-college.firebaseapp.com' : ''),
    projectId: env.VITE_FIREBASE_PROJECT_ID || (useEmulators ? 'demo-college' : ''),
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || (useEmulators ? 'demo-college.appspot.com' : ''),
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || (useEmulators ? '000000000000' : ''),
    appId: env.VITE_FIREBASE_APP_ID || (useEmulators ? '1:000000000000:web:demo' : ''),
    measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || undefined,
    databaseURL: env.VITE_FIREBASE_DATABASE_URL || undefined,
  };

  const missing = REQUIRED_KEYS.filter((k) => !config[k]);
  return { config, missing, useEmulators };
}

export function getCampusCenter(env: Record<string, string | undefined>): [number, number] {
  const lat = Number(env.VITE_CAMPUS_LATITUDE);
  const lng = Number(env.VITE_CAMPUS_LONGITUDE);
  if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
    return [lat, lng];
  }
  return [12.9716, 77.5946];
}

export function getApiBaseUrl(env: Record<string, string | undefined>): string {
  if (env.VITE_API_BASE_URL) {
    return env.VITE_API_BASE_URL.replace(/\/+$/, '');
  }
  const projectId = env.VITE_FIREBASE_PROJECT_ID || 'demo-college';
  const useEmulators = String(env.VITE_USE_FIREBASE_EMULATORS ?? '').toLowerCase() === 'true';
  if (useEmulators) {
    return `http://127.0.0.1:5001/${projectId}/us-central1`;
  }
  return `https://us-central1-${projectId}.cloudfunctions.net`;
}
