// zajednicko.js
// Stvari koje koriste i ekran "Treninzi" i "Kalendar".

import { el } from "./ui.js";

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