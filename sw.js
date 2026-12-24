// sw.js (service worker)
// Čuva fajlove aplikacije u browseru da se otvaraju i bez interneta.
// Podatke (treninge) NE čuva: to radi Firebase sam, svojim offline kešom.

const KES = "trening-v1";
const FIREBASE = "https://www.gstatic.com/firebasejs/10.14.1/";

// Fajlovi koji se preuzmu odmah pri prvom otvaranju
const FAJLOVI = [
  "./",
  "index.html",
  "manifest.json",
  "css/style.css",
  "js/app.js",
  "js/storage.js",
  "js/ui.js",
  "js/zajednicko.js",
  "js/datum.js",
  "js/treninzi.js",
  "js/kalendar.js",
  "js/dan.js",
  "js/tekst.js",
  "js/firebase.js",
  "js/firebase-config.js",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png",
];
const FIREBASE_FAJLOVI = ["firebase-app.js", "firebase-auth.js", "firebase-firestore.js"].map((f) => FIREBASE + f);

self.addEventListener("install", (dogadjaj) => {
  dogadjaj.waitUntil(
    caches.open(KES).then(async (kes) => {
      await kes.addAll(FAJLOVI);
      // Firebase biblioteke: ako neka ne uspe sad, uhvatiće se kasnije u radu
      await Promise.allSettled(FIREBASE_FAJLOVI.map((u) => kes.add(u)));
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (dogadjaj) => {
  // briše stare verzije keša
  dogadjaj.waitUntil(
    caches.keys()
      .then((imena) => Promise.all(imena.filter((i) => i !== KES).map((i) => caches.delete(i))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (dogadjaj) => {
  const zahtev = dogadjaj.request;
  if (zahtev.method !== "GET") return;
  const adresa = new URL(zahtev.url);

  // Firebase biblioteke (verzija je u adresi, pa se ne menjaju): prvo keš
  if (zahtev.url.startsWith(FIREBASE)) {
    dogadjaj.respondWith(
      caches.match(zahtev).then((nadjeno) => nadjeno || fetch(zahtev).then((odgovor) => zapamti(zahtev, odgovor)))
    );
    return;
  }

  // Fajlovi same aplikacije: prvo mreža (uvek najnovije), a ako je nema ili je spora, keš
  if (adresa.origin === self.location.origin) {
    dogadjaj.respondWith(mrezaPaKes(zahtev));
  }
  // sve ostalo (baza, prijava) ide pravo na mrežu, bez našeg mešanja
});

function zapamti(zahtev, odgovor) {
  if (odgovor.ok) {
    const kopija = odgovor.clone();
    caches.open(KES).then((kes) => kes.put(zahtev, kopija));
  }
  return odgovor;
}

function mrezaPaKes(zahtev) {
  const sMreze = fetch(zahtev, { cache: "no-cache" }).then((odgovor) => zapamti(zahtev, odgovor));
  const istekloVreme = new Promise((_, odbij) => setTimeout(odbij, 4000));
  return Promise.race([sMreze, istekloVreme]).catch(() =>
    caches.match(zahtev, { ignoreSearch: true }).then((nadjeno) => nadjeno || sMreze)
  );
}