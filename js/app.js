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

// Navigacija unazad: jedan korak zatvara najdublji otvoreni dijalog,
// a tek zatim vraća sa podstranice na početni ekran.
let ignorisiSledeciPop = false;
function nazadJedanKorak() {
  const otvoreniDijalozi = [...document.querySelectorAll("dialog[open]")];
  const dijalog = otvoreniDijalozi.at(-1);
  if (dijalog) {
    const otkazivanje = new Event("cancel", { cancelable: true });
    dijalog.dispatchEvent(otkazivanje);
    if (!otkazivanje.defaultPrevented && dijalog.open) dijalog.close();
    return;
  }
  const aktivan = [...ekrani].find((e) => !e.hidden);
  if (aktivan && aktivan.id !== "ekran-pocetni" && aktivan.id !== "ekran-prijava") {
    prikaziEkran("ekran-pocetni");
    osveziStatistiku();
  }
}
window.addEventListener("popstate", () => {
  if (ignorisiSledeciPop) { ignorisiSledeciPop = false; return; }
  nazadJedanKorak();
});

// Svaki otvoreni dijalog dobija svoj korak u istoriji, pa Back prvo zatvara njega.
const poznataOtvaranja = new WeakSet();
const pratiDijaloge = new MutationObserver((promene) => {
  for (const promena of promene) {
    const dijalog = promena.target;
    if (dijalog.open && !poznataOtvaranja.has(dijalog)) {
      poznataOtvaranja.add(dijalog);
      history.pushState({ treningTrackerDialog: dijalog.id }, "");
    } else if (!dijalog.open) {
      poznataOtvaranja.delete(dijalog);
      // Ako je dijalog zatvoren svojim dugmetom, ukloni i njegov korak iz istorije.
      if (history.state?.treningTrackerDialog === dijalog.id) {
        ignorisiSledeciPop = true;
        history.back();
      }
    }
  }
});
document.querySelectorAll("dialog").forEach((d) => pratiDijaloge.observe(d, { attributes: true, attributeFilter: ["open"] }));

document.addEventListener("auxclick", (e) => {
  // Bočni tasteri miša: XButton1/XButton2 (browser back/forward).
  if (e.button === 3 || e.button === 4) {
    e.preventDefault();
    if (history.state?.treningTracker || history.state?.treningTrackerDialog) history.back();
    else nazadJedanKorak();
  }
});
document.addEventListener("mousedown", (e) => {
  if (e.button === 3 || e.button === 4) e.preventDefault();
});

document.querySelector("#dugme-treninzi").addEventListener("click", () => {
  history.pushState({ treningTracker: "treninzi" }, "");
  document.querySelector("#lista-treninga").classList.add("lista-priprema");
  prikaziEkran("ekran-treninzi");
  osveziListuTreninga();
});

document.querySelector("#dugme-kalendar").addEventListener("click", () => {
  history.pushState({ treningTracker: "kalendar" }, "");
  prikaziEkran("ekran-kalendar");
  prikaziKalendar();
});

document.querySelectorAll(".dugme-nazad").forEach((dugme) => {
  dugme.addEventListener("click", () => {
    if (history.state?.treningTracker || history.state?.treningTrackerDialog) history.back();
    else {
      prikaziEkran("ekran-pocetni");
      osveziStatistiku();
    }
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

pratiPrijavu(async (korisnik) => {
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
  // Sačekaj statistiku pre prikaza početnog ekrana, da se sve pojavi zajedno.
  await osveziStatistiku();
  prikaziEkran("ekran-pocetni");
});

// ----- PWA: service worker omogućava instalaciju i rad bez interneta -----

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch((e) => console.error("Service worker:", e));
}