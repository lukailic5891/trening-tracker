// ui.js
// Male pomoćne funkcije koje koristi više fajlova.

// Pravi HTML element: el("h3", "klasa", "tekst")
// Koristimo textContent (a ne innerHTML), pa je bezbedno i kad u tekstu ima navodnika ili < >.
export function el(tag, klasa, tekst) {
  const element = document.createElement(tag);
  if (klasa) element.className = klasa;
  if (tekst !== undefined) element.textContent = tekst;
  return element;
}

// Mala ikonica "X" (za zatvaranje na telefonu)
export const SVG_X = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

// Zatvara <dialog> uz animaciju "smanjivanja".
// Dodamo klasu "zatvara-se" (CSS pokrene animaciju), a kad se animacija završi, zatvorimo prozor.
export function zatvoriSaAnimacijom(dijalog) {
  if (!dijalog.open || dijalog.classList.contains("zatvara-se")) return;

  dijalog.classList.add("zatvara-se");

  // Ako su animacije isključene (npr. u podešavanjima sistema), zatvori odmah.
  if (getComputedStyle(dijalog).animationName === "none") {
    dijalog.classList.remove("zatvara-se");
    dijalog.close();
    return;
  }

  const kraj = (e) => {
    if (e.target !== dijalog) return;
    dijalog.removeEventListener("animationend", kraj);
    dijalog.classList.remove("zatvara-se");
    dijalog.close();
  };
  dijalog.addEventListener("animationend", kraj);
}

// Zatvara prozor kad klikneš na tamnu pozadinu oko njega.
// "kadZatvoriti" je opciona provera (npr. pitanje "Odbaciti tekst?"): vrati false da ostane otvoren.
// "zatvori" je opciona funkcija kojom se zatvara (podrazumevano: animacija smanjivanja).
// Pamtimo gde je klik POČEO, da prozor ne bi nestao kad selektuješ tekst
// i slučajno pustiš dugme miša van prozora.
export function zatvoriKlikomVan(dijalog, kadZatvoriti = () => true, zatvori = zatvoriSaAnimacijom) {
  let poceoNaPozadini = false;

  dijalog.addEventListener("pointerdown", (e) => {
    poceoNaPozadini = e.target === dijalog;
  });

  dijalog.addEventListener("click", (e) => {
    if (e.target === dijalog && poceoNaPozadini) {
      Promise.resolve(kadZatvoriti()).then((dozvoljeno) => { if (dozvoljeno && dijalog.open) zatvori(dijalog); });
    }
    poceoNaPozadini = false;
  });
}

// Potvrde i obaveštenja unutar aplikacije (bez browser alert/confirm dijaloga).
const dijalogPoruka = document.querySelector("#dijalog-poruka");
let razresiPoruku = null;

export function potvrdi(poruka, { naslov = "Da li si siguran?", detalji = "", opasno = false, potvrda = "Potvrdi" } = {}) {
  return prikaziPoruku({ poruka, naslov, detalji, opasno, potvrda, imaOdustani: true });
}

export function obavesti(poruka, { naslov = "Obaveštenje", detalji = "" } = {}) {
  return prikaziPoruku({ poruka, naslov, detalji, imaOdustani: false, potvrda: "U redu" });
}

function prikaziPoruku(opcije) {
  if (!dijalogPoruka) return Promise.resolve(false);
  const ikonica = dijalogPoruka.querySelector(".poruka-ikonica");
  dijalogPoruka.querySelector(".poruka-naslov").textContent = opcije.naslov;
  dijalogPoruka.querySelector(".poruka-tekst").textContent = opcije.poruka;
  dijalogPoruka.querySelector(".poruka-detalji").textContent = opcije.detalji;
  ikonica.textContent = opcije.opasno ? "!" : (opcije.imaOdustani ? "?" : "✓");
  ikonica.classList.toggle("opasno", !!opcije.opasno);
  const otkazi = dijalogPoruka.querySelector("#poruka-otkazi");
  const potvrdiDugme = dijalogPoruka.querySelector("#poruka-potvrdi");
  otkazi.hidden = !opcije.imaOdustani;
  potvrdiDugme.textContent = opcije.potvrda;
  potvrdiDugme.classList.toggle("dugme-opasno", !!opcije.opasno);
  dijalogPoruka.showModal();
  requestAnimationFrame(() => potvrdiDugme.focus());
  return new Promise((resolve) => { razresiPoruku = resolve; });
}

if (dijalogPoruka) {
  const zavrsi = (vrednost) => {
    if (!razresiPoruku) return;
    const resolve = razresiPoruku; razresiPoruku = null;
    dijalogPoruka.close(); resolve(vrednost);
  };
  dijalogPoruka.querySelector("#poruka-potvrdi").addEventListener("click", () => zavrsi(true));
  dijalogPoruka.querySelector("#poruka-otkazi").addEventListener("click", () => zavrsi(false));
  dijalogPoruka.addEventListener("cancel", (e) => { e.preventDefault(); zavrsi(false); });
  dijalogPoruka.addEventListener("click", (e) => { if (e.target === dijalogPoruka) zavrsi(false); });
}

export function toast(poruka, tip = "uspeh") {
  const mesto = document.querySelector("#toast-mesto");
  if (!mesto) return;
  const stavka = el("div", `toast toast-${tip}`, poruka);
  stavka.setAttribute("role", "status");
  mesto.append(stavka);
  requestAnimationFrame(() => stavka.classList.add("vidljiv"));
  setTimeout(() => { stavka.classList.remove("vidljiv"); setTimeout(() => stavka.remove(), 220); }, 2800);
}
