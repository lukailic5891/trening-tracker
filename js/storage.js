// storage.js
// Jedino mesto u aplikaciji koje zna GDE se podaci čuvaju: sada u Firebase-u (Firestore).
// Struktura u bazi:  users / {tvoj id} / treninzi / {id treninga}
//                    users / {tvoj id} / termini  / {id termina}
//
// Važno: upis NE čekamo ("await") da stigne na server, jer bez interneta to obećanje
// nikad ne bi bilo ispunjeno. Podatak se odmah upiše u lokalni keš, a Firebase ga
// sam pošalje na server čim ima neta.

import { collection, doc, getDocs, setDoc, deleteDoc, writeBatch } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { db, auth } from "./firebase.js";

const TRENINZI = "treninzi";
const TERMINI = "termini";

function kolekcija(ime) {
  return collection(db, "users", auth.currentUser.uid, ime);
}

async function citajSve(ime) {
  const snimak = await getDocs(kolekcija(ime));
  return snimak.docs.map((d) => d.data());
}

function greska(e) {
  console.error("Firebase upis nije uspeo:", e);
}

// ----- treninzi (šabloni) -----

// Tagovi koji su preimenovani: stariji treninzi u bazi se prikazuju pod novim imenom
// (u bazi se promena upiše čim taj trening sledeći put sačuvaš).
const PREIMENOVANI_TAGOVI = { "deadstop": "deadstop zgib", "Čučanj": "čučanj" };

export async function ucitajTreninge() {
  const lista = await citajSve(TRENINZI);
  return lista.map((t) => (Array.isArray(t.tagovi)
    ? { ...t, tagovi: t.tagovi.map((tag) => PREIMENOVANI_TAGOVI[tag] ?? tag) }
    : t));
}

export async function sacuvajTrening(trening) {
  setDoc(doc(kolekcija(TRENINZI), trening.id), trening).catch(greska);
}

// Briše trening. Vraća true ako je obrisan, a false ako nije smeo (već je odrađen).
// Zakazani i propušteni termini tog treninga se brišu zajedno sa njim.
export async function obrisiTrening(id) {
  const termini = (await citajSve(TERMINI)).filter((s) => s.treningId === id);
  if (termini.some((s) => s.status === "odradjen")) return false;

  const paket = writeBatch(db);
  paket.delete(doc(kolekcija(TRENINZI), id));
  termini.forEach((s) => paket.delete(doc(kolekcija(TERMINI), s.id)));
  paket.commit().catch(greska);
  return true;
}

// ----- termini (zakazani datumi) -----

export async function ucitajTermine() {
  return citajSve(TERMINI);
}

export async function sacuvajTermin(termin) {
  setDoc(doc(kolekcija(TERMINI), termin.id), termin).catch(greska);
}

export async function obrisiTermin(id) {
  deleteDoc(doc(kolekcija(TERMINI), id)).catch(greska);
}