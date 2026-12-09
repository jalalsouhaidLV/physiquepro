/* =====================================================================
   PhysiquePro · test des grandes listes (audit du 09/12/2026, point 1)
   ---------------------------------------------------------------------
   Supabase ne renvoie jamais plus de 1000 lignes par demande (réglage
   « Max rows ») et ne prévient pas. Ce test vérifie que le site lit quand
   même ses listes EN ENTIER, et qu'il ne décide jamais rien (créer des
   copies OneDrive, supprimer des fichiers) à partir d'une liste coupée,
   ancienne ou en erreur. Toutes les données sont fictives.

     A. le code : chaque liste passe par lireTable / lireFonction (ou porte
        une limite voulue), et les colonnes citées existent dans les
        scripts SQL de sources/supabase/ ;
     B. toutLire() seule, contre un faux serveur qui coupe à 1000 lignes,
        y compris quand la liste change pendant sa lecture (tirages au sort) ;
        puis le ménage des copies OneDrive, cas par cas (ce qu'il garde, ce
        qu'il met à la corbeille) ;
     C. le site entier dans un vrai navigateur (faux Supabase, faux OneDrive) :
        1200 travaux rendus et notes, 1200 copies OneDrive, 2500 messages,
        1300 fichiers, 1100 élèves ; copies créées au même instant depuis un
        autre appareil, réponse perdue, partage refusé, page restée ouverte
        pendant qu'un document est remplacé ailleurs.

   Lancer depuis la racine du dépôt : node sources/tests/test-grandes-listes.js   (environ 2 minutes)
   (--sans-navigateur : parties A et B seulement, quelques secondes ; --detail : ce que le test a trouvé et tiré au sort ;
    --seulement=mot : dans la partie C, seulement les essais dont le nom contient ce mot)
   ===================================================================== */
"use strict";
const path = require("path"), fs = require("fs");
const RACINE = path.resolve(__dirname, "..", "..");
const BUILD = path.join(RACINE, "sources", "build"), SQL = path.join(RACINE, "sources", "supabase");
let ok = 0; const erreurs = [];
const verifier = (cond, quoi, detail) => { if (cond) ok++; else erreurs.push(quoi + (detail !== undefined && detail !== "" ? " (" + detail + ")" : "")); return !!cond; };
const pareil = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const DETAIL = process.argv.includes("--detail"), detail = t => { if (DETAIL) console.log("   · " + t); };

/* =====================================================================
   A. Le code
   ===================================================================== */
/* texte d'un appel à partir de sa parenthèse ouvrante : renvoie l'indice de la parenthèse fermante (chaînes et gabarits sautés) */
function finParenthese(s, i) {
  let prof = 0, ch = null;
  for (; i < s.length; i++) {
    const c = s[i];
    if (ch) { if (c === "\\") i++; else if (c === ch) ch = null; continue; }
    if (c === '"' || c === "'" || c === "`") { ch = c; continue; }
    if (c === "(") prof++;
    else if (c === ")") { prof--; if (!prof) return i; }
  }
  return -1;
}
/* arguments d'un appel, coupés aux virgules de premier niveau */
function arguments_(txt) {
  const out = []; let prof = 0, ch = null, deb = 0;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (ch) { if (c === "\\") i++; else if (c === ch) ch = null; continue; }
    if (c === '"' || c === "'" || c === "`") { ch = c; continue; }
    if ("([{".includes(c)) prof++; else if (")]}".includes(c)) prof--;
    else if (c === "," && !prof) { out.push(txt.slice(deb, i).trim()); deb = i + 1; }
  }
  if (txt.slice(deb).trim()) out.push(txt.slice(deb).trim());
  return out;
}
const chaine = a => { const m = /^"([^"]*)"$/.exec(a || ""); return m ? m[1] : null; };

/* inventaire des tables (colonnes, clé) et des fonctions (type renvoyé) d'après les scripts SQL, dans l'ordre des numéros */
function inventaireSQL() {
  const tables = {}, fonctions = {};
  const fichiers = fs.readdirSync(SQL).filter(f => /^\d+.*\.sql$/.test(f) && !/test/.test(f)).sort((a, b) => parseInt(a, 10) - parseInt(b, 10) || a.localeCompare(b));
  for (const f of fichiers) {
    const s = fs.readFileSync(path.join(SQL, f), "utf8").replace(/--[^\n]*/g, "");
    let m; const reT = /create table (?:if not exists )?public\.(\w+)\s*\(/gi;
    while ((m = reT.exec(s))) {
      const fin = finParenthese(s, reT.lastIndex - 1); if (fin < 0) continue;
      const t = tables[m[1]] = tables[m[1]] || { cols: new Set(), cle: null };
      for (const ligne of arguments_(s.slice(reT.lastIndex, fin))) {
        const pk = /^primary key\s*\(([^)]*)\)/i.exec(ligne);
        if (pk) { t.cle = pk[1].split(",").map(x => x.trim()); continue; }
        if (/^(unique|constraint|check|foreign key|exclude)\b/i.test(ligne)) continue;
        const col = /^"?(\w+)"?\s/.exec(ligne + " "); if (!col) continue;
        t.cols.add(col[1]); if (/\bprimary key\b/i.test(ligne)) t.cle = [col[1]];
      }
    }
    const reA = /alter table (?:if exists )?(?:only )?public\.(\w+)([^;]*);/gi;
    while ((m = reA.exec(s))) { const t = tables[m[1]]; if (!t) continue; let c; const reC = /add column (?:if not exists )?"?(\w+)"?/gi; while ((c = reC.exec(m[2]))) t.cols.add(c[1]); }
    const reF = /create (?:or replace )?function public\.(\w+)\s*\(/gi;
    while ((m = reF.exec(s))) {
      const fin = finParenthese(s, reF.lastIndex - 1); if (fin < 0) continue;
      const r = /^\s*returns\s+(table\s*\(|setof\s+[\w.]+|[\w.]+)/i.exec(s.slice(fin + 1)); if (!r) continue;
      const f2 = fonctions[m[1]] = { liste: /^(table|setof)/i.test(r[1]), cols: null };
      if (/^table/i.test(r[1])) { const o = s.indexOf("(", fin + 1), fe = finParenthese(s, o); f2.cols = arguments_(s.slice(o + 1, fe)).map(x => x.split(/\s+/)[0]); }
    }
  }
  return { tables, fonctions };
}

function partieCode() {
  const inv = inventaireSQL();
  const modules = fs.readdirSync(BUILD).filter(f => /\.js$/.test(f)).sort();
  const sources = modules.map(f => ({ f, s: fs.readFileSync(path.join(BUILD, f), "utf8") }));
  const coeur = sources.find(x => x.f === "01-core.js").s;
  /* 1. la table des clés */
  const mC = /const CLES = \{([\s\S]*?)\};/.exec(coeur);
  verifier(!!mC, "code : la table CLES est introuvable dans 01-core.js");
  const CLES = {}; if (mC) { let m; const re = /(\w+):\s*\[([^\]]*)\]/g; while ((m = re.exec(mC[1]))) CLES[m[1]] = m[2].split(",").map(x => x.trim().replace(/"/g, "")).filter(Boolean); }
  verifier(Object.keys(CLES).length >= 27, "code : CLES devrait couvrir au moins 27 tables", Object.keys(CLES).length);
  for (const t of Object.keys(CLES)) {
    const T = inv.tables[t];
    if (!verifier(!!T, "code : la table « " + t + " » de CLES n'existe pas dans les scripts SQL")) continue;
    verifier(!!T.cle && pareil(T.cle, CLES[t]), "code : la clé de « " + t + " » dans CLES n'est pas la clé primaire des scripts SQL", "CLES : " + CLES[t].join(",") + " ; SQL : " + (T.cle || []).join(","));
  }
  /* 2. chaque lecture complète : table connue, colonnes existantes, tri sur des colonnes lues */
  let nbTable = 0, nbFonction = 0;
  for (const { f, s } of sources) {
    let m; const re = /\blire(Table|Fonction)\(/g;
    while ((m = re.exec(s))) {
      if (/function\s+$/.test(s.slice(Math.max(0, m.index - 12), m.index))) continue;        /* la définition elle-même */
      const fin = finParenthese(s, re.lastIndex - 1), args = arguments_(s.slice(re.lastIndex, fin)), ou = f + " : " + s.slice(m.index, Math.min(fin + 1, m.index + 90));
      const tris = []; { let o; const reO = /\.order\("(\w+)"/g; while ((o = reO.exec(args.slice(m[1] === "Table" ? 2 : 2).join(",")))) tris.push(o[1]); }
      if (m[1] === "Table") {
        const t = chaine(args[0]);
        if (t === null) { verifier(/^t$/.test(args[0]) && f === "10-admin.js", "code : lireTable sans nom de table écrit en clair", ou); continue; }   /* sauvegarde : toutes les tables de TABLES_SAUVEGARDE */
        nbTable++;
        if (!verifier(!!CLES[t] && !!inv.tables[t], "code : lireTable sur une table absente de CLES", ou)) continue;
        const cols = args[1] === undefined || chaine(args[1]) === "*" ? null : chaine(args[1]);
        if (args[1] !== undefined && chaine(args[1]) === null) { verifier(false, "code : colonnes de lireTable non écrites en clair", ou); continue; }
        const lues = cols ? cols.split(",").map(x => x.trim()) : null;
        if (lues) for (const c of lues) verifier(inv.tables[t].cols.has(c), "code : colonne « " + c + " » inconnue dans la table « " + t + " »", ou);
        for (const c of tris) {
          verifier(inv.tables[t].cols.has(c), "code : tri sur une colonne inconnue « " + c + " » de « " + t + " »", ou);
          if (lues) verifier(lues.includes(c), "code : le tri porte sur « " + c + " », qui ne fait pas partie des colonnes lues", ou);
        }
        /* filtres .eq("colonne", …) et .in("colonne", …) : colonnes existantes */
        { let o; const reE = /\.(?:eq|in|is|gt|lt|gte|lte)\("(\w+)"/g; while ((o = reE.exec(args.slice(2).join(",")))) verifier(inv.tables[t].cols.has(o[1]), "code : filtre sur une colonne inconnue « " + o[1] + " » de « " + t + " »", ou); }
      } else {
        nbFonction++;
        const nom = chaine(args[0]), F = nom && inv.fonctions[nom];
        if (!verifier(!!F && F.liste && !!F.cols, "code : lireFonction sur une fonction qui ne renvoie pas une liste d'après les scripts SQL", ou)) continue;
        const cle = (/^\[(.*)\]$/.exec(args[1] || "") || [, ""])[1].split(",").map(x => x.trim().replace(/"/g, "")).filter(Boolean);
        verifier(cle.length > 0, "code : lireFonction sans clé", ou);
        for (const c of [...cle, ...tris]) verifier(F.cols.includes(c), "code : la fonction « " + nom + " » ne renvoie pas la colonne « " + c + " »", ou);
      }
    }
  }
  detail(Object.keys(inv.tables).length + " tables et " + Object.keys(inv.fonctions).length + " fonctions lues dans les scripts SQL ; fonctions qui renvoient une liste : " + Object.keys(inv.fonctions).filter(k => inv.fonctions[k].liste).join(", "));
  detail(nbTable + " lectures par lireTable, " + nbFonction + " par lireFonction, clés : " + Object.keys(CLES).map(t => t + "(" + CLES[t].join("+") + ")").join(" "));
  verifier(nbTable >= 25, "code : au moins 25 lectures par lireTable attendues", nbTable);
  verifier(nbFonction >= 3, "code : au moins 3 lectures par lireFonction attendues", nbFonction);
  /* les tables sauvegardées ont toutes une clé */
  const mS = /const TABLES_SAUVEGARDE = \[([^\]]*)\]/.exec(sources.find(x => x.f === "10-admin.js").s);
  const sauv = mS ? mS[1].split(",").map(x => x.trim().replace(/"/g, "")) : [];
  verifier(sauv.length === 25, "code : 25 tables dans la sauvegarde", sauv.length);
  for (const t of sauv) verifier(!!CLES[t], "code : la table sauvegardée « " + t + " » n'a pas de clé dans CLES");
  /* 3. aucune liste lue directement sans limite : sb.from(…).select(…) doit finir par .limit(), .single() ou .maybeSingle() */
  let directes = 0;
  for (const { f, s } of sources) {
    let m; const re = /\bsb\.from\(/g;
    while ((m = re.exec(s))) {
      let i = re.lastIndex - 1, chaineAppels = "";
      for (;;) { const fin = finParenthese(s, i); if (fin < 0) break; chaineAppels = s.slice(m.index, fin + 1); const suite = /^\s*\.\s*\w+\s*\(/.exec(s.slice(fin + 1)); if (!suite) break; i = fin + suite[0].length; }
      if (!/\.select\(/.test(chaineAppels) || /\.(insert|update|upsert|delete)\(/.test(chaineAppels)) continue;
      directes++;
      if (f === "01-core.js" && /count: "exact"/.test(chaineAppels)) continue;                 /* lireTable lui-même */
      verifier(/\.(limit|single|maybeSingle)\(/.test(chaineAppels), "code : liste lue sans lireTable ni limite", f + " : " + chaineAppels.slice(0, 110));
    }
  }
  detail(directes + " lectures directes sb.from(…).select(…) examinées (toutes avec limite, single ou maybeSingle)");
  verifier(directes >= 15, "code : la recherche des lectures directes ne trouve plus rien", directes);
  /* 4. une fonction de la base qui renvoie une liste est toujours lue par lireFonction */
  for (const { f, s } of sources) {
    let m; const re = /\bsb\.rpc\("(\w+)"/g;
    while ((m = re.exec(s))) { const F = inv.fonctions[m[1]]; verifier(!F || !F.liste, "code : la fonction « " + m[1] + " » renvoie une liste, elle doit être lue par lireFonction", f); }
  }
  return CLES;
}

/* =====================================================================
   B. toutLire() seule
   ===================================================================== */
function extraire(sb) {
  const src = fs.readFileSync(path.join(BUILD, "01-core.js"), "utf8");
  const a = src.indexOf("const PAQUET"), b = src.indexOf("/* ---------- chargement des données ---------- */");
  if (a < 0 || b < a) throw new Error("toutLire introuvable dans 01-core.js");
  return new Function("sb", src.slice(a, b) + "\nreturn { toutLire, lireTable, lireFonction, CLES, PAQUET };")(sb);
}
/* hasard reproductible */
function hasard(graine) { let a = graine >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
/* faux serveur : une liste triée par (tri, id), coupée à « cap » lignes par demande, total renvoyé si « compte » */
function fauxServeur(lignes, o = {}) {
  const V = { lignes, demandes: [], cap: o.cap || 1000, compte: o.compte !== false, strict: !!o.strict, avant: o.avant || null, panne: o.panne || null };
  const cmp = (x, y) => x.tri - y.tri || x.id - y.id;
  V.liste = () => V.lignes.slice().sort(cmp);
  V.fab = () => ({ range: (debut, fin) => new Promise(res => setImmediate(() => {
    if (V.avant) V.avant(V, debut);
    V.demandes.push([debut, fin]);
    if (V.panne && V.panne(V.demandes.length, debut)) return res({ data: null, error: { message: "TypeError: Failed to fetch" }, count: null });
    const L = V.liste(), total = L.length;
    if (V.compte && (debut > total || (V.strict && total > 0 && debut >= total))) return res({ data: null, error: { code: "PGRST103", message: "Requested range not satisfiable" }, count: null });
    res({ data: L.slice(debut, Math.min(fin + 1, debut + V.cap)).map(x => ({ ...x })), error: null, count: V.compte ? total : null });
  })) });
  return V;
}
const suite = n => Array.from({ length: n }, (_, i) => ({ id: i + 1, tri: (i * 7919) % 97, v: "ligne " + (i + 1) }));

async function partieAlgorithme() {
  const { toutLire, PAQUET } = extraire(null);
  verifier(PAQUET === 1000, "toutLire : les paquets devraient être de 1000 lignes", PAQUET);
  /* 1. listes stables : tout est lu, dans l'ordre, avec le moins de demandes possible */
  for (const n of [0, 1, 2, 999, 1000, 1001, 1998, 1999, 2000, 2001, 2500, 5000]) for (const cap of [1000, 400, 37]) for (const compte of [true, false]) for (const strict of [false, true]) {
    const V = fauxServeur(suite(n), { cap, compte, strict }), r = await toutLire(V.fab, ["id"]);
    const attendu = V.liste().map(x => x.id), c = Math.min(cap, 1000), mini = n <= c ? 1 : 1 + Math.ceil((n - c) / (c - 1));
    const lu = r.data ? r.data.map(x => x.id) : null, cas = n + " lignes, coupe à " + cap + (compte ? "" : ", sans total") + (strict ? ", 416 strict" : "");
    verifier(!r.error && !!lu && pareil(lu, attendu), "toutLire : liste incomplète ou dans le désordre", cas + " : " + (r.error ? r.error.message : lu.length + " lues"));
    verifier(compte ? V.demandes.length === mini : V.demandes.length <= mini + 1, "toutLire : trop de demandes", cas + " : " + V.demandes.length + " au lieu de " + mini);
    verifier(V.demandes.every(([a, b]) => b - a + 1 <= 1000), "toutLire : un paquet demandé dépasse 1000 lignes", cas);
  }
  /* 2. avec un maximum (messages les plus récents) */
  for (const n of [0, 10, 150, 151, 999, 1000, 1001, 1350, 2500]) for (const max of [150, 450, 1000, 1050, 1350, 3000]) for (const cap of [1000, 400]) {
    const V = fauxServeur(suite(n), { cap }), r = await toutLire(V.fab, ["id"], max), attendu = V.liste().slice(0, max).map(x => x.id);
    verifier(!r.error && pareil(r.data.map(x => x.id), attendu), "toutLire avec maximum : mauvaise liste", n + " lignes, maximum " + max + ", coupe à " + cap);
    if (cap === 1000) verifier(V.demandes.length === (Math.min(n, max) <= 1000 ? 1 : 1 + Math.ceil((Math.min(n, max) - 1000) / 999)), "toutLire avec maximum : nombre de demandes", n + " lignes, maximum " + max + " : " + V.demandes.length);
  }
  /* 3. erreurs : jamais de liste partielle */
  { const V = fauxServeur(suite(2500), { panne: n => n === 1 }), r = await toutLire(V.fab, ["id"]);
    verifier(r.data === null && /Failed to fetch/.test(r.error.message) && V.demandes.length === 1, "toutLire : une erreur au 1er paquet doit être renvoyée telle quelle");
    const V2 = fauxServeur(suite(2500), { panne: n => n === 3 }), r2 = await toutLire(V2.fab, ["id"]);
    verifier(r2.data === null && /Failed to fetch/.test(r2.error.message), "toutLire : une erreur au 3e paquet ne doit pas donner une liste partielle"); }
  /* 4. le cas piège : une ligne déjà lue est effacée ET la dernière ligne du paquet change de place en sautant la suivante.
        La dernière ligne garde le même rang : seul son contenu a changé. Sans relecture, la ligne 1001 serait sautée. */
  { let fait = false; const V = fauxServeur(Array.from({ length: 1200 }, (_, i) => ({ id: i + 1, tri: i + 1, v: "x" })), { avant: (W, debut) => { if (debut && !fait) { fait = true; W.lignes = W.lignes.filter(x => x.id !== 6); W.lignes.find(x => x.id === 1000).tri = 1001.5; } } });
    const r = await toutLire(V.fab, ["id"]), ids = r.data ? new Set(r.data.map(x => x.id)) : new Set();
    verifier(!r.error && ids.has(1001) && !ids.has(6) && r.data.length === 1199 && pareil(r.data.map(x => x.id), V.liste().map(x => x.id)), "toutLire : ligne sautée quand la dernière ligne d'un paquet change de place", r.error ? r.error.message : r.data.length + " lignes, 1001 " + (ids.has(1001) ? "présente" : "ABSENTE"));
    verifier(V.demandes.filter(d => d[0] === 0).length === 2, "toutLire : la liste aurait dû être relue une fois", V.demandes.length + " demandes"); }
  /* 4 bis. sans total annoncé : une ligne déjà lue repasse derrière (elle reviendrait une 2e fois) pendant qu'une nouvelle prend sa place devant */
  { let fait = false; const V = fauxServeur(Array.from({ length: 1200 }, (_, i) => ({ id: i + 1, tri: i + 1, v: "x" })), { compte: false, avant: (W, debut) => { if (debut && !fait) { fait = true; W.lignes.find(x => x.id === 6).tri = 1100.5; W.lignes.push({ id: 5000, tri: 3.5, v: "x" }); } } });
    const r = await toutLire(V.fab, ["id"]);
    verifier(!r.error && pareil(r.data.map(x => x.id), V.liste().map(x => x.id)) && V.demandes.filter(d => d[0] === 0).length === 2, "toutLire : une ligne reçue deux fois doit faire relire la liste", r.error ? r.error.message : r.data.length + " lignes, " + V.demandes.filter(d => d[0] === 0).length + " lecture(s)"); }
  /* 4 ter. un serveur qui ne donnerait qu'une ligne par demande : une erreur, jamais une liste coupée */
  { const V = fauxServeur(suite(10), { cap: 1 }), r = await toutLire(V.fab, ["id"]);
    verifier(r.data === null && !!r.error, "toutLire : une liste que le serveur ne donne pas en entier doit finir en erreur", r.error ? "" : r.data.length + " ligne(s) acceptée(s) sur 10"); }
  /* 5. une liste qui bouge sans arrêt : trois lectures, puis une erreur claire (jamais une liste fausse) */
  { const V = fauxServeur(suite(2500), { avant: (W, debut) => { if (debut) W.lignes = W.liste().slice(1); } }), r = await toutLire(V.fab, ["id"]);
    verifier(r.data === null && /La liste a changé pendant sa lecture/.test((r.error || {}).message || "") && V.demandes.filter(d => d[0] === 0).length === 3, "toutLire : après trois lectures dérangées, il faut une erreur", r.error ? r.error.message : "liste de " + r.data.length); }
  /* 6. tirages au sort : des lignes ajoutées, effacées, déplacées ou modifiées entre deux paquets.
        Règle : soit une erreur claire, soit une liste sans doublon où ne manque aucune ligne restée à sa place. */
  let relues = 0, enErreur = 0, derangees = 0, sautees = 0, doublons = 0, intruses = 0, inexactes = 0, mauvaisesErreurs = 0;
  for (let graine = 1; graine <= 1500; graine++) {
    const al = hasard(graine), ent = n => Math.floor(al() * n);
    const n0 = [0, 5, 1000, 1001][ent(8)] ?? ent(2700), cap = [1000, 1000, 1000, 400, 173, 50][ent(6)], compte = al() < 0.75, strict = al() < 0.5, p = [0.04, 0.25, 0.7][ent(3)];
    let prochain = n0 + 1, restes, connus, touche = false;
    const lignes = Array.from({ length: n0 }, (_, i) => ({ id: i + 1, tri: ent(60), v: 0 }));
    const V = fauxServeur(lignes, { cap, compte, strict, avant: (W, debut) => {
      if (!debut) { restes = new Set(W.lignes.map(x => x.id)); connus = new Set(restes); touche = false; return; }
      if (al() >= p) return;
      touche = true;
      for (let k = 1 + ent(3); k > 0; k--) {
        const quoi = ent(4), i = W.lignes.length ? ent(W.lignes.length) : -1;
        if (quoi === 0 || i < 0) { const x = { id: prochain++, tri: ent(60), v: 0 }; W.lignes.push(x); connus.add(x.id); }
        else if (quoi === 1) { restes.delete(W.lignes[i].id); W.lignes.splice(i, 1); }
        else if (quoi === 2) { restes.delete(W.lignes[i].id); W.lignes[i].tri = ent(60); }
        else W.lignes[i].v++;                       /* modifiée sans changer de place : elle doit rester dans la liste */
      }
    } });
    const r = await toutLire(V.fab, ["id"]), essais = V.demandes.filter(d => d[0] === 0).length;
    if (essais > 1) relues++;
    if (r.error) { enErreur++; if (!/La liste a changé pendant sa lecture/.test(r.error.message) || essais !== 3) mauvaisesErreurs++; continue; }
    if (touche) derangees++;
    const ids = r.data.map(x => x.id), vus = new Set(ids);
    if (vus.size !== ids.length) doublons++;
    for (const id of restes) if (!vus.has(id)) { sautees++; break; }
    for (const id of ids) if (!connus.has(id)) { intruses++; break; }
    if (!touche && !pareil(ids, V.liste().map(x => x.id))) inexactes++;
  }
  detail("1500 tirages : " + relues + " lectures recommencées, " + derangees + " dérangées puis réussies, " + enErreur + " finies par le message d'erreur");
  verifier(sautees === 0, "toutLire (tirages) : une ligne restée à sa place a été sautée", sautees + " tirage(s)");
  verifier(doublons === 0, "toutLire (tirages) : une ligne a été donnée deux fois", doublons + " tirage(s)");
  verifier(intruses === 0, "toutLire (tirages) : une ligne inconnue est apparue", intruses + " tirage(s)");
  verifier(inexactes === 0, "toutLire (tirages) : liste différente de celle du serveur alors que rien n'a bougé", inexactes + " tirage(s)");
  verifier(mauvaisesErreurs === 0, "toutLire (tirages) : erreur inattendue", mauvaisesErreurs + " tirage(s)");
  verifier(relues >= 150 && derangees >= 100 && enErreur >= 20, "toutLire (tirages) : le test ne dérange plus assez les lectures pour prouver quelque chose", relues + " relues, " + derangees + " dérangées puis réussies, " + enErreur + " en erreur");

  /* 7. lireTable et lireFonction, avec un faux client Supabase */
  const journal = [];
  class Demande {
    constructor(src, mode) { this.src = src; this.mode = mode; this.tri = []; this.plage = null; this.filtres = []; }
    select(c, o) { this.cols = c; this.opts = o; return this; }
    eq(c, v) { this.filtres.push([c, v]); return this; }
    order(c, o) { this.tri.push(c + (o && o.ascending === false ? ".desc" : "")); return this; }
    range(a, b) { this.plage = [a, b]; return this; }
    then(f, g) {
      journal.push({ src: this.src, tri: this.tri.join(","), plage: this.plage, compte: !!(this.opts && this.opts.count) });
      const S2 = sources[this.src]; let r;
      if (!S2) r = { data: null, error: { message: "inconnu" } };
      else if (S2.refusePaquets && (this.plage || this.tri.length)) r = { data: null, error: { code: "PGRST100", message: "paquets refusés" } };
      else if (S2.erreur) r = { data: null, error: { message: S2.erreur } };
      else { const L = S2.lignes.slice().sort((x, y) => x.id - y.id), a = this.plage ? this.plage[0] : 0, b = this.plage ? this.plage[1] : Infinity; r = { data: L.slice(a, Math.min(b + 1, a + 1000)), error: null, count: this.opts && this.opts.count ? L.length : null }; }
      return Promise.resolve(r).then(f, g);
    }
  }
  const sources = {};
  const sb = { from: t => new Demande("table:" + t, "table"), rpc: (nom, args, opts) => { const d = new Demande("rpc:" + nom, "rpc"); d.opts = opts; return d; } };
  const M = extraire(sb), mille = n => Array.from({ length: n }, (_, i) => ({ id: i + 1, bucket: "b", chemin: "c" + i }));
  sources["table:copies"] = { lignes: mille(1200) };
  { const r = await M.lireTable("copies"); verifier(!r.error && r.data.length === 1200, "lireTable : 1200 lignes attendues", r.error ? r.error.message : r.data.length);
    const d = journal.filter(x => x.src === "table:copies"); verifier(d.length === 2 && d.every(x => x.compte && x.tri === "id") && pareil(d[0].plage, [0, 999]) && pareil(d[1].plage, [999, 1998]), "lireTable : demandes attendues 0-999 puis 999-1998, triées par la clé, avec le total", JSON.stringify(d)); }
  { const r = await M.lireTable("table_inconnue"); verifier(r.data === null && /sans clé connue/.test(r.error.message), "lireTable : une table sans clé doit être refusée"); }
  sources["rpc:f1"] = { lignes: mille(1300) };
  { const r = await M.lireFonction("f1", ["id"]); verifier(!r.error && r.data.length === 1300, "lireFonction : 1300 lignes attendues", r.error ? r.error.message : r.data.length); }
  sources["rpc:f2"] = { lignes: mille(800), refusePaquets: true };
  { const r = await M.lireFonction("f2", ["id"]); verifier(!r.error && r.data.length === 800, "lireFonction : secours par l'appel simple quand les paquets sont refusés (800 lignes)", r.error ? r.error.message : r.data.length); }
  sources["rpc:f3"] = { lignes: mille(1700), refusePaquets: true };
  { const r = await M.lireFonction("f3", ["id"]); verifier(r.data === null && /paquets refusés/.test(r.error.message), "lireFonction : l'appel simple renvoie 1000 lignes (peut-être coupé), il faut garder l'erreur", r.error ? "" : r.data.length + " lignes acceptées"); }
  sources["rpc:f4"] = { erreur: "Réservé au professeur." };
  { const r = await M.lireFonction("f4", ["id"]); verifier(r.data === null && /Réservé au professeur/.test(r.error.message), "lireFonction : l'erreur de la fonction doit être renvoyée"); }
}

/* =====================================================================
   B bis. Le ménage des copies OneDrive (menageCopies, 15-onedrive.js), hors du navigateur.
   C'est la fonction qui met des copies d'élèves à la corbeille : on vérifie, cas par cas, ce qu'elle garde
   et ce qu'elle retire, avec un faux OneDrive et une fausse base.
   ===================================================================== */
async function partieMenage() {
  const src = fs.readFileSync(path.join(BUILD, "15-onedrive.js"), "utf8");
  const a = src.indexOf("let profOD = null;"), b = src.indexOf("/* dossier d'une activité : seulement la dernière version");
  if (a < 0 || b < a) throw new Error("menageCopies introuvable dans 15-onedrive.js");
  const T0 = Date.parse("2026-12-01T10:00:00Z"), iso = min => new Date(T0 + min * 60e3).toISOString();
  /* fichier OneDrive : intact (jamais ouvert) ou écrit par l'élève à la minute donnée */
  const intact = () => ({ par: "PROF", cree: iso(0), modif: iso(0) }), ecrit = min => ({ par: "ELEVE", cree: iso(0), modif: iso(min) });
  const copie = (id, eleve, source, od, plus) => Object.assign({ id, classe_id: "tle", objet: "devoir", objet_id: 1, eleve_email: eleve, nom: "Fiche.docx", source, od_id: od }, plus || {});
  const lot = { objet: "devoir", o: { id: 1, classe_id: "tle", eleves: null, ressources: [{ label: "Fiche.docx", od: { id: "B" } }] } };
  const inscrits = () => [{ email: "e1" }, { email: "e2" }];
  async function essai(nom, lignes, fichiers, voulu, o = {}) {
    const base = lignes.map(x => Object.assign({}, x)), page = (o.page || lignes).map(x => Object.assign({}, x)), jetes = [], S = { copies: page };
    const graph = async (ch, opt) => {
      if (/^\/me\/drive\?/.test(ch)) return { owner: { user: { id: "PROF" } } };
      const id = decodeURIComponent(ch.replace(/^\/me\/drive\/items\//, "").split("?")[0]);
      if (o.panne && o.panne.includes(id)) { const e = new Error("panne OneDrive (test)"); e.status = 500; throw e; }
      if (opt && opt.method === "DELETE") { if (!fichiers[id]) { const e = new Error("absent"); e.status = 404; throw e; } delete fichiers[id]; jetes.push(id); return null; }
      const f = fichiers[id]; if (!f) { const e = new Error("absent"); e.status = 404; throw e; }
      return { id, lastModifiedBy: { user: { id: f.par } }, lastModifiedDateTime: f.modif, createdDateTime: f.cree };
    };
    const sb = { from: t => { const q = { op: null, v: null, f: {}, delete() { this.op = "delete"; return this; }, update(v) { this.op = "update"; this.v = v; return this; }, eq(c, v) { this.f[c] = v; return this; },
      then(ok, ko) { const i = base.findIndex(r => r.id === this.f.id); if (t !== "copies") return Promise.resolve({ error: { message: "table inattendue" } }).then(ok, ko);
        if (this.op === "delete") { if (i >= 0) base.splice(i, 1); } else if (this.op === "update" && i >= 0) Object.assign(base[i], this.v);
        return Promise.resolve({ error: null }).then(ok, ko); } }; return q; } };
    const M = new Function("S", "sb", "graph", "officeDe", "nomOD", "elevesDuDevoir", "D", "moi", src.slice(a, b) + "\nreturn { menageCopies };")(
      S, sb, graph, x => (x.ressources || []).filter(r => r.od && r.od.id), x => String(x), (d, liste) => d.eleves ? liste.filter(e => d.eleves.includes(e.email)) : liste, x => new Date(x), () => "prof@lycee-verdun.edu.lb");
    const journal = console.warn; console.warn = () => {};
    let n; try { n = await M.menageCopies([lot], inscrits); } finally { console.warn = journal; }
    const reste = base.map(r => r.id + ":" + r.source + ":" + r.od_id).sort().join(" "), vu = "retirés de OneDrive : [" + jetes.sort().join(", ") + "] ; lignes restantes : [" + reste + "] ; compte : " + n;
    verifier(pareil(jetes.slice().sort(), voulu.jetes.slice().sort()) && reste === voulu.reste.slice().sort().join(" ") && n === voulu.n, "ménage des copies, " + nom, vu);
    /* jamais une ligne de la base dont le fichier a été jeté */
    verifier(!base.some(r => jetes.includes(r.od_id)), "ménage des copies, " + nom + " : une copie gardée dans la base a perdu son fichier", vu);
  }
  await essai("cas normal : une copie du fichier actuel, rien à faire", [copie(1, "e1", "B", "F1")], { F1: ecrit(30) }, { jetes: [], reste: ["1:B:F1"], n: 0 });
  await essai("la même copie rangée deux fois dans la page : elle ne doit pas partir à la corbeille", [copie(1, "e1", "B", "F1")], { F1: ecrit(30) }, { jetes: [], reste: ["1:B:F1"], n: 0 }, { page: [copie(1, "e1", "B", "F1"), copie(1, "e1", "B", "F1")] });
  await essai("la même copie rangée trois fois, jamais ouverte par l'élève", [copie(1, "e2", "B", "F1")], { F1: intact() }, { jetes: [], reste: ["1:B:F1"], n: 0 }, { page: [copie(1, "e2", "B", "F1"), copie(1, "e2", "B", "F1"), copie(1, "e2", "B", "F1")] });
  await essai("l'élève a écrit dans l'ancienne version : on la garde, la copie neuve s'en va", [copie(1, "e1", "A", "FX"), copie(2, "e1", "B", "FY")], { FX: ecrit(45), FY: intact() }, { jetes: ["FY"], reste: ["1:B:FX"], n: 1 });
  await essai("l'élève a écrit dans les deux : on garde la plus récente", [copie(1, "e1", "A", "FX"), copie(2, "e1", "B", "FY")], { FX: ecrit(45), FY: ecrit(90) }, { jetes: ["FX"], reste: ["2:B:FY"], n: 1 });
  await essai("personne n'a écrit : on garde la copie du fichier actuel", [copie(1, "e1", "A", "FX"), copie(2, "e1", "B", "FY")], { FX: intact(), FY: intact() }, { jetes: ["FX"], reste: ["2:B:FY"], n: 1 });
  await essai("élève qui a quitté le cours, copie jamais ouverte : elle s'en va", [copie(1, "e9", "B", "F9")], { F9: intact() }, { jetes: ["F9"], reste: [], n: 1 });
  await essai("élève qui a quitté le cours, copie écrite : elle reste", [copie(1, "e9", "B", "F9")], { F9: ecrit(60) }, { jetes: [], reste: ["1:B:F9"], n: 0 });
  await essai("deux lignes désignent le même fichier : le fichier reste, la ligne en trop s'en va", [copie(1, "e1", "A", "F1"), copie(2, "e1", "B", "F1")], { F1: ecrit(30) }, { jetes: [], reste: ["1:B:F1"], n: 1 });
  await essai("OneDrive ne répond pas pour une copie : on ne touche à rien pour cet élève", [copie(1, "e1", "A", "FX"), copie(2, "e1", "B", "FY")], { FX: ecrit(45), FY: intact() }, { jetes: [], reste: ["1:A:FX", "2:B:FY"], n: 0 }, { panne: ["FY"] });
  await essai("deux élèves, un seul a une copie en trop", [copie(1, "e1", "B", "F1"), copie(2, "e2", "A", "FX"), copie(3, "e2", "B", "FY")], { F1: intact(), FX: intact(), FY: ecrit(20) }, { jetes: ["FX"], reste: ["1:B:F1", "3:B:FY"], n: 1 });
}

/* =====================================================================
   C. Le site entier dans un navigateur
   ===================================================================== */
const PROF = "00000000-0000-4000-8000-000000000001", E1 = "00000000-0000-4000-8000-000000000002";
const MIDI = "2026-12-09T10:00:00Z";   /* midi à Beyrouth : la Discussion est ouverte aux élèves */

/* exécuté dans la page AVANT le site : rôle, pannes simulées et données fictives en grand nombre */
function preparer(o) {
  window.__PP_ROLE = o.role || "prof";
  if (o.maxLignes) window.__PP_MAX_LIGNES = o.maxLignes;
  if (o.panne) window.__PP_PANNE_TABLES = Object.assign({}, o.panne);
  if (o.od) { window.__PP_OD = true; try { const t = String(Date.now()); ["pp_conf_copies", "pp_conf_dossiers", "pp_menage_orig"].forEach(k => localStorage.setItem(k, t)); } catch (_) {} }
  /* la réponse de la base se perd après l'écriture d'une copie (coupure de réseau) */
  if (o.perdues) window.__PP_REPONSE_PERDUE = { copies: o.perdues };
  /* une autre page du prof crée la même copie juste avant nous (les n premières fois) */
  if (o.ailleurs) { let k = 0; window.__PP_AVANT_INSERTION = (table, r, DB) => { if (table !== "copies" || k >= o.ailleurs) return; k++;
    DB.copies.push(Object.assign({}, r, { id: 800000 + k, od_id: "AILLEURS-" + k, web: "https://exemple.sharepoint.com/ailleurs-" + k, fichier: "https://exemple.sharepoint.com/dav/ailleurs-" + k + ".docx", cree_le: new Date().toISOString() })); }; }
  /* une ligne effacée entre deux paquets (une fois, ou à chaque paquet) */
  if (o.entre) window.__PP_ENTRE_PAQUETS = (table, debut, DB) => {
    if (table !== o.entre.table || !debut) return;
    if (o.entre.id) { if (window.__PP_COUP) return; window.__PP_COUP = 1; DB[table] = DB[table].filter(r => r.id !== o.entre.id); return; }
    const i = DB[table].findIndex(r => r.id >= 1001); if (i >= 0) DB[table].splice(i, 1); window.__PP_COUP = (window.__PP_COUP || 0) + 1;
  };
  window.__PP_DONNEES = DB => {
    const J = 864e5, T = Date.now(), jour = n => new Date(T + n * J).toISOString();
    const uid = i => "00000000-0000-4000-8000-" + String(500000 + i).padStart(12, "0");
    const PROF = "00000000-0000-4000-8000-000000000001", E1 = "00000000-0000-4000-8000-000000000002";
    const E = [];
    const ajouterEleves = (n, classe) => { for (let k = 0; k < n; k++) { const i = E.length + 1, e = { id: uid(i), email: "lv.grand" + String(i).padStart(4, "0") + "@lycee-verdun.edu.lb", nom: "Élève " + String(i).padStart(4, "0") }; E.push(e);
      DB.profiles.push({ id: e.id, email: e.email, nom: e.nom, role: "eleve", cree_le: jour(-30), prefs: {}, vu_le: jour(-1), derniere_visite: jour(-1), visites: 3 });
      DB.inscriptions.push({ classe_id: classe, email: e.email, nom: e.nom }); } };
    const devoir = (id, titre, plus) => Object.assign({ id, classe_id: "tle", theme_id: 1, titre, consigne: "", ressources: [], date_limite: jour(-3), mode: "individuel", formats: "", points: 20, publie_le: jour(-10), brouillon: false, eleves: null, type: "devoir", question: null, categorie: "", grille: null, retard_ok: false, position: id, accepte: true }, plus || {});
    /* 60 élèves × 20 devoirs notés = 1200 travaux rendus et 1200 notes */
    if (o.notes) {
      ajouterEleves(o.notes.eleves, "tle");
      for (let d = 0; d < o.notes.devoirs; d++) { const did = 101 + d; DB.devoirs.push(devoir(did, "Devoir " + (d + 1)));
        E.forEach((e, i) => { const rid = 1001 + d * E.length + i;
          DB.rendus.push({ id: rid, devoir_id: did, auteur: e.id, auteur_email: e.email, binome_email: null, fichiers: [{ chemin: did + "/" + e.id + "/1-copie.pdf", nom: "copie.pdf", taille: 1000 }], lien: null, rendu_le: jour(-4), reponse: null });
          DB.corrections.push({ rendu_id: rid, note: rid % 21, commentaire: "", publiee: true, modifie_le: jour(-2), grille: null, competences: null, annotations: null, audio: null }); }); }
    }
    /* OneDrive : 30 élèves × 40 activités avec un fichier Word = 1200 copies déjà créées */
    if (o.copies) {
      DB.reglages[0].data = Object.assign({}, DB.reglages[0].data, { onedrive: true });
      DB.devoirs.find(d => d.id === 1).ressources = [];
      ajouterEleves(o.copies.eleves, "tle");
      const tous = DB.inscriptions.filter(x => x.classe_id === "tle");
      for (let d = 0; d < o.copies.devoirs; d++) { const did = 201 + d, src = "SRC-" + did, nom = "Fiche " + (d + 1) + ".docx";
        DB.devoirs.push(devoir(did, "Activité " + (d + 1), { points: null, date_limite: jour(5), ressources: [{ type: "DOCX", label: nom, url: "https://exemple.sharepoint.com/:w:/g/" + src, od: { id: src, web: "https://exemple.sharepoint.com/" + src + ".docx" } }] }));
        tous.forEach((e, i) => DB.copies.push({ id: 5000 + d * 100 + i, classe_id: "tle", objet: "devoir", objet_id: did, source: src, eleve_email: e.email, nom, od_id: "COPIE-" + did + "-" + i, web: "https://exemple.sharepoint.com/copie-" + did + "-" + i, fichier: "https://exemple.sharepoint.com/dav/copie-" + did + "-" + i + ".docx", cree_le: jour(-4) })); }
      if (o.copies.nouveau) ajouterEleves(1, "tle");       /* inscrit après coup : il n'a encore aucune copie */
    }
    /* Discussion : beaucoup de messages dans le chat de la classe, ou dans la conversation privée d'un élève (avec fichiers) */
    if (o.chat) { const t0 = T - 3 * J, m = (id, plus) => Object.assign({ id, classe_id: "tle", eleve: null, auteur: PROF, auteur_nom: "Professeur Test", de_prof: true, texte: "", fichier_chemin: null, fichier_nom: null, fichier_type: null, fichier_taille: null, oral_secondes: null, fichier_efface: false, cree_le: new Date(t0 + id * 1000).toISOString() }, plus);
      for (let i = 1; i <= (o.chat.classe || 0); i++) DB.chat_messages.push(m(10000 + i, { texte: "Message de classe n° " + i + " (test)" }));
      for (let i = 1; i <= (o.chat.prive || 0); i++) DB.chat_messages.push(m(20000 + i, { eleve: E1, auteur: E1, auteur_nom: "Élève Test", de_prof: false, fichier_chemin: "tle/" + E1 + "/" + E1 + "/" + i + "-document.pdf", fichier_nom: "document " + i + ".pdf", fichier_type: "application/pdf", fichier_taille: 1000 })); }
    /* onglet Fichiers : un fichier par travail rendu, 100 documents, et les cas qui ne doivent JAMAIS être proposés à la suppression */
    if (o.fichiers) { const F = DB.pp_fichiers_test = [];
      DB.rendus.forEach(r => (r.fichiers || []).forEach(f => { if (f.chemin) F.push({ bucket: "rendus", chemin: f.chemin, taille: 1000, cree_le: jour(-4) }); }));
      const d101 = DB.devoirs.find(d => d.id === 101);
      for (let i = 1; i <= 100; i++) { const p = "tle/" + i + "-document.pdf"; d101.ressources.push({ type: "PDF", label: "document " + i + ".pdf", path: p }); F.push({ bucket: "documents", chemin: p, taille: 5000, cree_le: jour(-6) }); }
      DB.quiz[0].questions[0].img = "tle/777-quiz-schema.png"; F.push({ bucket: "documents", chemin: "tle/777-quiz-schema.png", taille: 2000, cree_le: jour(-3) });
      const c0 = DB.corrections.find(c => c.rendu_id === 1001);
      c0.annotations = [{ nom: "corrigé.pdf", chemin: "101/" + uid(1) + "/prof-1-corrige.pdf" }]; c0.audio = [{ nom: "oral.webm", chemin: "101/" + uid(1) + "/prof-2-oral.webm" }];
      F.push({ bucket: "rendus", chemin: c0.annotations[0].chemin, taille: 3000, cree_le: jour(-2) }, { bucket: "rendus", chemin: c0.audio[0].chemin, taille: 3000, cree_le: jour(-2) });
      F.push({ bucket: "rendus", chemin: "101/" + uid(2) + "/question-5-photo.jpg", taille: 900, cree_le: jour(-2) }, { bucket: "documents", chemin: "prof/calendrier.xlsx", taille: 900, cree_le: jour(-20) });
      F.push({ bucket: "documents", chemin: "tle/1-ancien-brouillon.pdf", taille: 4000, cree_le: jour(-9) }, { bucket: "documents", chemin: "tle/2-envoi-en-cours.pdf", taille: 4000, cree_le: new Date(T - 5 * 60e3).toISOString() });
      /* corbeille du site : un questionnaire et un devoir supprimés il y a 2 jours, encore restaurables ; leurs fichiers ne sont pas « inutilisés » */
      DB.corbeille.push({ id: 9101, lot: 77, table_nom: "quiz", ligne: { id: 55, classe_id: "tle", titre: "Questionnaire supprimé", questions: [{ q: "Schéma ?", img: "tle/888-quiz-corbeille.png" }] }, supprime_le: jour(-2), restaure_le: null },
        { id: 9102, lot: 78, table_nom: "devoirs", ligne: { id: 56, classe_id: "tle", titre: "Devoir supprimé", ressources: [{ type: "PDF", label: "sujet.pdf", path: "tle/889-devoir-corbeille.pdf" }] }, supprime_le: jour(-2), restaure_le: null });
      F.push({ bucket: "documents", chemin: "tle/888-quiz-corbeille.png", taille: 2000, cree_le: jour(-8) }, { bucket: "documents", chemin: "tle/889-devoir-corbeille.pdf", taille: 2000, cree_le: jour(-8) });
      /* un travail déposé il y a 2 heures, que la page du prof ne connaît pas encore (elle est restée ouverte) : voir la suite du test */
      F.push({ bucket: "rendus", chemin: "102/" + uid(3) + "/9-travail-recent.pdf", taille: 7000, cree_le: new Date(T - 2 * 3600e3).toISOString() });
    }
    if (o.comptes) ajouterEleves(o.comptes, "snt");
  };
}

/* faux OneDrive (Microsoft Graph) : répond aux appels du site et compte ce qui est créé ou supprimé */
function fauxGraph(route, G) {
  const req = route.request(), u = new URL(req.url()), m = req.method();
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS" };
  const json = (o, status) => route.fulfill({ status: status || 200, headers: Object.assign({ "content-type": "application/json" }, cors), body: JSON.stringify(o) });
  if (m === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
  if (u.hostname !== "graph.microsoft.com") { G.telechargements++; return route.fulfill({ status: 200, headers: Object.assign({ "content-type": "application/octet-stream" }, cors), body: "contenu fictif du fichier Word" }); }
  let p = u.pathname.replace(/^\/v1\.0/, ""); try { p = decodeURIComponent(p); } catch (_) {}
  const sel = u.searchParams.get("$select") || "";
  G.appels.push(m + " " + p);
  if (m === "PUT" && /:\/content$/.test(p)) { const n = G.envois.push(p); return json({ id: "COPIE-NEUVE-" + n, webUrl: "https://exemple.sharepoint.com/neuve-" + n, name: p.replace(/:\/content$/, "").split("/").pop() }); }
  if (m === "POST" && /\/invite$/.test(p)) { if (G.refus > 0) { G.refus--; G.refuses.push(p.split("/")[4]); return json({ error: { code: "accessDenied", message: "Partage refusé (test)" } }, 403); } G.invitations++; return json({ value: [] }); }
  if (m === "DELETE") { G.suppressions.push(p); return route.fulfill({ status: 204, headers: cors }); }
  if (m === "GET" && p === "/me/drive") return json({ owner: { user: { id: "PROF-OD" } } });
  /* dossier d'une activité, demandé par son chemin, puis son contenu (G.dossiers : { "/fin du chemin": [fichiers] }) */
  if (m === "GET" && /^\/me\/drive\/root:\//.test(p)) { const ch = p.replace(/^\/me\/drive\/root:/, ""); return json({ id: "DOSSIER:" + ch, name: ch.split("/").pop(), folder: {} }); }
  if (m === "GET" && /\/children$/.test(p)) { const ch = p.replace(/^\/me\/drive\/items\/(DOSSIER:)?/, "").replace(/\/children$/, ""), cle = Object.keys(G.dossiers).find(k => ch.endsWith(k));
    return json({ value: cle ? G.dossiers[cle].filter(x => !G.suppressions.includes("/me/drive/items/" + x.id)) : [] }); }
  if (m === "GET" && /\/permissions$/.test(p)) return json({ value: [] });
  if (m === "GET" && /^\/me\/drive\/items\/[^/]+$/.test(p)) { const id = p.split("/").pop();
    if (/webDavUrl/.test(sel)) return json({ name: id + ".docx", webUrl: "https://exemple.sharepoint.com/" + id, webDavUrl: "https://exemple.sharepoint.com/dav/" + id + ".docx" });
    if (/lastModifiedBy/.test(sel)) return json({ id, lastModifiedBy: { user: { id: "PROF-OD" } }, lastModifiedDateTime: "2026-12-01T10:00:00Z", createdDateTime: "2026-12-01T10:00:00Z" });
    return json({ id, name: id + ".docx", "@microsoft.graph.downloadUrl": "https://telechargement.exemple.test/" + id }); }
  G.inconnus.push(m + " " + p);
  return json({ value: [] });
}

async function ouvrir(nav, base, o) {
  const ctx = await nav.newContext({ serviceWorkers: "block", locale: "fr-FR", viewport: { width: 1280, height: 860 }, acceptDownloads: true });
  await ctx.addInitScript(preparer, o);
  const page = await ctx.newPage(), G = { appels: [], envois: [], invitations: 0, suppressions: [], inconnus: [], telechargements: 0, refus: o.refus || 0, refuses: [], dossiers: {} };
  await page.clock.setFixedTime(new Date(MIDI));
  await page.route("**/*", r => { const u = new URL(r.request().url()); if (["127.0.0.1", "localhost"].includes(u.hostname) || /^(data|blob):/.test(u.protocol)) return r.continue(); if (/supabase\.(co|in)$/.test(u.hostname)) { erreurs.push(o.nom + " : requête vers Supabase " + u.href); return r.abort(); } return r.fulfill({ status: 200, body: "" }); });
  if (o.od) await page.route(u => ["graph.microsoft.com", "telechargement.exemple.test"].includes(u.hostname), r => fauxGraph(r, G));
  page.on("pageerror", e => erreurs.push(o.nom + " : erreur JavaScript " + e.message));
  page.on("console", m => { if (m.type() === "error" && !(o.consoleOk && new RegExp(o.consoleOk).test(m.text()))) erreurs.push(o.nom + " : console " + m.text()); });
  await page.goto(base + "/#/accueil"); await page.waitForSelector(o.attendre || "#app > :not(.loading)", { timeout: 60000 });
  return { ctx, page, G };
}
const aller = async (page, h, ms) => { await page.evaluate(x => { location.hash = x; }, h); await page.waitForTimeout(ms || 900); };
const appels = (page, table) => page.evaluate(t => window.__PP_APPELS.filter(a => a.table === t && a.op === "select").map(a => [a.debut, a.lim]), table);
const attendre = async (page, f, arg, quoi, ms) => { try { await page.waitForFunction(f, arg, { timeout: ms || 30000 }); return true; } catch (_) { erreurs.push(quoi + " : attente dépassée"); return false; } };
/* notes affichées dans le tableau du cours : { id du rendu : note } */
const notesAffichees = page => page.evaluate(() => { const o = {}; document.querySelectorAll("input.gin[data-rendu]").forEach(i => { o[i.dataset.rendu] = i.value; }); return o; });
const notesAttendues = page => page.evaluate(() => { const D = window.__PP_BOUCHON.DB, o = {}; D.rendus.forEach(r => { const c = D.corrections.find(x => x.rendu_id === r.id); o[r.id] = c && c.note != null ? c.note : null; }); return o; });
function comparerNotes(nom, vues, voulues) {
  const idsV = Object.keys(vues), idsA = Object.keys(voulues), manque = idsA.filter(id => !(id in vues)), faux = idsA.filter(id => id in vues && Number(String(vues[id]).replace(",", ".")) !== voulues[id]);
  verifier(idsA.length > 1000, nom + " : le jeu de test devrait dépasser 1000 travaux rendus", idsA.length);
  verifier(!manque.length && idsV.length === idsA.length, nom + " : des travaux rendus manquent dans le tableau des notes", idsV.length + " affichés sur " + idsA.length + (manque.length ? ", par exemple le n° " + manque[0] : ""));
  verifier(!faux.length, nom + " : des notes sont fausses ou vides dans le tableau", faux.length + " sur " + idsA.length + (faux.length ? ", par exemple le rendu " + faux[0] + " : « " + vues[faux[0]] + " » au lieu de " + voulues[faux[0]] : ""));
}

async function partieNavigateur() {
  const { demarrer } = require("./serveur"), { chromium } = require("playwright");
  const serveur = await demarrer(0), base = "http://127.0.0.1:" + serveur.address().port, nav = await chromium.launch();
  /* --seulement=mot : ne lancer que les essais dont le nom contient ce mot (pour relancer un essai qui a échoué) */
  const SEUL = (process.argv.find(x => x.startsWith("--seulement=")) || "").slice(12);
  const scenario = async (nom, f) => { if (SEUL && !nom.includes(SEUL)) return; try { await f(); } catch (e) { erreurs.push(nom + " : le test s'est arrêté, " + String(e.message || e).split("\n")[0]); } };
  try {
    /* ---------- 1. prof : 1200 travaux rendus et 1200 notes, sauvegarde, onglet Fichiers ---------- */
    await scenario("notes", async () => {
      const { ctx, page } = await ouvrir(nav, base, { nom: "notes", notes: { eleves: 60, devoirs: 20 }, fichiers: true });
      await aller(page, "#/classe/tle/notes", 1500);
      comparerNotes("notes", await notesAffichees(page), await notesAttendues(page));
      const dem = await appels(page, "rendus");
      verifier(dem.length >= 2 && pareil(dem[0], [0, 1000]) && pareil(dem[1], [999, 1000]), "notes : les travaux rendus devraient être lus en deux paquets (0 à 999, puis à partir de 999)", JSON.stringify(dem.slice(0, 4)));
      /* sauvegarde complète : toutes les lignes sont dans le fichier */
      await aller(page, "#/admin/sauvegarde");
      const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }).catch(() => null), page.click('[data-act="backup"]').catch(() => {})]);
      let j = null; if (dl) { try { j = JSON.parse(fs.readFileSync(await dl.path(), "utf8")); } catch (_) {} }
      const n = await page.evaluate(() => { const D = window.__PP_BOUCHON.DB; return { rendus: D.rendus.length, corrections: D.corrections.length, profiles: D.profiles.length, inscriptions: D.inscriptions.length }; });
      verifier(!!j, "sauvegarde : le fichier n'a pas été téléchargé");
      if (j) for (const t of Object.keys(n)) verifier(Array.isArray(j.tables[t]) && j.tables[t].length === n[t], "sauvegarde : la table « " + t + " » est incomplète dans le fichier", (Array.isArray(j.tables[t]) ? j.tables[t].length : JSON.stringify(j.tables[t])) + " sur " + n[t]);
      if (j) verifier(new Set(j.tables.rendus.map(r => r.id)).size === n.rendus, "sauvegarde : des travaux rendus sont en double dans le fichier");
      /* onglet Fichiers : tout est compté, et seul le vrai fichier inutilisé est proposé */
      await aller(page, "#/admin/fichiers", 1500);
      const nbF = await page.evaluate(() => window.__PP_BOUCHON.DB.pp_fichiers_test.length);
      let t = await page.innerText("#app");
      verifier(nbF > 1300 && t.includes(nbF + " fichiers"), "fichiers : le nombre de fichiers affiché est faux", "attendu : " + nbF + " fichiers ; affiché : " + ((/· (\d+) fichiers?/.exec(t) || [])[1] || "?"));
      /* le travail déposé il y a 2 h n'est relié à aucun rendu connu : avec l'ancien brouillon, cela fait 2 fichiers proposés */
      verifier(/2 fichiers ne sont plus utilisés/.test(t), "fichiers : 2 fichiers inutilisés attendus avant l'arrivée du travail récent", (/(\d+) fichiers? (?:ne sont|n'est) plus utilisés?/.exec(t) || ["aucun"])[0]);
      verifier(!/777-quiz|quiz-schema|prof-1-corrige|prof-2-oral|question-5|calendrier|envoi-en-cours|1-copie|corbeille/.test(await page.innerText(".files").catch(() => "")), "fichiers : un fichier utilisé (image de questionnaire, correction, photo de question, calendrier, envoi récent, travail rendu, élément de la corbeille) est proposé à la suppression");
      /* pendant que la page du prof reste ouverte, l'élève rend ce travail : la base le connaît, la page non */
      await page.evaluate(() => { const D = window.__PP_BOUCHON.DB, f = D.pp_fichiers_test.find(x => /9-travail-recent/.test(x.chemin)); D.rendus.push({ id: 9001, devoir_id: 102, auteur: f.chemin.split("/")[1], auteur_email: "lv.grand0003@lycee-verdun.edu.lb", binome_email: null, fichiers: [{ chemin: f.chemin, nom: "travail récent.pdf", taille: 7000 }], lien: null, rendu_le: new Date().toISOString(), reponse: null }); });
      await page.click('[data-act="purge"]'); await page.waitForTimeout(300);
      await page.click('.modal [data-act="mok"], [data-act="mok"]').catch(() => {});
      await attendre(page, () => window.__PP_APPELS.some(a => a.op === "remove"), null, "fichiers : la suppression des fichiers inutilisés");
      await page.waitForTimeout(800);
      const retires = await page.evaluate(() => window.__PP_APPELS.filter(a => a.op === "remove").map(a => a.bucket + ":" + a.chemins.join("|")));
      verifier(pareil(retires, ["documents:tle/1-ancien-brouillon.pdf"]), "fichiers : la suppression doit relire la base et n'effacer que l'ancien brouillon", JSON.stringify(retires).slice(0, 300));
      await ctx.close();
    });
    /* ---------- 2. même cours, mais le serveur coupe à 400 lignes ---------- */
    await scenario("coupe à 400", async () => {
      const { ctx, page } = await ouvrir(nav, base, { nom: "coupe à 400", notes: { eleves: 60, devoirs: 20 }, maxLignes: 400 });
      await aller(page, "#/classe/tle/notes", 1500);
      comparerNotes("coupe à 400", await notesAffichees(page), await notesAttendues(page));
      await ctx.close();
    });
    /* ---------- 3. un travail rendu est effacé pendant la lecture : la liste est relue, rien n'est sauté ---------- */
    await scenario("liste qui bouge", async () => {
      const { ctx, page } = await ouvrir(nav, base, { nom: "liste qui bouge", notes: { eleves: 60, devoirs: 20 }, entre: { table: "rendus", id: 1005 } });
      await aller(page, "#/classe/tle/notes", 1500);
      const vues = await notesAffichees(page);
      comparerNotes("liste qui bouge", vues, await notesAttendues(page));
      verifier(!("1005" in vues) && "1999" in vues && "2000" in vues, "liste qui bouge : le travail effacé ne doit plus être là, ses voisins de paquet (1999, 2000) doivent y être");
      const dem = await appels(page, "rendus");
      verifier(dem.filter(d => d[0] === 0 && d[1] === 1000).length === 2, "liste qui bouge : la liste aurait dû être relue une fois", JSON.stringify(dem));
      await ctx.close();
    });
    /* ---------- 4. la liste bouge à chaque lecture : message clair, jamais une liste fausse ---------- */
    await scenario("liste qui bouge sans arrêt", async () => {
      const { ctx, page } = await ouvrir(nav, base, { nom: "liste qui bouge sans arrêt", notes: { eleves: 60, devoirs: 20 }, entre: { table: "rendus" }, attendre: "#app .notice" });
      const t = await page.innerText("#app");
      verifier(/Impossible de charger tes données/.test(t) && /La liste a changé pendant sa lecture/.test(t), "liste qui bouge sans arrêt : message d'erreur attendu", t.slice(0, 160));
      const dem = await appels(page, "rendus");
      verifier(dem.filter(d => d[0] === 0 && d[1] === 1000).length === 3, "liste qui bouge sans arrêt : trois lectures attendues", JSON.stringify(dem));
      await ctx.close();
    });
    /* ---------- 5. OneDrive : 1200 copies déjà créées, aucune ne doit être refaite ---------- */
    const copiesEnDouble = page => page.evaluate(() => { const v = new Set(); let n = 0; window.__PP_BOUCHON.DB.copies.forEach(x => { const k = [x.objet, x.objet_id, x.source, x.eleve_email].join("|"); if (v.has(k)) n++; v.add(k); }); return { doubles: n, total: window.__PP_BOUCHON.DB.copies.length }; });
    await scenario("copies OneDrive", async () => {
      const { ctx, page, G } = await ouvrir(nav, base, { nom: "copies OneDrive", od: true, copies: { eleves: 28, devoirs: 40 } });
      const avant = (await copiesEnDouble(page)).total;
      verifier(avant > 1200, "copies OneDrive : le jeu de test devrait dépasser 1200 copies", avant);
      for (let i = 0; i < 150 && !G.appels.includes("GET /me/drive"); i++) await page.waitForTimeout(200);
      verifier(G.appels.includes("GET /me/drive"), "copies OneDrive : la préparation des copies n'a pas démarré (faux OneDrive jamais appelé)");
      await page.waitForTimeout(2500);
      const apres = await copiesEnDouble(page);
      verifier(G.envois.length === 0 && G.invitations === 0, "copies OneDrive : des copies déjà faites ont été déposées une 2e fois dans OneDrive", G.envois.length + " dépôt(s), par exemple " + (G.envois[0] || ""));
      verifier(apres.total === avant && apres.doubles === 0, "copies OneDrive : la table des copies a changé", avant + " puis " + apres.total);
      verifier(!G.suppressions.length, "copies OneDrive : un fichier OneDrive a été supprimé", G.suppressions[0]);
      verifier(!G.inconnus.length, "copies OneDrive : appel OneDrive non prévu par le test", G.inconnus[0]);
      await ctx.close();
    });
    /* ---------- 6. un élève inscrit après coup : ses 40 copies, et seulement celles-là ---------- */
    await scenario("nouvel élève", async () => {
      const { ctx, page, G } = await ouvrir(nav, base, { nom: "nouvel élève", od: true, copies: { eleves: 28, devoirs: 40, nouveau: true } });
      const avant = (await copiesEnDouble(page)).total;
      for (let i = 0; i < 300 && G.envois.length < 40; i++) await page.waitForTimeout(200);
      await page.waitForTimeout(2500);
      const apres = await copiesEnDouble(page);
      const siennes = await page.evaluate(() => { const L = window.__PP_BOUCHON.DB.copies.filter(x => x.eleve_email === "lv.grand0029@lycee-verdun.edu.lb"); return { n: L.length, devoirs: new Set(L.map(x => x.objet_id)).size, adresse: L.every(x => x.od_id && x.web && x.fichier) }; });
      verifier(G.envois.length === 40 && G.invitations === 40, "nouvel élève : 40 copies à déposer dans OneDrive, ni plus ni moins", G.envois.length + " dépôt(s), " + G.invitations + " partage(s)");
      verifier(G.envois.every(p => /Copies élèves\/Élève 0029 - Fiche \d+\.docx:\/content$/.test(p)), "nouvel élève : une copie a été déposée pour quelqu'un d'autre", G.envois.find(p => !/Élève 0029/.test(p)));
      verifier(siennes.n === 40 && siennes.devoirs === 40 && siennes.adresse, "nouvel élève : il devrait avoir une copie par activité", JSON.stringify(siennes));
      verifier(apres.total === avant + 40 && apres.doubles === 0, "nouvel élève : la table des copies devrait compter 40 lignes de plus, sans doublon", avant + " puis " + apres.total + ", " + apres.doubles + " doublon(s)");
      verifier(!G.suppressions.length && !G.inconnus.length, "nouvel élève : appel OneDrive inattendu", (G.suppressions[0] || G.inconnus[0]));
      await ctx.close();
    });
    /* ---------- 7. la liste des copies ne se lit pas (panne) : on ne crée rien ---------- */
    await scenario("copies illisibles", async () => {
      const { ctx, page, G } = await ouvrir(nav, base, { nom: "copies illisibles", od: true, copies: { eleves: 28, devoirs: 40 }, panne: { copies: 999 } });
      for (let i = 0; i < 150 && !G.appels.includes("GET /me/drive"); i++) await page.waitForTimeout(200);
      for (let i = 0; i < 50 && (await appels(page, "copies")).length < 2; i++) await page.waitForTimeout(200);
      await page.waitForTimeout(2500);
      verifier((await appels(page, "copies")).length >= 2, "copies illisibles : la liste des copies aurait dû être relue avant toute création");
      verifier(G.envois.length === 0 && G.invitations === 0, "copies illisibles : des copies ont été créées alors que la liste des copies était illisible", G.envois.length + " dépôt(s)");
      await ctx.close();
    });
    /* ----- outils des essais OneDrive qui suivent ----- */
    /* attend que la page ne demande plus rien (ni à la base, ni à OneDrive) pendant 2 secondes */
    const calme = async (page, G, quoi) => { let avant = -1, stable = 0;
      for (let i = 0; i < 240 && stable < 4; i++) { const n = await page.evaluate(() => window.__PP_APPELS.length) + G.appels.length; stable = n === avant ? stable + 1 : 0; avant = n; await page.waitForTimeout(500); }
      if (stable < 4) erreurs.push(quoi + " : la page n'a jamais fini de travailler"); };
    /* ce que deviennent les fichiers déposés dans OneDrive pendant l'essai :
       orphelins = déposés, ni utilisés par une copie ni retirés (ils encombrent « Copies élèves ») ;
       cassees   = copies de la base dont le fichier a été supprimé (l'élève tomberait sur une erreur) ;
       autres    = fichiers supprimés que l'essai n'avait pas déposés lui-même */
    const bilanDepots = async (page, G) => { const neufs = G.envois.map((_, i) => "COPIE-NEUVE-" + (i + 1)), jetes = G.suppressions.map(x => x.split("/").pop());
      const lignes = await page.evaluate(() => window.__PP_BOUCHON.DB.copies.map(x => ({ od: x.od_id, eleve: x.eleve_email, devoir: x.objet_id }))), enBase = new Set(lignes.map(x => x.od));
      return { neufs, jetes, orphelins: neufs.filter(id => !enBase.has(id) && !jetes.includes(id)), cassees: lignes.filter(x => jetes.includes(x.od)), autres: jetes.filter(id => !neufs.includes(id)) }; };
    const nouvelEleve = "lv.grand0029@lycee-verdun.edu.lb";
    const sesCopies = page => page.evaluate(e => { const L = window.__PP_BOUCHON.DB.copies.filter(x => x.eleve_email === e); return { n: L.length, devoirs: new Set(L.map(x => x.objet_id)).size, ailleurs: L.filter(x => /^AILLEURS-/.test(x.od_id)).length, neuves: L.filter(x => /^COPIE-NEUVE-/.test(x.od_id)).length }; }, nouvelEleve);
    /* un passage de la préparation des copies, comme celui qui a lieu toutes les 2 minutes sur la page du prof */
    const passage = async (page, G, quoi) => { await page.clock.fastForward(121000); await page.waitForTimeout(400); await calme(page, G, quoi); };
    /* ---------- 7 bis. la même copie est créée au même instant depuis un autre appareil du prof ---------- */
    await scenario("copie créée ailleurs au même instant", async () => {
      const nom = "copie créée ailleurs au même instant";
      const { ctx, page, G } = await ouvrir(nav, base, { nom, od: true, copies: { eleves: 28, devoirs: 40, nouveau: true }, ailleurs: 3 });
      const avant = (await copiesEnDouble(page)).total;
      for (let i = 0; i < 300 && G.envois.length < 40; i++) await page.waitForTimeout(200);
      await calme(page, G, nom);
      const apres = await copiesEnDouble(page), b = await bilanDepots(page, G), siennes = await sesCopies(page);
      verifier(G.envois.length === 40, nom + " : 40 fichiers auraient dû être déposés (la préparation ne doit pas s'arrêter au premier refus)", G.envois.length + " dépôt(s)");
      verifier(siennes.n === 40 && siennes.devoirs === 40 && siennes.ailleurs === 3 && siennes.neuves === 37, nom + " : l'élève doit avoir une copie par activité, dont les 3 créées ailleurs", JSON.stringify(siennes));
      verifier(apres.total === avant + 40 && apres.doubles === 0, nom + " : 40 lignes de plus dans la table des copies, sans doublon", avant + " puis " + apres.total + ", " + apres.doubles + " doublon(s)");
      verifier(b.jetes.length === 3 && !b.autres.length, nom + " : seuls nos 3 fichiers en trop doivent être retirés de OneDrive", JSON.stringify(b.jetes));
      verifier(!b.orphelins.length, nom + " : un fichier déposé reste dans « Copies élèves » sans servir à personne", b.orphelins.join(", "));
      verifier(!b.cassees.length, nom + " : le fichier d'une copie existante a été supprimé", JSON.stringify(b.cassees.slice(0, 3)));
      verifier(!G.inconnus.length, nom + " : appel OneDrive non prévu par le test", G.inconnus[0]);
      await ctx.close();
    });
    /* ---------- 7 ter. la copie est écrite dans la base mais la réponse se perd : le fichier ne doit surtout pas être retiré ---------- */
    await scenario("réponse perdue", async () => {
      const nom = "réponse perdue";
      const { ctx, page, G } = await ouvrir(nav, base, { nom, od: true, copies: { eleves: 28, devoirs: 40, nouveau: true }, perdues: 2 });
      const avant = (await copiesEnDouble(page)).total;
      for (let i = 0; i < 300 && G.envois.length < 40; i++) await page.waitForTimeout(200);
      await calme(page, G, nom);
      const apres = await copiesEnDouble(page), b = await bilanDepots(page, G), siennes = await sesCopies(page);
      verifier(G.envois.length === 40 && siennes.n === 40 && siennes.neuves === 40 && siennes.devoirs === 40, nom + " : 40 dépôts et 40 copies attendus", G.envois.length + " dépôt(s), " + JSON.stringify(siennes));
      verifier(!b.jetes.length, nom + " : aucun fichier ne doit être supprimé (les copies sont bien dans la base)", JSON.stringify(b.jetes));
      verifier(!b.cassees.length && !b.orphelins.length, nom + " : copie cassée ou fichier laissé sans copie", JSON.stringify([b.cassees.slice(0, 3), b.orphelins.slice(0, 3)]));
      verifier(apres.total === avant + 40 && apres.doubles === 0, nom + " : 40 lignes de plus, sans doublon", avant + " puis " + apres.total);
      await passage(page, G, nom);
      const b2 = await bilanDepots(page, G);
      verifier(G.envois.length === 40 && !b2.jetes.length && (await copiesEnDouble(page)).total === avant + 40, nom + " : le passage suivant ne doit rien refaire ni rien supprimer", G.envois.length + " dépôt(s), " + b2.jetes.length + " suppression(s)");
      await ctx.close();
    });
    /* ---------- 7 quater. OneDrive refuse deux partages : pas de fichier laissé derrière, et le passage suivant répare ---------- */
    await scenario("partage refusé", async () => {
      const nom = "partage refusé";
      const { ctx, page, G } = await ouvrir(nav, base, { nom, od: true, copies: { eleves: 28, devoirs: 40, nouveau: true }, refus: 2, consoleOk: "status of 403" });
      const avant = (await copiesEnDouble(page)).total;
      for (let i = 0; i < 300 && G.envois.length < 40; i++) await page.waitForTimeout(200);
      await calme(page, G, nom);
      let b = await bilanDepots(page, G), siennes = await sesCopies(page);
      verifier(G.envois.length === 40 && G.invitations === 38 && siennes.n === 38, nom + " : 40 dépôts, 38 partages et 38 copies attendus au premier passage", G.envois.length + " dépôt(s), " + G.invitations + " partage(s), " + siennes.n + " copie(s)");
      verifier(b.jetes.length === 2 && pareil(b.jetes.slice().sort(), G.refuses.slice().sort()), nom + " : les 2 fichiers dont le partage a échoué doivent être retirés, et eux seuls", JSON.stringify(b.jetes) + " / refusés : " + JSON.stringify(G.refuses));
      verifier(!b.orphelins.length && !b.cassees.length, nom + " : fichier laissé sans copie, ou copie cassée", JSON.stringify([b.orphelins.slice(0, 3), b.cassees.slice(0, 3)]));
      await passage(page, G, nom);
      b = await bilanDepots(page, G); siennes = await sesCopies(page);
      const apres = await copiesEnDouble(page);
      verifier(G.envois.length === 42 && siennes.n === 40 && siennes.devoirs === 40, nom + " : le passage suivant doit créer les 2 copies manquantes", G.envois.length + " dépôt(s), " + JSON.stringify(siennes));
      verifier(apres.total === avant + 40 && apres.doubles === 0 && b.jetes.length === 2 && !b.orphelins.length && !b.cassees.length, nom + " : état final incorrect", JSON.stringify({ total: apres.total, doubles: apres.doubles, jetes: b.jetes.length, orphelins: b.orphelins, cassees: b.cassees.length }));
      await ctx.close();
    });
    /* ---------- 7 quinquies. la liste des copies ne se lit pas à l'ouverture, puis la page est rafraîchie pendant la vérification ---------- */
    await scenario("copies illisibles à l'ouverture", async () => {
      const nom = "copies illisibles à l'ouverture";
      const { ctx, page, G } = await ouvrir(nav, base, { nom, od: true, copies: { eleves: 28, devoirs: 40 }, panne: { copies: 1 } });
      const avant = (await copiesEnDouble(page)).total, unParUn = () => page.evaluate(() => window.__PP_APPELS.filter(a => a.table === "copies" && a.op === "select" && a.lim === 1).length);
      for (let i = 0; i < 300 && await unParUn() < 60; i++) await page.waitForTimeout(100);
      verifier(await unParUn() >= 60, nom + " : chaque copie aurait dû être demandée à la base avant toute création", await unParUn() + " demande(s)");
      /* pendant que la vérification copie par copie continue, une action du prof fait relire toutes les listes de la page
         (ici « activer le code du cours », par un bouton ajouté pour l'essai) */
      const auClic = await unParUn();
      await page.evaluate(() => { const b = document.createElement("button"); b.dataset.act = "togglecode"; b.dataset.c = "tle"; b.dataset.on = "1"; document.body.appendChild(b); b.click(); b.remove(); });
      await attendre(page, () => /Code activé/.test((document.getElementById("toast") || {}).textContent || ""), null, nom + " : relecture des listes pendant la vérification");
      const aLaRelecture = await unParUn();
      verifier(auClic < 1000 && aLaRelecture < 1000, nom + " : l'essai devait relire les listes AVANT la fin de la vérification (essai à revoir)", auClic + " puis " + aLaRelecture + " sur 1200");
      await calme(page, G, nom);
      const attendues = await page.evaluate(() => window.__PP_BOUCHON.DB.copies.filter(x => x.objet_id >= 201).length);
      verifier(attendues >= 1200 && await unParUn() >= attendues, nom + " : toutes les copies attendues auraient dû être vérifiées une à une", await unParUn() + " demande(s) pour " + attendues + " copies");
      let b = await bilanDepots(page, G);
      verifier(G.envois.length === 0 && G.invitations === 0, nom + " : des copies déjà faites ont été déposées une 2e fois", G.envois.length + " dépôt(s)");
      verifier(!b.jetes.length, nom + " : un fichier OneDrive a été supprimé", b.jetes[0]);
      /* passage suivant : le ménage des copies en trop ne doit rien trouver (aucune copie comptée deux fois dans la page) */
      await passage(page, G, nom);
      b = await bilanDepots(page, G);
      const apres = await copiesEnDouble(page);
      verifier(!b.jetes.length && !b.cassees.length, nom + " : le ménage a supprimé des copies d'élèves (" + b.jetes.length + " fichier(s))", b.jetes.slice(0, 3).join(", "));
      verifier(apres.total === avant && G.envois.length === 0, nom + " : la table des copies a changé", avant + " puis " + apres.total + ", " + G.envois.length + " dépôt(s)");
      await ctx.close();
    });
    /* ---------- 7 sexies. page restée ouverte : un autre appareil a inscrit un élève et créé ses copies ---------- */
    await scenario("page ancienne, copies créées ailleurs", async () => {
      const nom = "page ancienne, copies créées ailleurs";
      const { ctx, page, G } = await ouvrir(nav, base, { nom, od: true, copies: { eleves: 28, devoirs: 40 } });
      for (let i = 0; i < 150 && !G.appels.includes("GET /me/drive"); i++) await page.waitForTimeout(200);
      await calme(page, G, nom);
      const avant = (await copiesEnDouble(page)).total;
      await page.evaluate(e => { const D = window.__PP_BOUCHON.DB;
        D.profiles.push({ id: "00000000-0000-4000-8000-000000500029", email: e, nom: "Élève 0029", role: "eleve", cree_le: new Date().toISOString(), prefs: {}, vu_le: null, derniere_visite: null, visites: 0 });
        D.inscriptions.push({ classe_id: "tle", email: e, nom: "Élève 0029" });
        D.devoirs.filter(d => d.id >= 201 && d.id <= 240).forEach(d => D.copies.push({ id: 700000 + d.id, classe_id: "tle", objet: "devoir", objet_id: d.id, source: "SRC-" + d.id, eleve_email: e, nom: d.ressources[0].label, od_id: "AILLEURS-" + d.id, web: "https://exemple.sharepoint.com/ailleurs-" + d.id, fichier: "https://exemple.sharepoint.com/dav/ailleurs-" + d.id + ".docx", cree_le: new Date().toISOString() })); }, nouvelEleve);
      await passage(page, G, nom);
      const apres = await copiesEnDouble(page), b = await bilanDepots(page, G), siennes = await sesCopies(page);
      verifier(G.envois.length === 0 && G.invitations === 0, nom + " : des copies déjà créées ailleurs ont été déposées une 2e fois dans OneDrive", G.envois.length + " dépôt(s)");
      verifier(!b.jetes.length, nom + " : un fichier OneDrive a été supprimé", b.jetes[0]);
      verifier(apres.total === avant + 40 && apres.doubles === 0 && siennes.ailleurs === 40, nom + " : la table des copies ne doit pas changer", (avant + 40) + " attendu, " + apres.total + " trouvé");
      await ctx.close();
    });
    /* ---------- 7 septies. page restée ouverte : un document a été remplacé depuis un autre appareil ---------- */
    await scenario("page ancienne, document remplacé ailleurs", async () => {
      const nom = "page ancienne, document remplacé ailleurs";
      const { ctx, page, G } = await ouvrir(nav, base, { nom, od: true, copies: { eleves: 28, devoirs: 40 } });
      for (let i = 0; i < 150 && !G.appels.includes("GET /me/drive"); i++) await page.waitForTimeout(200);
      await calme(page, G, nom);
      /* depuis un autre appareil : le fichier de l'activité 1 est remplacé (SRC-201 devient NEUF-201), les copies sont refaites */
      await page.evaluate(() => { const D = window.__PP_BOUCHON.DB, d = D.devoirs.find(x => x.id === 201);
        d.ressources = [{ type: "DOCX", label: d.ressources[0].label, url: "https://exemple.sharepoint.com/:w:/g/NEUF-201", od: { id: "NEUF-201", web: "https://exemple.sharepoint.com/NEUF-201.docx" } }];
        D.copies.forEach((c, i) => { if (c.objet_id === 201) Object.assign(c, { id: 600000 + i, source: "NEUF-201", od_id: "COPIE-B-" + i }); });
        localStorage.removeItem("pp_menage_orig"); });
      G.dossiers["/Activité 1"] = [{ id: "SRC-201", name: "Sujet.docx", file: {} }, { id: "NEUF-201", name: "Sujet 1.docx", file: {} }, { id: "AUTRE-1", name: "Annexe.pdf", file: {} }, { id: "DOS-1", name: "Copies élèves", folder: {} }];
      const avant = await copiesEnDouble(page);
      await passage(page, G, nom);
      let b = await bilanDepots(page, G);
      verifier(!b.jetes.includes("NEUF-201"), nom + " : le document ACTUEL de l'activité a été mis à la corbeille OneDrive (la page croyait encore à l'ancien)");
      verifier(pareil(b.jetes, ["SRC-201"]), nom + " : seule l'ancienne version du document doit partir à la corbeille", JSON.stringify(b.jetes));
      verifier(G.envois.length === 0 && !b.cassees.length && (await copiesEnDouble(page)).total === avant.total, nom + " : les copies des élèves ne doivent pas bouger", G.envois.length + " dépôt(s), " + b.cassees.length + " copie(s) cassée(s)");
      /* le bouton « Anciennes versions » sur cette même page : il relit tout, il ne reste rien à ranger */
      await aller(page, "#/admin/site", 600);
      await page.click('[data-act="odmenage"]');
      await attendre(page, () => /Rien à ranger|corbeille OneDrive|incomplet|OneDrive :/.test((document.getElementById("toast") || {}).textContent || ""), null, nom + " : réponse du bouton « Anciennes versions »");
      const dit = await page.evaluate(() => (document.getElementById("toast") || {}).textContent || "");
      await calme(page, G, nom);
      b = await bilanDepots(page, G);
      verifier(/Rien à ranger/.test(dit), nom + " : le bouton devrait répondre qu'il n'y a rien à ranger", dit);
      verifier(pareil(b.jetes, ["SRC-201"]) && G.envois.length === 0 && (await copiesEnDouble(page)).total === avant.total, nom + " : le bouton a supprimé ou créé quelque chose", JSON.stringify(b.jetes) + ", " + G.envois.length + " dépôt(s)");
      await ctx.close();
    });
    /* ---------- 8. élève : 2500 messages dans le chat de la classe, « Voir les messages plus anciens » va jusqu'au premier ---------- */
    await scenario("discussion", async () => {
      const { ctx, page } = await ouvrir(nav, base, { nom: "discussion", role: "eleve", chat: { classe: 2500 } });
      await aller(page, "#/chat/tle");
      const total = await page.evaluate(() => window.__PP_BOUCHON.DB.chat_messages.filter(m => m.classe_id === "tle" && m.eleve == null).length);
      const nb = () => page.evaluate(() => document.querySelectorAll("#chatListe .chatmsg").length);
      await attendre(page, () => document.querySelectorAll("#chatListe .chatmsg").length >= 150, null, "discussion : les 150 derniers messages");
      verifier(await nb() === 150, "discussion : 150 messages attendus à l'ouverture", await nb());
      for (let clic = 1; clic <= 9 && await page.$('[data-act="chatplus"]'); clic++) {
        const voulu = Math.min(150 + 300 * clic, total);
        await page.click('[data-act="chatplus"]');
        if (!await attendre(page, n => document.querySelectorAll("#chatListe .chatmsg").length === n, voulu, "discussion : " + voulu + " messages après " + clic + " clic(s) sur « plus anciens » (affichés : " + await nb() + ")", 20000)) break;
      }
      verifier(total > 2500 && await nb() === total, "discussion : tous les messages devraient être affichés à la fin", await nb() + " sur " + total);
      verifier(!(await page.$('[data-act="chatplus"]')), "discussion : le bouton « plus anciens » reste alors que tout est affiché");
      verifier(/Message de classe n° 1 \(test\)/.test(await page.innerText("#chatListe .chatmsg")), "discussion : le tout premier message n'est pas en haut de la liste");
      await ctx.close();
    });
    /* ---------- 9. prof : effacer une conversation privée de 1300 messages avec fichiers ---------- */
    await scenario("effacer une conversation", async () => {
      const { ctx, page } = await ouvrir(nav, base, { nom: "effacer une conversation", chat: { prive: 1300 } });
      await aller(page, "#/chat/tle/" + E1, 1200);
      const voulus = await page.evaluate(u => window.__PP_BOUCHON.DB.chat_messages.filter(m => m.eleve === u && m.fichier_chemin).map(m => m.fichier_chemin).sort(), E1);
      verifier(voulus.length > 1300, "effacer une conversation : le jeu de test devrait dépasser 1300 fichiers", voulus.length);
      await page.click('.chatavec [data-act="chateff"]'); await page.waitForTimeout(200);
      await page.click('.chatavec [data-act="chateffok"]');
      await attendre(page, () => /\/eleves$/.test(location.hash), null, "effacer une conversation : retour à la liste des élèves");
      await page.waitForTimeout(600);
      const retires = await page.evaluate(() => window.__PP_APPELS.filter(a => a.bucket === "chat" && a.op === "remove").flatMap(a => a.chemins).sort());
      verifier(pareil(retires, voulus), "effacer une conversation : tous les fichiers de la conversation doivent être retirés du stockage", retires.length + " retirés sur " + voulus.length);
      verifier(await page.evaluate(u => !window.__PP_BOUCHON.DB.chat_messages.some(m => m.eleve === u), E1), "effacer une conversation : des messages restent dans la base");
      await ctx.close();
    });
    /* ---------- 10. prof : 1100 élèves ---------- */
    await scenario("1100 élèves", async () => {
      const { ctx, page } = await ouvrir(nav, base, { nom: "1100 élèves", comptes: 1100 });
      await aller(page, "#/admin/eleves", 2000);
      const n = await page.evaluate(() => ({ titre: (document.querySelector("#admF option") || {}).textContent || "", lignes: document.querySelectorAll(".admtable tbody tr").length, comptes: [...document.querySelectorAll(".admtable tbody tr")].filter(tr => !/jamais connecté/i.test(tr.textContent)).length }));
      verifier(/\(1102\)/.test(n.titre) && n.lignes === 1102, "1100 élèves : la liste des élèves devrait compter 1102 lignes", n.titre + ", " + n.lignes + " ligne(s)");
      await aller(page, "#/admin/cours", 1200);
      verifier(/1101 élèves/.test(await page.innerText("#app")), "1100 élèves : le cours SNT devrait afficher 1101 élèves");
      await ctx.close();
    });
    /* ---------- 11. élève ordinaire : une seule demande par liste, comme avant ---------- */
    await scenario("élève", async () => {
      const { ctx, page } = await ouvrir(nav, base, { nom: "élève", role: "eleve" });
      await page.waitForTimeout(1200);
      for (const t of ["classes", "devoirs", "rendus", "corrections", "quiz", "resultats_quiz", "copies"]) { const d = await appels(page, t); verifier(d.length === 1 && pareil(d[0], [0, 1000]), "élève : la liste « " + t + " » devrait être lue en une seule demande", JSON.stringify(d)); }
      verifier(/Tle spé PC/.test(await page.innerText("#app")), "élève : l'accueil n'affiche pas ses cours");
      await ctx.close();
    });
  } catch (e) { erreurs.push("le test s'est arrêté : " + (e.stack || e.message || e)); }
  await nav.close(); serveur.close();
}

(async () => {
  try { partieCode(); } catch (e) { erreurs.push("partie « code » arrêtée : " + (e.stack || e)); }
  const apresCode = ok;
  try { await partieAlgorithme(); } catch (e) { erreurs.push("partie « toutLire » arrêtée : " + (e.stack || e)); }
  try { await partieMenage(); } catch (e) { erreurs.push("partie « ménage des copies » arrêtée : " + (e.stack || e)); }
  const apresAlgo = ok;
  if (!process.argv.includes("--sans-navigateur")) await partieNavigateur();
  console.log("Grandes listes : " + ok + " vérifications réussies (code : " + apresCode + ", lecture par paquets et ménage des copies : " + (apresAlgo - apresCode) + ", site : " + (ok - apresAlgo) + ")"
    + (erreurs.length ? ", " + erreurs.length + " échec(s) :\n - " + erreurs.join("\n - ") : ", aucune erreur."));
  process.exit(erreurs.length ? 1 : 0);
})();
