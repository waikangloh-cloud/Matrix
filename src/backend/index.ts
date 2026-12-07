// The one connection to Firebase that the whole app shares. See firebase.ts.
import AsyncStorage from '@react-native-async-storage/async-storage';

import { CONFIG } from '@/constants/config';

import { makeBackend, type Storage } from './firebase';

const storage: Storage = {
  get: (key) => AsyncStorage.getItem(key),
  set: (key, value) => AsyncStorage.setItem(key, value),
  remove: (key) => AsyncStorage.removeItem(key),
};

// backend.ready is false until the Web API key and the database address are set in config.ts.
export const backend = makeBackend({
  apiKey: CONFIG.firebaseApiKey,
  databaseUrl: CONFIG.firebaseDatabaseUrl,
  storage,
});
