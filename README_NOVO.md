# Trening tracker – unapređenja interfejsa

Ova verzija zadržava postojeću PWA arhitekturu i funkcionalnosti aplikacije.

## Šta je unapređeno

- Dodati su prilagođeni dijalozi za potvrdu i obaveštenja umesto browser `confirm()` / `alert()` prozora.
- Potvrde za brisanje, odbacivanje izmena i izmene statusa sada koriste isti vizuelni stil.
- Dodata su nenametljiva toast obaveštenja nakon čuvanja/brisanja treninga i promena u kalendaru.
- Doteran je ekran učitavanja, fokus tastature, hover/active stanja i animacije prelaza.
- Dodata je podrška za `prefers-reduced-motion` i bolji raspored obaveštenja na telefonu.
- Ažurirana je verzija keša Service Workera kako bi uređaji preuzeli nove fajlove.

## Fajlovi izmenjeni u ovoj iteraciji

- `index.html`
- `css/style.css`
- `js/ui.js`
- `js/treninzi.js`
- `js/dan.js`
- `sw.js`
- `README_NOVO.md`

## Napomena

Aplikacija ostaje PWA. Browser/system prozori za Google prijavu i dozvole koje kontroliše operativni sistem ostaju pod kontrolom browsera; aplikacija ih ne može zameniti sopstvenim dizajnom. Potvrde i obaveštenja koje kontroliše sama aplikacija sada su prilagođene.
