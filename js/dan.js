// dan.js
// Sadržaj kartice jednog datuma (kad klikneš na dan u kalendaru).
// U zavisnosti od toga šta se desava tog dana, prikazuje:
//   - prazan budući dan  -> biranje treninga (sa filterima), pa zakazivanje
//   - prazan prošli dan  -> samo poruka (unazad se ne zakazuje)
//   - zakazan trening    -> pregled, "Odrađen" / "Nisam stigao" / uklanjanje
//   - odrađen trening    -> pregled + beleške
//   - propušten trening  -> pregled + vraćanje na zakazano

import { ucitajTreninge, ucitajTermine, sacuvajTermin, obrisiTermin } from "./storage.js";
import { potvrdi, toast, el, SVG_X } from "./ui.js";
import { tekstEl, napraviEditor } from "./tekst.js";
import {
  TAGOVI, OSNOVNI_TAGOVI, naslovTreninga, tekstTreninga, zvezdiceTekst, napraviTagove,
  tekstZaPretragu, odgovaraUpitu,
} from "./zajednicko.js";
import { naslovDatuma, danasIso } from "./datum.js";

const NAZIVI_STATUSA = { zakazan: "Zakazan", odradjen: "Odrađen", propusten: "Propušten" };

// kontejner: element u koji se iscrtava
// iso:       datum ("2026-12-24")
// ctx:       { poPromeni: osveži kalendar iza kartice, zatvori: zatvori karticu }
export async function iscrtajDan(kontejner, iso, ctx) {
  const treninzi = await ucitajTreninge();
  const termini = await ucitajTermine();
  const termin = termini.find((s) => s.datum === iso);

  // Posle svake izmene: osveži kalendar iza kartice, pa zatvori karticu (ona se smanji nazad u datum)
  const gotovo = async () => {
    await ctx.poPromeni();
    ctx.zatvori();
  };

  if (termin) {
    kontejner.replaceChildren(plutajuca(iso, prikazTermina({
      termin, treninzi, iso, gotovo, ponovo: () => iscrtajDan(kontejner, iso, ctx),
    })));
  } else if (iso < danasIso()) {
    const kartica = el("div", "dan-kartica jedna-kartica");
    kartica.append(el("p", "prazno sredina", "Za ovaj dan nije bilo zakazanog treninga."));
    kontejner.replaceChildren(plutajuca(iso, kartica));
  } else {
    izborTreninga({ kontejner, iso, treninzi, termini, gotovo, zatvori: ctx.zatvori });
  }
}

// Datum u "pilulji" iznad kartice (kartice lebde direktno na zatamnjenoj pozadini)
const pilula = (tekst) => el("h3", "dan-pilula", tekst);

function plutajuca(iso, kartica) {
  const kolona = el("div", "dan-kolona");
  kolona.append(pilula(naslovDatuma(iso)), kartica);
  return kolona;
}

// ================= zakazivanje: izbor treninga =================

function izborTreninga({ kontejner, iso, treninzi, termini, gotovo, zatvori }) {
  const izabrani = new Set(OSNOVNI_TAGOVI); // filteri; pamte se i kad se vratiš sa pregleda
  let upit = "";            // pretraga; takođe se pamti kad se vratiš sa pregleda
  let pretragaOtvorena = false;
  const tekstovi = new Map(treninzi.map((t) => [t.id, tekstZaPretragu(t)]));

  function prikaziIzbor() {
    const panel = el("div", "dan-panel");
    const zaglavlje = el("header", "dan-zaglavlje");
    // na računaru piše "Zatvori", na telefonu je samo X u uglu
    const dugmeZatvori = el("button", "dugme-tekst dan-zatvori");
    dugmeZatvori.type = "button";
    dugmeZatvori.setAttribute("aria-label", "Zatvori");
    dugmeZatvori.append(el("span", "samo-veliki", "Zatvori"));
    const x = el("span", "samo-telefon");
    x.innerHTML = SVG_X;
    dugmeZatvori.append(x);
    dugmeZatvori.addEventListener("click", () => zatvori());
    const dugmeLupa = el("button", "dugme-ikona dan-lupa");
    dugmeLupa.type = "button";
    dugmeLupa.title = "Pretraga";
    dugmeLupa.setAttribute("aria-label", "Pretraži treninge");
    dugmeLupa.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>';
    const mestoLupe = el("span", "dan-lupa-mesto");
    if (treninzi.length > 0) mestoLupe.append(dugmeLupa);
    zaglavlje.append(dugmeZatvori, el("h3", "dan-naslov", naslovDatuma(iso)), mestoLupe);
    const telo = el("div", "dan-telo");
    panel.append(zaglavlje, telo);
    kontejner.replaceChildren(panel);

    if (treninzi.length === 0) {
      telo.append(el("p", "prazno sredina", "Još nema treninga. Dodaj ih u delu Treninzi."));
      return;
    }

    const filteri = el("div", "tagovi-filter");
    const lista = el("div", "izbor-lista");

    // polje za pretragu (isto kao u "Treninzi"): izlazi ispod zaglavlja
    const pretraga = el("div", "pretraga pretraga-dan");
    pretraga.inert = true;
    pretraga.innerHTML = `<div class="pretraga-unutra"><div class="pretraga-polje">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>
      <input type="text" placeholder="Pretraži po nazivu, tekstu ili tagu" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-label="Pretraži treninge">
      <button type="button" class="pretraga-obrisi" aria-label="Obriši pretragu" hidden>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button></div></div>`;
    const polje = pretraga.querySelector("input");
    const dugmeObrisi = pretraga.querySelector(".pretraga-obrisi");

    const otvoriPretragu = (otvori, fokus = true) => {
      pretragaOtvorena = otvori;
      pretraga.classList.toggle("otvorena", otvori);
      pretraga.inert = !otvori;
      dugmeLupa.classList.toggle("aktivan", otvori);
      dugmeLupa.setAttribute("aria-expanded", String(otvori));
      if (otvori) { if (fokus) polje.focus(); return; }
      if (upit) { upit = ""; polje.value = ""; dugmeObrisi.hidden = true; iscrtajListu(); }
      polje.blur();
    };

    const iscrtajListu = () => {
      lista.replaceChildren();
      // trening se prikazuje samo ako ima SVE izabrane tagove
      const poTagovima = treninzi
        .filter((t) => [...izabrani].every((tag) => t.tagovi.includes(tag)));
      const prikaz = poTagovima
        .filter((t) => odgovaraUpitu(tekstovi.get(t.id), upit))
        .sort((a, b) => a.broj - b.broj);

      if (prikaz.length === 0) {
        lista.append(el("p", "prazno", poTagovima.length > 0 && upit.trim()
          ? "Nijedan trening ne odgovara pretrazi."
          : "Nijedan trening nema sve izabrane tagove."));
        return;
      }
      prikaz.forEach((t) => lista.append(miniKartica(t, () => prikaziZakazivanje(t))));
    };

    TAGOVI.forEach((tag) => {
      const dugme = el("button", "tag-filter", tag);
      dugme.type = "button";
      const osvezi = () => {
        dugme.classList.toggle("izabran", izabrani.has(tag));
        dugme.setAttribute("aria-pressed", String(izabrani.has(tag)));
      };
      osvezi();
      dugme.addEventListener("click", () => {
        if (izabrani.has(tag)) izabrani.delete(tag);
        else izabrani.add(tag);
        osvezi();
        iscrtajListu();
      });
      filteri.append(dugme);
    });

    dugmeLupa.addEventListener("click", () => otvoriPretragu(!pretragaOtvorena));
    polje.addEventListener("input", () => {
      upit = polje.value;
      dugmeObrisi.hidden = upit === "";
      iscrtajListu();
    });
    dugmeObrisi.addEventListener("click", () => { polje.value = ""; polje.dispatchEvent(new Event("input")); polje.focus(); });
    polje.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation(); // ne zatvaraj celu karticu, samo pretragu
      if (polje.value) { polje.value = ""; polje.dispatchEvent(new Event("input")); }
      else otvoriPretragu(false);
    });

    // vraćanje sa pregleda: pretraga ostaje onakva kakva je bila
    polje.value = upit;
    dugmeObrisi.hidden = upit === "";
    if (pretragaOtvorena) { pretraga.classList.add("otvorena"); pretraga.inert = false; dugmeLupa.classList.add("aktivan"); }

    iscrtajListu();
    telo.append(pretraga, lista, filteri); // filteri su zalepljeni ispod liste
  }

  function prikaziZakazivanje(t) {
    const odradjeni = termini
      .filter((s) => s.treningId === t.id && s.status === "odradjen")
      .sort((a, b) => b.datum.localeCompare(a.datum)); // najnoviji prvi
    const prosli = odradjeni[0];

    const raspored = el("div", "zakazi-raspored");
    if (!prosli) raspored.classList.add("jedna");
    else {
      const levo = karticaProslogPuta(t, prosli);
      raspored.append(levo.pilula, levo.kartica, levo.beleske);
    }

    const glavna = el("div", "dan-kartica");
    const naslovRed = el("div", "kartica-naslov-red");
    naslovRed.append(el("h4", "", naslovTreninga(t)), el("span", "mala-napomena", `${odradjeni.length + 1}. put`));
    glavna.append(naslovRed);

    // Ako je trening već rađen: tekst prošlog puta je polazna tačka koju menjaš (siv dok ga ne diraš).
    // Ako je prvi put: ostaje originalni tekst, bez izmena.
    let editor = null;
    if (prosli) {
      editor = napraviEditor({ tekst: prosli.tekst, siv: true, ariaLabel: "Tekst treninga za ovaj datum" });
      glavna.append(editor.koren);
    } else {
      glavna.append(tekstEl("div", "papir", tekstTreninga(t)));
    }

    const nazad = el("button", "dugme-tekst levo", "← Drugi trening");
    nazad.type = "button";
    nazad.addEventListener("click", prikaziIzbor);

    const zakazi = el("button", "dugme-glavno", "Zakaži");
    zakazi.type = "button";
    zakazi.addEventListener("click", async () => {
      if (zakazi.disabled) return;
      zakazi.disabled = true; // da dupli klik ne napravi dva termina
      const tekst = (editor && !editor.jePrazan() ? editor.uzmi() : "") || tekstTreninga(t);
      await sacuvajTermin({
        id: crypto.randomUUID(),
        treningId: t.id,
        datum: iso,
        status: "zakazan",
        tekst,        // sopstvena kopija: izmena važi samo za ovaj datum
        beleske: "",
      });
      await gotovo();
    });

    const akcije = el("div", "dan-akcije");
    akcije.append(nazad, zakazi);
    glavna.append(akcije);
    glavna.classList.add("kar-d");
    const pilulaD = pilula(naslovDatuma(iso));
    pilulaD.classList.add("pil-d");
    raspored.append(pilulaD, glavna);
    kontejner.replaceChildren(raspored);
  }

  prikaziIzbor();
}

function miniKartica(t, naKlik) {
  const kartica = el("button", "mini-kartica");
  kartica.type = "button";
  kartica.append(el("h4", "", naslovTreninga(t)));
  kartica.append(tekstEl("p", "kartica-tekst", tekstTreninga(t)));
  kartica.append(el("div", "zvezdice-prikaz", zvezdiceTekst(t.zvezdice)));
  kartica.addEventListener("click", naKlik);
  return kartica;
}

// Leva strana (samo za poređenje): jezičak sa datumom prošlog puta, kartica sa tekstom,
// i ispod nje dugme "Beleške" koje otvara beleške sa tog treninga (raste naniže).
function karticaProslogPuta(t, prosli) {
  const kartica = el("div", "dan-kartica kar-l");
  kartica.append(el("h4", "", naslovTreninga(t)));
  kartica.append(tekstEl("div", "papir", prosli.tekst));

  const omot = el("div", "beleske-omot bel-l");
  omot.append(napraviBeleske(prosli.beleske));

  const pil = pilula(naslovDatuma(prosli.datum));
  pil.classList.add("pil-l");
  return { pilula: pil, kartica, beleske: omot };
}

// Dugme "Beleške" koje se samo raširi u prozor sa tekstom (i nazad u dugme).
// Prozor raste nagore preko kartice, pa ne menja visinu ekrana i ne pomera sredinu.
const IKONA_BELESKE = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4.5h11a2 2 0 0 1 2 2V20l-3-2-3 2-3-2-3 2V6.5a2 2 0 0 1 0-2z" transform="translate(0 0)"/><path d="M9 9h6M9 13h4"/></svg>';
const IKONA_ZATVORI = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
const VISINA_DUGMETA = 46;
const TRAJANJE_BELESKE = 340;

function napraviBeleske(tekst) {
  const prazno = !tekst || !tekst.trim();
  const kutija = el("div", "beleske-kutija");

  const glava = el("button", "beleske-glava");
  glava.type = "button";
  glava.setAttribute("aria-expanded", "false");
  const ikona = el("span", "beleske-ikona");
  ikona.innerHTML = IKONA_BELESKE;
  const strelica = el("span", "beleske-strelica");
  strelica.innerHTML = IKONA_ZATVORI;
  glava.append(ikona, el("span", "beleske-naslov", "Beleške"), strelica);

  const telo = el("div", "beleske-telo");
  telo.append(el("p", prazno ? "beleske-tekst prazno-beleska" : "beleske-tekst", prazno ? "Ništa nije upisano." : tekst));
  telo.inert = true;
  kutija.append(glava, telo);

  const omot = el("div", "beleske-okvir");
  omot.append(kutija);

  let otvoreno = false;
  let radi = false;
  let sirinaZatvorene = 0;
  const bezPokreta = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const naTelefonu = () => window.matchMedia?.("(max-width: 680px)").matches ?? false;
  const KRIVA = "cubic-bezier(0.2, 0.85, 0.25, 1)";

  // Otvoreni prozor: širi se udesno (ispod obe kartice) i nadole, nikad preko kartice iznad.
  // Na telefonu je široko koliko i kolona. Raspored raste zajedno sa prozorom beleški, a kako je
  // prozor kartice centriran, kartice se glatko podignu i sve ostaje vidljivo; pri zatvaranju se vraća.
  function izmeriOtvoreno() {
    const telefon = naTelefonu();
    let sirina = omot.clientWidth;
    if (!telefon) {
      const raspored = omot.closest(".zakazi-raspored");
      const desno = raspored ? raspored.getBoundingClientRect().right : 0;
      sirina = Math.max(sirina, Math.min(640, desno - omot.getBoundingClientRect().left));
    }
    // visina: ceo tekst (izmeren pri zadatoj širini), ali ne više nego što staje
    kutija.style.setProperty("--sirina-otvorene", `${sirina}px`);
    kutija.style.setProperty("--visina-otvorene", "auto");
    kutija.style.setProperty("--visina-tela", "auto");
    kutija.classList.add("otvoreno");
    const prirodna = kutija.offsetHeight;
    // Koliko staje: prozor kartice je centriran i visok najviše 94% ekrana, pa dok se beleške
    // otvaraju, sve (kartice i beleške) glatko ide nagore, a prozor ostaje u potpunosti vidljiv.
    const prozor = omot.closest("dialog");
    const slobodno = telefon || !prozor
      ? window.innerHeight * 0.62
      : window.innerHeight * 0.94 - prozor.offsetHeight + VISINA_DUGMETA - 6;
    const visina = Math.round(Math.max(VISINA_DUGMETA + 90, Math.min(prirodna, slobodno)));
    kutija.style.setProperty("--visina-otvorene", `${visina}px`);
    kutija.style.setProperty("--visina-tela", `${visina - VISINA_DUGMETA}px`);
    return { sirina, visina, telefon };
  }

  async function prebaci() {
    if (radi) return;
    radi = true;
    if (!otvoreno) {
      kutija.classList.remove("otvoreno");
      kutija.style.width = "";
      sirinaZatvorene = kutija.offsetWidth;
      const { sirina, visina, telefon } = izmeriOtvoreno();
      telo.inert = false;
      glava.setAttribute("aria-expanded", "true");
      otvoreno = true;
      omot.style.height = `${visina}px`; // raspored raste (glatko), a prozor se sam ponovo centrira
      if (!bezPokreta()) {
        const opcije = { duration: TRAJANJE_BELESKE, easing: KRIVA };
        const animacije = [
          kutija.animate(
            [{ width: `${sirinaZatvorene}px`, height: `${VISINA_DUGMETA}px`, borderRadius: "23px" },
             { width: `${sirina}px`, height: `${visina}px`, borderRadius: "18px" }], opcije),
        ];
        animacije.push(omot.animate([{ height: `${VISINA_DUGMETA}px` }, { height: `${visina}px` }], opcije));
        telo.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }],
          { duration: 240, delay: 130, easing: "ease-out", fill: "backwards" });
        try { await Promise.all(animacije.map((a) => a.finished)); } catch { /* prekinuto */ }
      }
    } else {
      const sirina = kutija.offsetWidth;
      const visina = kutija.offsetHeight;
      const omotVisina = omot.offsetHeight;
      telo.inert = true;
      glava.setAttribute("aria-expanded", "false");
      otvoreno = false;
      if (!bezPokreta()) {
        // tekst se utapa dok se prozor skuplja nazad u dugme
        telo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: "ease-in", fill: "forwards" });
        const opcije = { duration: TRAJANJE_BELESKE - 40, easing: KRIVA, fill: "forwards" };
        const animacije = [
          kutija.animate(
            [{ width: `${sirina}px`, height: `${visina}px`, borderRadius: "18px" },
             { width: `${sirinaZatvorene}px`, height: `${VISINA_DUGMETA}px`, borderRadius: "23px" }], opcije),
        ];
        if (omot.style.height) animacije.push(omot.animate([{ height: `${omotVisina}px` }, { height: `${VISINA_DUGMETA}px` }], opcije));
        try { await Promise.all(animacije.map((a) => a.finished)); } catch { /* prekinuto */ }
        kutija.classList.remove("otvoreno");
        omot.style.height = "";
        telo.getAnimations().forEach((x) => x.cancel());
        animacije.forEach((a) => a.cancel());
      } else {
        kutija.classList.remove("otvoreno");
        omot.style.height = "";
      }
    }
    radi = false;
  }

  glava.addEventListener("click", prebaci);
  return omot;
}

// ================= pregled zakazanog / odrađenog / propuštenog =================

function prikazTermina({ termin, treninzi, iso, gotovo, ponovo }) {
  const t = treninzi.find((x) => x.id === termin.treningId);

  const kartica = el("div", "dan-kartica jedna-kartica");
  const naslovRed = el("div", "kartica-naslov-red");
  naslovRed.append(
    el("h4", "", t ? naslovTreninga(t) : "Trening (obrisan)"),
    el("span", `oznaka s-${termin.status}`, NAZIVI_STATUSA[termin.status]),
  );
  kartica.append(naslovRed, tekstEl("div", "papir", termin.tekst)); // tekst se više ne menja

  if (t) {
    const dno = el("div", "detalji-dno");
    dno.append(napraviTagove(t), el("div", "zvezdice-prikaz", zvezdiceTekst(t.zvezdice)));
    kartica.append(dno);
  }

  const dugme = (tekst, klasa, naKlik) => {
    const d = el("button", klasa, tekst);
    d.type = "button";
    d.addEventListener("click", async () => {
      if (d.disabled) return;
      d.disabled = true;
      await naKlik();
      d.disabled = false;
    });
    return d;
  };

  const ukloni = dugme("Ukloni iz kalendara", "dugme-tekst opasno levo", async () => {
    if (!(await potvrdi("Ukloniti ovaj trening iz kalendara?", { naslov: "Uklanjanje iz kalendara", potvrda: "Ukloni", opasno: true }))) return;
    await obrisiTermin(termin.id);
    toast("Termin je uklonjen iz kalendara.");
    await gotovo();
  });

  const vrati = dugme("Vrati na zakazano", "dugme-tekst levo", async () => {
    const poruka = termin.status === "odradjen"
      ? "Ovaj trening se više neće računati kao odrađen. Vratiti na zakazano?"
      : "Vratiti na zakazano?";
    if (!(await potvrdi(poruka, { naslov: "Promena statusa treninga", potvrda: "Vrati na zakazano" }))) return;
    await sacuvajTermin({ ...termin, status: "zakazan" });
    toast("Termin je vraćen na zakazano.");
    await gotovo();
  });

  if (termin.status === "zakazan") {
    const akcije = el("div", "dan-akcije");
    akcije.append(ukloni);

    if (iso <= danasIso()) { // čekirati se može tek od tog dana
      const nisamStigao = dugme("Propušten", "dugme-sporedno", async () => {
        await sacuvajTermin({ ...termin, status: "propusten" });
        await gotovo();
      });
      const odradjen = dugme("Odrađen", "dugme-glavno", async () => {
        akcije.replaceWith(formaUtisaka(termin, {
          tekstGlavnog: "Sačuvaj kao odrađen",
          naGlavno: async (beleske) => {
            await sacuvajTermin({ ...termin, status: "odradjen", beleske });
            toast("Trening je označen kao odrađen.");
            await gotovo();
          },
          levi: dugme("Otkaži", "dugme-tekst levo", async () => { await ponovo(); }),
        }));
      });
      akcije.append(nisamStigao, odradjen);
    } else {
      akcije.append(el("span", "mala-napomena", "Čekira se od tog dana"));
    }
    kartica.append(akcije);
  }

  if (termin.status === "odradjen") {
    kartica.append(formaUtisaka(termin, {
      tekstGlavnog: "Sačuvaj",
      naGlavno: async (beleske) => {
        await sacuvajTermin({ ...termin, beleske });
        await gotovo();
      },
      levi: vrati,
    }));
  }

  if (termin.status === "propusten") {
    const akcije = el("div", "dan-akcije");
    akcije.append(ukloni, vrati);
    kartica.append(akcije);
  }

  return kartica;
}

// Polje za beleške + dugmad. Koristi se kad čekiraš trening i kad beleške kasnije menjaš.
function formaUtisaka(termin, { tekstGlavnog, naGlavno, levi }) {
  const labela = el("label", "polje-utisak", "Beleške");
  const unos = el("textarea", "papir-unos");
  unos.value = termin.beleske ?? "";
  labela.append(unos);

  const glavno = el("button", "dugme-glavno", tekstGlavnog);
  glavno.type = "button";
  glavno.addEventListener("click", async () => {
    if (glavno.disabled) return;
    glavno.disabled = true;
    await naGlavno(unos.value.trim());
  });

  const akcije = el("div", "dan-akcije");
  akcije.append(levi, glavno);

  const forma = el("div", "utisci");
  forma.append(labela, akcije);
  return forma;
}