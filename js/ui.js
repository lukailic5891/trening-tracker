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
    if (e.target === dijalog && poceoNaPozadini && kadZatvoriti()) {
      zatvori(dijalog);
    }
    poceoNaPozadini = false;
  });
}