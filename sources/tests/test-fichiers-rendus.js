/* =====================================================================
   PhysiquePro · test des fichiers cités dans un travail rendu
   (audit du 09/12/2026, point 5, côté site)
   ---------------------------------------------------------------------
   Un élève habile peut écrire lui-même dans la base, avec des commandes techniques et son propre compte, sans passer
   par le site. Son travail rendu peut alors citer n'importe quoi : le fichier d'un camarade, une adresse inventée…
   Ce test vérifie que le site n'utilise que les fichiers rangés dans le dossier de l'auteur du travail, pour ce
   devoir, et les fichiers OneDrive dont l'adresse est chez Microsoft (fichierRenduSur, 01-core.js) :
     A. la règle elle-même, cas par cas ;
     B. professeur sans OneDrive : affichage, visionneuse, page Fichiers, « Marquer comme non rendu », suppression du devoir ;
     C. professeur avec OneDrive (faux Microsoft Graph) : le rangement automatique ne copie, ne partage et ne
        retire que les bons fichiers ;
     D. élève : sa page du devoir, et l'annulation de son envoi ;
     E. travaux normaux (fichier du stockage, fichier OneDrive) : rien n'est mis de côté, aucune carte d'alerte.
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

/* exécuté dans la page AVANT le site : rôle, OneDrive, et deux travaux rendus pour le devoir 1 */
function preparer(o) {
  window.__PP_ROLE = o.role;
  if (o.od) { window.__PP_OD = true; try { const t = String(Date.now()); ["pp_conf_copies", "pp_conf_dossiers", "pp_menage_orig"].forEach(k => localStorage.setItem(k, t)); } catch (_) {} }
  window.__PP_DONNEES = DB => {
    const A = o.A, B = o.B, hier = new Date(Date.now() - 864e5).toISOString();
    if (o.od) DB.reglages[0].data = Object.assign({}, DB.reglages[0].data, { onedrive: true });
    DB.copies = [];                                             /* pas de copie Word : le test ne regarde que les travaux rendus */
    DB.devoirs.forEach(d => { d.ressources = []; });
    DB.rendus.push({ id: 801, devoir_id: 1, auteur: B, auteur_email: o.emailB, binome_email: null, lien: null, rendu_le: hier, reponse: null,
      fichiers: [{ chemin: o.bonB, nom: "devoirB.pdf", taille: 2000 }] });
    DB.rendus.push({ id: 802, devoir_id: 1, auteur: A, auteur_email: o.emailA, binome_email: null, lien: null, rendu_le: hier, reponse: null,
      fichiers: o.propre ? [{ chemin: o.bonA, nom: "devoirA.pdf", taille: 1000 }, { nom: "ancien.docx", taille: 5, od: { id: "01ANCIEN", web: "https://exemple.sharepoint.com/personal/prof/Documents/ancien.docx" } }] : [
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
  if (m === "GET" && /^\/me\/drive\/items\/[^/]+$/.test(p)) { const id = p.split("/").pop(); return json({ id, name: id, webUrl: "https://exemple.sharepoint.com/" + id, "@microsoft.graph.downloadUrl": "https://telechargement.exemple.test/" + id }); }
  return json({ value: [] });
}

async function ouvrir(nav, base, o) {
  const ctx = await nav.newContext({ serviceWorkers: "block", locale: "fr-FR", viewport: { width: 1280, height: 860 } });
  await ctx.addInitScript(preparer, Object.assign({ A, B, emailA: EMAIL_A, emailB: EMAIL_B, bonA: BON_A, bonB: BON_B, nomB: NOM_B, fauxOD: FAUX_OD }, o));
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
      let n0 = await repere(page);
      await page.click('.att.rcards .rcard:not(.ecarte) a[data-act="voir"]'); await page.waitForTimeout(900);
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
    /* suppression du devoir : les fichiers retirés sont ceux des dossiers des auteurs, rien d'autre */
    { const { ctx, page } = await ouvrir(nav, base, { nom: "prof, suppression du devoir", role: "prof" });
      await aller(page, "#/classe/tle");
      const n0 = await repere(page);
      await page.evaluate(() => { const a = document.createElement("a"); a.href = "#"; a.dataset.act = "suppr"; a.dataset.k = "devoir"; a.dataset.id = "1"; a.dataset.titre = "Exercices"; a.textContent = "x"; document.querySelector("#app").appendChild(a); a.click(); });
      await page.waitForTimeout(400); await page.click('[data-act="mok"]'); await page.waitForTimeout(1000);
      const r2 = await chemins(page, "remove", n0);
      verifier(memes(r2, [BON_A, BON_B]), "suppression du devoir : seuls les deux bons fichiers devraient être retirés du stockage", r2.join(" | "));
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
      if (v.bouton) { const n0 = await repere(page);
        await page.click('[data-act="unsubmit"][data-id="802"]'); await page.waitForTimeout(1000);
        const r = await chemins(page, "remove", n0);
        verifier(memes(r, [BON_A]), "élève : l'annulation devrait retirer seulement son bon fichier", r.join(" | ")); }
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
  } catch (e) { erreurs.push("le test s'est arrêté : " + (e && e.stack || e)); }
  await nav.close(); serveur.close();
  console.log(ok + " vérifications réussies" + (erreurs.length ? ", " + erreurs.length + " en échec :" : ", aucune en échec."));
  erreurs.forEach(e => console.log("  ✗ " + e));
  process.exit(erreurs.length ? 1 : 0);
})();
