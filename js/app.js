// app.js
// Polazna tačka: prijava, navigacija između ekrana i pokretanje ostalih delova.

import { pokreniTreninge, osveziListuTreninga } from "./treninzi.js";
import { pokreniKalendar, prikaziKalendar } from "./kalendar.js";
import { prijaviSe, odjaviSe, pratiPrijavu } from "./firebase.js";
import { osveziStatistiku } from "./statistika.js";

const ekrani = document.querySelectorAll(".ekran");
const porukaPrijave = document.querySelector("#prijava-poruka");
const dugmePrijava = document.querySelector("#dugme-prijava");
const emailPrikaz = document.querySelector("#korisnik-email");

// Sakrije sve ekrane osim onog sa traženim id-jem.
function prikaziEkran(id) {
  ekrani.forEach((ekran) => {
    ekran.hidden = ekran.id !== id;
  });
}

document.querySelector("#dugme-treninzi").addEventListener("click", () => {
  prikaziEkran("ekran-treninzi");
  osveziListuTreninga();
});

document.querySelector("#dugme-kalendar").addEventListener("click", () => {
  prikaziEkran("ekran-kalendar");
  prikaziKalendar();
});

document.querySelectorAll(".dugme-nazad").forEach((dugme) => {
  dugme.addEventListener("click", () => {
    prikaziEkran("ekran-pocetni");
    osveziStatistiku();
  });
});

// ----- prijava -----

dugmePrijava.addEventListener("click", async () => {
  porukaPrijave.textContent = "";
  try {
    await prijaviSe();
  } catch (e) {
    // korisnik je zatvorio prozor ili je nešto pošlo naopako
    if (e.code !== "auth/popup-closed-by-user" && e.code !== "auth/cancelled-popup-request") {
      porukaPrijave.textContent = "Prijava nije uspela (" + (e.code || e.message) + ").";
    }
  }
});

document.querySelector("#dugme-odjava").addEventListener("click", () => odjaviSe());

// Delovi aplikacije se pokreću samo jednom, tek kad je korisnik prijavljen.
let pokrenuto = false;

pratiPrijavu((korisnik) => {
  if (!korisnik) {
    prikaziEkran("ekran-prijava");
    return;
  }
  emailPrikaz.textContent = korisnik.email ?? "";
  if (!pokrenuto) {
    pokrenuto = true;
    pokreniTreninge();
    pokreniKalendar();
  }
  prikaziEkran("ekran-pocetni");
  osveziStatistiku();
});

// ----- PWA: service worker omogućava instalaciju i rad bez interneta -----

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch((e) => console.error("Service worker:", e));
}