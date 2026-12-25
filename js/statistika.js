// statistika.js — pregled kontinuiteta na početnom ekranu.
// Čita postojeće termine; ne menja niti dodaje polja u sačuvanim podacima.
import { ucitajTermine, ucitajTreninge } from "./storage.js";
import { el } from "./ui.js";
import { naslovTreninga } from "./zajednicko.js";

const omot = document.querySelector("#pregled-statistike");
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const pocetakDana = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const datumIzIso = (s) => { const [g, m, d] = s.split("-").map(Number); return new Date(g, m - 1, d); };
const formatDatum = (s) => datumIzIso(s).toLocaleDateString("sr-Latn", { day: "numeric", month: "short" });

export async function osveziStatistiku() {
  if (!omot) return;
  try {
    const [termini, treninzi] = await Promise.all([ucitajTermine(), ucitajTreninge()]);
    const odradjeni = termini.filter((t) => t.status === "odradjen").sort((a, b) => a.datum.localeCompare(b.datum));
    const danas = pocetakDana(new Date());
    const danasIso = iso(danas);
    const mesec = danasIso.slice(0, 7);
    const ovogMeseca = odradjeni.filter((t) => t.datum.startsWith(mesec)).length;
    const datumi = new Set(odradjeni.map((t) => t.datum));

    // Niz se računa unazad od danas; ako danas još nije trenirano, juče je validan početak niza.
    let niz = 0;
    const provera = new Date(danas);
    if (!datumi.has(iso(provera))) provera.setDate(provera.getDate() - 1);
    while (datumi.has(iso(provera))) { niz++; provera.setDate(provera.getDate() - 1); }

    const nedelje = [];
    const tekuciPonedeljak = new Date(danas);
    tekuciPonedeljak.setDate(tekuciPonedeljak.getDate() - ((tekuciPonedeljak.getDay() + 6) % 7));
    for (let i = 7; i >= 0; i--) {
      const pocetak = new Date(tekuciPonedeljak);
      pocetak.setDate(pocetak.getDate() - i * 7);
      const kraj = new Date(pocetak); kraj.setDate(kraj.getDate() + 6);
      const broj = odradjeni.filter((t) => t.datum >= iso(pocetak) && t.datum <= iso(kraj)).length;
      nedelje.push({ pocetak, broj });
    }
    const maksimum = Math.max(1, ...nedelje.map((n) => n.broj));

    const kartice = el("div", "stat-kartice");
    const metrike = [
      ["Odrađeni treninzi", odradjeni.length, "ukupno"],
      ["Ovaj mesec", ovogMeseca, "treninga"],
      ["Trenutni niz", niz, niz === 1 ? "dan" : "dana"],
      ["Baza treninga", treninzi.length, "različitih"],
    ];
    metrike.forEach(([naziv, vrednost, opis], i) => {
      const k = el("article", `stat-kartica stat-kartica-${i + 1}`);
      k.append(el("span", "stat-naziv", naziv), el("strong", "stat-vrednost", String(vrednost)), el("span", "stat-opis", opis));
      kartice.append(k);
    });

    const graf = el("section", "stat-graf");
    const naslov = el("div", "stat-graf-zaglavlje");
    naslov.append(el("h3", "", "Aktivnost po nedeljama"), el("span", "stat-legenda", "Poslednjih 8 nedelja"));
    const stubici = el("div", "stat-stubici");
    nedelje.forEach((n, i) => {
      const kolona = el("div", "stat-nedelja");
      const broj = el("span", "stat-broj", String(n.broj));
      const stub = el("div", "stat-stub-omot");
      const visina = n.broj ? Math.max(8, (n.broj / maksimum) * 100) : 3;
      const unutra = el("div", `stat-stub${i === 7 ? " aktuelna" : ""}`);
      unutra.style.height = `${visina}%`;
      unutra.title = `${n.broj} ${n.broj === 1 ? "trening" : "treninga"}`;
      stub.append(unutra);
      const oznaka = el("span", "stat-nedelja-oznaka", n.pocetak.toLocaleDateString("sr-Latn", { day: "numeric", month: "short" }));
      kolona.append(broj, stub, oznaka);
      stubici.append(kolona);
    });
    graf.append(naslov, stubici);

    const poslednji = odradjeni.at(-1);
    const poslednjiTrening = poslednji && treninzi.find((t) => t.id === poslednji.treningId);
    const info = el("p", "stat-poslednji", poslednji
      ? `Poslednji trening: ${formatDatum(poslednji.datum)}${poslednjiTrening ? ` · ${naslovTreninga(poslednjiTrening)}` : ""}`
      : "Još nema odrađenih treninga — prvi unos će se pojaviti ovde.");
    omot.replaceChildren(kartice, graf, info);
  } catch (e) {
    console.error("Statistika nije učitana:", e);
    omot.replaceChildren(el("p", "stat-greska", "Statistika trenutno nije dostupna. Pokušaj ponovo kada se podaci učitaju."));
  }
}
