// kalendar.js
// Mesečni kalendar + kartica datuma koja animacijom naraste iz kvadratića preko ekrana.

import { ucitajTreninge, ucitajTermine } from "./storage.js";
import { el } from "./ui.js";
import { iscrtajDan } from "./dan.js";
import { DANI_KRATKO, danasIso, nazivMeseca, danuMesecu } from "./datum.js";

const mreza = document.querySelector("#kalendar-mreza");
const okvir = document.querySelector("#kalendar-okvir");
const naslovMeseca = document.querySelector("#kalendar-naslov");
const brojDanas = document.querySelector("#kalendar-danas-broj");
const dijalogDan = document.querySelector("#dijalog-dan");
const danSadrzaj = document.querySelector("#dan-sadrzaj");

let godina = 0;
let mesec = 0; // 0 = januar
postaviNaDanas();

let otvoreniDatum = null; // datum čija je kartica otvorena
let otvaraSe = false;
let zatvaraSe = false;
let klizi = false;        // traje prelazak na drugi mesec
let podaci = null;        // poslednje učitani termini i treninzi (za susedni mesec pri klizanju)

const TRAJANJE = 380;
// "Lažna" pozadina koja raste iz kvadratića; na kraju se utopi u prozirnu (kartice lebde same)
const POZADINA = { backgroundColor: "#f8f9fc", boxShadow: "0 6px 22px rgba(20, 28, 40, 0.28)" };
const PROZIRNO = { backgroundColor: "rgba(248, 249, 252, 0)", boxShadow: "0 6px 22px rgba(20, 28, 40, 0)" };
const GLATKO = "cubic-bezier(0.2, 0.85, 0.25, 1)";
const KLIZANJE = "cubic-bezier(0.22, 0.8, 0.25, 1)";
const manjePokreta = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

function postaviNaDanas() {
  const danas = new Date();
  godina = danas.getFullYear();
  mesec = danas.getMonth();
  if (brojDanas) brojDanas.textContent = String(danas.getDate());
}

// ================= pokretanje =================

export function pokreniKalendar() {
  document.querySelector("#kalendar-prethodni").addEventListener("click", () => pomeriMesec(-1));
  document.querySelector("#kalendar-sledeci").addEventListener("click", () => pomeriMesec(1));
  document.querySelector("#kalendar-danas").addEventListener("click", () => {
    const danas = new Date();
    const razlika = (danas.getFullYear() - godina) * 12 + (danas.getMonth() - mesec);
    if (razlika === 0) return;
    idiNaMesec(danas.getFullYear(), danas.getMonth(), razlika > 0 ? 1 : -1, "sredina");
  });

  pokreniPrevlacenje();

  // klik na zatamnjenu pozadinu (van kartica) i taster Esc zatvaraju karticu (uz animaciju smanjivanja)
  // Pamtimo gde je klik POČEO, da kartica ne nestane kad selektuješ tekst i pustiš miš van nje.
  const jeKartica = (e) => e.target.closest(".dan-kartica, .dan-panel, .dan-pilula, .popup-beleska, .bocna-kartica, .beleske-kutija");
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

// Kad se otvori "Kalendar", uvek se prikaže tekući mesec (a ne onaj na kome si stao).
export async function prikaziKalendar() {
  postaviNaDanas();
  naslovMeseca.textContent = nazivMeseca(godina, mesec);
  mreza.replaceChildren();
  await iscrtajMesec();
}

function pomeriMesec(pomak) {
  let g = godina;
  let m = mesec + pomak;
  if (m < 0) { m = 11; g--; }
  if (m > 11) { m = 0; g++; }
  idiNaMesec(g, m, pomak > 0 ? 1 : -1, "sredina");
}

// ================= mesec =================

async function ucitajPodatke() {
  const [termini, treninzi] = await Promise.all([ucitajTermine(), ucitajTreninge()]);
  podaci = {
    poDatumu: new Map(termini.map((s) => [s.datum, s])),
    poId: new Map(treninzi.map((t) => [t.id, t])),
  };
}

// Imena dana + kvadratići jednog meseca (iz već učitanih podataka)
function napraviCelije(g, m) {
  const delovi = document.createDocumentFragment();
  const danas = danasIso();
  DANI_KRATKO.forEach((dan) => delovi.append(el("div", "kal-dan-ime", dan)));

  danuMesecu(g, m).forEach((iso) => {
    if (!iso) {
      delovi.append(el("div"));
      return;
    }

    const celija = el("button", `kal-celija${iso < danas ? " proslo" : ""}${iso === danas ? " danas" : ""}`);
    celija.type = "button";
    celija.dataset.datum = iso;
    celija.append(el("span", "kal-broj", String(Number(iso.slice(8)))));

    const termin = podaci.poDatumu.get(iso);
    if (termin) {
      celija.classList.add(`s-${termin.status}`);
      const trening = podaci.poId.get(termin.treningId);
      if (trening) celija.append(el("span", "kal-oznaka", `T${trening.broj}`));
    }
    celija.addEventListener("click", () => otvoriDan(iso, celija));
    delovi.append(celija);
  });
  return delovi;
}

async function iscrtajMesec() {
  const ciljGodina = godina;
  const ciljMesec = mesec;
  naslovMeseca.textContent = nazivMeseca(ciljGodina, ciljMesec);
  // Učitaj oba izvora paralelno i zadrži postojeću mrežu vidljivom do zamene.
  await ucitajPodatke();
  // Ako je korisnik brzo promenio mesec više puta, ignoriši zastareli odgovor.
  if (ciljGodina !== godina || ciljMesec !== mesec) return;

  naslovMeseca.textContent = nazivMeseca(godina, mesec);
  // Reset i ponovni start animacije u istom frame-u, pre nego što browser iscrta novi mesec.
  mreza.classList.remove("kalendar-ulaz");
  mreza.replaceChildren(napraviCelije(ciljGodina, ciljMesec));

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

// ================= prelazak na drugi mesec (klizanje) =================

function promeniNaslov(g, m, smer) {
  naslovMeseca.textContent = nazivMeseca(g, m);
  if (manjePokreta()) return;
  naslovMeseca.animate(
    [{ opacity: 0, transform: `translateX(${smer * 16}px)` }, { opacity: 1, transform: "none" }],
    { duration: 240, easing: KLIZANJE },
  );
}

// Susedni mesec se doda pored trenutnog; smer 1 = dolazi sa desne strane, -1 = sa leve.
function napraviSuseda(g, m) {
  const sused = el("div", "kalendar-mreza kalendar-sused");
  sused.setAttribute("aria-hidden", "true");
  sused.append(napraviCelije(g, m));
  okvir.append(sused);
  return sused;
}

const razmakKlizanja = () => okvir.clientWidth; // koliko se pomera: tačno širina okvira

// Klizanje do zadatog meseca.
//   smer:  1 = novi mesec dolazi sa desne strane, -1 = sa leve
//   naslov: "odmah" (pri puštanju prsta) ili "sredina" (negde na polovini animacije)
//   od:    koliko je mreža već pomerena prstom (px)
//   sused: već napravljen susedni mesec (kad se prevlači prstom)
async function idiNaMesec(g, m, smer, naslov = "sredina", od = 0, suseda = null) {
  if (klizi && !suseda) return;
  if (otvoreniDatum || dijalogDan.open || otvaraSe || zatvaraSe) return;
  klizi = true;
  okvir.classList.add("klizanje");
  mreza.classList.remove("kalendar-ulaz");
  try {
    if (!podaci) await ucitajPodatke();
    let sused = suseda;

    const zavrsi = () => {
      godina = g;
      mesec = m;
      mreza.replaceChildren(napraviCelije(g, m));
      sused?.remove();
      mreza.style.transform = "";
      okvir.style.height = "";
    };

    if (manjePokreta()) {
      promeniNaslov(g, m, smer);
      zavrsi();
      return;
    }

    sused ??= napraviSuseda(g, m);
    const sirina = razmakKlizanja();
    const pomak = smer * sirina;
    const p0 = Math.min(1, Math.abs(od) / sirina); // koliko je već prevučeno (da nema skoka)
    const ostalo = Math.max(0.25, 1 - Math.abs(od) / sirina);
    const trajanje = Math.round(180 + 220 * ostalo);

    // visina okvira glatko prelazi na visinu novog meseca (5 ili 6 redova)
    const staraVisina = mreza.offsetHeight;
    const novaVisina = sused.offsetHeight;
    okvir.style.height = `${staraVisina}px`;

    const opcije = { duration: trajanje, easing: KLIZANJE, fill: "forwards" };
    const animacije = [
      mreza.animate([{ transform: `translateX(${od}px)`, opacity: 1 - p0 * 0.65 }, { transform: `translateX(${-pomak}px)`, opacity: 0.35 }], opcije),
      sused.animate([{ transform: `translateX(${pomak + od}px)`, opacity: 0.35 + p0 * 0.65 }, { transform: "translateX(0)", opacity: 1 }], opcije),
    ];
    if (novaVisina !== staraVisina) {
      animacije.push(okvir.animate([{ height: `${staraVisina}px` }, { height: `${novaVisina}px` }], opcije));
    }

    if (naslov === "odmah") promeniNaslov(g, m, smer);
    else setTimeout(() => promeniNaslov(g, m, smer), trajanje * 0.45);

    try { await Promise.all(animacije.map((a) => a.finished)); } catch { /* prekinuto */ }
    zavrsi();
    animacije.forEach((a) => a.cancel());
  } finally {
    klizi = false;
    okvir.classList.remove("klizanje");
  }
}

// Prevlačenje prstom levo/desno (samo na dodir): mreža prati prst, a susedni mesec "viri" pored nje.
function pokreniPrevlacenje() {
  let pocetak = null;       // { id, x, y, vreme }
  let nacin = null;         // null (još ne znamo) | "h" (prevlačimo mesec) | "v" (običan vertikalni skrol)
  let sused = null;
  let smer = 0;
  let dx = 0;
  let poslednji = null;     // za brzinu zamaha
  let potisniKlik = false;

  const napraviZaSmer = (novi) => {
    smer = novi;
    sused?.remove();
    let g = godina;
    let m = mesec + smer;
    if (m < 0) { m = 11; g--; }
    if (m > 11) { m = 0; g++; }
    sused = napraviSuseda(g, m);
    sused.dataset.g = g;
    sused.dataset.m = m;
  };

  const postavi = () => {
    const sirina = razmakKlizanja();
    mreza.style.transform = `translateX(${dx}px)`;
    sused.style.transform = `translateX(${smer * sirina + dx}px)`;
    // što je dalje prevučeno, to je novi mesec vidljiviji
    const p = Math.min(1, Math.abs(dx) / sirina);
    mreza.style.opacity = String(1 - p * 0.65);
    sused.style.opacity = String(0.35 + p * 0.65);
  };

  const vrati = () => {
    const kopija = sused;
    const od = dx;
    const prozirnost = mreza.style.opacity || "1";
    sused = null;
    mreza.style.opacity = "";
    if (manjePokreta()) { mreza.style.transform = ""; kopija?.remove(); okvir.classList.remove("klizanje"); return; }
    const opcije = { duration: 220, easing: KLIZANJE, fill: "forwards" };
    const sirina = razmakKlizanja();
    const a1 = mreza.animate([{ transform: `translateX(${od}px)`, opacity: prozirnost }, { transform: "translateX(0)", opacity: 1 }], opcije);
    const a2 = kopija.animate([{ transform: `translateX(${smer * sirina + od}px)` }, { transform: `translateX(${smer * sirina}px)` }], opcije);
    Promise.all([a1.finished, a2.finished]).catch(() => {}).finally(() => {
      kopija.remove();
      okvir.classList.remove("klizanje");
      a1.cancel();
      mreza.style.transform = "";
      mreza.style.opacity = "";
    });
  };

  okvir.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch" || klizi || otvoreniDatum || dijalogDan.open) return;
    pocetak = { id: e.pointerId, x: e.clientX, y: e.clientY };
    nacin = null;
    dx = 0;
    poslednji = { x: e.clientX, t: e.timeStamp, v: 0 };
  });

  okvir.addEventListener("pointermove", (e) => {
    if (!pocetak || e.pointerId !== pocetak.id) return;
    const pomX = e.clientX - pocetak.x;
    const pomY = e.clientY - pocetak.y;

    if (nacin === null) {
      if (Math.abs(pomX) < 8 && Math.abs(pomY) < 8) return;
      if (Math.abs(pomX) > Math.abs(pomY) * 1.2) {
        nacin = "h";
        okvir.classList.add("klizanje");
        mreza.classList.remove("kalendar-ulaz");
        okvir.setPointerCapture(e.pointerId);
        potisniKlik = true;
      } else {
        nacin = "v";
        pocetak = null;
        return;
      }
    }

    dx = pomX;
    const novi = dx < 0 ? 1 : -1;
    if (novi !== smer || !sused) napraviZaSmer(novi);
    const dt = e.timeStamp - poslednji.t;
    if (dt > 0) poslednji = { x: e.clientX, t: e.timeStamp, v: (e.clientX - poslednji.x) / dt };
    postavi();
  });

  const pusti = (e, otkazano) => {
    if (!pocetak || e.pointerId !== pocetak.id) return;
    const bio = nacin === "h";
    pocetak = null;
    nacin = null;
    if (!bio || !sused) return;
    const sirina = razmakKlizanja();
    const zamah = poslednji?.v ?? 0; // px/ms, negativno = ulevo
    const dovoljnoDaleko = Math.abs(dx) > sirina * 0.22;
    const brzo = Math.abs(zamah) > 0.5 && Math.sign(zamah) === Math.sign(dx);
    if (!otkazano && (dovoljnoDaleko || brzo)) {
      const kopija = sused;
      sused = null;
      mreza.style.opacity = "";
      kopija.style.opacity = "";
      idiNaMesec(Number(kopija.dataset.g), Number(kopija.dataset.m), smer, "odmah", dx, kopija);
    } else {
      vrati();
    }
  };
  okvir.addEventListener("pointerup", (e) => pusti(e, false));
  okvir.addEventListener("pointercancel", (e) => pusti(e, true));

  // posle prevlačenja ne sme da se "klikne" kvadratić ispod prsta
  okvir.addEventListener("click", (e) => {
    if (!potisniKlik) return;
    potisniKlik = false;
    e.stopPropagation();
    e.preventDefault();
  }, true);
  okvir.addEventListener("pointerdown", () => { potisniKlik = false; }, true);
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
  if (dijalogDan.open || otvaraSe || zatvaraSe || klizi) return;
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