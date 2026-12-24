// treninzi.js
// Sve što se tiče ekrana "Treninzi": lista kartica, prozor za novi trening, prozor sa detaljima.

import { ucitajTreninge, sacuvajTrening, obrisiTrening, ucitajTermine } from "./storage.js";
import { el, zatvoriSaAnimacijom, zatvoriKlikomVan } from "./ui.js";
import {
  TAGOVI, OSNOVNI_TAGOVI, naslovTreninga, tekstTreninga, zvezdiceTekst, napraviTagove,
} from "./zajednicko.js";
import { tekstEl, napraviEditor } from "./tekst.js";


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

let izabraneZvezdice = 2;
let otvoreniTrening = null; // trening čiji su detalji trenutno otvoreni
let cuvanjeUToku = false;

// ================= pokretanje =================

export function pokreniTreninge() {
  document.querySelector("#dugme-novi-trening").addEventListener("click", otvoriFormu);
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

  // klik na tamnu pozadinu zatvara prozore
  zatvoriKlikomVan(dijalogDetalji);
  // kod novog treninga pitamo prvo, da slučajno ne izgubiš tekst koji si već upisao
  zatvoriKlikomVan(
    dijalogNovi,
    () => editor.jePrazan() || confirm("Odbaciti trening koji si počeo da pišeš?")
  );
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

  if (treninzi.length === 0) {
    lista.append(el("p", "prazno", "Još nema treninga. Dodaj prvi dugmetom \"+ Novi trening\"."));
    return;
  }

  treninzi
    .sort((a, b) => a.broj - b.broj)
    .forEach((t) => lista.append(napraviKarticu(t)));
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

// ================= detalji treninga =================

async function prikaziDetalje(t) {
  const termini = await ucitajTermine();
  const odradjeno = termini.filter((s) => s.treningId === t.id && s.status === "odradjen").length;

  const zaglavlje = el("div", "detalji-zaglavlje");
  zaglavlje.append(el("h3", "detalji-naslov", naslovTreninga(t)));
  zaglavlje.append(el("p", "brojac", `Odrađeno puta: ${odradjeno}`));

  detaljiSadrzaj.replaceChildren();
  detaljiSadrzaj.append(zaglavlje);
  detaljiSadrzaj.append(tekstEl("div", "papir", tekstTreninga(t)));

  const dno = el("div", "detalji-dno");
  dno.append(napraviTagove(t));
  dno.append(el("div", "zvezdice-prikaz", zvezdiceTekst(t.zvezdice)));
  detaljiSadrzaj.append(dno);

  // brisati se sme samo trening koji još nijednom nije odrađen
  otvoreniTrening = t;
  dugmeObrisi.disabled = odradjeno > 0;
  dugmeObrisi.title = odradjeno > 0
    ? `Ne može se obrisati: već je odrađen ${odradjeno} puta`
    : "Obriši trening";

  if (!dijalogDetalji.open) dijalogDetalji.showModal();
}

async function obrisiOtvoreniTrening() {
  if (!otvoreniTrening) return;
  if (!confirm(`Obrisati ${naslovTreninga(otvoreniTrening)}? Ovo se ne može poništiti.`)) return;

  const obrisan = await obrisiTrening(otvoreniTrening.id);
  if (!obrisan) {
    alert("Ovaj trening je već odrađen, pa se ne može obrisati.");
    return;
  }

  otvoreniTrening = null;
  zatvoriSaAnimacijom(dijalogDetalji);
  await osveziListuTreninga();
}

// ================= prozor: novi trening =================

async function otvoriFormu() {
  if (dijalogNovi.open) return;

  forma.reset();
  editor.postavi("");
  poljeTekst.classList.remove("upozorenje");
  izabraneZvezdice = 2;
  iscrtajZvezdice();
  iscrtajTagove();
  uskladiNaziv();
  brojNaslov.textContent = `Trening ${await sledeciBroj()}`;

  if (!dijalogNovi.open) dijalogNovi.showModal();
  poljeTekst.focus();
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
function iscrtajTagove() {
  tagoviIzbor.replaceChildren();
  TAGOVI.forEach((tag) => {
    const labela = el("label", "tag-izbor");
    const polje = document.createElement("input");
    polje.type = "checkbox";
    polje.value = tag;
    polje.checked = OSNOVNI_TAGOVI.includes(tag);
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
  try {
    await sacuvajTrening({
      id: crypto.randomUUID(),
      broj: await sledeciBroj(),
      naziv: poljeNaziv.value.trim(),
      tekst: editor.uzmi(),
      tagovi: [...tagoviIzbor.querySelectorAll("input:checked")].map((polje) => polje.value),
      zvezdice: izabraneZvezdice,
    });
  } finally {
    cuvanjeUToku = false;
  }

  zatvoriSaAnimacijom(dijalogNovi);
  await osveziListuTreninga();
}