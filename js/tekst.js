// tekst.js
// Tekst treninga sa podebljanim, kosim i podvučenim delovima.
//
// Kako se čuva: kao mali HTML, ali SAMO sa oznakama <b> <i> <u> <br>, sa prefiksom "<!--r-->"
// (po prefiksu znamo da je to novi zapis). Stari treninzi su obični tekst bez prefiksa:
// oni se i dalje lepo prikazuju (novi redovi postaju <br>), samo bez formatiranja.
//
// Bezbednost: sve što dolazi iz editora ili iz memorije prolazi kroz ocisti(),
// koji propušta samo te četiri oznake, pa se u tekst ne može ubaciti ništa drugo.

import { el } from "./ui.js";

const OZNAKA = "<!--r-->";
const BLOKOVI = new Set(["DIV", "P", "LI", "H1", "H2", "H3", "H4", "H5", "H6", "BLOCKQUOTE", "PRE"]);

const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Ostavlja samo b/i/u/br. Blokovi (div, p...) koje editor pravi na Enter postaju novi redovi.
function serijalizuj(roditelj) {
  let s = "";
  for (const n of roditelj.childNodes) {
    if (n.nodeType === 3) {
      s += esc(n.nodeValue);
      continue;
    }
    if (n.nodeType !== 1) continue;

    const tag = n.tagName;
    if (tag === "SCRIPT" || tag === "STYLE") continue; // ni njihov sadržaj se ne prenosi
    if (tag === "BR") {
      s += "<br>";
      continue;
    }

    let unutra = serijalizuj(n);
    // Chrome/Samsung umeju da ubace <br> unutar praznog DIV-a kao vizuelni
    // placeholder. Nije stvarni novi red i ne sme da se duplira pri čuvanju.
    if (BLOKOVI.has(tag) && /^((<br>)*)$/.test(unutra)) unutra = "";
    const oznake = [];
    if (tag === "B" || tag === "STRONG") oznake.push("b");
    if (tag === "I" || tag === "EM") oznake.push("i");
    if (tag === "U") oznake.push("u");
    if (tag === "SPAN" && n.style) { // neki browseri formatiraju preko stila
      const st = n.style;
      if (/bold|^[6-9]00$/.test(st.fontWeight)) oznake.push("b");
      if (st.fontStyle === "italic") oznake.push("i");
      if (/underline/.test(st.textDecoration + st.textDecorationLine)) oznake.push("u");
    }
    if (unutra) oznake.forEach((o) => { unutra = `<${o}>${unutra}</${o}>`; });

    if (BLOKOVI.has(tag)) {
      if (s && !s.endsWith("<br>")) s += "<br>"; // blok počinje u novom redu
    }
    s += unutra;
  }
  return s;
}

export function ocisti(html) {
  const sablon = document.createElement("template"); // sadržaj šablona je "mrtav": ništa se ne izvršava
  sablon.innerHTML = html;
  return serijalizuj(sablon.content).replace(/^(<br>)+|(<br>)+$/g, "");
}

// Tekst treninga (stari obični ili novi sa formatiranjem) -> bezbedan HTML za prikaz
export function uHtml(tekst) {
  if (typeof tekst !== "string") return "";
  if (tekst.startsWith(OZNAKA)) return ocisti(tekst.slice(OZNAKA.length));
  return esc(tekst).replace(/\r?\n/g, "<br>");
}

// Element sa tekstom treninga: tekstEl("div", "papir", t.tekst)
export function tekstEl(tag, klasa, tekst) {
  const element = el(tag, klasa);
  element.innerHTML = uHtml(tekst);
  return element;
}

// ================= editor sa B / I / U =================

const IKONE = [
  ["bold", "B", "Podebljano (Ctrl+B)"],
  ["italic", "I", "Iskošeno (Ctrl+I)"],
  ["underline", "U", "Podvučeno (Ctrl+U)"],
];

// Vraća { koren, polje, uzmi(), jePrazan(), postavi(tekst) }
//   koren: ceo editor (alatke + polje), ubacuješ ga u stranicu
//   polje: element u koji se piše
export function napraviEditor({ tekst = "", ariaLabel = "", klasa = "papir-unos", siv = false } = {}) {
  const koren = el("div", "editor");
  const alatke = el("div", "editor-alatke");
  const polje = el("div", `${klasa} editor-polje`);
  polje.contentEditable = "true";
  polje.setAttribute("role", "textbox");
  polje.setAttribute("aria-multiline", "true");
  if (ariaLabel) polje.setAttribute("aria-label", ariaLabel);
  polje.innerHTML = uHtml(tekst);
  if (siv) polje.classList.add("nepromenjen"); // siv dok ga ne dirneš

  let editorFokusiran = false;

  const dugmad = IKONE.map(([komanda, slovo, naslov]) => {
    const d = el("button", `editor-dugme ed-${komanda}`, slovo);
    d.type = "button";
    d.title = naslov;
    d.setAttribute("aria-label", naslov);
    // Sačuvaj kursor/selekciju u editoru dok se klikne alatka.
    d.addEventListener("mousedown", (e) => e.preventDefault());
    d.addEventListener("click", () => {
      polje.focus();
      document.execCommand?.(komanda);
      osvezi();
      requestAnimationFrame(osvezi);
    });
    alatke.append(d);
    return [komanda, d];
  });

  function stanje(komanda) {
    try { return document.queryCommandState?.(komanda) ?? false; }
    catch { return false; }
  }

  function osvezi() {
    dugmad.forEach(([komanda, d]) => {
      d.classList.toggle("aktivan", editorFokusiran && stanje(komanda));
    });
  }

  const naSelekciji = () => {
    if (!polje.isConnected) { document.removeEventListener("selectionchange", naSelekciji); return; }
    const selekcija = window.getSelection();
    // Ne menjaj prikaz dok je kursor van ovog editora.
    if (selekcija?.anchorNode && polje.contains(selekcija.anchorNode)) osvezi();
  };
  document.addEventListener("selectionchange", naSelekciji);
  polje.addEventListener("focus", () => { editorFokusiran = true; osvezi(); });
  polje.addEventListener("blur", () => { editorFokusiran = false; osvezi(); });
  polje.addEventListener("keyup", osvezi);
  polje.addEventListener("mouseup", osvezi);
  polje.addEventListener("input", osvezi);

  // Prečice se obrađuju na keydown-u: stanje dugmeta se promeni istog trenutka,
  // a browserova komanda ostaje zadužena za formatiranje teksta koji se dalje unosi.
  polje.addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const mapa = { b: "bold", i: "italic", u: "underline" };
    const komanda = mapa[e.key.toLowerCase()];
    if (!komanda) return;
    e.preventDefault();
    document.execCommand?.(komanda);
    osvezi();
    requestAnimationFrame(osvezi);
  });

  // lepljenje uvek kao običan tekst (da ne uđe tuđe formatiranje)
  polje.addEventListener("paste", (e) => {
    e.preventDefault();
    const obican = e.clipboardData?.getData("text/plain") ?? "";
    document.execCommand?.("insertText", false, obican);
  });
  polje.addEventListener("input", () => polje.classList.remove("nepromenjen"));

  koren.append(alatke, polje);

  return {
    koren,
    polje,
    jePrazan: () => polje.textContent.trim() === "",
    uzmi: () => OZNAKA + ocisti(polje.innerHTML),
    postavi: (novi) => { polje.innerHTML = uHtml(novi); },
  };
}