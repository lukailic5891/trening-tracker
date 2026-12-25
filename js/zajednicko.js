// zajednicko.js
// Stvari koje koriste i ekran "Treninzi" i "Kalendar".

import { el } from "./ui.js";
import { tekstEl } from "./tekst.js";

export const TAGOVI = [
  "zgib", "propadanje", "sklek", "ruski zgib", "piramida", "timer", "EMOM",
  "superset", "weighted", "neutralni zgib", "chinup", "deadstop", "AFAP", "krugovi", "sbd"
];
export const OSNOVNI_TAGOVI = ["zgib", "propadanje", "sklek"]; // unapred izabrani

export function naslovTreninga(t) {
  return t.naziv ? `Trening ${t.broj} - ${t.naziv}` : `Trening ${t.broj}`;
}

// Tekst treninga. Treninzi sačuvani u prvoj verziji aplikacije imali su "delove",
// pa ih ovde spajamo u jedan tekst da se i oni lepo prikažu.
export function tekstTreninga(t) {
  if (typeof t.tekst === "string") return t.tekst;
  return (t.delovi ?? [])
    .map((d) => [d.naslov, d.tekst, d.odmor && `Odmor: ${d.odmor}`].filter(Boolean).join("\n"))
    .join("\n\n");
}

export function zvezdiceTekst(broj) {
  return "★".repeat(broj) + "☆".repeat(3 - broj);
}

export function napraviTagove(t) {
  const tagovi = el("div", "tagovi");
  t.tagovi.forEach((tag) => tagovi.append(el("span", "tag", tag)));
  return tagovi;
}
// ----- pretraga treninga (koristi se u "Treninzi" i pri zakazivanju) -----

// mala slova, bez kvačica (č, ć, š, ž) i đ kao d, da "cucnjevi" nađe "Čučnjevi"
export const normalizuj = (s) =>
  s.toLowerCase().replace(/đ/g, "d").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// čist tekst treninga, bez oznaka za bold/italic; novi redovi postaju razmaci
function cistTekst(tekst) {
  const privremeni = tekstEl("div", "", tekst);
  privremeni.querySelectorAll("br").forEach((b) => b.replaceWith(" "));
  return privremeni.textContent;
}

// u šta se gleda pri pretrazi: naziv (i broj), tekst i tagovi
export function tekstZaPretragu(t) {
  return normalizuj([
    naslovTreninga(t),
    `t${t.broj}`,
    cistTekst(tekstTreninga(t)),
    (t.tagovi ?? []).join(" "),
  ].join(" "));
}

// da li trening odgovara upitu (sve reči moraju da se nađu, redom nije bitno)
export function odgovaraUpitu(tekstTreninga_, upit) {
  const reci = normalizuj(upit).split(/\s+/).filter(Boolean);
  return reci.every((r) => tekstTreninga_.includes(r));
}
