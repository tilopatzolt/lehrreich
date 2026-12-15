// Kern-Logik des Wissenstrainers v2: Wiederholung, Stufen, Figur, Lernrunden.
// Reine Funktionen ohne Zugriff auf Bildschirm oder Speicher – so lassen sie sich einzeln prüfen.

export const MIN_GEWUSST_FUER_AUFSTIEG = 20;
export const MAX_STUFE = 7;

/* ---------- Datum ---------- */

// Tages-Schlüssel in Ortszeit, z. B. "2026-11-22"
export function tag(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function plusTage(t, n) {
  const [y, m, d] = t.split("-").map(Number);
  return tag(new Date(y, m - 1, d + n));
}

// Montag bis Sonntag der Woche, in der t liegt
export function woche(t) {
  const [y, m, d] = t.split("-").map(Number);
  const wt = (new Date(y, m - 1, d).getDay() + 6) % 7; // Montag = 0
  return Array.from({ length: 7 }, (_, i) => plusTage(t, i - wt));
}

/* ---------- Karten-Zustand ---------- */

// s: "entwurf" (noch sichten) · "aktiv" (behalten, wird gelernt) · "verworfen"
export function neuerStand(s = "entwurf") {
  return { s, faellig: null, iv: 0, ease: 2.5, wdh: 0, fehler: 0, zuletzt: null };
}

/* ---------- Lernbox ---------- */

// Wie in einer Karteikasten-Lernbox: gewusst → ein Fach weiter, nicht gewusst → zwei Fächer zurück.
// Fach 0 = neu oder gerade nicht gewusst (sofort wieder dran) · Fach 1–5 = wieder dran nach so vielen Tagen
// · Fach 6 = endgültig gewusst, kommt im Lernplan nicht mehr.
export const FACH_TAGE = [0, 1, 3, 7, 24, 365];
export const ENDGUELTIG = 6;
export const ZURUECK = 2;

// Fach einer Karte; ältere Stände (vor der Lernbox) nach ihrem bisherigen Abstand einsortieren
export function fachVon(st) {
  if (!st) return 0;
  if (st.fach != null) return st.fach;
  if (!st.wdh || st.zuletzt === "nochmal" || !st.iv) return 0;
  const iv = st.iv;
  return iv <= 2 ? 1 : iv <= 6 ? 2 : iv <= 23 ? 3 : iv <= 364 ? 4 : 5;
}

export const istAktiv = (st) => st?.s === "aktiv";
export const istGewusst = (st) => istAktiv(st) && st.zuletzt === "gewusst";
export const istNeu = (st) => istAktiv(st) && st.wdh === 0;
export const istFaellig = (st, heute) => istAktiv(st) && st.wdh > 0 && !!st.faellig && st.faellig <= heute;
export const istEndgueltig = (st) => istAktiv(st) && fachVon(st) === ENDGUELTIG;

// Zwei Bewertungen: "gewusst" schiebt die Karte ein Fach weiter, "nochmal" zwei Fächer zurück
// (höchstens einmal am Tag – wer sie kurz darauf wieder nicht weiß, fällt nicht noch tiefer).
// Nicht gewusste Karten sind sofort wieder dran.
// planen = false (freies Üben einer nicht fälligen Karte): nur „zuletzt“ merken, Box bleibt.
export function bewerten(st, urteil, heute, { planen = true } = {}) {
  const n = { ...st, zuletzt: urteil };
  if (!planen) return n;
  const f = fachVon(st);
  if (urteil === "gewusst") {
    n.fach = Math.min(ENDGUELTIG, f + 1);
  } else {
    n.fach = st.zurueck === heute ? f : Math.max(0, f - ZURUECK);
    n.zurueck = heute;
    n.fehler = (st.fehler || 0) + 1;
  }
  n.iv = urteil === "nochmal" ? 0 : n.fach === ENDGUELTIG ? null : FACH_TAGE[n.fach];
  n.faellig = n.iv == null ? null : plusTage(heute, n.iv);
  n.wdh = (st.wdh || 0) + 1;
  return n;
}

// Wie viele Karten in welchem Fach liegen (Index 0–6)
export function faecher(karten, staende) {
  const z = Array(ENDGUELTIG + 1).fill(0);
  for (const k of karten) {
    const st = staende[k.id];
    if (istAktiv(st)) z[fachVon(st)]++;
  }
  return z;
}

/* ---------- Zählen ---------- */

// zaehlen(karten, staende, heute) → { aktiv, gewusst, faellig, neu, entwurf }
export function zaehlen(karten, staende, heute) {
  const z = { aktiv: 0, gewusst: 0, faellig: 0, neu: 0, entwurf: 0 };
  for (const k of karten) {
    const st = staende[k.id];
    if (st?.s === "entwurf") z.entwurf++;
    if (!istAktiv(st)) continue;
    z.aktiv++;
    if (istGewusst(st)) z.gewusst++;
    if (istFaellig(st, heute)) z.faellig++;
    if (istNeu(st)) z.neu++;
  }
  return z;
}

// Stufe eines Bereichs auf der Landkarte:
// 1 nichts gelernt (auch ohne Karten) · 2 teils gelernt · 3 alles gelernt und gewusst (nur mit Karten)
export function bereichsStufe(z) {
  if (z.aktiv === 0 || z.gewusst === 0) return 1;
  return z.gewusst === z.aktiv ? 3 : 2;
}

// Paket fertig = alle behaltenen Karten gewusst → Buch im Regal
export const paketFertig = (z) => z.aktiv > 0 && z.gewusst === z.aktiv;

// Bereich zählt für den Aufstieg der Figur
export const bereichBeherrscht = (z) => bereichsStufe(z) === 3 && z.gewusst >= MIN_GEWUSST_FUER_AUFSTIEG;

// Figur: Stufe = 1 + Zahl der Bereiche, die je einmal beherrscht waren (höchstens 7).
// Einmal erreicht bleibt: bereits gezählte Bereiche werden nie wieder entfernt.
export function figurPruefen(figur, beherrschteJetzt) {
  const liste = [...new Set([...(figur.bereiche || []), ...beherrschteJetzt])];
  const stufe = Math.min(MAX_STUFE, 1 + liste.length);
  return { bereiche: liste, stufe: Math.max(figur.stufe || 1, stufe) };
}

/* ---------- Lernrunden ---------- */

// Nächster Stapel: Karten, die eben nicht gewusst wurden, kommen zuerst (in ihrer Reihenfolge),
// dann die übrigen aus der Liste. vorn = Karten-IDs, pool = alle Karten, die in diese Runde gehören dürfen.
export function nachholenVorn(liste, vorn, pool, staende) {
  const erlaubt = new Map(pool.map((k) => [k.id, k]));
  const zuerst = (vorn || []).filter((id) => erlaubt.has(id) && istAktiv(staende[id])).map((id) => erlaubt.get(id));
  const schon = new Set(zuerst.map((k) => k.id));
  return [...zuerst, ...liste.filter((k) => !schon.has(k.id))];
}

// Merkliste nach einer Bewertung: nicht gewusst → hinten anhängen (falls noch nicht drin), gewusst → streichen
export function nachholenMerken(liste, id, urteil) {
  const ohne = (liste || []).filter((x) => x !== id);
  return urteil === "nochmal" ? [...ohne, id] : ohne;
}

// Täglicher Plan: fällige Karten zuerst (die am längsten überfälligen vorn), dann neue bis zum Tageslimit.
export function planWarteschlange(karten, staende, heute, { neuProTag = 10, neuHeuteSchon = 0 } = {}) {
  const faellig = karten.filter((k) => istFaellig(staende[k.id], heute))
    .sort((a, b) => staende[a.id].faellig.localeCompare(staende[b.id].faellig));
  const frei = Math.max(0, neuProTag - neuHeuteSchon);
  const neu = karten.filter((k) => istNeu(staende[k.id])).slice(0, frei);
  return [...faellig, ...neu];
}

// Wiederholungstrainer: Karten, die zuletzt nicht gewusst wurden, die schwierigsten zuerst
export function schwierigeKarten(karten, staende) {
  return karten.filter((k) => istAktiv(staende[k.id]) && staende[k.id].zuletzt === "nochmal")
    .sort((a, b) => staende[b.id].fehler - staende[a.id].fehler);
}

// Freies Üben: alle behaltenen Karten, ungewusste zuerst, sonst zufällig
export function freieKarten(karten, staende, zufall = Math.random) {
  return karten.filter((k) => istAktiv(staende[k.id]))
    .map((k) => [istGewusst(staende[k.id]) ? 1 : 0, zufall(), k])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
    .map((x) => x[2]);
}

// Fällige Karten je Tag für die nächsten Tage (für die tägliche Erinnerung um 10 Uhr):
// alle bis dahin fälligen Wiederholungen plus die neuen Karten, die der Plan an dem Tag zulässt.
// Grobe Vorschau: Was heute gelernt wird, verschiebt die Zahlen beim nächsten Melden.
export function faelligVorschau(karten, staende, heute, { neuProTag = 10, neuHeuteSchon = 0 } = {}, tage = 14) {
  const faellig = karten.map((k) => staende[k.id]).filter((st) => istAktiv(st) && st.wdh > 0 && st.faellig).map((st) => st.faellig).sort();
  let neu = karten.filter((k) => istNeu(staende[k.id])).length;
  const ergebnis = {};
  for (let i = 0; i < tage; i++) {
    const t = plusTage(heute, i);
    const neuHeute = Math.min(neu, Math.max(0, neuProTag - (i === 0 ? neuHeuteSchon : 0)));
    ergebnis[t] = faellig.filter((f) => f <= t).length + neuHeute;
    neu -= neuHeute;
  }
  return ergebnis;
}

/* ---------- Abgleich zwischen Geräten ---------- */

// Ein Merkzettel löst einen anderen ab, wenn er später geändert wurde (t = Zeitpunkt in ms).
// Ohne Zeitpunkt (älterer Lernstand) zählt, wo öfter gelernt wurde, dann gesichtet vor ungesichtet.
const RANG = { entwurf: 0, verworfen: 1, aktiv: 1 };
export function spaeter(a, b) {
  if (!a) return !!b;
  if (!b) return false;
  const ta = a.t || 0, tb = b.t || 0;
  if (ta !== tb) return tb > ta;
  if ((a.wdh || 0) !== (b.wdh || 0)) return (b.wdh || 0) > (a.wdh || 0);
  return (RANG[b.s] || 0) > (RANG[a.s] || 0);
}

// „Im Lernplan“ je Paket: früher true, jetzt { aus, t }
export const pausiertWert = (v) => (v === true ? { aus: true, t: 0 } : v || null);

// Lernstand dieses Geräts mit dem in GitHub gespeicherten zusammenführen.
// Karten und eigene Änderungen: jeweils der spätere Stand. Tageslog: je Tag der größere Wert.
// Figur und Zuckertüte: das Erreichte bleibt. Merkliste „nicht gewusst“: vom zuletzt benutzten Gerät.
export function standZusammenfuehren(lokal, fern) {
  if (!fern) return lokal;
  const z = { ...lokal };
  z.karten = { ...(lokal.karten || {}) };
  for (const [id, st] of Object.entries(fern.karten || {})) if (spaeter(z.karten[id], st)) z.karten[id] = st;
  z.log = { ...(fern.log || {}) };
  for (const [t, l] of Object.entries(lokal.log || {})) {
    const f = z.log[t] || {};
    z.log[t] = { gelernt: Math.max(l.gelernt || 0, f.gelernt || 0), neu: Math.max(l.neu || 0, f.neu || 0) };
  }
  const fa = lokal.figur || {}, fb = fern.figur || {};
  z.figur = { stufe: Math.max(fa.stufe || 1, fb.stufe || 1), bereiche: [...new Set([...(fa.bereiche || []), ...(fb.bereiche || [])])] };
  z.zuckertuete = Math.max(lokal.zuckertuete || 0, fern.zuckertuete || 0);
  z.aenderungen = { ...(lokal.aenderungen || {}) };
  for (const [id, a] of Object.entries(fern.aenderungen || {})) {
    if (!z.aenderungen[id] || (a.t || 0) > (z.aenderungen[id].t || 0)) z.aenderungen[id] = a;
  }
  z.pausiert = {};
  for (const id of new Set([...Object.keys(lokal.pausiert || {}), ...Object.keys(fern.pausiert || {})])) {
    const a = pausiertWert(lokal.pausiert?.[id]), b = pausiertWert(fern.pausiert?.[id]);
    z.pausiert[id] = !a ? b : !b ? a : (b.t || 0) > (a.t || 0) ? b : a;
  }
  const fernNeuer = (fern.geaendert || 0) > (lokal.geaendert || 0);
  z.nachholen = (fernNeuer ? fern.nachholen : lokal.nachholen) || [];
  z.geaendert = Math.max(lokal.geaendert || 0, fern.geaendert || 0);
  return z;
}

// Vergleichbarer Text (Schlüssel sortiert), um zu sehen, ob sich etwas geändert hat
export function stabil(x) {
  if (Array.isArray(x)) return `[${x.map(stabil).join(",")}]`;
  if (x && typeof x === "object") return `{${Object.keys(x).sort().filter((k) => x[k] !== undefined).map((k) => `${JSON.stringify(k)}:${stabil(x[k])}`).join(",")}}`;
  return JSON.stringify(x ?? null);
}

/* ---------- Tag und Nacht nach dem Stand der Sonne ---------- */

// Sonnenaufgang und -untergang (Näherung der NOAA, auf wenige Minuten genau), Standard: Berlin.
// Die gleiche Rechnung steht verkürzt in index.html, damit beim Start nichts aufblitzt.
export const BERLIN = { breite: 52.52, laenge: 13.405 };
export function sonnenzeiten(jetzt = new Date(), { breite, laenge } = BERLIN) {
  const r = Math.PI / 180;
  const y = jetzt.getFullYear(), m = jetzt.getMonth(), d = jetzt.getDate();
  const n = (Date.UTC(y, m, d) - Date.UTC(y, 0, 1)) / 864e5;
  const g = (2 * Math.PI / 365) * (n + 0.5);
  const zeitgl = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dekl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const w = Math.acos(Math.cos(90.833 * r) / (Math.cos(breite * r) * Math.cos(dekl)) - Math.tan(breite * r) * Math.tan(dekl)) / r;
  const mitternacht = Date.UTC(y, m, d);
  return {
    auf: new Date(mitternacht + (720 - 4 * (laenge + w) - zeitgl) * 6e4),
    unter: new Date(mitternacht + (720 - 4 * (laenge - w) - zeitgl) * 6e4),
  };
}
export function istNacht(jetzt = new Date()) {
  const { auf, unter } = sonnenzeiten(jetzt);
  return jetzt < auf || jetzt >= unter;
}
