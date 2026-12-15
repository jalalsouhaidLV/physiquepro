/* =====================================================================
   PhysiquePro · test des fichiers cités dans un travail rendu
   (audit du 09/12/2026, point 5, côté site)
   ---------------------------------------------------------------------
   Un élève habile peut écrire lui-même dans la base, avec des commandes techniques et son propre compte, sans passer
   par le site. Son travail rendu peut alors citer n'importe quoi : le fichier d'un camarade, une adresse inventée…
   Ce test vérifie que le site n'utilise que les fichiers rangés dans le dossier de l'auteur du travail, pour ce
   devoir, et les fichiers OneDrive dont l'adresse est chez Microsoft (fichierRenduSur, 01-core.js) :
     A. la règle elle-même, cas par cas ;
     B. professeur sans OneDrive : affichage, visionneuse, page Fichiers, « Marquer comme non rendu », suppression du devoir
        (plus aucun fichier retiré du stockage : voir F) ;
     C. professeur avec OneDrive (faux Microsoft Graph) : le rangement automatique ne copie, ne partage et ne
        retire que les bons fichiers ;
     D. élève : sa page du devoir, et l'annulation de son envoi ;
     G. « Annuler l'envoi » garde les fichiers déjà déposés (demande de Jalal du 11/12/2026, script 59) : ils sont remis
        dans « Ton travail », reviennent au retour sur la page, repartent avec le nouvel envoi (même un fichier déjà rangé
        dans OneDrive), sauf ceux que l'élève retire ; rien n'est remis après « Marquer comme non rendu » ; le rangement
        OneDrive du prof sur une liste ancienne ne retire pas les fichiers gardés ;
     H. seule la dernière version rendue reste dans OneDrive (demande de Jalal du 15/12/2026) : un fichier OneDrive d'un envoi
        que l'élève a lui-même annulé, puis retiré avant de renvoyer, part dans la corbeille OneDrive, avant le rangement du
        nouveau fichier ; rien d'autre (fichier gardé, envoi retiré par le prof, envoi pas encore refait, hors « Travaux rendus ») ;
     E. travaux normaux (fichier du stockage, fichier OneDrive) : rien n'est mis de côté, aucune carte d'alerte ;
     F. corbeille du site (audit du 09/12/2026, constat C ; choix de Jalal du 10/12/2026) : un devoir ou une documentation
        supprimés gardent leurs fichiers tant qu'ils sont dans la corbeille ; restaurés, ils reviennent complets et leurs
        fichiers s'ouvrent ; la corbeille dit quand un fichier a déjà été effacé, et ne propose pas de restaurer ce qui
        ne peut plus revenir ; quand l'élément a quitté la corbeille, ses fichiers deviennent « Fichiers inutilisés ».
   Faux Supabase et faux OneDrive : aucune vraie donnée, aucun vrai appel.
   Lancer depuis la racine du dépôt : NODE_PATH=$(npm root -g) node sources/tests/test-fichiers-rendus.js
   ===================================================================== */
"use strict";
const { demarrer } = require("./serveur");
const { chromium } = require("playwright");
let ok = 0; const erreurs = [];
const verifier = (cond, quoi, detail) => { if (cond) ok++; else erreurs.push(quoi + (detail != null ? " (" + detail + ")" : "")); };

const A = "00000000-0000-4000-8000-000000000002", B = "00000000-0000-4000-8000-000000000003";
const EMAIL_A = "lv.eleve.test@lycee-verdun.edu.lb", EMAIL_B = "lv.binome.test@lycee-verdun.edu.lb";
/* « …fiche-test.pdf » : le faux stockage répond alors par un vrai petit PDF du dépôt, que le site peut lire et copier */
const NOM_B = "1700000000001-devoirB-fiche-test.pdf";
const BON_A = "1/" + A + "/1700000000002-devoirA-fiche-test.pdf", BON_B = "1/" + B + "/" + NOM_B;
const FAUX_OD = "https://faux-onedrive.example.net/connexion";
/* F : pièces jointes du professeur rangées dans le stockage du site (dossier « documents ») */
const SUJET = "tle/1700000000200-sujet.pdf", COURS = "tle/1700000000201-cours.pdf";

/* exécuté dans la page AVANT le site : rôle, OneDrive, et deux travaux rendus pour le devoir 1 */
function preparer(o) {
  window.__PP_ROLE = o.role;
  if (o.corbeille) window.__PP_CORBEILLE = true;                /* un retrait se passe comme dans la vraie base : corbeille et lignes liées */
  if (o.od) { window.__PP_OD = true; try { const t = String(Date.now()); ["pp_conf_copies", "pp_conf_dossiers", "pp_menage_orig"].forEach(k => localStorage.setItem(k, t)); } catch (_) {} }
  window.__PP_DONNEES = DB => {
    const A = o.A, B = o.B, hier = new Date(Date.now() - 864e5).toISOString();
    if (o.od) DB.reglages[0].data = Object.assign({}, DB.reglages[0].data, { onedrive: true });
    DB.copies = [];                                             /* pas de copie Word : le test ne regarde que les travaux rendus */
    DB.devoirs.forEach(d => { d.ressources = []; });
    if (o.corbeille) {                                          /* F : pièces jointes rangées dans le stockage du site, note du camarade, liste des fichiers du stockage */
      const vieux = new Date(Date.now() - 8 * 864e5).toISOString();
      DB.devoirs.find(d => d.id === 1).ressources = [{ type: "Fichier", label: "sujet.pdf", path: o.sujet }];
      DB.supports.find(x => x.id === 1).ressources = [{ type: "Fichier", label: "cours.pdf", path: o.cours }];
      DB.corrections.push({ rendu_id: 801, note: 12, commentaire: "Travail du camarade.", publiee: true, modifie_le: hier, grille: null, competences: null, annotations: null, audio: null });
      DB.pp_fichiers_test = [{ bucket: "documents", chemin: o.sujet, taille: 3000, cree_le: vieux }, { bucket: "documents", chemin: o.cours, taille: 4000, cree_le: vieux },
        { bucket: "rendus", chemin: o.bonA, taille: 1000, cree_le: vieux }, { bucket: "rendus", chemin: o.bonB, taille: 2000, cree_le: vieux }];
    }
    if (o.retires) {                                            /* H : envois annulés par l'élève, puis renvoyés (demande de Jalal du 15/12/2026) */
      const il = h => new Date(Date.now() - h * 36e5).toISOString(), od = id => ({ id, web: "https://exemple.sharepoint.com/personal/prof/Documents/" + id });
      const ligne = (fichiers, rendu_le) => ({ id: 700, devoir_id: 1, auteur: A, auteur_email: o.emailA, binome_email: null, lien: null, rendu_le, reponse: null, fichiers });
      DB.corbeille.push(
        { id: 71, lot: 71, table_nom: "rendus", supprime_par: A, supprime_le: il(3), restaure_le: null,          /* l'élève annule, retire l'ancien PDF, garde l'autre */
          ligne: ligne([{ nom: "devoirA.pdf", taille: 9, od: od("01VIEUX") }, { nom: "annexe.pdf", taille: 9, od: od("01GARDE") }, { nom: "x.pdf", od: od("01AILLEURS") }], il(5)) },
        { id: 72, lot: 72, table_nom: "rendus", supprime_par: o.prof, supprime_le: il(4), restaure_le: null,     /* « Marquer comme non rendu » du prof */
          ligne: ligne([{ nom: "prof.pdf", od: od("01PROF") }], il(6)) },
        { id: 73, lot: 73, table_nom: "rendus", supprime_par: A, supprime_le: new Date(Date.now() + 6e4).toISOString(), restaure_le: null,   /* annulé APRÈS l'envoi actuel */
          ligne: ligne([{ nom: "recent.pdf", od: od("01RECENT") }], il(1)) },
        { id: 74, lot: 74, table_nom: "rendus", supprime_par: B, supprime_le: il(3), restaure_le: null,          /* le camarade n'a pas renvoyé */
          ligne: Object.assign(ligne([{ nom: "b.pdf", od: od("01CAMARADE") }], il(5)), { auteur: B, auteur_email: o.emailB }) });
    }
    DB.rendus.push({ id: 801, devoir_id: 1, auteur: B, auteur_email: o.emailB, binome_email: null, lien: null, rendu_le: hier, reponse: null,
      fichiers: [{ chemin: o.bonB, nom: "devoirB.pdf", taille: 2000 }] });
    DB.rendus.push({ id: 802, devoir_id: 1, auteur: A, auteur_email: o.emailA, binome_email: null, lien: null, rendu_le: o.retires ? new Date(Date.now() - 36e5).toISOString() : hier, reponse: null,
      fichiers: o.retires ? [{ chemin: o.bonA, nom: "devoirA.pdf", taille: 1000 }, { nom: "annexe.pdf", taille: 9, od: { id: "01GARDE", web: "https://exemple.sharepoint.com/personal/prof/Documents/01GARDE" } }] : o.propre ? [{ chemin: o.bonA, nom: "devoirA.pdf", taille: 1000 }, { nom: "ancien.docx", taille: 5, od: { id: "01ANCIEN", web: "https://exemple.sharepoint.com/personal/prof/Documents/ancien.docx" } }] : [
        { chemin: o.bonA, nom: "devoirA.pdf", taille: 1000 },                                             /* 0 : le seul bon fichier */
        { chemin: o.bonB, nom: "copie.pdf", taille: 2000 },                                               /* 1 : le fichier du camarade */
        { chemin: "1/" + A + "/..\\" + B + "\\" + o.nomB, nom: "ruse.pdf" },                              /* 2 : sortie du dossier par « \ » */
        { chemin: "1/" + A + "/../" + B + "/" + o.nomB, nom: "ruse2.pdf" },                               /* 3 : sortie du dossier par « .. » */
        { chemin: "2/" + A + "/1700000000003-autre.pdf", nom: "autre-devoir.pdf" },                       /* 4 : un autre devoir */
        { nom: "Devoir.docx", od: { id: "ID-INVENTE", web: o.fauxOD } },                                  /* 5 : fausse adresse OneDrive */
        "texte",                                                                                          /* 6 : entrée mal formée */
        { nom: "sans rien" }                                                                              /* 7 : ni fichier ni OneDrive */
      ] });
  };
}

/* faux OneDrive (Microsoft Graph) : répond aux appels du site et note ce qui est déposé, partagé ou demandé */
function fauxGraph(route, G) {
  const req = route.request(), u = new URL(req.url()), m = req.method();
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS" };
  const json = (o, status) => route.fulfill({ status: status || 200, headers: Object.assign({ "content-type": "application/json" }, cors), body: JSON.stringify(o) });
  if (m === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
  let p = u.pathname.replace(/^\/v1\.0/, ""); try { p = decodeURIComponent(p); } catch (_) {}
  G.appels.push(m + " " + p);
  if (m === "PUT" && /:\/content$/.test(p)) { const n = G.envois.push(p.replace(/:\/content$/, "")); return json({ id: "RANGE-" + n, webUrl: "https://exemple.sharepoint.com/personal/prof/Documents/range-" + n, name: p.replace(/:\/content$/, "").split("/").pop() }); }
  if (m === "POST" && /\/invite$/.test(p)) { let dest = []; try { dest = (JSON.parse(req.postData() || "{}").recipients || []).map(x => x.email); } catch (_) {} G.invitations.push({ item: p.split("/")[4], dest }); return json({ value: [] }); }
  if (m === "DELETE") { G.suppressions.push(p); return route.fulfill({ status: 204, headers: cors }); }
  if (m === "GET" && p === "/me/drive") return json({ owner: { user: { id: "PROF-OD" } } });
  if (m === "GET" && /^\/me\/drive\/root:\//.test(p)) { const ch = p.replace(/^\/me\/drive\/root:/, ""); return json({ id: "DOSSIER:" + ch, name: ch.split("/").pop(), folder: {} }); }
  if (m === "GET" && /\/permissions$/.test(p)) return json({ value: [] });
  if (m === "GET" && /^\/me\/drive\/items\/[^/]+$/.test(p)) { const id = p.split("/").pop(); return json({ id, name: id, webUrl: "https://exemple.sharepoint.com/" + id, "@microsoft.graph.downloadUrl": "https://telechargement.exemple.test/" + id,
    parentReference: { path: "/drive/root:/PhysiquePro/Tle/Exercices/" + (/AILLEURS/.test(id) ? "Copies élèves" : "Travaux%20rendus") } }); }
  return json({ value: [] });
}

async function ouvrir(nav, base, o) {
  const ctx = await nav.newContext({ serviceWorkers: "block", locale: "fr-FR", viewport: { width: 1280, height: 860 } });
  await ctx.addInitScript(preparer, Object.assign({ A, B, prof: "00000000-0000-4000-8000-000000000001", emailA: EMAIL_A, emailB: EMAIL_B, bonA: BON_A, bonB: BON_B, nomB: NOM_B, fauxOD: FAUX_OD, sujet: SUJET, cours: COURS }, o));
  const page = await ctx.newPage(), G = { appels: [], envois: [], invitations: [], suppressions: [], dehors: [] };
  await page.route("**/*", r => { const u = new URL(r.request().url());
    if (["127.0.0.1", "localhost"].includes(u.hostname) || /^(data|blob):/.test(u.protocol)) return r.continue();
    if (/supabase\.(co|in)$/.test(u.hostname)) { erreurs.push(o.nom + " : requête vers Supabase " + u.href); return r.abort(); }
    if (u.hostname === "graph.microsoft.com") { if (o.od) return fauxGraph(r, G); G.appels.push(r.request().method() + " " + u.pathname); return r.fulfill({ status: 401, body: "" }); }
    if (u.hostname === "telechargement.exemple.test") return r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "content-type": "application/octet-stream" }, body: "contenu fictif" });
    G.dehors.push(u.hostname); return r.fulfill({ status: 200, body: "" }); });
  page.on("pageerror", e => erreurs.push(o.nom + " : erreur JavaScript " + e.message));
  page.on("console", m => { if (m.type() === "error") erreurs.push(o.nom + " : console " + m.text()); });
  await page.goto(base + "/#/accueil"); await page.waitForSelector("#app > :not(.loading)", { timeout: 60000 });
  return { ctx, page, G };
}
const aller = async (page, h, ms) => { await page.evaluate(x => { location.hash = x; }, h); await page.waitForTimeout(ms || 800); };
/* chemins demandés au stockage « rendus » depuis le repère n, pour une opération donnée */
const chemins = (page, op, n) => page.evaluate(([op, n]) => window.__PP_APPELS.slice(n || 0).filter(a => a.bucket === "rendus" && a.op === op).flatMap(a => a.chemins || []), [op, n]);
const repere = page => page.evaluate(() => window.__PP_APPELS.length);
/* tous les retraits demandés au stockage depuis le repère n, tous dossiers confondus (« dossier:chemin ») */
const retraits = (page, n) => page.evaluate(n => window.__PP_APPELS.slice(n || 0).filter(a => a.op === "remove" && a.bucket).flatMap(a => (a.chemins || []).map(c => a.bucket + ":" + c)), n);
const toastDit = page => page.evaluate(() => ((document.getElementById("toast") || {}).textContent || "").replace(/[\u00a0\u202f]/g, " "));
/* lignes de la corbeille affichées (sans celles des sauvegardes, plus bas dans la page) : titre, texte entier, bouton Restaurer présent ou non */
const lignesCorbeille = page => page.evaluate(() => [...document.querySelectorAll(".corbitem")].filter(x => !x.querySelector('[data-act="telsauv"]')).map(x => ({ titre: (x.querySelector(".corbtx b") || {}).textContent || "", texte: x.innerText.replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " ").trim(), bouton: !!x.querySelector('[data-act="restaurer"]'), lot: (x.querySelector('[data-act="restaurer"]') || { dataset: {} }).dataset.lot || "" })));
const memes = (L, attendu) => L.length === attendu.length && attendu.every(x => L.includes(x));
const sansFauxLien = page => page.evaluate(faux => { const h = [...document.querySelectorAll("a[href], iframe[src], img[src]")].map(x => x.getAttribute("href") || x.getAttribute("src") || ""); return !h.some(x => x.indexOf("faux-onedrive") >= 0 || x === faux); }, FAUX_OD);

(async () => {
  const serveur = await demarrer(0), base = "http://127.0.0.1:" + serveur.address().port;
  const nav = await chromium.launch();
  try {
    /* ================= A. la règle, cas par cas ================= */
    { const { ctx, page } = await ouvrir(nav, base, { nom: "règle", role: "prof" });
      const cas = [
        ["fichier dans le dossier de l'auteur", { chemin: "1/" + A + "/1700-a.pdf", nom: "a.pdf", taille: 10 }, true],
        ["nom avec espaces et accents dans le bon dossier", { chemin: "1/" + A + "/1700-mon été (2).pdf", nom: "mon été (2).pdf" }, true],
        ["fichier rangé dans OneDrive (adresse sharepoint.com)", { nom: "a.docx", taille: 5, od: { id: "01ABC", web: "https://lycee-my.sharepoint.com/personal/prof/Documents/a.docx" } }, true],
        ["fichier OneDrive personnel (1drv.ms)", { nom: "a.docx", od: { id: "01ABC", web: "https://1drv.ms/w/s!abc" } }, true],
        ["fichier du camarade", { chemin: "1/" + B + "/1700-b.pdf", nom: "b.pdf" }, false],
        ["même élève, autre devoir", { chemin: "2/" + A + "/1700-a.pdf", nom: "a.pdf" }, false],
        ["devoir 1 pris pour le devoir 11", { chemin: "11/" + A + "/1700-a.pdf", nom: "a.pdf" }, false],
        ["sous-dossier", { chemin: "1/" + A + "/sous/1700-a.pdf", nom: "a.pdf" }, false],
        ["sortie du dossier par « .. »", { chemin: "1/" + A + "/../" + B + "/1700-b.pdf", nom: "b.pdf" }, false],
        ["sortie du dossier par « \\ »", { chemin: "1/" + A + "/..\\" + B + "\\1700-b.pdf", nom: "b.pdf" }, false],
        ["nom fait de points", { chemin: "1/" + A + "/..", nom: "x" }, false],
        ["nom fait de points codés", { chemin: "1/" + A + "/%2E%2e", nom: "x" }, false],
        ["dossier seul, sans nom de fichier", { chemin: "1/" + A + "/", nom: "x" }, false],
        ["dossier presque pareil", { chemin: "1/" + A + "0/1700-a.pdf", nom: "a.pdf" }, false],
        ["chemin qui n'est pas un texte", { chemin: 12, nom: "a.pdf" }, false],
        ["nom qui n'est pas un texte", { chemin: "1/" + A + "/1700-a.pdf", nom: { x: 1 } }, false],
        ["adresse OneDrive inventée", { nom: "a.docx", od: { id: "X", web: FAUX_OD } }, false],
        ["adresse qui imite sharepoint.com", { nom: "a.docx", od: { id: "X", web: "https://exemple.sharepoint.com.faux.example.net/a" } }, false],
        ["sharepoint.com caché derrière un @", { nom: "a.docx", od: { id: "X", web: "https://exemple.sharepoint.com@faux.example.net/a" } }, false],
        ["adresse OneDrive sans https", { nom: "a.docx", od: { id: "X", web: "http://exemple.sharepoint.com/a" } }, false],
        ["adresse « javascript: »", { nom: "a.docx", od: { id: "X", web: "javascript:alert(1)//.sharepoint.com/" } }, false],
        ["OneDrive sans identifiant", { nom: "a.docx", od: { web: "https://exemple.sharepoint.com/a" } }, false],
        ["bon fichier mais fausse adresse OneDrive en plus", { chemin: "1/" + A + "/1700-a.pdf", nom: "a.pdf", od: { id: "X", web: FAUX_OD } }, false],
        ["entrée déjà mise de côté", { chemin: "1/" + A + "/1700-a.pdf", nom: "a.pdf", refuse: true, cite: "trace gardée" }, false],
        ["texte seul", "1/" + A + "/1700-a.pdf", false],
        ["liste à la place d'une entrée", [{ chemin: "1/" + A + "/1700-a.pdf" }], false],
        ["rien", null, false],
        ["ni fichier ni OneDrive", { nom: "a.pdf" }, false]
      ];
      const r = await page.evaluate(([cas, A]) => { const T = window.__ppTest; if (!T || !T.verifierFichiers) return null;
        const un = cas.map(c => T.verifierFichiers({ devoir_id: 1, auteur: A, fichiers: [JSON.parse(JSON.stringify(c[1]))] }).fichiers[0]);
        const beaucoup = T.verifierFichiers({ devoir_id: 1, auteur: A, fichiers: Array.from({ length: 150 }, (_, i) => ({ chemin: "1/" + A + "/" + i + "-a.pdf", nom: "a.pdf" })) }).fichiers;
        const pasListe = T.verifierFichiers({ devoir_id: 1, auteur: A, fichiers: "x" }).fichiers, absent = T.verifierFichiers({ devoir_id: 1, auteur: A }).fichiers;
        return { un, beaucoup: beaucoup.length, bons: beaucoup.filter(f => !f.refuse).length, pasListe, absent }; }, [cas, A]);
      verifier(!!r, "règle : la fonction de vérification n'est pas joignable par le test");
      if (r) {
        cas.forEach((c, i) => { const f = r.un[i], garde = !!f && !f.refuse;
          verifier(garde === c[2], "règle : « " + c[0] + " » devrait être " + (c[2] ? "gardé" : "mis de côté"), JSON.stringify(f));
          if (!c[2]) verifier(f && f.refuse === true && !f.chemin && !f.od && typeof f.nom === "string" && f.nom.length > 0, "règle : « " + c[0] + " » mis de côté garde un chemin, une adresse OneDrive ou perd son nom", JSON.stringify(f));
          else verifier(JSON.stringify(f) === JSON.stringify(c[1]), "règle : « " + c[0] + " » gardé mais modifié", JSON.stringify(f)); });
        verifier(r.un[4].cite === "1/" + B + "/1700-b.pdf" && r.un[16].cite === FAUX_OD && r.un[23].cite === "trace gardée", "règle : l'adresse citée n'est pas gardée comme simple texte pour le professeur", JSON.stringify([r.un[4], r.un[16], r.un[23]]));
        verifier(r.beaucoup === 100 && r.bons === 100, "règle : au plus 100 fichiers par travail", r.beaucoup + " gardés");
        verifier(Array.isArray(r.pasListe) && !r.pasListe.length && Array.isArray(r.absent) && !r.absent.length, "règle : une liste absente ou mal formée devrait devenir une liste vide");
      }
      await ctx.close(); }

    /* ================= B. professeur, OneDrive éteint ================= */
    { const { ctx, page, G } = await ouvrir(nav, base, { nom: "prof sans OneDrive", role: "prof" });
      await page.waitForTimeout(4600);                                        /* le rangement automatique démarre 4 s après l'ouverture : OneDrive éteint, il ne doit rien faire */
      verifier(!(await chemins(page, "createSignedUrl")).length && !(await chemins(page, "remove")).length, "prof sans OneDrive : des fichiers rendus ont été ouverts ou retirés à l'ouverture du site");
      await aller(page, "#/devoir/1");
      await page.click('button.st[data-n="' + EMAIL_A + '"]'); await page.waitForTimeout(500);
      const v = await page.evaluate(() => ({ cartes: document.querySelectorAll(".att.rcards .rcard:not(.ecarte)").length, ecartes: [...document.querySelectorAll(".att.rcards .rcard.ecarte")].map(x => x.innerText.replace(/\s+/g, " ").trim()),
        liensEcartes: document.querySelectorAll(".att.rcards .rcard.ecarte a, .att.rcards .rcard.ecarte [data-act]").length, phrase: (document.querySelector(".fecartes") || {}).innerText || "",
        visionneuse: (document.querySelector('button[data-act="voir"]') || { dataset: {} }).dataset.i }));
      verifier(v.cartes === 1, "prof : le bon fichier de l'élève devrait être la seule carte cliquable", v.cartes + " cartes");
      verifier(v.ecartes.length === 7 && v.ecartes.every(t => /Fichier mis de côté/.test(t)), "prof : les 7 fichiers douteux devraient être affichés « Fichier mis de côté »", v.ecartes.length + " : " + v.ecartes.join(" | "));
      verifier(v.liensEcartes === 0, "prof : une carte mise de côté reste cliquable");
      verifier(/7 fichiers de ce travail sont mis de côté/.test(v.phrase.replace(/[  ]/g, " ")), "prof : la phrase d'explication manque", v.phrase);
      verifier(v.visionneuse === "0", "prof : « Ouvrir dans la visionneuse » devrait ouvrir le bon fichier", v.visionneuse);
      verifier(await sansFauxLien(page), "prof : la fausse adresse OneDrive est un lien dans la page du devoir");
      /* visionneuse : le bon fichier s'ouvre, les fichiers mis de côté ne sont jamais demandés */
      /* carte du fichier (choix de Jalal du 11/12/2026) : le fichier s'ouvre dans un nouvel onglet, avec la seule adresse du bon fichier */
      let n0 = await repere(page);
      const demandes = []; const noter = q => demandes.push(q.url()); ctx.on("request", noter);
      const [onglet] = await Promise.all([ctx.waitForEvent("page", { timeout: 5000 }).catch(() => null), page.click('.att.rcards .rcard:not(.ecarte) a.rtxt')]);
      await page.waitForTimeout(700);
      verifier(!!onglet, "prof : cliquer sur la carte du fichier rendu devrait ouvrir un nouvel onglet");
      if (onglet) { for (let k = 0; k < 25 && !demandes.some(u => /\/sources\/tests\/fiche-test\.pdf$/.test(u)); k++) await page.waitForTimeout(200);
        /* Chromium sans écran télécharge le PDF au lieu de l'afficher : on vérifie que le nouvel onglet l'a bien demandé */
        verifier(demandes.some(u => /\/sources\/tests\/fiche-test\.pdf$/.test(u)), "prof : le nouvel onglet devrait ouvrir le fichier (adresse signée)", onglet.url()); await onglet.close().catch(() => {}); }
      ctx.off("request", noter);
      verifier(memes(await chemins(page, "createSignedUrl", n0), [BON_A]), "prof : la carte devrait demander seulement le bon fichier", (await chemins(page, "createSignedUrl", n0)).join(" | "));
      verifier(await page.evaluate(() => !document.querySelector(".vbody") && !!document.querySelector(".att.rcards")), "prof : la carte ne devrait pas quitter la page de correction");
      n0 = await repere(page);
      await page.click('button[data-act="voir"]'); await page.waitForTimeout(900);
      verifier(memes(await chemins(page, "createSignedUrl", n0), [BON_A]), "visionneuse : seul le bon fichier devrait être ouvert", (await chemins(page, "createSignedUrl", n0)).join(" | "));
      for (const i of [1, 2, 3, 4, 5, 6, 7]) {
        n0 = await repere(page); const g0 = G.appels.length;
        await page.click('button[data-act="vfile"][data-i="' + i + '"]'); await page.waitForTimeout(450);
        const t = await page.evaluate(() => ({ texte: (document.querySelector(".vbody") || {}).innerText || "", cadres: document.querySelectorAll(".vbody iframe, .vbody img, .vbody video, .vbody a").length, pied: document.querySelectorAll(".vfoot").length }));
        verifier(/Fichier mis de côté/.test(t.texte) && t.cadres === 0 && t.pied === 0, "visionneuse : le fichier n° " + i + " devrait afficher seulement « Fichier mis de côté »", t.texte.replace(/\s+/g, " ").slice(0, 140) + " / " + t.cadres + " / " + t.pied);
        verifier(!(await chemins(page, "createSignedUrl", n0)).length && !(await chemins(page, "createSignedUrls", n0)).length && G.appels.length === g0, "visionneuse : le fichier n° " + i + " a été demandé au stockage ou à OneDrive");
      }
      verifier(await page.evaluate(B => (document.querySelector(".vbody") || {}).innerText.indexOf("sans rien") >= 0, B), "visionneuse : le nom du dernier fichier mis de côté manque");
      await page.click('button[data-act="vfile"][data-i="1"]'); await page.waitForTimeout(300);
      verifier(await page.evaluate(b => (document.querySelector(".vbody") || {}).innerText.indexOf(b) >= 0, BON_B), "visionneuse : l'adresse citée devrait être montrée au professeur, en simple texte");
      verifier(await sansFauxLien(page), "visionneuse : la fausse adresse OneDrive est un lien");
      await page.click('[data-act="vclose"]'); await page.waitForTimeout(500);
      /* Réglages › Fichiers : la carte « Fichiers mis de côté » prévient le professeur */
      await aller(page, "#/admin/fichiers", 1500);
      const adm = await page.evaluate(() => { const c = document.querySelector(".fecartes-adm"); return c ? { texte: c.innerText.replace(/[  ]/g, " "), lignes: c.querySelectorAll("ul.files li").length, liens: [...c.querySelectorAll("a")].map(a => a.getAttribute("href")) } : null; });
      verifier(!!adm, "page Fichiers : la carte « Fichiers mis de côté » manque");
      if (adm) {
        verifier(/7 fichiers cités dans des travaux rendus ne sont pas rangés/.test(adm.texte) && adm.lignes === 7, "page Fichiers : la carte devrait annoncer et lister 7 fichiers", adm.lignes + " lignes");
        verifier(adm.texte.indexOf(BON_B) >= 0 && adm.texte.indexOf(FAUX_OD) >= 0 && /Élève Test/.test(adm.texte) && /Exercices sur les ondes/.test(adm.texte), "page Fichiers : devoir, élève ou adresse citée manquent dans la carte", adm.texte.slice(0, 300));
        verifier(adm.liens.length === 7 && adm.liens.every(h => h === "#/devoir/1"), "page Fichiers : chaque ligne devrait mener au devoir, et à rien d'autre", adm.liens.join(" | "));
      }
      verifier(await sansFauxLien(page), "page Fichiers : la fausse adresse OneDrive est un lien");
      await aller(page, "#/devoir/1"); await page.click('button.st[data-n="' + EMAIL_A + '"]'); await page.waitForTimeout(500);
      /* « Marquer comme non rendu » : seul le bon fichier de CET élève est retiré du stockage */
      n0 = await repere(page);
      await page.click('button[data-act="nonrendu"][data-id="802"]'); await page.waitForTimeout(400);
      await page.click('[data-act="mok"]'); await page.waitForTimeout(900);
      const r1 = await chemins(page, "remove", n0), reste = await page.evaluate(() => window.__PP_BOUCHON.DB.rendus.map(r => r.id));
      verifier(memes(r1, [BON_A]), "non rendu : seul le fichier de l'élève devrait être retiré du stockage", r1.join(" | "));
      verifier(!reste.includes(802) && reste.includes(801), "non rendu : le travail de l'élève devrait être retiré, celui du camarade gardé", reste.join(","));
      await ctx.close(); }
    /* suppression du devoir : plus AUCUN fichier n'est retiré du stockage, ni les bons ni les douteux (constat C : le devoir
       part dans la corbeille, ses fichiers restent avec lui ; la suite est contrôlée en F) */
    { const { ctx, page } = await ouvrir(nav, base, { nom: "prof, suppression du devoir", role: "prof" });
      await aller(page, "#/classe/tle");
      const n0 = await repere(page);
      await page.evaluate(() => { const a = document.createElement("a"); a.href = "#"; a.dataset.act = "suppr"; a.dataset.k = "devoir"; a.dataset.id = "1"; a.dataset.titre = "Exercices"; a.textContent = "x"; document.querySelector("#app").appendChild(a); a.click(); });
      await page.waitForTimeout(400); await page.click('[data-act="mok"]'); await page.waitForTimeout(1000);
      const r2 = await retraits(page, n0);
      verifier(!r2.length, "suppression du devoir : aucun fichier ne devrait être retiré du stockage", r2.join(" | "));
      verifier(await page.evaluate(() => !window.__PP_BOUCHON.DB.devoirs.some(d => d.id === 1)), "suppression du devoir : le devoir est encore dans la base");
      await ctx.close(); }

    /* ================= C. professeur, OneDrive allumé : rangement automatique ================= */
    { const { ctx, page, G } = await ouvrir(nav, base, { nom: "prof avec OneDrive", role: "prof", od: true });
      let fini = false;
      try { await page.waitForFunction(() => { const r = window.__PP_BOUCHON.DB.rendus.find(x => x.id === 801); return r && r.fichiers[0] && r.fichiers[0].od; }, null, { timeout: 40000 }); fini = true; } catch (_) {}
      verifier(fini, "OneDrive : le rangement automatique n'a pas rangé le travail du camarade");
      await page.waitForTimeout(1500);
      await page.evaluate(() => window.__ppTest.transferer());                 /* un second passage ne doit rien refaire */
      await page.waitForTimeout(800);
      const etat = await page.evaluate(() => window.__PP_BOUCHON.DB.rendus.filter(r => r.id > 800).map(r => ({ id: r.id, fichiers: r.fichiers })));
      const fA = (etat.find(r => r.id === 802) || { fichiers: [] }).fichiers, fB = (etat.find(r => r.id === 801) || { fichiers: [] }).fichiers;
      const rendusOD = G.envois.filter(p => /Travaux rendus\//.test(p));
      verifier(rendusOD.length === 2, "OneDrive : 2 fichiers devraient être copiés dans « Travaux rendus »", rendusOD.length + " : " + rendusOD.join(" | "));
      verifier(rendusOD.some(p => /Élève Test - devoirA\.pdf$/.test(p)) && rendusOD.some(p => /Binôme Test - devoirB\.pdf$/.test(p)), "OneDrive : chaque fichier devrait être rangé sous le nom de son auteur", rendusOD.join(" | "));
      verifier(!G.envois.some(p => /copie\.pdf|ruse|autre-devoir|Devoir\.docx|sans rien/.test(p)), "OneDrive : un fichier douteux a été copié", G.envois.join(" | "));
      const inv = G.invitations.filter(x => /^RANGE-/.test(x.item));
      verifier(inv.length === 2 && inv.some(x => x.dest.length === 1 && x.dest[0] === EMAIL_A) && inv.some(x => x.dest.length === 1 && x.dest[0] === EMAIL_B), "OneDrive : chaque fichier rangé devrait être partagé en lecture avec son seul auteur", JSON.stringify(inv));
      verifier(!G.appels.some(x => /ID-INVENTE/.test(x)), "OneDrive : l'identifiant inventé par l'élève a été demandé à Microsoft");
      const signes = await chemins(page, "createSignedUrl"), retires = await chemins(page, "remove");
      verifier(memes(signes, [BON_A, BON_B]), "OneDrive : seuls les deux bons fichiers devraient être lus dans le stockage, une fois chacun", signes.join(" | "));
      verifier(memes(retires, [BON_A, BON_B]), "OneDrive : seuls les deux bons fichiers devraient être retirés du stockage, une fois chacun", retires.join(" | "));
      verifier(fB.length === 1 && fB[0].od && !fB[0].chemin && /sharepoint\.com/.test(fB[0].od.web), "OneDrive : le travail du camarade devrait pointer vers son fichier OneDrive", JSON.stringify(fB));
      verifier(fA.length === 8 && fA[0].od && !fA[0].chemin && fA.slice(1).every(f => f && f.refuse === true && !f.chemin && !f.od), "OneDrive : le travail de l'élève devrait garder 1 fichier rangé et 7 entrées mises de côté", JSON.stringify(fA).slice(0, 400));
      /* la page du devoir après rangement : toujours aucun lien vers la fausse adresse */
      await aller(page, "#/devoir/1"); await page.click('button.st[data-n="' + EMAIL_A + '"]'); await page.waitForTimeout(500);
      verifier(await sansFauxLien(page) && (await page.$$(".att.rcards .rcard.ecarte")).length === 7, "OneDrive : après rangement, la page du devoir devrait garder 7 cartes mises de côté et aucun faux lien");
      verifier(!G.dehors.some(h => /faux-onedrive/.test(h)), "OneDrive : le site a appelé la fausse adresse");
      await ctx.close(); }

    /* ================= D. l'élève lui-même ================= */
    { const { ctx, page, G } = await ouvrir(nav, base, { nom: "élève", role: "eleve" });
      await aller(page, "#/devoir/1", 1000);
      const v = await page.evaluate(() => { const z = document.querySelector(".yourwork") || document.querySelector("#app"); return { cartes: z.querySelectorAll(".rcard").length, noms: [...z.querySelectorAll(".rcard")].map(x => x.innerText.replace(/\s+/g, " ").trim()).join(" | "), phrase: (z.querySelector(".fecartes") || {}).innerText || "", bouton: !!document.querySelector('[data-act="unsubmit"][data-id="802"]') }; });
      verifier(v.cartes === 1 && /devoirA\.pdf/.test(v.noms), "élève : seul son bon fichier devrait être affiché", v.cartes + " : " + v.noms);
      verifier(/7 fichiers de ce travail sont mis de côté/.test(v.phrase.replace(/[  ]/g, " ")), "élève : la phrase d'explication manque", v.phrase);
      verifier(await sansFauxLien(page), "élève : la fausse adresse OneDrive est un lien dans sa page");
      const lus = [...await chemins(page, "createSignedUrl"), ...await chemins(page, "createSignedUrls")];
      verifier(lus.every(c => c === BON_A), "élève : un fichier mis de côté a été demandé au stockage", lus.join(" | "));
      verifier(v.bouton, "élève : le bouton « Annuler l'envoi » manque");
      /* depuis le 11/12/2026 (demande de Jalal, script 59) : l'annulation ne retire plus rien du stockage ; seul le bon fichier est remis */
      if (v.bouton) { const n0 = await repere(page);
        await page.click('[data-act="unsubmit"][data-id="802"]'); await page.waitForTimeout(1200);
        const r = await chemins(page, "remove", n0);
        verifier(!r.length, "élève : l'annulation ne devrait plus rien retirer du stockage", r.join(" | "));
        const g = await page.evaluate(() => [...document.querySelectorAll('.yourwork [data-act="rmgarde"]')].map(b => b.closest(".rcard").innerText.replace(/\s+/g, " ").trim()));
        verifier(g.length === 1 && /devoirA\.pdf/.test(g[0]) && /déjà déposé/.test(g[0]), "élève : après l'annulation, seul son bon fichier devrait être gardé", g.join(" | ")); }
      verifier(!G.appels.length && !G.dehors.some(h => /faux-onedrive/.test(h)), "élève : le site a appelé Microsoft ou la fausse adresse", G.appels.concat(G.dehors).join(" | "));
      await ctx.close(); }

    /* ================= E. travaux normaux : rien n'est mis de côté ================= */
    { const { ctx, page } = await ouvrir(nav, base, { nom: "prof, travaux normaux", role: "prof", propre: true });
      await aller(page, "#/devoir/1"); await page.click('button.st[data-n="' + EMAIL_A + '"]'); await page.waitForTimeout(500);
      const v = await page.evaluate(() => ({ cartes: document.querySelectorAll(".att.rcards .rcard:not(.ecarte)").length, ecartes: document.querySelectorAll(".rcard.ecarte, .fecartes").length }));
      verifier(v.cartes === 2 && v.ecartes === 0, "travaux normaux (prof) : 2 fichiers affichés et aucun mis de côté", v.cartes + " / " + v.ecartes);
      await aller(page, "#/admin/fichiers", 1500);
      verifier(await page.$(".edcard") && !(await page.$(".fecartes-adm")), "travaux normaux : la carte « Fichiers mis de côté » ne devrait pas apparaître dans la page Fichiers");
      await ctx.close(); }
    { const { ctx, page } = await ouvrir(nav, base, { nom: "élève, travail normal", role: "eleve", propre: true });
      await aller(page, "#/devoir/1", 1000);
      const v = await page.evaluate(() => { const z = document.querySelector(".yourwork") || document.querySelector("#app"); return { cartes: z.querySelectorAll(".rcard").length, ecartes: document.querySelectorAll(".rcard.ecarte, .fecartes").length, od: !!z.querySelector('a[href="https://exemple.sharepoint.com/personal/prof/Documents/ancien.docx"]') }; });
      verifier(v.cartes === 2 && v.ecartes === 0 && v.od, "travail normal (élève) : ses 2 fichiers affichés, dont celui rangé dans OneDrive, et aucun mis de côté", JSON.stringify(v));
      await ctx.close(); }

    /* ================= G. « Annuler l'envoi » garde les fichiers déjà déposés (demande de Jalal du 11/12/2026, script 59) ================= */
    const cartesGardees = page => page.evaluate(() => [...document.querySelectorAll('.yourwork [data-act="rmgarde"]')].map(b => b.closest(".rcard").innerText.replace(/\s+/g, " ").trim()));
    const nouveauRendu = page => page.evaluate(A => (window.__PP_BOUCHON.DB.rendus.find(r => r.devoir_id === 1 && r.auteur === A) || null), A);
    const ANCIEN_OD = { id: "01RANGE", web: "https://exemple.sharepoint.com/personal/prof/Documents/Travaux%20rendus/Eleve%20-%20range.pdf" };
    /* G1. un fichier du stockage et un fichier déjà rangé dans OneDrive : annuler, recharger, retirer l'un, ajouter un nouveau, rendre */
    { const { ctx, page } = await ouvrir(nav, base, { nom: "élève, annuler puis rendre à nouveau", role: "eleve", propre: true });
      await page.evaluate(od => { const r = window.__PP_BOUCHON.DB.rendus.find(x => x.id === 802); r.fichiers[1] = { nom: "rangé.pdf", taille: 7, od }; }, ANCIEN_OD);
      await page.evaluate(() => window.__ppTest.rafraichir()); await aller(page, "#/devoir/1", 1000);
      const n0 = await repere(page);
      await page.click('[data-act="unsubmit"][data-id="802"]'); await page.waitForTimeout(1200);
      verifier(!(await chemins(page, "remove", n0)).length, "annuler l'envoi : un fichier a été retiré du stockage");
      let g = await cartesGardees(page);
      verifier(g.length === 2 && /devoirA\.pdf/.test(g[0]) && /rangé\.pdf/.test(g[1]) && g.every(x => /déjà déposé/.test(x)), "annuler l'envoi : les 2 fichiers déjà déposés devraient être remis dans « Ton travail »", g.join(" | "));
      verifier(/tes fichiers sont gardés/.test(await toastDit(page)), "annuler l'envoi : le message devrait dire que les fichiers sont gardés", await toastDit(page));
      verifier(/^Rendre$/.test((await page.textContent('[data-act="submit"]')).trim()), "annuler l'envoi : le bouton devrait dire « Rendre »");
      verifier(/sont gardés\s*: ils seront rendus avec ton nouvel envoi/.test(await page.evaluate(() => ((document.querySelector(".gardesnote") || {}).textContent || "").replace(/[\u00a0\u202f]/g, " "))), "annuler l'envoi : la phrase d'explication manque");
      /* la même page plus tard (rechargement : l'état du site est oublié, la base, elle, sait toujours) */
      await page.evaluate(() => { const S = window.__ppTest.etat(); S.gardes = {}; }); await aller(page, "#/accueil", 400); await aller(page, "#/devoir/1", 1000);
      g = await cartesGardees(page);
      verifier(g.length === 2, "annuler l'envoi : après un retour sur la page, les fichiers gardés devraient revenir (liste lue dans la base)", g.join(" | "));
      /* l'élève retire lui-même le fichier OneDrive */
      const n1 = await repere(page);
      await page.click('.yourwork [data-act="rmgarde"][data-i="1"]'); await page.waitForTimeout(400);
      g = await cartesGardees(page);
      verifier(g.length === 1 && /devoirA\.pdf/.test(g[0]), "retirer un fichier gardé : il devrait disparaître de « Ton travail »", g.join(" | "));
      await page.evaluate(() => { window.__ppTest.etat().gardes = {}; }); await aller(page, "#/accueil", 400); await aller(page, "#/devoir/1", 1000);
      g = await cartesGardees(page);
      verifier(g.length === 1 && /devoirA\.pdf/.test(g[0]), "retirer un fichier gardé : il ne devrait pas revenir au retour sur la page", g.join(" | "));
      /* un nouveau fichier, puis « Rendre » : le fichier gardé repart tel quel, sans nouvel envoi ; rien n'est retiré */
      await page.setInputFiles("#fileIn", [{ name: "nouveau.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 essai") }]); await page.waitForTimeout(300);
      await page.click('[data-act="submit"]'); await page.waitForTimeout(1800);
      const r = await nouveauRendu(page), envois = await page.evaluate(n => window.__PP_APPELS.slice(n).filter(a => a.bucket === "rendus" && a.op === "upload").map(a => a.chemin), n1);
      verifier(r && r.fichiers.length === 2 && r.fichiers[0].chemin === BON_A && /^1\/[^/]+\/\d+-nouveau\.pdf$/.test(r.fichiers[1].chemin || ""), "rendre à nouveau : le travail devrait citer le fichier gardé puis le nouveau", JSON.stringify(r && r.fichiers));
      verifier(envois.length === 1 && /nouveau\.pdf$/.test(envois[0]), "rendre à nouveau : seul le nouveau fichier devrait être envoyé", envois.join(" | "));
      verifier(!(await chemins(page, "remove", n0)).length, "rendre à nouveau : un fichier a été retiré du stockage");
      verifier(!(await page.$('.yourwork [data-act="rmgarde"]')) && await page.$('[data-act="unsubmit"]'), "rendre à nouveau : la page devrait montrer le travail rendu, sans fichier gardé");
      await ctx.close(); }
    /* G2. le fichier déjà rangé dans OneDrive repart avec le nouvel envoi, à l'identique */
    { const { ctx, page } = await ouvrir(nav, base, { nom: "élève, fichier OneDrive gardé", role: "eleve", propre: true });
      await page.evaluate(od => { const r = window.__PP_BOUCHON.DB.rendus.find(x => x.id === 802); r.fichiers = [{ nom: "rangé.pdf", taille: 7, od }]; }, ANCIEN_OD);
      await page.evaluate(() => window.__ppTest.rafraichir()); await aller(page, "#/devoir/1", 1000);
      await page.click('[data-act="unsubmit"][data-id="802"]'); await page.waitForTimeout(1200);
      verifier(/ton fichier est gardé/.test(await toastDit(page)), "fichier OneDrive : le message devrait dire que le fichier est gardé", await toastDit(page));
      await page.click('[data-act="submit"]'); await page.waitForTimeout(1500);
      const r = await nouveauRendu(page);
      verifier(r && r.fichiers.length === 1 && !r.fichiers[0].chemin && JSON.stringify(r.fichiers[0].od) === JSON.stringify(ANCIEN_OD) && r.fichiers[0].nom === "rangé.pdf", "fichier OneDrive : il devrait repartir à l'identique avec le nouvel envoi", JSON.stringify(r && r.fichiers));
      await ctx.close(); }
    /* G5. la base ne connaît pas encore pp_fichiers_annules (script 59 pas posé) : juste après l'annulation, le fichier du stockage est
       gardé quand même (connu de la page) ; le fichier déjà rangé dans OneDrive ne l'est pas (la base le refuserait) */
    { const { ctx, page } = await ouvrir(nav, base, { nom: "élève, base sans le script 59", role: "eleve", propre: true });
      await page.evaluate(od => { window.__PP_RPC_ABSENTES = ["pp_fichiers_annules"]; const r = window.__PP_BOUCHON.DB.rendus.find(x => x.id === 802); r.fichiers[1] = { nom: "rangé.pdf", taille: 7, od }; }, ANCIEN_OD);
      await page.evaluate(() => window.__ppTest.rafraichir()); await aller(page, "#/devoir/1", 1000);
      const n0 = await repere(page);
      await page.click('[data-act="unsubmit"][data-id="802"]'); await page.waitForTimeout(1200);
      const g = await cartesGardees(page);
      verifier(g.length === 1 && /devoirA\.pdf/.test(g[0]) && !(await chemins(page, "remove", n0)).length, "base sans le script 59 : le fichier du stockage devrait être gardé, et rien retiré", g.join(" | "));
      await page.click('[data-act="submit"]'); await page.waitForTimeout(1500);
      const r = await nouveauRendu(page);
      verifier(r && r.fichiers.length === 1 && r.fichiers[0].chemin === BON_A, "base sans le script 59 : le nouvel envoi devrait citer le fichier gardé", JSON.stringify(r && r.fichiers));
      await ctx.close(); }
    /* G3. « Marquer comme non rendu » par le professeur : rien n'est remis à l'élève (la base sait qui a retiré l'envoi) */
    { const { ctx, page } = await ouvrir(nav, base, { nom: "élève, travail marqué non rendu", role: "eleve", propre: true });
      await page.evaluate(() => { const DB = window.__PP_BOUCHON.DB, r = DB.rendus.find(x => x.id === 802);
        DB.rendus = DB.rendus.filter(x => x !== r); (DB.__annules = DB.__annules || []).push({ par: "00000000-0000-4000-8000-000000000001", ligne: r }); window.__ppTest.etat().gardes = {}; });
      await page.evaluate(() => window.__ppTest.rafraichir()); await aller(page, "#/accueil", 400); await aller(page, "#/devoir/1", 1000);
      verifier(!(await cartesGardees(page)).length && /Marquer comme terminé|Rendre/.test(await page.textContent('[data-act="submit"]')), "marqué non rendu : aucun fichier ne devrait être remis à l'élève");
      await ctx.close(); }
    /* G4. le professeur range les travaux avec une liste ancienne, alors que l'élève vient d'annuler : ses fichiers restent dans le stockage */
    { const { ctx, page, G } = await ouvrir(nav, base, { nom: "prof, rangement après une annulation", role: "prof", od: true, propre: true });
      try { await page.waitForFunction(() => { const r = window.__PP_BOUCHON.DB.rendus.find(x => x.id === 801); return r && r.fichiers[0] && r.fichiers[0].od; }, null, { timeout: 40000 }); } catch (_) {}
      await page.waitForTimeout(1500);
      const garde = "1/" + A + "/1700000000099-garde-fiche-test.pdf", n0 = await repere(page), s0 = G.suppressions.length, e0 = G.envois.length;
      await page.evaluate(([A, garde, email]) => { window.__ppTest.etat().rendus.push({ id: 899, devoir_id: 1, auteur: A, auteur_email: email, binome_email: null, lien: null, rendu_le: new Date().toISOString(), reponse: null, fichiers: [{ chemin: garde, nom: "garde.pdf", taille: 9 }] }); }, [A, garde, EMAIL_A]);
      await page.evaluate(() => window.__ppTest.transferer()); await page.waitForTimeout(1500);
      verifier(!(await chemins(page, "remove", n0)).includes(garde), "rangement après une annulation : le fichier gardé par l'élève a été retiré du stockage");
      verifier(G.envois.length === e0 + 1 && G.suppressions.length === s0 + 1 && /RANGE-/.test(G.suppressions[s0] || ""), "rangement après une annulation : la copie OneDrive faite pour rien devrait partir à la corbeille OneDrive", G.envois.slice(e0).join(" | ") + " / " + G.suppressions.slice(s0).join(" | "));
      await ctx.close(); }

    /* ================= H. seule la dernière version rendue reste dans OneDrive (demande de Jalal du 15/12/2026) ================= */
    { const { ctx, page, G } = await ouvrir(nav, base, { nom: "prof, versions retirées par l'élève", role: "prof", od: true, retires: true });
      let fini = false;
      try { await page.waitForFunction(() => { const r = window.__PP_BOUCHON.DB.rendus.find(x => x.id === 802); return r && r.fichiers[0] && r.fichiers[0].od; }, null, { timeout: 40000 }); fini = true; } catch (_) {}
      await page.waitForTimeout(1500);
      verifier(fini, "dernière version : la version corrigée de l'élève devrait être rangée dans OneDrive");
      const sup = G.suppressions.map(x => x.split("/").pop());
      verifier(sup.includes("01VIEUX"), "dernière version : l'ancien PDF retiré par l'élève devrait partir à la corbeille OneDrive", sup.join(" | "));
      for (const [id, pourquoi] of [["01GARDE", "fichier gardé dans le nouvel envoi"], ["01PROF", "envoi retiré par le professeur"], ["01RECENT", "envoi annulé après l'envoi actuel"], ["01CAMARADE", "élève qui n'a pas encore renvoyé"], ["01AILLEURS", "fichier hors de « Travaux rendus »"]])
        verifier(!sup.includes(id), "dernière version : rien ne devrait être retiré pour un " + pourquoi, sup.join(" | "));
      const iSup = G.appels.findIndex(a => /^DELETE .*01VIEUX/.test(a)), iEnv = G.appels.findIndex(a => /^PUT .*Travaux rendus\/Élève Test - devoirA\.pdf:\/content$/.test(a));
      verifier(iSup >= 0 && iEnv > iSup, "dernière version : l'ancien PDF devrait partir avant le rangement du nouveau, qui garde son nom sans « 1 »", G.appels.filter(a => /01VIEUX|devoirA/.test(a)).join(" | "));
      const a0 = G.appels.length;
      await page.evaluate(() => window.__ppTest.transferer()); await page.waitForTimeout(1200);
      verifier(!G.appels.slice(a0).some(a => /01VIEUX/.test(a)), "dernière version : un second passage ne devrait plus rien demander pour l'ancien PDF", G.appels.slice(a0).join(" | "));
      await ctx.close(); }

    /* ================= F. corbeille du site (constat C) ================= */
    /* F1. la corbeille d'exemple : ce qui est dit sur chaque ligne */
    { const { ctx, page } = await ouvrir(nav, base, { nom: "prof, corbeille d'exemple", role: "prof", propre: true });
      await aller(page, "#/corbeille", 1500);
      let L = await lignesCorbeille(page);
      const dev = L.find(x => /^Devoir supprimé \(test\)/.test(x.titre)), env = L.find(x => /^de lv\.binome/.test(x.titre)), mort = L.find(x => /cours supprimé/.test(x.titre));
      let doc = L.find(x => /^Documentation d'un thème supprimé/.test(x.titre)), theme = L.find(x => /^Chapitre supprimé/.test(x.titre));
      verifier(L.length === 5 && dev && env && mort && doc && theme, "corbeille : 5 lignes attendues (devoir, envoi annulé, reste d'un cours supprimé, documentation d'un thème supprimé, ce thème)", L.map(x => x.titre).join(" | "));
      /* la suppression la plus récente en haut (avant le 10/12/2026 : par numéro de lot, donc la plus ancienne en haut) */
      { const quand = L.map(x => (x.texte.match(/supprimé (aujourd'hui|hier|il y a \d+ jours)/) || [])[1] || "?").join(" | ");
        verifier(quand === "hier | il y a 2 jours | il y a 3 jours | il y a 4 jours | il y a 5 jours", "corbeille : les lignes devraient aller de la suppression la plus récente à la plus ancienne", quand); }
      if (dev && env && mort) {
        verifier(/avec 2 éléments liés \(1 travail rendu, 1 note\)/.test(dev.texte) && dev.bouton, "corbeille : le devoir supprimé devrait annoncer ses 2 éléments liés (1 travail rendu, 1 note) et pouvoir être restauré", dev.texte);
        verifier(/2 fichiers ont déjà été effacés du site : ils ne reviendront pas\./.test(dev.texte), "corbeille : le devoir dont les fichiers ne sont plus dans le stockage devrait le dire (2 fichiers)", dev.texte);
        verifier(/1 fichier a déjà été effacé du site : il ne reviendra pas\./.test(env.texte) && env.bouton, "corbeille : l'envoi annulé devrait dire que son fichier a été effacé, et rester restaurable", env.texte);
        verifier(/Son cours a été supprimé : il ne peut plus être restauré\./.test(mort.texte) && !mort.bouton, "corbeille : ce qui reste d'un cours supprimé ne devrait pas proposer « Restaurer », et dire pourquoi", mort.texte + " / bouton " + mort.bouton);
      }
      const bas = await page.evaluate(() => document.querySelector(".page").innerText.replace(/[\u00a0\u202f]/g, " "));
      verifier(/revient avec ses travaux rendus, ses notes et ses fichiers/.test(bas) && /c'est écrit sur la ligne/.test(bas) && !/restent dans leur stockage/.test(bas)
        && /Un thème restauré revient vide : ses éléments sont restés dans « Aucun thème »\./.test(bas), "corbeille : la phrase d'explication n'est pas la bonne", bas.slice(-520));
      /* restaurer le devoir d'exemple : le devoir, le travail et la note reviennent (3 lignes) */
      if (dev) { const n0 = await repere(page);
        await page.click('[data-act="restaurer"][data-lot="' + dev.lot + '"]'); await page.waitForTimeout(1200);
        const etat = await page.evaluate(() => { const D = window.__PP_BOUCHON.DB; return { devoir: D.devoirs.some(d => d.id === 90), rendu: D.rendus.some(r => r.id === 900), note: D.corrections.some(c => c.rendu_id === 900 && c.note === 14) }; });
        verifier(etat.devoir && etat.rendu && etat.note, "corbeille : le devoir d'exemple, son travail et sa note devraient être revenus", JSON.stringify(etat));
        verifier(/Restauré \(3 éléments\)/.test(await toastDit(page)), "corbeille : le message devrait dire « Restauré (3 éléments) »", await toastDit(page));
        L = await lignesCorbeille(page);
        verifier(L.length === 4 && !L.some(x => /^Devoir supprimé \(test\)/.test(x.titre)), "corbeille : la ligne restaurée devrait quitter la liste", L.map(x => x.titre).join(" | "));
        verifier(!(await retraits(page, n0)).length, "corbeille : restaurer ne doit rien retirer du stockage", (await retraits(page, n0)).join(" | ")); }
      /* une documentation supprimée, puis son thème : elle ne peut revenir qu'après son thème (sinon la base ne ferait rien
         revenir et la retirerait quand même de la corbeille) ; la ligne le dit, et le bouton n'est proposé qu'ensuite */
      if (doc && theme) {
        verifier(!doc.bouton && /Son thème est dans la corbeille : restaure d'abord le thème\./.test(doc.texte), "corbeille : un élément dont le thème est dans la corbeille ne devrait pas proposer « Restaurer », et demander de restaurer d'abord le thème", doc.texte + " / bouton " + doc.bouton);
        verifier(theme.bouton && /^Thème /.test(theme.texte), "corbeille : le thème supprimé devrait être restaurable, avec l'étiquette « Thème »", theme.texte + " / bouton " + theme.bouton);
        await page.click('[data-act="restaurer"][data-lot="' + theme.lot + '"]'); await page.waitForTimeout(1200);
        verifier(/Restauré \(1 élément\)/.test(await toastDit(page)) && await page.evaluate(() => window.__PP_BOUCHON.DB.themes.some(t => t.id === 77)), "corbeille : le thème devrait être revenu (« Restauré (1 élément) »)", await toastDit(page));
        L = await lignesCorbeille(page); doc = L.find(x => /^Documentation d'un thème supprimé/.test(x.titre));
        verifier(!!doc && doc.bouton && !/thème/.test(doc.texte.replace(doc.titre, "")), "corbeille : une fois le thème revenu, la documentation devrait proposer « Restaurer », sans remarque", doc ? doc.texte : "ligne absente");
        if (doc && doc.bouton) { await page.click('[data-act="restaurer"][data-lot="' + doc.lot + '"]'); await page.waitForTimeout(1200);
          verifier(/Restauré \(1 élément\)/.test(await toastDit(page)) && await page.evaluate(() => window.__PP_BOUCHON.DB.supports.some(x => x.id === 92 && x.theme_id === 77)), "corbeille : la documentation devrait être revenue, rangée dans son thème", await toastDit(page));
          L = await lignesCorbeille(page);
          verifier(L.length === 2, "corbeille : il ne devrait rester que l'envoi annulé et le reste du cours supprimé", L.map(x => x.titre).join(" | ")); }
      }
      await ctx.close(); }

    /* F2. du début à la fin, comme dans la vraie base : supprimer, regarder les fichiers, restaurer, ouvrir ; puis la fin des 30 jours */
    { const { ctx, page } = await ouvrir(nav, base, { nom: "prof, corbeille de bout en bout", role: "prof", propre: true, corbeille: true });
      await aller(page, "#/classe/tle/travaux", 900);
      /* supprimer le devoir par son menu, comme le professeur */
      let n0 = await repere(page);
      await page.click('[data-act="menu"][data-m="id1"]'); await page.waitForTimeout(300);
      await page.click('a[data-act="suppr"][data-k="devoir"][data-id="1"]'); await page.waitForTimeout(400);
      const fenetre = await page.evaluate(() => (document.querySelector(".modal") || {}).innerText.replace(/[\u00a0\u202f]/g, " "));
      verifier(/part dans la corbeille avec les travaux rendus, les notes et les fichiers/.test(fenetre) && /pendant 30 jours/.test(fenetre) && /Corbeille et sauvegardes/.test(fenetre) && !/définitive/.test(fenetre),
        "supprimer un devoir : la fenêtre devrait annoncer la corbeille (30 jours) et ne plus dire « définitive »", fenetre.replace(/\s+/g, " ").slice(0, 400));
      verifier(/messages privés et ses commentaires, eux, sont supprimés pour de bon/.test(fenetre), "supprimer un devoir : la fenêtre devrait dire que messages privés et commentaires ne reviennent pas", fenetre.replace(/\s+/g, " ").slice(0, 400));
      await page.click('[data-act="mok"]'); await page.waitForTimeout(1100);
      let r = await retraits(page, n0);
      verifier(!r.length, "supprimer un devoir : aucun fichier ne devrait être retiré du stockage (ni pièce jointe, ni travail d'élève)", r.join(" | "));
      verifier(/corbeille/.test(await toastDit(page)) && /30 jours/.test(await toastDit(page)), "supprimer un devoir : le message devrait parler de la corbeille et des 30 jours", await toastDit(page));
      let etat = await page.evaluate(() => { const D = window.__PP_BOUCHON.DB, lot = (D.corbeille.find(l => l.table_nom === "devoirs" && l.ligne.id === 1) || {}).lot;
        return { devoir: D.devoirs.some(d => d.id === 1), rendus: D.rendus.filter(x => x.devoir_id === 1).length, lot, tables: D.corbeille.filter(l => l.lot === lot).map(l => l.table_nom).sort().join(",") }; });
      verifier(!etat.devoir && etat.rendus === 0 && etat.tables === "corrections,devoirs,rendus,rendus", "supprimer un devoir : le devoir, ses 2 travaux et la note devraient être dans la corbeille, sous le même lot", JSON.stringify(etat));
      /* onglet Fichiers : tant que le devoir est dans la corbeille, ses fichiers ne sont pas « inutilisés » */
      await aller(page, "#/admin/fichiers", 1600);
      let fich = await page.evaluate(() => document.querySelector(".adm, .page, #app").innerText.replace(/[\u00a0\u202f]/g, " "));
      verifier(/Aucun fichier inutilisé/.test(fich) && !(await page.$('[data-act="purge"]')), "onglet Fichiers : les fichiers d'un devoir dans la corbeille ne devraient pas être « inutilisés »", (fich.match(/Fichiers inutilisés[\s\S]{0,200}/) || [""])[0].replace(/\s+/g, " "));
      /* corbeille : la ligne du devoir, sans fichier effacé, puis la restauration */
      await aller(page, "#/corbeille", 1500);
      let L = await lignesCorbeille(page), dev = L.find(x => /^Exercices sur les ondes/.test(x.titre));
      verifier(!!dev && /avec 3 éléments liés/.test(dev.texte) && dev.bouton && !/effacé/.test(dev.texte), "corbeille : le devoir supprimé devrait apparaître avec ses 3 éléments liés, sans fichier effacé, et pouvoir être restauré", dev ? dev.texte : L.map(x => x.titre).join(" | "));
      /* l'envoi annulé d'exemple (même élève, même devoir) attend que le devoir revienne */
      const env = L.find(x => /^de lv\.binome/.test(x.titre));
      verifier(!!env && !env.bouton && /Son devoir est dans la corbeille : restaure d'abord le devoir\./.test(env.texte), "corbeille : un travail dont le devoir est dans la corbeille devrait demander de restaurer d'abord le devoir", env ? env.texte : "ligne absente");
      n0 = await repere(page);
      if (dev) { await page.click('[data-act="restaurer"][data-lot="' + dev.lot + '"]'); await page.waitForTimeout(1300); }
      etat = await page.evaluate(([bonA, bonB, sujet]) => { const D = window.__PP_BOUCHON.DB, d = D.devoirs.find(x => x.id === 1), a = D.rendus.find(x => x.id === 802), b = D.rendus.find(x => x.id === 801);
        return { devoir: !!d, piece: !!d && (d.ressources || []).some(x => x.path === sujet), a: !!a && a.fichiers.length === 2 && a.fichiers[0].chemin === bonA && !!a.fichiers[1].od, b: !!b && b.fichiers.length === 1 && b.fichiers[0].chemin === bonB,
          note: D.corrections.some(c => c.rendu_id === 801 && c.note === 12), commentaires: D.commentaires_devoirs.filter(c => c.devoir_id === 1).length }; }, [BON_A, BON_B, SUJET]);
      verifier(etat.devoir && etat.piece && etat.a && etat.b && etat.note, "restaurer un devoir : le devoir, sa pièce jointe, les 2 travaux avec la même liste de fichiers et la note devraient être revenus", JSON.stringify(etat));
      verifier(etat.commentaires === 0, "restaurer un devoir : les commentaires du devoir ne passent pas par la corbeille, ils ne devraient pas revenir", etat.commentaires + " revenu(s)");
      verifier(/Restauré \(4 éléments\)/.test(await toastDit(page)), "restaurer un devoir : le message devrait dire « Restauré (4 éléments) »", await toastDit(page));
      verifier(!(await retraits(page, n0)).length, "restaurer un devoir : rien ne doit être retiré du stockage", (await retraits(page, n0)).join(" | "));
      /* l'envoi annulé d'exemple : le camarade a déjà un travail pour ce devoir, rien ne revient et le message le dit */
      L = await lignesCorbeille(page); const env2 = L.find(x => /^de lv\.binome/.test(x.titre));
      verifier(!!env2 && env2.bouton, "corbeille : une fois le devoir revenu, l'ancien envoi annulé redevient restaurable", env2 ? env2.texte : "ligne absente");
      if (env2) { await page.click('[data-act="restaurer"][data-lot="' + env2.lot + '"]'); await page.waitForTimeout(1200);
        verifier(/Rien n'a été restauré : cet élément existe déjà, ou son cours n'existe plus\./.test(await toastDit(page)), "corbeille : restaurer un envoi que l'élève a déjà refait devrait dire que rien n'est revenu", await toastDit(page));
        verifier(await page.evaluate(() => window.__PP_BOUCHON.DB.rendus.filter(x => x.devoir_id === 1).length === 2), "corbeille : l'ancien envoi ne doit pas s'ajouter au travail que l'élève a déjà rendu"); }
      /* le devoir restauré : pièce jointe affichée, fichiers de l'élève affichés, et le fichier s'ouvre */
      await aller(page, "#/devoir/1", 900);
      await page.click('[data-act="ptab"][data-t="instructions"]'); await page.waitForTimeout(500);
      verifier(!!(await page.$('[data-act="openfile"][data-path="' + SUJET + '"]')), "devoir restauré : sa pièce jointe devrait être affichée dans l'onglet Instructions");
      await page.click('[data-act="ptab"][data-t="travaux"]'); await page.waitForTimeout(500);
      await page.click('button.st[data-n="' + EMAIL_A + '"]'); await page.waitForTimeout(500);
      const cartes = await page.evaluate(() => document.querySelectorAll(".att.rcards .rcard:not(.ecarte)").length);
      verifier(cartes === 2, "devoir restauré : les 2 fichiers de l'élève devraient être affichés", cartes + " cartes");
      const odLien = await page.evaluate(() => [...document.querySelectorAll(".att.rcards .rcard:not(.ecarte) a.rtxt")].map(x => (x.getAttribute("href") || "") + " " + (x.getAttribute("target") || "")));
      verifier(odLien.includes("https://exemple.sharepoint.com/personal/prof/Documents/ancien.docx _blank"), "carte d'un fichier rangé dans OneDrive : lien direct vers OneDrive, dans un nouvel onglet", odLien.join(" | "));
      n0 = await repere(page);
      await page.click('button[data-act="voir"]'); await page.waitForTimeout(900);
      verifier(memes(await chemins(page, "createSignedUrl", n0), [BON_A]), "devoir restauré : le fichier de l'élève devrait s'ouvrir dans la visionneuse", (await chemins(page, "createSignedUrl", n0)).join(" | "));
      await page.click('[data-act="vclose"]'); await page.waitForTimeout(400);
      /* une documentation : même règle */
      await aller(page, "#/classe/tle/travaux", 900);
      n0 = await repere(page);
      await page.click('[data-act="menu"][data-m="is1"]'); await page.waitForTimeout(300);
      await page.click('a[data-act="suppr"][data-k="support"][data-id="1"]'); await page.waitForTimeout(400);
      const fenetre2 = await page.evaluate(() => (document.querySelector(".modal") || {}).innerText.replace(/[\u00a0\u202f]/g, " "));
      verifier(/La documentation part dans la corbeille avec ses fichiers/.test(fenetre2) && /pendant 30 jours/.test(fenetre2) && !/définitive/.test(fenetre2), "supprimer une documentation : la fenêtre devrait annoncer la corbeille (30 jours)", fenetre2.replace(/\s+/g, " ").slice(0, 300));
      await page.click('[data-act="mok"]'); await page.waitForTimeout(1100);
      r = await retraits(page, n0);
      verifier(!r.length, "supprimer une documentation : aucun fichier ne devrait être retiré du stockage", r.join(" | "));
      verifier(await page.evaluate(() => { const D = window.__PP_BOUCHON.DB; return !D.supports.some(x => x.id === 1) && D.corbeille.some(l => l.table_nom === "supports" && l.ligne.id === 1 && !l.restaure_le); }), "supprimer une documentation : elle devrait être dans la corbeille");
      await aller(page, "#/admin/fichiers", 1600);
      verifier(!(await page.$('[data-act="purge"]')), "onglet Fichiers : le fichier d'une documentation dans la corbeille ne devrait pas être « inutilisé »");
      /* fin des 30 jours : la base vide la corbeille (pp_menage_corbeille) ; le fichier devient « inutilisé » et le bouton du professeur l'efface, lui seul */
      await aller(page, "#/accueil", 500);
      await page.evaluate(() => { const D = window.__PP_BOUCHON.DB; D.corbeille = D.corbeille.filter(l => !(l.table_nom === "supports" && l.ligne.id === 1)); });
      await aller(page, "#/admin/fichiers", 1600);
      fich = await page.evaluate(() => document.querySelector("#app").innerText.replace(/[\u00a0\u202f]/g, " "));
      verifier(/1 fichier n'est plus utilisé par aucun devoir, questionnaire, documentation, annonce, travail rendu ou correction, ni par un élément de la corbeille/.test(fich) && !!(await page.$('[data-act="purge"]')),
        "onglet Fichiers : après la corbeille, le fichier de la documentation devrait être le seul « inutilisé »", (fich.match(/Fichiers inutilisés[\s\S]{0,260}/) || [""])[0].replace(/\s+/g, " "));
      n0 = await repere(page);
      if (await page.$('[data-act="purge"]')) { await page.click('[data-act="purge"]'); await page.waitForTimeout(400); await page.click('[data-act="mok"]'); await page.waitForTimeout(1300); }
      r = await retraits(page, n0);
      verifier(memes(r, ["documents:" + COURS]), "onglet Fichiers : le bouton devrait effacer le fichier de la documentation, et lui seul", r.join(" | "));
      await ctx.close(); }

    /* F3. rien ne se perd au moment de restaurer : page restée ouverte, liste illisible, commentaire dont l'annonce est partie,
       élève qui a supprimé son compte, résultat de questionnaire ou note restés seuls.
       Sur la vraie base (essai du 10/12/2026 sur la maquette), restaurer un élément dont le thème, le devoir ou l'annonce
       n'existe plus ne fait rien revenir, et l'élément quitte quand même la corbeille : il serait perdu. Le site relit donc
       tout juste avant, et ne demande rien à la base quand l'élément ne peut pas revenir. */
    { const { ctx, page } = await ouvrir(nav, base, { nom: "prof, corbeille : page restée ouverte", role: "prof", propre: true, corbeille: true });
      const appelsRestaurer = n => page.evaluate(n => window.__PP_APPELS.slice(n).filter(a => a.rpc === "pp_restaurer").length, n);
      /* le numéro de lot lu sur le bouton est un texte : il est comparé comme tel */
      const marque = lot => page.evaluate(lot => { const L = window.__PP_BOUCHON.DB.corbeille.filter(l => String(l.lot) === String(lot)); return !L.length || L.some(l => l.restaure_le); }, lot);
      await aller(page, "#/corbeille", 1500);
      let L = await lignesCorbeille(page), dev = L.find(x => /^Devoir supprimé \(test\)/.test(x.titre));
      verifier(!!dev && dev.bouton, "page restée ouverte : au départ, le devoir d'exemple devrait être restaurable", dev ? dev.texte : "ligne absente");
      if (dev) {
        /* (a) la liste des thèmes ne peut pas être relue au moment du clic : rien n'est demandé à la base */
        let n0 = await repere(page);
        await page.evaluate(() => { window.__PP_PANNE_TABLES = { themes: 1 }; });
        await page.click('[data-act="restaurer"][data-lot="' + dev.lot + '"]'); await page.waitForTimeout(1300);
        verifier(/n'a pas pu être relue en entier/.test(await toastDit(page)) && (await appelsRestaurer(n0)) === 0 && !(await marque(dev.lot)), "liste des thèmes illisible au moment de restaurer : rien ne devrait être demandé à la base, et le message devrait le dire",
          (await toastDit(page)) + " / appels " + (await appelsRestaurer(n0)) + " / marqué " + (await marque(dev.lot)));
        /* (b) depuis un autre appareil, le thème du devoir est supprimé ; la page, restée ouverte, propose encore « Restaurer » */
        await page.evaluate(() => { const D = window.__PP_BOUCHON.DB, t = D.themes.find(x => x.id === 2);
          D.themes = D.themes.filter(x => x.id !== 2); ["supports", "devoirs", "quiz", "flashcards"].forEach(k => (D[k] || []).forEach(x => { if (x.theme_id === 2) x.theme_id = null; }));
          D.corbeille.push({ id: 9901, lot: 9901, table_nom: "themes", ligne: t, supprime_le: new Date().toISOString(), restaure_le: null }); });
        verifier(!!(await page.$('[data-act="restaurer"][data-lot="' + dev.lot + '"]')), "page restée ouverte : le bouton « Restaurer » du devoir est encore affiché (la page n'a pas été relue)");
        n0 = await repere(page);
        await page.click('[data-act="restaurer"][data-lot="' + dev.lot + '"]'); await page.waitForTimeout(1300);
        verifier(/Son thème est dans la corbeille : restaure d'abord le thème\./.test(await toastDit(page)), "page restée ouverte : le message devrait demander de restaurer d'abord le thème", await toastDit(page));
        verifier((await appelsRestaurer(n0)) === 0 && !(await marque(dev.lot)) && !(await page.evaluate(() => window.__PP_BOUCHON.DB.devoirs.some(d => d.id === 90))),
          "page restée ouverte : rien ne devrait être demandé à la base, et le devoir devrait rester dans la corbeille (sinon il serait perdu)", "appels " + (await appelsRestaurer(n0)) + " / marqué " + (await marque(dev.lot)));
        L = await lignesCorbeille(page); dev = L.find(x => /^Devoir supprimé \(test\)/.test(x.titre));
        const th = L.find(x => /^Chapitre 2/.test(x.titre));
        verifier(!!dev && !dev.bouton && /restaure d'abord le thème/.test(dev.texte) && !!th && th.bouton, "page restée ouverte : après le clic, la ligne du devoir devrait dire quoi restaurer d'abord, et le thème être restaurable",
          (dev ? dev.texte + " / bouton " + dev.bouton : "devoir absent") + " || " + (th ? th.texte : "thème absent"));
        /* dans le bon ordre, tout revient : le thème, puis le devoir avec son travail et sa note, rangé dans son thème */
        if (th && th.bouton) { await page.click('[data-act="restaurer"][data-lot="' + th.lot + '"]'); await page.waitForTimeout(1300);
          L = await lignesCorbeille(page); dev = L.find(x => /^Devoir supprimé \(test\)/.test(x.titre));
          if (dev && dev.bouton) { await page.click('[data-act="restaurer"][data-lot="' + dev.lot + '"]'); await page.waitForTimeout(1300); }
          const etat = await page.evaluate(() => { const D = window.__PP_BOUCHON.DB, d = D.devoirs.find(x => x.id === 90); return { theme: D.themes.some(t => t.id === 2), devoir: !!d && d.theme_id === 2, rendu: D.rendus.some(r => r.id === 900), note: D.corrections.some(c => c.rendu_id === 900) }; });
          verifier(etat.theme && etat.devoir && etat.rendu && etat.note && /Restauré \(3 éléments\)/.test(await toastDit(page)), "page restée ouverte : le thème restauré d'abord, le devoir devrait revenir dans son thème avec son travail et sa note", JSON.stringify(etat) + " / " + (await toastDit(page))); }
      }
      /* (c) un commentaire supprimé seul, puis son annonce : même règle, l'annonce d'abord */
      await page.evaluate(([prof, eleve]) => { const D = window.__PP_BOUCHON.DB, il = j => new Date(Date.now() - j * 864e5).toISOString();
        D.corbeille.push({ id: 9911, lot: 9911, table_nom: "commentaires", ligne: { id: 95, annonce_id: 96, auteur: eleve, auteur_nom: "Élève Test", texte: "Commentaire d'une annonce supprimée (test)", cree_le: il(6) }, supprime_le: il(3), restaure_le: null },
          { id: 9912, lot: 9912, table_nom: "annonces", ligne: { id: 96, classe_id: "tle", auteur: prof, auteur_nom: "Professeur Test", texte: "Annonce supprimée (test)", ressources: [], cree_le: il(8), publie_le: il(8), epingle: false }, supprime_le: il(2), restaure_le: null },
          { id: 9913, lot: 9912, table_nom: "commentaires", ligne: { id: 98, annonce_id: 96, auteur: eleve, auteur_nom: "Élève Test", texte: "Commentaire parti avec son annonce (test)", cree_le: il(7) }, supprime_le: il(2), restaure_le: null }); },
        ["00000000-0000-4000-8000-000000000001", A]);
      await aller(page, "#/accueil", 600); await aller(page, "#/corbeille", 1500);
      L = await lignesCorbeille(page);
      let com = L.find(x => /^Commentaire d'une annonce supprimée/.test(x.titre)), ann = L.find(x => /^Annonce supprimée/.test(x.titre));
      verifier(!!ann && /avec 1 élément lié \(1 commentaire\)/.test(ann.texte), "corbeille : une annonce supprimée devrait annoncer le commentaire parti avec elle (« avec 1 élément lié (1 commentaire) »)", ann ? ann.texte : "annonce absente");
      verifier(!!com && !com.bouton && /Son annonce est dans la corbeille : restaure d'abord l'annonce\./.test(com.texte) && !!ann && ann.bouton, "corbeille : un commentaire dont l'annonce est dans la corbeille devrait demander de restaurer d'abord l'annonce",
        (com ? com.texte + " / bouton " + com.bouton : "commentaire absent") + " || " + (ann ? ann.texte : "annonce absente"));
      if (ann && ann.bouton) { await page.click('[data-act="restaurer"][data-lot="' + ann.lot + '"]'); await page.waitForTimeout(1300);
        L = await lignesCorbeille(page); com = L.find(x => /^Commentaire d'une annonce supprimée/.test(x.titre));
        verifier(!!com && com.bouton, "corbeille : une fois l'annonce revenue, le commentaire devrait proposer « Restaurer »", com ? com.texte : "ligne absente");
        if (com && com.bouton) { await page.click('[data-act="restaurer"][data-lot="' + com.lot + '"]'); await page.waitForTimeout(1300);
          verifier(/Restauré \(1 élément\)/.test(await toastDit(page)) && await page.evaluate(() => window.__PP_BOUCHON.DB.commentaires.some(c => c.id === 95 && c.annonce_id === 96)), "corbeille : le commentaire devrait être revenu sous son annonce", await toastDit(page)); } }
      /* (d) l'élément a déjà été restauré depuis un autre appareil : la page le dit, et ne demande rien à la base */
      L = await lignesCorbeille(page); const env = L.find(x => /^de lv\.binome/.test(x.titre));
      if (env && env.bouton) { const faits = await page.evaluate(lot => { const L = window.__PP_BOUCHON.DB.corbeille.filter(l => String(l.lot) === String(lot)); L.forEach(l => { l.restaure_le = new Date().toISOString(); }); return L.length; }, env.lot);
        verifier(faits === 1, "préparation : la ligne de l'envoi annulé devrait être marquée « restaurée » comme depuis un autre appareil", faits + " ligne(s)");
        const n0 = await repere(page);
        await page.click('[data-act="restaurer"][data-lot="' + env.lot + '"]'); await page.waitForTimeout(1300);
        verifier(/n'est plus dans la corbeille/.test(await toastDit(page)) && (await appelsRestaurer(n0)) === 0, "corbeille : un élément déjà restauré ailleurs devrait donner « n'est plus dans la corbeille », sans rien demander à la base", (await toastDit(page)) + " / appels " + (await appelsRestaurer(n0)));
        verifier(!(await lignesCorbeille(page)).some(x => /^de lv\.binome/.test(x.titre)), "corbeille : la ligne déjà restaurée ailleurs devrait quitter la liste"); }
      else verifier(false, "corbeille : l'envoi annulé d'exemple devrait être restaurable ici", env ? env.texte : "ligne absente");
      /* (e) un élève a supprimé son compte : ses travaux rendus, ses notes et ses résultats de questionnaire sont partis d'un coup
         dans la corbeille (un seul lot). Rien de cela ne peut revenir, car un compte supprimé ne revient jamais (essai du 10/12/2026
         sur la maquette de la base : 0 ligne remise, et le lot quittait la corbeille). La page ne propose pas « Restaurer » et dit
         pourquoi. Un commentaire dont l'auteur n'a plus de compte, lui, reste restaurable : la base le remet. */
      await page.evaluate(() => { const D = window.__PP_BOUCHON.DB, il = j => new Date(Date.now() - j * 864e5).toISOString();
        const parti = "00000000-0000-4000-8000-0000000000a1", parti2 = "00000000-0000-4000-8000-0000000000a2";
        D.corbeille.push(
          { id: 9921, lot: 9921, table_nom: "rendus", ligne: { id: 910, devoir_id: 1, auteur: parti, auteur_email: "lv.parti.test@lycee-verdun.edu.lb", binome_email: null, fichiers: [], lien: "https://example.org/travail", rendu_le: il(9), reponse: null }, supprime_le: il(1), restaure_le: null },
          { id: 9922, lot: 9921, table_nom: "corrections", ligne: { rendu_id: 910, note: 12, commentaire: "", publiee: true, modifie_le: il(8), grille: null, competences: null, annotations: null, audio: null }, supprime_le: il(1), restaure_le: null },
          { id: 9923, lot: 9921, table_nom: "resultats_quiz", ligne: { quiz_id: 1, eleve: parti, reponses: [], score: 3, sur: 4, fait_le: il(7) }, supprime_le: il(1), restaure_le: null },
          { id: 9924, lot: 9924, table_nom: "resultats_quiz", ligne: { quiz_id: 1, eleve: parti2, reponses: [], score: 2, sur: 4, fait_le: il(6) }, supprime_le: il(1.2), restaure_le: null },
          { id: 9925, lot: 9925, table_nom: "commentaires", ligne: { id: 97, annonce_id: 1, auteur: parti, auteur_nom: "Élève Parti", texte: "Commentaire d'un élève parti (test)", cree_le: il(5) }, supprime_le: il(2), restaure_le: null }); });
      await aller(page, "#/accueil", 600); await aller(page, "#/corbeille", 1500);
      L = await lignesCorbeille(page);
      const parti = L.find(x => /^de lv\.parti/.test(x.titre)), seul = L.find(x => /^Résultat de questionnaire/.test(x.texte)), comP = L.find(x => /^Commentaire d'un élève parti/.test(x.titre));
      verifier(!!parti && !parti.bouton && /avec 2 éléments liés \(1 note, 1 résultat de questionnaire\)/.test(parti.texte) && /Le compte de l'élève a été supprimé : il ne peut plus être restauré\./.test(parti.texte),
        "corbeille : les travaux d'un élève qui a supprimé son compte ne devraient pas proposer « Restaurer », et dire pourquoi", parti ? parti.texte + " / bouton " + parti.bouton : "ligne absente");
      verifier(!!seul && !seul.bouton && /Le compte de l'élève a été supprimé : il ne peut plus être restauré\./.test(seul.texte),
        "corbeille : un résultat de questionnaire resté seul, d'un élève qui a supprimé son compte, ne devrait pas proposer « Restaurer », et dire pourquoi", seul ? seul.texte + " / bouton " + seul.bouton : "ligne absente");
      verifier(!!comP && comP.bouton && !/Le compte/.test(comP.texte), "corbeille : un commentaire dont l'auteur n'a plus de compte devrait rester restaurable, sans remarque", comP ? comP.texte + " / bouton " + comP.bouton : "ligne absente");
      if (comP && comP.bouton) { await page.click('[data-act="restaurer"][data-lot="' + comP.lot + '"]'); await page.waitForTimeout(1300);
        verifier(/Restauré \(1 élément\)/.test(await toastDit(page)) && await page.evaluate(() => window.__PP_BOUCHON.DB.commentaires.some(c => c.id === 97 && c.annonce_id === 1)), "corbeille : le commentaire d'un élève parti devrait revenir sous son annonce", await toastDit(page)); }
      /* (f) page restée ouverte : l'élève supprime son compte pendant que la page propose encore « Restaurer » pour son ancien envoi */
      await page.evaluate(([b, mail]) => { const D = window.__PP_BOUCHON.DB, il = j => new Date(Date.now() - j * 864e5).toISOString();
        D.corbeille.push({ id: 9931, lot: 9931, table_nom: "rendus", ligne: { id: 911, devoir_id: 4, auteur: b, auteur_email: mail, binome_email: null, fichiers: [], lien: "https://example.org/essai", rendu_le: il(3), reponse: null }, supprime_le: il(0.5), restaure_le: null }); }, [B, EMAIL_B]);
      await aller(page, "#/accueil", 600); await aller(page, "#/corbeille", 1500);
      L = await lignesCorbeille(page); let env3 = L.find(x => /^de lv\.binome/.test(x.titre));
      verifier(!!env3 && env3.bouton, "préparation : l'ancien envoi d'un élève devrait être restaurable tant que son compte existe", env3 ? env3.texte + " / bouton " + env3.bouton : "ligne absente");
      if (env3 && env3.bouton) { const lot3 = env3.lot;
        await page.evaluate(([b, mail]) => { const D = window.__PP_BOUCHON.DB; D.profiles = D.profiles.filter(p => p.id !== b); D.inscriptions = D.inscriptions.filter(i => i.email !== mail); }, [B, EMAIL_B]);
        const n0 = await repere(page);
        await page.click('[data-act="restaurer"][data-lot="' + lot3 + '"]'); await page.waitForTimeout(1300);
        verifier(/Le compte de l'élève a été supprimé : il ne peut plus être restauré\./.test(await toastDit(page)) && (await appelsRestaurer(n0)) === 0 && !(await marque(lot3)),
          "page restée ouverte : si l'élève a supprimé son compte entre-temps, rien ne devrait être demandé à la base, et le message devrait le dire", (await toastDit(page)) + " / appels " + (await appelsRestaurer(n0)) + " / marqué " + (await marque(lot3)));
        L = await lignesCorbeille(page); env3 = L.find(x => /^de lv\.binome/.test(x.titre));
        verifier(!!env3 && !env3.bouton && /Le compte de l'élève a été supprimé : il ne peut plus être restauré\./.test(env3.texte), "page restée ouverte : après le clic, la ligne devrait rester dans la corbeille, sans bouton, avec la raison", env3 ? env3.texte + " / bouton " + env3.bouton : "ligne absente"); }
      /* (g) un résultat de questionnaire ou une note restés seuls dans un lot (le site ne les supprime jamais seuls) : même règle,
         le questionnaire d'abord ; une note dont le travail rendu n'existe plus ne peut pas revenir */
      await page.evaluate(a => { const D = window.__PP_BOUCHON.DB, il = j => new Date(Date.now() - j * 864e5).toISOString();
        D.corbeille.push(
          { id: 9941, lot: 9941, table_nom: "resultats_quiz", ligne: { quiz_id: 77, eleve: a, reponses: [], score: 1, sur: 4, fait_le: il(6) }, supprime_le: il(3), restaure_le: null },
          { id: 9942, lot: 9942, table_nom: "quiz", ligne: { id: 77, classe_id: "tle", theme_id: 1, titre: "Questionnaire supprimé (test)", mode: "note", consigne: "", points: 4, date_limite: il(-5), publie_le: il(9), brouillon: false, eleves: null, montrer_correction: true, categorie: "", melanger: false, position: 7, questions: [] }, supprime_le: il(2.5), restaure_le: null },
          { id: 9943, lot: 9943, table_nom: "corrections", ligne: { rendu_id: 999, note: 9, commentaire: "", publiee: false, modifie_le: il(4), grille: null, competences: null, annotations: null, audio: null }, supprime_le: il(4), restaure_le: null }); }, A);
      await aller(page, "#/accueil", 600); await aller(page, "#/corbeille", 1500);
      L = await lignesCorbeille(page);
      let resQ = L.find(x => /^Résultat de questionnaire/.test(x.texte) && /questionnaire/.test(x.texte.replace(/^Résultat de questionnaire/, ""))); const note = L.find(x => /^Correction/.test(x.texte)), quizS = L.find(x => /^Questionnaire supprimé/.test(x.titre));
      verifier(!!resQ && !resQ.bouton && /Son questionnaire est dans la corbeille : restaure d'abord le questionnaire\./.test(resQ.texte) && !!quizS && quizS.bouton,
        "corbeille : un résultat dont le questionnaire est dans la corbeille devrait demander de restaurer d'abord le questionnaire", (resQ ? resQ.texte + " / bouton " + resQ.bouton : "résultat absent") + " || " + (quizS ? quizS.texte : "questionnaire absent"));
      verifier(!!note && !note.bouton && /Son travail rendu n'existe plus : elle ne peut plus être restaurée\./.test(note.texte), "corbeille : une note dont le travail rendu n'existe plus ne devrait pas proposer « Restaurer », et dire pourquoi", note ? note.texte + " / bouton " + note.bouton : "ligne absente");
      if (quizS && quizS.bouton) { await page.click('[data-act="restaurer"][data-lot="' + quizS.lot + '"]'); await page.waitForTimeout(1300);
        L = await lignesCorbeille(page); resQ = L.find(x => /^Résultat de questionnaire/.test(x.texte) && x.bouton);
        if (resQ) { await page.click('[data-act="restaurer"][data-lot="' + resQ.lot + '"]'); await page.waitForTimeout(1300); }
        verifier(!!resQ && /Restauré \(1 élément\)/.test(await toastDit(page)) && await page.evaluate(a => { const D = window.__PP_BOUCHON.DB; return D.quiz.some(q => q.id === 77) && D.resultats_quiz.some(r => r.quiz_id === 77 && r.eleve === a); }, A),
          "corbeille : le questionnaire restauré d'abord, le résultat devrait revenir", (resQ ? "bouton présent" : "le résultat n'est pas devenu restaurable") + " / " + (await toastDit(page))); }
      /* (h) depuis le script 58 (10/12/2026), la base ne fait sortir de la corbeille que ce qu'elle a vraiment remis. Un devoir supprimé
         avec deux travaux rendus et leurs notes ; l'un des deux élèves a ensuite supprimé son compte. Le devoir, le travail de l'élève
         resté et sa note reviennent ; le travail de l'élève parti et sa note, que la base refuse, RESTENT dans la corbeille, sans
         bouton, avec la raison (avant le script 58, ils quittaient la corbeille sans être revenus, et sans que rien ne le dise). */
      await page.evaluate(([a, mail]) => { const D = window.__PP_BOUCHON.DB, il = j => new Date(Date.now() - j * 864e5).toISOString(), parti = "00000000-0000-4000-8000-0000000000a3";
        const rendu = (id, auteur, email) => ({ id, devoir_id: 93, auteur, auteur_email: email, binome_email: null, fichiers: [], lien: "https://example.org/travail-" + id, rendu_le: il(4), reponse: null });
        const note = (rendu_id, n) => ({ rendu_id, note: n, commentaire: "", publiee: true, modifie_le: il(3), grille: null, competences: null, annotations: null, audio: null });
        D.corbeille.push(
          { id: 9951, lot: 9951, table_nom: "devoirs", ligne: { id: 93, classe_id: "tle", theme_id: 1, titre: "Devoir à deux travaux (test)", consigne: "", ressources: [], date_limite: il(5), mode: "individuel", formats: "", points: 20, publie_le: il(12), brouillon: false, eleves: null, type: "devoir", question: null, categorie: "", grille: null, retard_ok: false, position: 10, accepte: true }, supprime_le: il(0.1), restaure_le: null },
          { id: 9952, lot: 9951, table_nom: "rendus", ligne: rendu(920, a, mail), supprime_le: il(0.1), restaure_le: null },
          { id: 9953, lot: 9951, table_nom: "corrections", ligne: note(920, 15), supprime_le: il(0.1), restaure_le: null },
          { id: 9954, lot: 9951, table_nom: "rendus", ligne: rendu(921, parti, "lv.parti3.test@lycee-verdun.edu.lb"), supprime_le: il(0.1), restaure_le: null },
          { id: 9955, lot: 9951, table_nom: "corrections", ligne: note(921, 8), supprime_le: il(0.1), restaure_le: null }); }, [A, EMAIL_A]);
      await aller(page, "#/accueil", 600); await aller(page, "#/corbeille", 1500);
      L = await lignesCorbeille(page); const mixte = L.find(x => /^Devoir à deux travaux/.test(x.titre));
      verifier(!!mixte && mixte.bouton && /avec 4 éléments liés \(2 travaux rendus, 2 notes\)/.test(mixte.texte), "corbeille : un devoir supprimé avec deux travaux rendus devrait être restaurable, même si l'un des deux élèves a supprimé son compte", mixte ? mixte.texte + " / bouton " + mixte.bouton : "ligne absente");
      if (mixte && mixte.bouton) { await page.click('[data-act="restaurer"][data-lot="' + mixte.lot + '"]'); await page.waitForTimeout(1300);
        const etat = await page.evaluate(() => { const D = window.__PP_BOUCHON.DB; return { devoir: D.devoirs.some(d => d.id === 93), rendu: D.rendus.some(r => r.id === 920), note: D.corrections.some(c => c.rendu_id === 920),
          renduParti: D.rendus.some(r => r.id === 921), noteParti: D.corrections.some(c => c.rendu_id === 921), gardees: D.corbeille.filter(l => l.lot === 9951 && !l.restaure_le).map(l => l.id).join(",") }; });
        verifier(/Restauré \(3 éléments\)/.test(await toastDit(page)) && etat.devoir && etat.rendu && etat.note && !etat.renduParti && !etat.noteParti && etat.gardees === "9954,9955",
          "restauration partielle : le devoir, le travail de l'élève resté et sa note devraient revenir, et le travail de l'élève parti rester dans la corbeille avec sa note", JSON.stringify(etat) + " / " + (await toastDit(page)));
        L = await lignesCorbeille(page); const reste = L.find(x => /^de lv\.parti3/.test(x.titre));
        verifier(!L.some(x => /^Devoir à deux travaux/.test(x.titre)) && !!reste && !reste.bouton && /^Travail rendu/.test(reste.texte) && /avec 1 élément lié \(1 note\)/.test(reste.texte) && /Le compte de l'élève a été supprimé : il ne peut plus être restauré\./.test(reste.texte),
          "restauration partielle : ce que la base a refusé devrait rester affiché dans la corbeille, sans bouton, avec la raison", reste ? reste.texte + " / bouton " + reste.bouton : L.length + " lignes : " + L.map(x => x.titre).join(" | ")); }
      await ctx.close(); }

    /* F4. corbeille très remplie : plus de lignes que le serveur n'en donne d'un coup (1000). Avant le 10/12/2026, la page ne lisait
       que les 800 lignes les plus récentes : après de grosses suppressions (un devoir et ses 30 travaux notés font 61 lignes), un
       élément supprimé avant n'était plus affiché, donc plus restaurable depuis le site, alors que la base le garde 30 jours. */
    { const { ctx, page } = await ouvrir(nav, base, { nom: "prof, corbeille très remplie", role: "prof", propre: true });
      await page.evaluate(() => { const D = window.__PP_BOUCHON.DB, il = j => new Date(Date.now() - j * 864e5).toISOString(); let id = 20000;
        const devoir = (n, titre) => ({ id: n, classe_id: "tle", theme_id: 1, titre, consigne: "", ressources: [], date_limite: il(12), mode: "individuel", formats: "", points: 20, publie_le: il(40), brouillon: false, eleves: null, type: "devoir", question: null, categorie: "", grille: null, retard_ok: false, position: 8, accepte: true });
        /* un devoir supprimé il y a 20 jours, seul */
        D.corbeille.push({ id: ++id, lot: 300, table_nom: "devoirs", ligne: devoir(300, "Devoir ancien (test)"), supprime_le: il(20), restaure_le: null });
        /* puis trois grosses suppressions, plus récentes : un devoir et 400 travaux rendus chacune (1 203 lignes) */
        for (let k = 1; k <= 3; k++) { const lot = 300 + k;
          D.corbeille.push({ id: ++id, lot, table_nom: "devoirs", ligne: devoir(lot, "Gros devoir " + k + " (test)"), supprime_le: il(10 - k), restaure_le: null });
          for (let i = 1; i <= 400; i++) D.corbeille.push({ id: ++id, lot, table_nom: "rendus", ligne: { id: lot * 1000 + i, devoir_id: lot, auteur: "00000000-0000-4000-8000-" + String(100000 + i).padStart(12, "0"), auteur_email: "lv.e" + i + ".test@lycee-verdun.edu.lb", binome_email: null, fichiers: [], lien: "https://example.org/t" + i, rendu_le: il(11), reponse: null }, supprime_le: il(10 - k), restaure_le: null }); } });
      await aller(page, "#/corbeille", 1500);
      await page.waitForFunction(() => /Devoir ancien \(test\)/.test(document.body.innerText), null, { timeout: 8000 }).catch(() => {});
      let L = await lignesCorbeille(page);
      const ancien = L.find(x => /^Devoir ancien \(test\)/.test(x.titre)), gros = L.filter(x => /^Gros devoir \d \(test\)/.test(x.titre));
      verifier(!!ancien && ancien.bouton && /supprimé il y a 20 jours/.test(ancien.texte), "corbeille très remplie : un devoir supprimé avant de grosses suppressions devrait encore être affiché et restaurable", ancien ? ancien.texte + " / bouton " + ancien.bouton : L.length + " lignes : " + L.map(x => x.titre).join(" | "));
      verifier(gros.length === 3 && gros.every(x => /avec 400 éléments liés \(400 travaux rendus\)/.test(x.texte) && x.bouton), "corbeille très remplie : les trois gros devoirs devraient apparaître chacun en une ligne, avec leurs 400 travaux rendus", gros.map(x => x.texte).join(" || "));
      verifier(L.length === 9 && !!ancien && L[L.length - 1] === ancien, "corbeille très remplie : 9 lignes attendues (5 d'exemple, 3 gros devoirs, le devoir ancien), le plus ancien en dernier", L.length + " lignes : " + L.map(x => x.titre).join(" | "));
      if (ancien && ancien.bouton) { await page.click('[data-act="restaurer"][data-lot="' + ancien.lot + '"]');
        await page.waitForFunction(() => /Restauré|Rien n'a été|impossible/.test((document.getElementById("toast") || {}).textContent || ""), null, { timeout: 8000 }).catch(() => {});
        await page.waitForTimeout(600);
        verifier(/Restauré \(1 élément\)/.test(await toastDit(page)) && await page.evaluate(() => window.__PP_BOUCHON.DB.devoirs.some(d => d.id === 300)), "corbeille très remplie : le devoir ancien devrait revenir (« Restauré (1 élément) »)", await toastDit(page));
        L = await lignesCorbeille(page);
        verifier(L.length === 8 && !L.some(x => /^Devoir ancien/.test(x.titre)), "corbeille très remplie : la ligne restaurée devrait quitter la liste, les autres rester", L.length + " lignes : " + L.map(x => x.titre).join(" | ")); }
      await ctx.close(); }
  } catch (e) { erreurs.push("le test s'est arrêté : " + (e && e.stack || e)); }
  await nav.close(); serveur.close();
  console.log(ok + " vérifications réussies" + (erreurs.length ? ", " + erreurs.length + " en échec :" : ", aucune en échec."));
  erreurs.forEach(e => console.log("  ✗ " + e));
  process.exit(erreurs.length ? 1 : 0);
})();
