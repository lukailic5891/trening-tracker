// datum.js
// Pomoćne funkcije za datume. Datum čuvamo kao tekst "2026-12-24" (godina-mesec-dan).
// Takav tekst se lepo poredi ("2026-12-05" < "2026-12-24") i ne pravi probleme sa vremenskim zonama.

const DANI = ["nedelja", "ponedeljak", "utorak", "sreda", "četvrtak", "petak", "subota"];
const MESECI = [
  "januar", "februar", "mart", "april", "maj", "jun",
  "jul", "avgust", "septembar", "oktobar", "novembar", "decembar",
];

// zaglavlje kalendara, nedelja počinje ponedeljkom
export const DANI_KRATKO = ["Pon", "Uto", "Sre", "Čet", "Pet", "Sub", "Ned"];

const veliko = (tekst) => tekst[0].toUpperCase() + tekst.slice(1);

// Date -> "2026-12-24" (po lokalnom vremenu)
export function uIso(datum) {
  const mm = String(datum.getMonth() + 1).padStart(2, "0");
  const dd = String(datum.getDate()).padStart(2, "0");
  return `${datum.getFullYear()}-${mm}-${dd}`;
}

export function danasIso() {
  return uIso(new Date());
}

// "2026-12-24" -> "Četvrtak, 24. decembar 2026."
export function naslovDatuma(iso) {
  const [godina, mesec, dan] = iso.split("-").map(Number);
  const datum = new Date(godina, mesec - 1, dan);
  return `${veliko(DANI[datum.getDay()])}, ${dan}. ${MESECI[mesec - 1]} ${godina}.`;
}

// (2026, 11) -> "Decembar 2026"   (meseci se broje od 0)
export function nazivMeseca(godina, mesec) {
  return `${veliko(MESECI[mesec])} ${godina}`;
}

// Ćelije jednog meseca, red po red (nedelja = 7 ćelija).
// Prazna mesta pre prvog i posle poslednjeg dana su null.
export function danuMesecu(godina, mesec) {
  const pomak = (new Date(godina, mesec, 1).getDay() + 6) % 7; // ponedeljak = 0
  const brojDana = new Date(godina, mesec + 1, 0).getDate();

  const celije = Array(pomak).fill(null);
  for (let dan = 1; dan <= brojDana; dan++) {
    celije.push(uIso(new Date(godina, mesec, dan)));
  }
  while (celije.length % 7 !== 0) celije.push(null);
  return celije;
}