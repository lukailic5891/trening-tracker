// treninzi.js
// Sve što se tiče ekrana "Treninzi": lista kartica, pretraga, prozor za novi trening
// (isti prozor služi i za izmenu), prozor sa detaljima i raniji putevi.

import { ucitajTreninge, sacuvajTrening, obrisiTrening, ucitajTermine } from "./storage.js";
import { el, zatvoriSaAnimacijom, zatvoriKlikomVan, potvrdi, obavesti, toast } from "./ui.js";
import {
  TAGOVI, OSNOVNI_TAGOVI, naslovTreninga, tekstTreninga, zvezdiceTekst, napraviTagove,
  tekstZaPretragu, odgovaraUpitu,
} from "./zajednicko.js";
import { tekstEl, napraviEditor } from "./tekst.js";
import { naslovDatuma } from "./datum.js";


// Elementi iz index.html
const lista = document.querySelector("#lista-treninga");
const dijalogNovi = document.querySelector("#dijalog-novi");
const forma = document.querySelector("#forma-trening");
const poljeNaziv = document.querySelector("#trening-naziv");
// editor teksta (sa B / I / U) ulazi umesto praznog mesta u formi
const editor = napraviEditor({ ariaLabel: "Tekst treninga" });
const poljeTekst = editor.polje;
document.querySelector("#trening-tekst-mesto").replaceWith(editor.koren);
const brojNaslov = document.querySelector("#novi-broj");
const crtica = document.querySelector("#novi-crtica");
const tagoviIzbor = document.querySelector("#tagovi-izbor");
const zvezdiceKontejner = document.querySelector("#zvezdice");
const dijalogDetalji = document.querySelector("#dijalog-detalji");
const detaljiSadrzaj = document.querySelector("#detalji-sadrzaj");
const dugmeObrisi = document.querySelector("#dugme-obrisi");
const dugmeUredi = document.querySelector("#dugme-uredi");

// pretraga
const dugmePretraga = document.querySelector("#dugme-pretraga");
const pretraga = document.querySelector("#pretraga");
const poljePretrage = document.querySelector("#pretraga-unos");
const dugmePretragaObrisi = document.querySelector("#pretraga-obrisi");

let izabraneZvezdice = 2;
let otvoreniTrening = null; // trening čiji su detalji trenutno otvoreni
let izmena = null;          // trening koji se menja u prozoru (null = pravi se novi)
let pocetnoStanje = "";     // stanje forme čim se otvori, da znamo da li je nešto menjano
let cuvanjeUToku = false;
let kartice = [];           // { kartica, tekst } za pretragu
const nemaRezultata = el("p", "prazno nema-rezultata", "Nijedan trening ne odgovara pretrazi.");
nemaRezultata.hidden = true;

const manjePokreta = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

// ================= pokretanje =================

export function pokreniTreninge() {
  document.querySelector("#dugme-novi-trening").addEventListener("click", () => otvoriFormu());
  document.querySelector("#dugme-otkazi").addEventListener("click", () => zatvoriSaAnimacijom(dijalogNovi));
  document.querySelector("#dugme-zatvori-detalje").addEventListener("click", () => zatvoriSaAnimacijom(dijalogDetalji));
  forma.addEventListener("submit", sacuvajIzForme);

  // Naziv: polje raste dok kucaš, a crtica se pojavi tek kad ima nečeg upisanog
  poljeNaziv.addEventListener("input", uskladiNaziv);
  // Enter u nazivu te prebacuje u tekst (umesto da sačuva trening)
  poljeNaziv.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      poljeTekst.focus();
    }
  });

  dugmeObrisi.addEventListener("click", obrisiOtvoreniTrening);
  dugmeUredi.addEventListener("click", urediOtvoreniTrening);

  // pretraga: lupa otvara polje, a lista se filtrira dok kucaš
  pretraga.inert = true;
  dugmePretraga.addEventListener("click", () => otvoriPretragu(!pretraga.classList.contains("otvorena")));
  poljePretrage.addEventListener("input", primeniPretragu);
  poljePretrage.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    if (poljePretrage.value) {
      poljePretrage.value = "";
      primeniPretragu();
    } else {
      otvoriPretragu(false);
    }
  });
  dugmePretragaObrisi.addEventListener("click", () => {
    poljePretrage.value = "";
    primeniPretragu();
    poljePretrage.focus();
  });
  // kad odeš sa ekrana, pretraga se zatvori i očisti
  document.querySelector("#ekran-treninzi .dugme-nazad").addEventListener("click", () => otvoriPretragu(false));

  // klik na tamnu pozadinu zatvara prozore
  zatvoriKlikomVan(dijalogDetalji);
  // kod novog treninga (ili izmene) pitamo prvo, da slučajno ne izgubiš ono što si već upisao
  zatvoriKlikomVan(dijalogNovi, async () => {
    if (izmena) return stanjeForme() === pocetnoStanje || await potvrdi("Odbaciti izmene?", { naslov: "Nesačuvane izmene", potvrda: "Odbaci izmene", opasno: true });
    return editor.jePrazan() || await potvrdi("Odbaciti trening koji si počeo da pišeš?", { naslov: "Nedovršen trening", potvrda: "Odbaci trening", opasno: true });
  });
}

// ================= pomoćne funkcije =================

async function sledeciBroj() {
  const postojeci = await ucitajTreninge();
  // najveći postojeći broj + 1 (ne "dužina liste + 1", da se brojevi ne dupliraju kad nešto obrišemo)
  return postojeci.reduce((najveci, t) => Math.max(najveci, t.broj), 0) + 1;
}

// ================= lista treninga =================

export async function osveziListuTreninga() {
  const treninzi = await ucitajTreninge();
  lista.replaceChildren();
  kartice = [];

  if (treninzi.length === 0) {
    lista.classList.remove("lista-priprema", "lista-ulaz");
    lista.append(el("p", "prazno", "Još nema treninga. Dodaj prvi dugmetom \"+ Novi trening\"."));
    return;
  }

  treninzi
    .sort((a, b) => a.broj - b.broj)
    .forEach((t, indeks) => {
      const kartica = napraviKarticu(t);
      kartica.style.animationDelay = `${indeks * 65}ms`;
      kartica.classList.add("kartica-ulaz");
      kartice.push({ kartica, tekst: tekstZaPretragu(t) });
      lista.append(kartica);
    });
  lista.append(nemaRezultata);
  primeniPretragu(); // ako je nešto ukucano u pretragu, ostaje na snazi i posle osvežavanja
  // Lista se otkriva tek kada su kartice spremne; svaka kartica ulazi redom.
  lista.classList.remove("lista-priprema", "lista-ulaz");
}

function napraviKarticu(t) {
  const kartica = el("button", "kartica-treninga");
  kartica.type = "button";

  kartica.append(el("h3", "", naslovTreninga(t)));
  kartica.append(tekstEl("p", "kartica-tekst", tekstTreninga(t))); // CSS prikazuje samo prvih par redova

  const dno = el("div", "kartica-dno");
  dno.append(napraviTagove(t));
  dno.append(el("div", "zvezdice-prikaz", zvezdiceTekst(t.zvezdice)));
  kartica.append(dno);

  kartica.addEventListener("click", () => prikaziDetalje(t));
  return kartica;
}

// ================= pretraga =================

function primeniPretragu() {
  // sve reči moraju da se nađu (redom nije bitno)
  let vidljivo = 0;
  kartice.forEach((k) => {
    const pogodak = odgovaraUpitu(k.tekst, poljePretrage.value);
    k.kartica.hidden = !pogodak;
    if (pogodak) vidljivo++;
  });
  nemaRezultata.hidden = !(kartice.length > 0 && vidljivo === 0);
  dugmePretragaObrisi.hidden = poljePretrage.value === "";
}

function otvoriPretragu(otvori) {
  pretraga.classList.toggle("otvorena", otvori);
  pretraga.inert = !otvori;
  dugmePretraga.classList.toggle("aktivan", otvori);
  dugmePretraga.setAttribute("aria-expanded", String(otvori));
  if (otvori) {
    poljePretrage.focus();
  } else {
    poljePretrage.value = "";
    primeniPretragu();
    poljePretrage.blur();
  }
}

// ================= detalji treninga =================

async function prikaziDetalje(t) {
  const termini = await ucitajTermine();
  // svi odrađeni termini ovog treninga, od najstarijeg: to su 1. put, 2. put...
  const odradjeni = termini
    .filter((s) => s.treningId === t.id && s.status === "odradjen")
    .sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0));
  const odradjeno = odradjeni.length;

  const zaglavlje = el("div", "detalji-zaglavlje");
  zaglavlje.append(el("h3", "detalji-naslov", naslovTreninga(t)));
  zaglavlje.append(el("p", "brojac", `Odrađeno puta: ${odradjeno}`));

  detaljiSadrzaj.replaceChildren(zaglavlje);

  let putevi = null;
  if (odradjeno === 0) {
    // nijednom odrađen: samo original, kao i ranije
    detaljiSadrzaj.append(tekstEl("div", "papir", tekstTreninga(t)));
    detaljiSadrzaj.append(napraviDno(t));
  } else {
    putevi = napraviPutevi([
      napraviOriginal(t),
      ...odradjeni.map((s, i) => napraviPut(s, i + 1, t)),
    ], odradjeni.length);
    detaljiSadrzaj.append(putevi);
  }

  // brisati se sme samo trening koji još nijednom nije odrađen
  otvoreniTrening = t;
  dugmeObrisi.disabled = odradjeno > 0;
  dugmeObrisi.title = odradjeno > 0
    ? `Ne može se obrisati: već je odrađen ${odradjeno} puta`
    : "Obriši trening";

  if (!dijalogDetalji.open) dijalogDetalji.showModal();
  putevi?.osvezi(); // tek kad je prozor otvoren znamo visine
}

function napraviDno(t) {
  const dno = el("div", "detalji-dno");
  dno.append(napraviTagove(t));
  dno.append(el("div", "zvezdice-prikaz", zvezdiceTekst(t.zvezdice)));
  return dno;
}

// ----- raniji putevi: kartice jedna ispod druge, skroluješ da dođeš do sledeće -----

function napraviOriginal(t) {
  const s = el("div", "put-sadrzaj");
  const naslov = el("div", "put-zaglavlje");
  naslov.append(el("span", "put-oznaka original", "Original"));
  s.append(naslov, tekstEl("div", "papir", tekstTreninga(t)), napraviDno(t));
  return s;
}

function napraviPut(termin, redniBroj, t) {
  const s = el("div", "put-sadrzaj");
  const naslov = el("div", "put-zaglavlje");
  naslov.append(el("span", "put-oznaka", `${redniBroj}. put`), el("span", "put-datum", naslovDatuma(termin.datum)));
  // tekst kakav je bio tog dana (termin ima svoju kopiju), a ako je nema, tekst originala
  s.append(naslov, tekstEl("div", "papir", termin.tekst || tekstTreninga(t)));

  if (termin.beleske && termin.beleske.trim()) {
    const beleske = el("div", "put-beleske");
    beleske.append(el("h5", "", "Beleške"), el("p", "", termin.beleske));
    s.append(beleske);
  }
  return s;
}

// Okvir u kome je vidljiva jedna kartica; ostale su ispod. Skrol (točkić ili prst) "zalepi"
// sledeću karticu u sredinu, a prethodna ode gore i izbledi.
function napraviPutevi(sadrzaji, brojPuteva) {
  const omot = el("div", "putevi-omot na-pocetku");
  const okvir = el("div", "putevi");
  okvir.tabIndex = 0;
  okvir.setAttribute("aria-label", `Original i ${brojPuteva} raniji(h) puteva, skroluj nadole`);

  const listovi = sadrzaji.map((sadrzaj) => {
    const list = el("section", "put");
    list.append(sadrzaj);
    okvir.append(list);
    return list;
  });

  // tačkice sa strane: pokazuju gde si i mogu da se kliknu
  const tacke = el("div", "putevi-tacke");
  const tackaEl = sadrzaji.map((_, i) => {
    const tacka = el("button", "tacka");
    tacka.type = "button";
    tacka.setAttribute("aria-label", i === 0 ? "Original" : `${i}. put`);
    tacka.addEventListener("click", () => {
      okvir.scrollTo({ top: i * okvir.clientHeight, behavior: manjePokreta() ? "auto" : "smooth" });
    });
    tacke.append(tacka);
    return tacka;
  });

  const nastavak = el("div", "putevi-nastavak");
  nastavak.setAttribute("aria-hidden", "true");
  nastavak.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';

  const osvezi = () => {
    const visina = okvir.clientHeight;
    if (!visina) return;
    const pozicija = okvir.scrollTop / visina; // 0 = original, 1 = 1. put...
    listovi.forEach((list, i) => {
      const odmak = i - pozicija; // 0 = u sredini, negativno = otišla gore, pozitivno = čeka dole
      const a = Math.min(1, Math.abs(odmak));
      const unutra = list.firstElementChild;
      if (manjePokreta()) return;
      unutra.style.opacity = String(1 - a * 0.7);
      unutra.style.transform = `scale(${1 - a * 0.07})`;
    });
    const aktivna = Math.round(pozicija);
    tackaEl.forEach((tacka, i) => tacka.classList.toggle("aktivna", i === aktivna));
    omot.classList.toggle("na-pocetku", pozicija < 0.15);
  };

  let ceka = false;
  okvir.addEventListener("scroll", () => {
    if (ceka) return;
    ceka = true;
    requestAnimationFrame(() => { ceka = false; osvezi(); });
  }, { passive: true });

  // Točkić miša: jedan "klik" je manji od pola kartice pa bi ga snap vratio nazad.
  // Zato jedan potez točkića pomera tačno jednu karticu (prst i tastatura rade sami).
  let zakljucano = false;
  okvir.addEventListener("wheel", (e) => {
    if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    const papir = e.target.closest?.(".papir");
    if (papir && papir.scrollHeight > papir.clientHeight + 1) {
      // dugačak tekst: prvo skroluj tekst, tek na njegovom kraju prelazi na sledeću karticu
      const naKraju = e.deltaY > 0
        ? papir.scrollTop + papir.clientHeight >= papir.scrollHeight - 1
        : papir.scrollTop <= 0;
      if (!naKraju) return;
    }
    e.preventDefault();
    if (zakljucano || Math.abs(e.deltaY) < 4) return;
    const visina = okvir.clientHeight;
    const trenutna = Math.round(okvir.scrollTop / visina);
    const nova = Math.max(0, Math.min(listovi.length - 1, trenutna + (e.deltaY > 0 ? 1 : -1)));
    if (nova === trenutna) return;
    zakljucano = true;
    setTimeout(() => { zakljucano = false; }, 550);
    okvir.scrollTo({ top: nova * visina, behavior: manjePokreta() ? "auto" : "smooth" });
  }, { passive: false });

  omot.append(okvir, tacke, nastavak);
  omot.osvezi = osvezi;
  return omot;
}

async function obrisiOtvoreniTrening() {
  if (!otvoreniTrening) return;
  if (!(await potvrdi(`Obrisati ${naslovTreninga(otvoreniTrening)}? Ovo se ne može poništiti.`, { naslov: "Brisanje treninga", potvrda: "Obriši trening", opasno: true }))) return;

  const obrisan = await obrisiTrening(otvoreniTrening.id);
  if (!obrisan) {
    await obavesti("Ovaj trening je već odrađen, pa se ne može obrisati.", { naslov: "Trening nije moguće obrisati" });
    return;
  }

  otvoreniTrening = null;
  zatvoriSaAnimacijom(dijalogDetalji);
  await osveziListuTreninga();
  toast("Trening je obrisan.");
}

// Olovka u detaljima: zatvori detalje, pa otvori isti prozor kao za novi trening, ali popunjen.
function urediOtvoreniTrening() {
  if (!otvoreniTrening) return;
  const t = otvoreniTrening;
  dijalogDetalji.addEventListener("close", () => otvoriFormu(t), { once: true });
  zatvoriSaAnimacijom(dijalogDetalji);
}

// ================= prozor: novi trening / izmena treninga =================

async function otvoriFormu(trening = null) {
  if (dijalogNovi.open) return;

  izmena = trening;
  forma.reset();
  poljeTekst.classList.remove("upozorenje");

  if (trening) {
    poljeNaziv.value = trening.naziv ?? "";
    editor.postavi(tekstTreninga(trening)); // radi i za stare treninge bez formatiranja
    izabraneZvezdice = trening.zvezdice;
    iscrtajTagove(trening.tagovi ?? []);
    brojNaslov.textContent = `Trening ${trening.broj}`;
  } else {
    editor.postavi("");
    izabraneZvezdice = 2;
    iscrtajTagove(OSNOVNI_TAGOVI);
    brojNaslov.textContent = `Trening ${await sledeciBroj()}`;
  }
  iscrtajZvezdice();
  uskladiNaziv();
  pocetnoStanje = stanjeForme();

  if (!dijalogNovi.open) dijalogNovi.showModal();
  poljeTekst.focus();
}

// sve što se u formi može menjati, kao jedan tekst (za proveru "da li je nešto menjano")
function stanjeForme() {
  return JSON.stringify([
    poljeNaziv.value.trim(),
    editor.uzmi(),
    izabraneZvezdice,
    [...tagoviIzbor.querySelectorAll("input:checked")].map((polje) => polje.value),
  ]);
}

function uskladiNaziv() {
  poljeNaziv.size = Math.max(poljeNaziv.value.length + 1, 6);
  crtica.hidden = poljeNaziv.value.trim() === "";
}

function iscrtajZvezdice() {
  zvezdiceKontejner.replaceChildren();
  for (let i = 1; i <= 3; i++) {
    const zvezdica = el("button", "zvezdica", i <= izabraneZvezdice ? "★" : "☆");
    zvezdica.type = "button";
    zvezdica.setAttribute("aria-label", `${i} od 3 zvezdice`);
    zvezdica.addEventListener("click", () => {
      izabraneZvezdice = i;
      iscrtajZvezdice();
    });
    zvezdiceKontejner.append(zvezdica);
  }
}

// Tag je labela sa skrivenim checkbox-om; CSS ga boji plavo kad je izabran.
// "izabrani" su tagovi koji su unapred uključeni (za izmenu: oni koje trening već ima).
function iscrtajTagove(izabrani) {
  tagoviIzbor.replaceChildren();
  // ako trening ima tag koga nema na listi, ne gubimo ga
  const svi = [...TAGOVI, ...izabrani.filter((tag) => !TAGOVI.includes(tag))];
  svi.forEach((tag) => {
    const labela = el("label", "tag-izbor");
    const polje = document.createElement("input");
    polje.type = "checkbox";
    polje.value = tag;
    polje.checked = izabrani.includes(tag);
    labela.append(polje, el("span", "", tag));
    tagoviIzbor.append(labela);
  });
}

async function sacuvajIzForme(e) {
  e.preventDefault(); // spreči da browser "pošalje" formu i osveži stranicu
  if (cuvanjeUToku) return;

  if (editor.jePrazan()) {
    // prazan trening se ne čuva: polje zatrese i vrati kursor u njega
    poljeTekst.classList.remove("upozorenje");
    void poljeTekst.offsetWidth; // trik da se animacija pokrene ponovo
    poljeTekst.classList.add("upozorenje");
    poljeTekst.focus();
    return;
  }

  cuvanjeUToku = true;
  const menjaPostojeci = !!izmena;
  try {
    const podaci = {
      naziv: poljeNaziv.value.trim(),
      tekst: editor.uzmi(),
      tagovi: [...tagoviIzbor.querySelectorAll("input:checked")].map((polje) => polje.value),
      zvezdice: izabraneZvezdice,
    };
    if (izmena) {
      // isti trening (isti id i broj), samo novi podaci; zapisi odrađenih puteva ostaju netaknuti
      await sacuvajTrening({ ...izmena, ...podaci });
    } else {
      await sacuvajTrening({ id: crypto.randomUUID(), broj: await sledeciBroj(), ...podaci });
    }
  } finally {
    cuvanjeUToku = false;
  }

  izmena = null;
  zatvoriSaAnimacijom(dijalogNovi);
  await osveziListuTreninga();
  toast(menjaPostojeci ? "Izmene su sačuvane." : "Trening je dodat.");
}
