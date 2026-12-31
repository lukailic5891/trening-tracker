// kalendar.js
// Mesečni kalendar + kartica datuma koja animacijom naraste iz kvadratića preko ekrana.

import { ucitajTreninge, ucitajTermine } from "./storage.js";
import { el } from "./ui.js";
import { iscrtajDan } from "./dan.js";
import { DANI_KRATKO, danasIso, nazivMeseca, danuMesecu } from "./datum.js";

const mreza = document.querySelector("#kalendar-mreza");
const naslovMeseca = document.querySelector("#kalendar-naslov");
const dijalogDan = document.querySelector("#dijalog-dan");
const danSadrzaj = document.querySelector("#dan-sadrzaj");

const sada = new Date();
let godina = sada.getFullYear();
let mesec = sada.getMonth(); // 0 = januar

let otvoreniDatum = null; // datum čija je kartica otvorena
let otvaraSe = false;
let zatvaraSe = false;

const TRAJANJE = 380;
// "Lažna" pozadina koja raste iz kvadratića; na kraju se utopi u prozirnu (kartice lebde same)
const POZADINA = { backgroundColor: "#f8f9fc", boxShadow: "0 6px 22px rgba(20, 28, 40, 0.28)" };
const PROZIRNO = { backgroundColor: "rgba(248, 249, 252, 0)", boxShadow: "0 6px 22px rgba(20, 28, 40, 0)" };
const GLATKO = "cubic-bezier(0.2, 0.85, 0.25, 1)";
const manjePokreta = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

// ================= pokretanje =================

export function pokreniKalendar() {
  document.querySelector("#kalendar-prethodni").addEventListener("click", () => pomeriMesec(-1));
  document.querySelector("#kalendar-sledeci").addEventListener("click", () => pomeriMesec(1));
  document.querySelector("#kalendar-danas").addEventListener("click", () => {
    const danas = new Date();
    godina = danas.getFullYear();
    mesec = danas.getMonth();
    iscrtajMesec();
  });

  // klik na zatamnjenu pozadinu (van kartica) i taster Esc zatvaraju karticu (uz animaciju smanjivanja)
  // Pamtimo gde je klik POČEO, da kartica ne nestane kad selektuješ tekst i pustiš miš van nje.
  const jeKartica = (e) => e.target.closest(".dan-kartica, .dan-panel, .dan-pilula, .popup-beleska, .bocna-kartica");
  let poceoVan = false;
  dijalogDan.addEventListener("pointerdown", (e) => { poceoVan = !jeKartica(e); });
  dijalogDan.addEventListener("click", (e) => {
    if (poceoVan && !jeKartica(e)) zatvoriDan();
    poceoVan = false;
  });
  dijalogDan.addEventListener("cancel", (e) => {
    e.preventDefault();
    zatvoriDan();
  });
}

export async function prikaziKalendar() {
  await iscrtajMesec();
}

function pomeriMesec(pomak) {
  mesec += pomak;
  if (mesec < 0) { mesec = 11; godina--; }
  if (mesec > 11) { mesec = 0; godina++; }
  // Naslov se menja odmah, dok se podaci za novi mesec učitavaju u pozadini.
  naslovMeseca.textContent = nazivMeseca(godina, mesec);
  iscrtajMesec();
}

// ================= mesec =================

async function iscrtajMesec() {
  const ciljGodina = godina;
  const ciljMesec = mesec;
  naslovMeseca.textContent = nazivMeseca(ciljGodina, ciljMesec);
  // Učitaj oba izvora paralelno i zadrži postojeću mrežu vidljivom do zamene.
  const [termini, treninzi] = await Promise.all([ucitajTermine(), ucitajTreninge()]);
  // Ako je korisnik brzo promenio mesec više puta, ignoriši zastareli odgovor.
  if (ciljGodina !== godina || ciljMesec !== mesec) return;
  const poDatumu = new Map(termini.map((s) => [s.datum, s]));
  const poId = new Map(treninzi.map((t) => [t.id, t]));
  const danas = danasIso();

  naslovMeseca.textContent = nazivMeseca(godina, mesec);
  // Reset i ponovni start animacije u istom frame-u, pre nego što browser iscrta novi mesec.
  mreza.classList.remove("kalendar-ulaz");
  mreza.replaceChildren();
  DANI_KRATKO.forEach((dan) => mreza.append(el("div", "kal-dan-ime", dan)));

  danuMesecu(ciljGodina, ciljMesec).forEach((iso) => {
    if (!iso) {
      mreza.append(el("div"));
      return;
    }

    const celija = el("button", `kal-celija${iso < danas ? " proslo" : ""}${iso === danas ? " danas" : ""}`);
    celija.type = "button";
    celija.dataset.datum = iso;
    celija.append(el("span", "kal-broj", String(Number(iso.slice(8)))));

    const termin = poDatumu.get(iso);
    if (termin) {
      celija.classList.add(`s-${termin.status}`);
      const trening = poId.get(termin.treningId);
      if (trening) celija.append(el("span", "kal-oznaka", `T${trening.broj}`));
    }
    celija.addEventListener("click", () => otvoriDan(iso, celija));
    mreza.append(celija);
  });

  // Ako je neka kartica otvorena dok se kalendar osvežava, njen kvadratić ostaje sakriven.
  if (otvoreniDatum) oznaciIzvor();

  // Mreža je bila sakrivena tokom učitavanja podataka; sada ulazi kao jedna celina.
  mreza.classList.remove("kalendar-priprema", "kalendar-ulaz");
  if (!manjePokreta()) {
    void mreza.offsetWidth;
    mreza.classList.add("kalendar-ulaz");
  }
}

function oznaciIzvor() {
  mreza.querySelector(`[data-datum="${otvoreniDatum}"]`)?.classList.add("izvor");
}

// ================= kartica datuma =================

// Pomeranje i razvlačenje koje "vraća" karticu u položaj kvadratića (tehnika FLIP).
function polozajCelije(celija) {
  const od = celija.getBoundingClientRect();
  const cilj = dijalogDan.getBoundingClientRect();
  const x = od.left - cilj.left;
  const y = od.top - cilj.top;
  return `translate(${x}px, ${y}px) scale(${od.width / cilj.width}, ${od.height / cilj.height})`;
}

async function otvoriDan(iso, celija) {
  if (dijalogDan.open || otvaraSe || zatvaraSe) return;
  otvaraSe = true;

  otvoreniDatum = iso;
  try {
    await iscrtajDan(danSadrzaj, iso, {
      poPromeni: async () => { await iscrtajMesec(); },
      zatvori: zatvoriDan,
    });
  } catch (greska) {
    otvoreniDatum = null;
    otvaraSe = false;
    throw greska;
  }

  danSadrzaj.style.transition = "none";
  danSadrzaj.style.opacity = "";

  mreza.classList.add("iza-prozora"); // ostali datumi se smanje i nestanu
  celija.classList.add("izvor");      // ovaj kvadratić "postaje" kartica
  dijalogDan.showModal();
  otvaraSe = false;

  if (manjePokreta()) return;

  const kvadratic = polozajCelije(celija);
  dijalogDan.animate(
        [
      { transform: kvadratic, opacity: 0.3, transformOrigin: "top left", ...POZADINA },
      { transform: "none", opacity: 1, transformOrigin: "top left", ...PROZIRNO },
    ],
    { duration: TRAJANJE, easing: GLATKO },
  );
  // sadržaj se pojavi tek kad je kartica skoro porasla, da se tekst ne razvlači
  danSadrzaj.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 180, fill: "backwards" });
}

async function zatvoriDan() {
  if (!dijalogDan.open || zatvaraSe) return;
  zatvaraSe = true;

  const celija = mreza.querySelector(`[data-datum="${otvoreniDatum}"]`);
  danSadrzaj.style.transition = "opacity 0.12s ease";
  danSadrzaj.style.opacity = "0";
  mreza.classList.remove("iza-prozora"); // ostali datumi se vraćaju dok se kartica smanjuje

  if (celija && !manjePokreta()) {
    const animacija = dijalogDan.animate(
      [
        { transform: "none", opacity: 1, transformOrigin: "top left", ...PROZIRNO },
        { transform: polozajCelije(celija), opacity: 0.3, transformOrigin: "top left", ...POZADINA },
      ],
      { duration: TRAJANJE - 60, easing: GLATKO, fill: "forwards" },
    );
    try { await animacija.finished; } catch { /* prekinuta animacija nije problem */ }
    dijalogDan.close();
    animacija.cancel();
  } else {
    dijalogDan.close();
  }

  celija?.classList.remove("izvor");
  otvoreniDatum = null;
  zatvaraSe = false;
}