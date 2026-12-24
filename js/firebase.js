// firebase.js
// Povezuje aplikaciju sa Firebase-om: baza (Firestore) i prijava (Google).
// Firebase se učitava direktno sa interneta, nema instalacije.

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);

// Offline keš: podaci se pamte u browseru, pa app radi i bez interneta
// i sama se sinhronizuje kad se net vrati.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  ignoreUndefinedProperties: true,
});

export const auth = getAuth(app);

export function prijaviSe() {
  return signInWithPopup(auth, new GoogleAuthProvider());
}

export function odjaviSe() {
  return signOut(auth);
}

// Poziva funkciju svaki put kad se stanje prijave promeni (korisnik ili null).
export function pratiPrijavu(poziv) {
  return onAuthStateChanged(auth, poziv);
}