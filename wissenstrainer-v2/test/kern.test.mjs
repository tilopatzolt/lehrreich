// Prüft die Kern-Logik: node wissenstrainer-v2/test/kern.test.mjs
import assert from "node:assert/strict";
import {
  tag, plusTage, woche, neuerStand, bewerten, zaehlen, bereichsStufe, paketFertig, bereichBeherrscht,
  figurPruefen, planWarteschlange, schwierigeKarten, freieKarten, faelligVorschau,
  fachVon, faecher, istFaellig, istEndgueltig, nachholenVorn, nachholenMerken, ENDGUELTIG,
  standZusammenfuehren, stabil, spaeter, sonnenzeiten, istNacht,
} from "../kern.js";

const heute = "2026-11-22"; // ein Sonntag
const aktiv = () => neuerStand("aktiv");

// Datum
assert.equal(plusTage("2026-12-31", 1), "2027-01-01");
assert.deepEqual(woche(heute), ["2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20", "2026-11-21", "2026-11-22"]);
assert.equal(woche("2026-11-16")[0], "2026-11-16");
assert.match(tag(), /^\d{4}-\d{2}-\d{2}$/);

// Lernbox: gewusst → ein Fach weiter (1, 3, 7, 24 Tage, 1 Jahr, dann endgültig)
let st = bewerten(aktiv(), "gewusst", heute);
assert.equal(st.fach, 1); assert.equal(st.faellig, "2026-11-23"); assert.equal(st.zuletzt, "gewusst");
st = bewerten(st, "gewusst", "2026-11-23"); assert.equal(st.fach, 2); assert.equal(st.faellig, "2026-11-26");
st = bewerten(st, "gewusst", "2026-11-26"); assert.equal(st.fach, 3); assert.equal(st.faellig, "2026-12-03");
st = bewerten(st, "gewusst", "2026-12-03"); assert.equal(st.fach, 4); assert.equal(st.faellig, "2026-12-27");
// nicht gewusst → zwei Fächer zurück und sofort wieder dran
let falsch = bewerten(st, "nochmal", "2026-12-27");
assert.equal(falsch.fach, 2); assert.equal(falsch.faellig, "2026-12-27"); assert.equal(falsch.fehler, 1); assert.equal(falsch.zuletzt, "nochmal");
assert.ok(istFaellig(falsch, "2026-12-27"));
// am selben Tag nochmal falsch: nicht noch tiefer
falsch = bewerten(falsch, "nochmal", "2026-12-27"); assert.equal(falsch.fach, 2); assert.equal(falsch.fehler, 2);
// dann gewusst: ein Fach weiter
assert.equal(bewerten(falsch, "gewusst", "2026-12-27").fach, 3);
// am nächsten Tag falsch: wieder zwei zurück; tiefer als Fach 0 geht es nicht
assert.equal(bewerten(falsch, "nochmal", "2026-12-28").fach, 0);
assert.equal(bewerten(bewerten(aktiv(), "gewusst", heute), "nochmal", heute).fach, 0);
// bis ganz nach oben
st = bewerten(st, "gewusst", "2026-12-27"); assert.equal(st.fach, 5); assert.equal(st.faellig, "2027-12-27");
st = bewerten(st, "gewusst", "2027-12-27"); assert.equal(st.fach, ENDGUELTIG); assert.equal(st.faellig, null);
assert.ok(istEndgueltig(st)); assert.ok(!istFaellig(st, "2099-01-01"));
assert.equal(bewerten(st, "gewusst", "2028-01-01").fach, ENDGUELTIG);
// alter Lernstand (ohne Fach) wird nach seinem Abstand einsortiert
assert.equal(fachVon({ ...aktiv(), fach: undefined, wdh: 0 }), 0);
assert.equal(fachVon({ s: "aktiv", wdh: 3, iv: 1, zuletzt: "gewusst" }), 1);
assert.equal(fachVon({ s: "aktiv", wdh: 3, iv: 10, zuletzt: "gewusst" }), 3);
assert.equal(fachVon({ s: "aktiv", wdh: 3, iv: 0, zuletzt: "nochmal" }), 0);
assert.equal(bewerten({ s: "aktiv", wdh: 3, iv: 10, zuletzt: "gewusst", faellig: heute }, "gewusst", heute).fach, 4);
assert.deepEqual(faecher([{ id: "a" }, { id: "b" }, { id: "c" }], { a: st, b: aktiv(), c: neuerStand("entwurf") }), [1, 0, 0, 0, 0, 0, 1]);

// Nicht gewusste Karten kommen im nächsten Stapel zuerst, in ihrer Reihenfolge
let merk = [];
merk = nachholenMerken(merk, "c", "nochmal");
merk = nachholenMerken(merk, "a", "nochmal");
merk = nachholenMerken(merk, "b", "gewusst");
assert.deepEqual(merk, ["c", "a"]);
const pool = ["a", "b", "c", "d", "e"].map((id) => ({ id }));
const alleAktiv = Object.fromEntries(pool.map((k) => [k.id, aktiv()]));
assert.deepEqual(nachholenVorn([{ id: "d" }, { id: "a" }, { id: "e" }], merk, pool, alleAktiv).map((k) => k.id), ["c", "a", "d", "e"]);
assert.deepEqual(nachholenVorn([{ id: "d" }], ["x", "c"], pool, alleAktiv).map((k) => k.id), ["c", "d"], "nur Karten aus dieser Runde");
assert.deepEqual(nachholenMerken(merk, "c", "gewusst"), ["a"]);
// freies Üben ändert den Plan nicht, merkt aber das Ergebnis
const frei = bewerten({ ...aktiv(), wdh: 3, iv: 10, faellig: "2026-12-10", zuletzt: "nochmal" }, "gewusst", heute, { planen: false });
assert.equal(frei.faellig, "2026-12-10"); assert.equal(frei.iv, 10); assert.equal(frei.zuletzt, "gewusst");

// Stufen
const karten = Array.from({ length: 4 }, (_, i) => ({ id: `k${i}` }));
const gew = { ...aktiv(), wdh: 1, zuletzt: "gewusst", faellig: "2026-12-01" };
assert.equal(bereichsStufe(zaehlen([], {}, heute)), 1, "ohne Karten: Stufe 1");
assert.equal(bereichsStufe(zaehlen(karten, { k0: aktiv(), k1: aktiv(), k2: aktiv(), k3: aktiv() }, heute)), 1);
assert.equal(bereichsStufe(zaehlen(karten, { k0: gew, k1: aktiv(), k2: aktiv(), k3: aktiv() }, heute)), 2);
const alle = { k0: gew, k1: gew, k2: gew, k3: gew };
assert.equal(bereichsStufe(zaehlen(karten, alle, heute)), 3);
// Entwürfe und verworfene Karten zählen nicht mit
assert.equal(bereichsStufe(zaehlen(karten, { ...alle, k3: neuerStand("entwurf") }, heute)), 3);
assert.ok(paketFertig(zaehlen(karten, alle, heute)));
assert.ok(!paketFertig(zaehlen(karten, { ...alle, k3: aktiv() }, heute)));

// Aufstieg nur mit mindestens 20 gewussten Karten
const viele = Array.from({ length: 20 }, (_, i) => ({ id: `v${i}` }));
const st20 = Object.fromEntries(viele.map((k) => [k.id, gew]));
assert.ok(bereichBeherrscht(zaehlen(viele, st20, heute)));
assert.ok(!bereichBeherrscht(zaehlen(viele.slice(1), st20, heute)), "19 reichen nicht");
assert.ok(!bereichBeherrscht(zaehlen([...viele, { id: "x" }], { ...st20, x: aktiv() }, heute)), "nicht alles gewusst");

// Figur: jeder weitere Bereich eine Stufe, einmal erreicht bleibt, höchstens 7
let f = figurPruefen({ stufe: 1, bereiche: [] }, ["recht"]);
assert.equal(f.stufe, 2);
f = figurPruefen(f, []); // Recht nicht mehr vollständig (neue Karten): bleibt
assert.equal(f.stufe, 2);
f = figurPruefen(f, ["recht"]); // derselbe Bereich zählt nicht doppelt
assert.equal(f.stufe, 2);
f = figurPruefen(f, ["a", "b", "c", "d", "e", "f", "g"]);
assert.equal(f.stufe, 7);

// Lernrunde: fällige zuerst, dann neue bis zum Tageslimit
const ks = Array.from({ length: 6 }, (_, i) => ({ id: `p${i}` }));
const sts = {
  p0: { ...aktiv(), wdh: 2, faellig: "2026-11-20", zuletzt: "nochmal", fehler: 2 },
  p1: { ...aktiv(), wdh: 2, faellig: "2026-11-22", zuletzt: "gewusst" },
  p2: { ...aktiv(), wdh: 2, faellig: "2026-11-30", zuletzt: "gewusst" },
  p3: aktiv(), p4: aktiv(), p5: neuerStand("entwurf"),
};
assert.deepEqual(planWarteschlange(ks, sts, heute, { neuProTag: 1 }).map((k) => k.id), ["p0", "p1", "p3"]);
assert.deepEqual(planWarteschlange(ks, sts, heute, { neuProTag: 5, neuHeuteSchon: 5 }).map((k) => k.id), ["p0", "p1"]);
assert.deepEqual(schwierigeKarten(ks, sts).map((k) => k.id), ["p0"]);
assert.deepEqual(freieKarten(ks, sts, () => 0.5).map((k) => k.id).slice(-2), ["p1", "p2"], "gewusste zuletzt");

// Vorschau für die Erinnerung: p0, p1 heute fällig, p2 am 30.11.; 2 neue Karten, 1 pro Tag
const vs = faelligVorschau(ks, sts, heute, { neuProTag: 1 }, 10);
assert.equal(vs["2026-11-22"], 3, "2 fällige + 1 neue");
assert.equal(vs["2026-11-23"], 3, "2 fällige + die zweite neue");
assert.equal(vs["2026-11-24"], 2, "keine neuen mehr");
assert.equal(vs["2026-11-30"], 3, "p2 kommt dazu");
assert.equal(faelligVorschau(ks, sts, heute, { neuProTag: 1, neuHeuteSchon: 1 }, 2)["2026-11-22"], 2, "heute schon neue gelernt");

console.log("Kern-Logik: alle Prüfungen bestanden");

// Abgleich zwischen Geräten: je Karte der spätere Stand
{
  const handy = {
    karten: { a: { s: "aktiv", wdh: 3, fach: 3, t: 200 }, b: { s: "aktiv", wdh: 1, fach: 1, t: 100 }, c: { s: "entwurf", wdh: 0 } },
    log: { "2026-12-14": { gelernt: 7, neu: 2 } }, figur: { stufe: 2, bereiche: ["recht"] }, zuckertuete: 5,
    aenderungen: { a: { frage: "alt", t: 10 } }, pausiert: { p1: true }, nachholen: ["a"], geaendert: 200,
  };
  const rechner = {
    karten: { a: { s: "aktiv", wdh: 2, fach: 2, t: 150 }, b: { s: "aktiv", wdh: 2, fach: 0, t: 300 }, c: { s: "aktiv", wdh: 0, t: 0 }, d: { s: "aktiv", wdh: 1, t: 50 } },
    log: { "2026-12-14": { gelernt: 14, neu: 1 }, "2026-12-15": { gelernt: 7, neu: 0 } }, figur: { stufe: 3, bereiche: ["schule"] }, zuckertuete: 3,
    aenderungen: { a: { frage: "neu", t: 20 } }, pausiert: { p1: { aus: false, t: 99 } }, nachholen: ["b"], geaendert: 300,
  };
  const z = standZusammenfuehren(handy, rechner);
  assert.equal(z.karten.a.fach, 3, "Handy neuer");
  assert.equal(z.karten.b.fach, 0, "Rechner neuer");
  assert.equal(z.karten.c.s, "aktiv", "ohne Zeitpunkt: gesichtet vor ungesichtet");
  assert.ok(z.karten.d, "Karte nur auf dem Rechner kommt dazu");
  assert.deepEqual(z.log["2026-12-14"], { gelernt: 14, neu: 2 });
  assert.equal(z.log["2026-12-15"].gelernt, 7);
  assert.equal(z.figur.stufe, 3); assert.deepEqual(z.figur.bereiche.sort(), ["recht", "schule"]);
  assert.equal(z.zuckertuete, 5);
  assert.equal(z.aenderungen.a.frage, "neu");
  assert.equal(z.pausiert.p1.aus, false, "später wieder in den Plan genommen");
  assert.deepEqual(z.nachholen, ["b"], "Merkliste vom zuletzt benutzten Gerät");
  // in beide Richtungen dasselbe Ergebnis bei den Karten, und zweimal zusammenführen ändert nichts mehr
  assert.equal(stabil(standZusammenfuehren(rechner, handy).karten), stabil(z.karten));
  assert.equal(stabil(standZusammenfuehren(z, rechner)), stabil(z));
  assert.equal(standZusammenfuehren(handy, null), handy, "noch nichts gespeichert");
  // ohne Zeitpunkt: öfter gelernt gewinnt
  assert.ok(spaeter({ s: "aktiv", wdh: 1 }, { s: "aktiv", wdh: 4 }));
  assert.ok(!spaeter({ s: "aktiv", wdh: 4 }, { s: "aktiv", wdh: 1 }));
  assert.equal(stabil({ b: 1, a: [1, { d: 2, c: 3 }] }), stabil({ a: [1, { c: 3, d: 2 }], b: 1 }));
}

console.log("Abgleich: alle Prüfungen bestanden");

// Tag und Nacht nach der Sonne in Berlin (bekannte Zeiten, auf wenige Minuten genau)
{
  const nah = (d, stunde, minute) => Math.abs(d.getUTCHours() * 60 + d.getUTCMinutes() - (stunde * 60 + minute)) <= 4;
  const winter = sonnenzeiten(new Date(Date.UTC(2026, 11, 15, 11)));
  assert.ok(nah(winter.auf, 7, 11) && nah(winter.unter, 14, 53), "15.12.: 8:11 und 15:53 Uhr (MEZ)");
  const sommer = sonnenzeiten(new Date(Date.UTC(2026, 5, 21, 10)));
  assert.ok(nah(sommer.auf, 2, 43) && nah(sommer.unter, 19, 33), "21.6.: 4:43 und 21:33 Uhr (MESZ)");
  assert.ok(!istNacht(new Date(Date.UTC(2026, 11, 15, 12))), "mittags Tag");
  assert.ok(istNacht(new Date(Date.UTC(2026, 11, 15, 16))), "17 Uhr im Dezember: Nacht");
  assert.ok(!istNacht(new Date(Date.UTC(2026, 5, 21, 18))), "20 Uhr im Juni: noch Tag");
  console.log("Sonne: alle Prüfungen bestanden");
}
