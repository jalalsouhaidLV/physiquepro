/* =====================================================================
   PhysiquePro · test automatique du site (Playwright)
   ---------------------------------------------------------------------
   Charge le site avec le faux Supabase, en visiteur, en élève et en
   professeur, ouvre les pages principales et ÉCHOUE (code de sortie 1)
   si une erreur apparaît :
     - erreur dans la console du navigateur ;
     - erreur JavaScript non attrapée ;
     - fichier du site introuvable (404) ;
     - message « Impossible de charger … » affiché dans la page ;
     - requête qui tenterait de joindre Supabase.

   Lancer depuis la racine du dépôt :
     node sources/tests/test-site.js
   Options :
     --voir        ouvre un vrai navigateur visible
     --captures    enregistre une capture de chaque page dans sources/tests/captures/
   ===================================================================== */
"use strict";
const path = require("path"), fs = require("fs");
const { demarrer } = require("./serveur");

let chromium;
try { ({ chromium } = require("playwright")); }
catch (_) { console.error("Playwright n'est pas installé. Dans sources/tests : npm install, puis npx playwright install chromium"); process.exit(2); }

const VOIR = process.argv.includes("--voir"), CAPTURES = process.argv.includes("--captures");
const DOSSIER_CAPTURES = path.join(__dirname, "captures");

/* pages ouvertes pour chaque rôle (adresse après le #) */
const PAGES = {
  visiteur: ["/accueil", "/outils", "/simulations", "/physique", "/donnees"],
  eleve: ["/accueil", "/classe/tle", "/classe/tle/flux", "/classe/tle/travaux", "/classe/tle/personnes", "/classe/tle/notes", "/classe/snt",
    "/devoir/1", "/devoir/2", "/devoir/3", "/devoir/4", "/quiz/1", "/todo", "/agenda", "/semaine", "/revisions", "/outils", "/simulations", "/physique",
    "/rendezvous", "/admin/profil", "/donnees", "/chat/tle", "/chat/tle/prive", "/chat"],
  prof: ["/accueil", "/classe/tle", "/classe/tle/flux", "/classe/tle/travaux", "/classe/tle/personnes", "/classe/tle/notes", "/classe/tle/corriger",
    "/classe/tle/parametres", "/classe/snt", "/devoir/1", "/devoir/2", "/devoir/4", "/quiz/1", "/todo", "/agenda", "/semaine", "/revisions", "/programmes",
    "/corbeille", "/suivi", "/urgences", "/rendezvous", "/outils", "/simulations", "/physique",
    "/admin/profil", "/admin/site", "/admin/cours", "/admin/eleves", "/admin/fichiers", "/admin/import", "/admin/sauvegarde", "/donnees", "/chat/tle", "/chat/tle/eleves", "/chat/tle/00000000-0000-4000-8000-000000000002", "/chat"]
};
/* ce que la page doit montrer pour être considérée comme chargée */
const PRET = "#app > :not(.loading)";

async function testerRole(navigateur, base, role) {
  const erreurs = [], note = m => erreurs.push(m);
  const contexte = await navigateur.newContext({ serviceWorkers: "block", viewport: { width: 1280, height: 860 }, locale: "fr-FR" });
  await contexte.addInitScript(r => { window.__PP_ROLE = r; }, role);
  const page = await contexte.newPage();

  /* rien ne sort de l'ordinateur : Supabase est interdit, le reste (polices, images externes) reçoit une réponse vide */
  await page.route("**/*", route => {
    const u = new URL(route.request().url());
    if (u.hostname === "127.0.0.1" || u.hostname === "localhost" || u.protocol === "data:" || u.protocol === "blob:") return route.continue();
    if (/supabase\.(co|in)$/.test(u.hostname)) { note("requête vers Supabase (le bouchon n'est pas utilisé) : " + u.href); return route.abort(); }
    const css = /fonts\.googleapis\.com/.test(u.hostname);
    return route.fulfill({ status: 200, contentType: css ? "text/css" : "text/plain", body: "" });
  });
  page.on("console", m => { if (m.type() === "error") note("console : " + m.text() + (m.location() && m.location().url ? " (" + m.location().url + ":" + m.location().lineNumber + ")" : "")); });
  page.on("pageerror", e => note("erreur JavaScript : " + (e.stack || e.message || e)));
  page.on("response", r => { if (r.status() >= 400 && new URL(r.url()).hostname === "127.0.0.1") note("fichier introuvable (" + r.status() + ") : " + r.url()); });
  page.on("dialog", d => d.dismiss().catch(() => {}));

  await page.goto(base + "/#/accueil", { waitUntil: "load" });
  await page.waitForSelector(PRET, { timeout: 15000 }).catch(() => note("la page d'accueil ne s'affiche pas"));
  const roleVu = await page.evaluate(() => window.__PP_BOUCHON && window.__PP_BOUCHON.role);
  if (roleVu !== role) note("le faux Supabase n'est pas chargé (rôle vu : " + roleVu + ")");

  for (const p of PAGES[role]) {
    const avant = erreurs.length;
    await page.evaluate(h => { location.hash = h; }, "#" + p);
    await page.waitForTimeout(700);
    await page.waitForSelector(PRET, { timeout: 8000 }).catch(() => note(p + " : la page ne s'affiche pas"));
    const texte = await page.evaluate(() => { const z = document.querySelector("#app"); return z ? z.innerText : ""; });
    const pb = texte.match(/Impossible de charger[^\n]*(\n[^\n]*)?/);
    if (pb) note(p + " : la page affiche « " + pb[0].replace(/\n/g, " ").trim() + " »");
    if (!texte.trim()) note(p + " : la page est vide");
    if (CAPTURES) { fs.mkdirSync(DOSSIER_CAPTURES, { recursive: true }); await page.screenshot({ path: path.join(DOSSIER_CAPTURES, role + p.replace(/\//g, "_") + ".png"), fullPage: false }); }
    for (let i = avant; i < erreurs.length; i++) if (!erreurs[i].startsWith(p)) erreurs[i] = p + " → " + erreurs[i];
  }
  /* 27/11/2026 : côté prof, plus de carte ni de panneau « Élèves à surveiller », ni de « Ma semaine » / « Suivi des élèves » dans les menus ; l'élève garde « Ma semaine » */
  {
    await page.evaluate(() => { location.hash = "#/accueil"; }); await page.waitForTimeout(700);
    const vu = await page.evaluate(() => ({ accueil: document.querySelector("#app") ? document.querySelector("#app").innerText : "",
      menu: [...document.querySelectorAll("nav.drawer .lbl, nav.navbas span")].map(e => e.textContent.trim()) }));
    if (role === "prof") {
      if (/à surveiller/i.test(vu.accueil)) note("accueil prof : « élèves à surveiller » est encore affiché");
      if (/Travaux en cours/.test(vu.accueil)) note("accueil prof : « Travaux en cours » est encore affiché");
      if (await page.$(".tdb .kpis, .tdb .kpiok")) note("accueil prof : la rangée de cartes (copies, messages urgents, échéance) est encore affichée");
      ["Ma semaine", "Semaine", "Suivi des élèves"].forEach(m => { if (vu.menu.includes(m)) note("menu prof : « " + m + " » est encore affiché"); });
    }
    if (role === "eleve" && !vu.menu.includes("Ma semaine")) note("menu élève : « Ma semaine » a disparu");
    /* 01/12/2026 : « E-mail à M. SOUHAID » dans le menu élève (Outlook web, prof en destinataire, nouvel onglet), absent côté prof */
    { const lm = await page.$$eval("nav.drawer a.itmail", l => l.map(a => ({ h: a.getAttribute("href"), t: a.target, x: a.textContent.replace(/\u2060/g, "").trim() })));
      if (role === "eleve") { if (lm.length !== 1) note("menu élève : « E-mail à M. SOUHAID » absent");
        else if (!/^https:\/\/outlook\.office\.com\/mail\/deeplink\/compose\?to=jalal\.souhaid%40lycee-verdun\.edu\.lb$/.test(lm[0].h) || lm[0].t !== "_blank" || !/^E-mail à M\.\s?SOUHAID$/.test(lm[0].x)) note("menu élève : lien e-mail incorrect " + JSON.stringify(lm[0])); }
      else if (lm.length) note("menu " + role + " : « E-mail à M. SOUHAID » ne devrait pas s'afficher"); }
    /* 01/12/2026 : l'élève ne voit plus la carte « N travail à faire » sur l'accueil */
    if (role === "eleve" && /travail à faire|travaux à faire/.test(await page.$eval(".tdb", e => e.innerText).catch(() => ""))) note("accueil élève : la carte « travail à faire » est encore affichée");
    /* 27/11/2026 : côté prof, Paramètres, « Mon téléphone est-il prêt ? » et Corbeille passent dans le menu du prénom, avant « Se déconnecter » */
    if (role === "prof") {
      if (vu.menu.some(m => /^(Paramètres|Corbeille et sauvegardes|Mon téléphone)/.test(m))) note("menu prof : Paramètres / téléphone / Corbeille sont encore dans le menu de gauche");
      await page.click('[data-act="me"]').catch(() => note("menu du prénom : bouton introuvable")); await page.waitForTimeout(300);
      const dd = await page.$$eval(".ddme .dd-menu a", e => e.map(x => x.getAttribute("href") + (x.dataset.act || "")));
      const i = dd.indexOf("#/admin/profil");
      if (i < 0 || dd[i + 1] !== "#/telephone" || dd[i + 2] !== "#/corbeille" || dd[i + 3] !== "#logout") note("menu du prénom : ordre inattendu " + JSON.stringify(dd));
      await page.keyboard.press("Escape"); await page.evaluate(() => { S.me = false; render(); }).catch(() => {});
    }
  }
  /* 09/12/2026 : un lien de visio Teams ouvre l'application Teams (msteams:) et propose « Rejoindre dans le navigateur » si rien ne s'ouvre */
  if (role === "eleve") {
    await page.evaluate(() => { location.hash = "#/classe/tle"; }); await page.waitForTimeout(700);
    await page.evaluate(() => { const x = document.createElement("a"); x.id = "essaiTeams"; x.href = "https://teams.microsoft.com/meet/3516200000000000?p=essai"; x.target = "_blank"; x.textContent = "Teams"; document.body.prepend(x); });
    const appli = new Promise(ok => { const f = r => { if (/^msteams:\/meet\/3516200000000000\?p=essai$/.test(r.url())) { page.off("request", f); ok(true); } }; page.on("request", f); setTimeout(() => ok(false), 3000); });
    await page.click("#essaiTeams").catch(() => {});
    if (!(await appli)) note("visio Teams : le lien n'essaie pas d'ouvrir l'application Teams (msteams:)");
    await page.waitForTimeout(400);
    if (!(await page.$("[data-teamsweb]"))) note("visio Teams : la fenêtre « Rejoindre dans le navigateur » ne s'affiche pas");
    await page.evaluate(() => { document.getElementById("essaiTeams")?.remove(); document.querySelector('[data-act="mclose"]')?.click(); });
  }
  /* panneau « Élèves connectés » : deux groupes seulement, une ligne par élève, bouton Déconnecter */
  if (role === "prof") {
    const avant = erreurs.length;
    await page.evaluate(() => { location.hash = "#/accueil"; }); await page.waitForTimeout(700);
    await page.click('[data-act="enligne"]').catch(() => note("panneau Élèves connectés : bouton du compteur introuvable"));
    await page.waitForSelector("#sesPanel .sescorps section", { timeout: 8000 }).catch(() => note("panneau Élèves connectés : ne s'affiche pas"));
    const vu = await page.evaluate(() => ({ titres: [...document.querySelectorAll("#sesPanel .sescorps h4")].map(h => h.textContent.trim()),
      noms: [...document.querySelectorAll("#sesPanel .sesl b")].map(b => b.textContent.trim()) }));
    if (vu.titres.length !== 2 || !/^Connectés · \d+$/.test(vu.titres[0]) || !/^Déconnectés · \d+$/.test(vu.titres[1])) note("panneau Élèves connectés : groupes inattendus " + JSON.stringify(vu.titres));
    if (new Set(vu.noms).size !== vu.noms.length) note("panneau Élèves connectés : un élève apparaît deux fois " + JSON.stringify(vu.noms));
    const b = await page.$('#sesPanel [data-act="sesdeco"]');
    if (!b) note("panneau Élèves connectés : aucun bouton Déconnecter");
    else { await b.click(); await page.waitForTimeout(200); await page.click('#sesPanel [data-act="sesdeco"].danger'); await page.waitForTimeout(800); }
    if (CAPTURES) await page.screenshot({ path: path.join(DOSSIER_CAPTURES, "prof_eleves-connectes.png") });
    await page.keyboard.press("Escape");
    for (let i = avant; i < erreurs.length; i++) if (!erreurs[i].startsWith("panneau")) erreurs[i] = "panneau Élèves connectés → " + erreurs[i];
  }
  /* bouton « N élèves aujourd'hui » : liste des élèves venus aujourd'hui, jamais le prof (14/11/2026) */
  if (role === "prof") {
    await page.evaluate(() => { location.hash = "#/accueil"; }); await page.waitForTimeout(700);
    await page.click('[data-act="aujourdhui"]').catch(() => note("liste du jour : bouton « élèves aujourd'hui » introuvable"));
    await page.waitForSelector("#jourPanel .sescorps section", { timeout: 8000 }).catch(() => note("liste du jour : ne s'affiche pas"));
    const noms = await page.evaluate(() => [...document.querySelectorAll("#jourPanel .sesl b")].map(b => b.textContent.trim()));
    if (!noms.length) note("liste du jour : aucun élève listé");
    if (noms.some(n => /prof/i.test(n))) note("liste du jour : le professeur est listé " + JSON.stringify(noms));
    if (CAPTURES) await page.screenshot({ path: path.join(DOSSIER_CAPTURES, "prof_eleves-aujourdhui.png") });
    await page.keyboard.press("Escape");
    if (await page.$("#jourPanel")) note("liste du jour : Échap ne ferme pas la fenêtre");
  }
  /* bouton « N élèves actifs » : élèves qui utilisent le site en ce moment, jamais le prof (14/11/2026) */
  if (role === "prof") {
    await page.evaluate(() => { location.hash = "#/accueil"; }); await page.waitForTimeout(700);
    await page.click('[data-act="actifs"]').catch(() => note("élèves actifs : bouton introuvable"));
    await page.waitForSelector("#actPanel .sescorps section", { timeout: 8000 }).catch(() => note("élèves actifs : la liste ne s'affiche pas"));
    const noms = await page.evaluate(() => [...document.querySelectorAll("#actPanel .sesl b")].map(b => b.textContent.trim()));
    if (!noms.length) note("élèves actifs : aucun élève listé");
    if (noms.some(n => /prof/i.test(n))) note("élèves actifs : le professeur est listé " + JSON.stringify(noms));
    if (CAPTURES) await page.screenshot({ path: path.join(DOSSIER_CAPTURES, "prof_eleves-actifs.png") });
    await page.keyboard.press("Escape");
    if (await page.$("#actPanel")) note("élèves actifs : Échap ne ferme pas la fenêtre");
  }
  /* message d'urgence du prof : « Toute la classe » (une case) ou quelques élèves cochés */
  if (role === "prof") {
    const avant = erreurs.length;
    await page.evaluate(() => { location.hash = "#/urgences"; }); await page.waitForTimeout(700);
    await page.click('[data-act="urgecrire"]').catch(() => note("message d'urgence : bouton « Écrire aux élèves » introuvable"));
    await page.waitForSelector(".modal #upTexte", { timeout: 5000 }).catch(() => note("message d'urgence : la fenêtre ne s'ouvre pas"));
    const n = await page.$$eval(".modal .upEl", L => L.length);
    if (!n) note("message d'urgence : aucune case élève dans la fenêtre");
    else {
      await page.fill("#upTexte", "Test à plusieurs élèves");
      await page.check("#upTous");
      const tous = await page.$$eval(".modal .upEl", L => L.every(x => x.checked));
      if (!tous) note("message d'urgence : « Toute la classe » ne coche pas tous les élèves");
      if (n > 1) { await page.uncheck(".modal .upEl >> nth=0"); if (await page.isChecked("#upTous")) note("message d'urgence : « Toute la classe » reste cochée après avoir décoché un élève"); }
      if ((await page.inputValue("#upTexte")) !== "Test à plusieurs élèves") note("message d'urgence : le texte tapé s'efface quand on coche");
      const choisis = await page.$$eval(".modal .upEl:checked", L => L.length);
      await page.click('.modal [data-act="mok"]'); await page.waitForTimeout(1200);
      const t = await page.evaluate(() => (document.getElementById("toast") || {}).textContent || "");
      if (!/Message d'urgence envoyé/.test(t)) note("message d'urgence : pas de confirmation après l'envoi (« " + t + " »)");
      const nb = await page.$$eval(".urgcard.envoye", L => L.filter(x => x.textContent.includes("Test à plusieurs élèves")).length);
      if (nb !== choisis) note("message d'urgence : " + nb + " message(s) enregistré(s) pour " + choisis + " élève(s) coché(s)");
    }
    if (CAPTURES) await page.screenshot({ path: path.join(DOSSIER_CAPTURES, "prof_urgence-plusieurs.png") });
    await page.keyboard.press("Escape");
    for (let i = avant; i < erreurs.length; i++) if (!erreurs[i].startsWith("message d'urgence")) erreurs[i] = "message d'urgence → " + erreurs[i];
  }
  /* UNE SEULE alerte par message urgent (12/11/2026) : appareil abonné aux notifications push → la page reste silencieuse ;
     sinon site au premier plan → grande alerte + bip, site en arrière-plan → une notification du navigateur et rien d'autre */
  if (role === "prof" || role === "eleve") {
    const r = await page.evaluate(() => {
      const res = []; let notifs = 0, bips0 = 0; const T = window.__ppTest; if (!T) return ["accès de test absent"]; const S = T.etat();
      const N = function () { notifs++; }; N.permission = "granted"; N.requestPermission = async () => "granted";
      const avantN = window.Notification, avantFocus = document.hasFocus;
      try {
        window.Notification = N;
        const essai = (nom, pushOn, devant, attendu) => {
          const ov = document.getElementById("urgCentre"); if (ov) ov.remove(); notifs = 0; bips0 = T.bips();
          S.pushVerifie = true; S.pushOn = pushOn; document.hasFocus = () => devant;
          T.notifier("⚠ Message urgent · Test", "Texte", () => {}, "De : Test", "Cours", "Texte", undefined, "urgprof-999", "./#/urgences");
          const obtenu = [notifs, T.bips() - bips0, document.getElementById("urgCentre") ? 1 : 0].join("/");
          if (obtenu !== attendu) res.push(nom + " : notification/bip/alerte = " + obtenu + " au lieu de " + attendu);
        };
        essai("appareil abonné, site devant", true, true, S.prof ? "0/0/0" : "0/0/1");
        essai("appareil abonné, site derrière", true, false, S.prof ? "0/0/0" : "0/0/1");
        essai("appareil non abonné, site devant", false, true, "0/1/1");
        essai("appareil non abonné, site derrière", false, false, "1/0/0");
      } catch (e) { res.push("erreur " + (e && e.message)); }
      const ov = document.getElementById("urgCentre"); if (ov) ov.remove();
      window.Notification = avantN; document.hasFocus = avantFocus; S.pushVerifie = false; S.pushOn = false;
      return res;
    });
    r.forEach(x => note("une seule alerte → " + x));
  }
  /* laisse tourner les minuteries (présence, statut du prof, notifications) */
  await page.waitForTimeout(1500);
  const inconnus = await page.evaluate(() => window.__PP_INCONNUS || []);
  /* notes sans copie et liens du commentaire de correction (25/11/2026, étape 50) */
  if (role === "eleve") {
    await page.evaluate(() => { location.hash = "#/classe/tle/notes"; }); await page.waitForTimeout(800);
    const v = await page.evaluate(() => ({ lien: !!document.querySelector('.notecom a[href^="https://drive.google.com"]'), imbrique: !!document.querySelector("a a"),
      sans: [...document.querySelectorAll(".work")].some(w => /TP noté sans copie/.test(w.textContent) && /13/.test(w.textContent)) }));
    if (!v.lien) note("Notes : le lien du commentaire de correction n'est pas cliquable");
    if (v.imbrique) note("Notes : un lien est placé dans un autre lien");
    if (!v.sans) note("Notes : la note « sans copie » n'apparaît pas");
    await page.evaluate(() => { location.hash = "#/devoir/4"; }); await page.waitForTimeout(800);
    const t = await page.evaluate(() => document.querySelector("#app").innerText);
    if (!/sans copie déposée/.test(t)) note("devoir sans copie : l'élève ne voit pas l'explication");
    if (await page.$('[data-act="unsubmit"]')) note("devoir sans copie : l'élève peut annuler la fiche du prof");
    if (!await page.$('.retour a[href^="https://drive.google.com"]')) note("devoir sans copie : le lien du commentaire n'est pas cliquable");
    /* annulation d'un envoi (audit du 09/12/2026, point 3) : la base refuse avec un message (correction commencée, script 54),
       refuse en silence (règle : note publiée, dépôt fermé), ou accepte. Aucun fichier n'est retiré du stockage ; dans le dernier cas, il est gardé (script 59). */
    {
      const essaiAnnul = async (refus) => page.evaluate(async (refus) => {
        const T = window.__ppTest, S = T.etat(), rafraichir = T.rafraichir;
        const DB = window.__PP_BOUCHON.DB, moi = S.user.id, chemin = "1/" + moi + "/1700000000000-travail.pdf";
        DB.rendus = DB.rendus.filter(r => r.id !== 901);
        DB.rendus.push({ id: 901, devoir_id: 1, auteur: moi, auteur_email: S.user.email, binome_email: null, fichiers: [{ chemin, nom: "travail.pdf", taille: 1000 }], lien: null, rendu_le: new Date().toISOString(), reponse: null, sans_copie: false });
        S.nonAnnulable = null; window.__PP_REFUS_RETRAIT = refus ? { rendus: refus } : null;
        location.hash = "#/accueil"; await new Promise(r => setTimeout(r, 300));
        await rafraichir(); location.hash = "#/devoir/1"; await new Promise(r => setTimeout(r, 700));
        const b = document.querySelector('[data-act="unsubmit"][data-id="901"]'); if (!b) { window.__PP_REFUS_RETRAIT = null; return { bouton: false }; }
        const n0 = window.__PP_APPELS.length; b.click(); await new Promise(r => setTimeout(r, 900));
        const res = { bouton: true, toast: (t => t && !t.hidden ? t.textContent.replace(/[  ]/g, " ") : "")(document.getElementById("toast")), reste: DB.rendus.some(r => r.id === 901),
          retraits: window.__PP_APPELS.slice(n0).filter(x => x.bucket === "rendus" && x.op === "remove").map(x => (x.chemins || []).join(",")),
          boutonApres: !!document.querySelector('[data-act="unsubmit"][data-id="901"]'), page: document.querySelector(".yourwork") ? document.querySelector(".yourwork").innerText.replace(/[  ]/g, " ") : "" };
        window.__PP_REFUS_RETRAIT = null; return res;
      }, refus);
      const verrou = "Ton professeur a commencé à corriger ce travail : tu ne peux plus annuler ni modifier ton envoi.";
      let v3 = await essaiAnnul(verrou);
      if (!v3.bouton) note("annulation d'un envoi : le bouton « Annuler l'envoi » n'apparaît pas sur un travail rendu et pas encore noté");
      else {
        if (v3.toast.trim() !== verrou) note("annulation refusée (correction commencée) : message affiché « " + v3.toast.slice(0, 120) + " »");
        if (!v3.reste || v3.retraits.length) note("annulation refusée (correction commencée) : le travail ou ses fichiers ont été retirés quand même");
        if (v3.boutonApres || !/commencé à corriger/.test(v3.page)) note("annulation refusée (correction commencée) : le bouton reste, ou la phrase d'explication manque");
        v3 = await essaiAnnul("regle");
        if (!v3.bouton) note("annulation refusée en silence par la base : le bouton « Annuler l'envoi » n'apparaît pas");
        else if (!/Annulation impossible : ton professeur a déjà noté ce travail, ou le dépôt est fermé\./.test(v3.toast)) note("annulation refusée en silence par la base : message affiché « " + v3.toast.slice(0, 120) + " »");
        if (v3.bouton && (!v3.reste || v3.retraits.length)) note("annulation refusée en silence par la base : les fichiers du travail ont été retirés du stockage alors que le travail reste rendu");
        v3 = await essaiAnnul(null);
        if (!v3.bouton) note("annulation acceptée : le bouton « Annuler l'envoi » n'apparaît pas");
        else if (!/Envoi annulé/.test(v3.toast) || v3.reste) note("annulation acceptée : le travail n'est pas retiré, ou le message « Envoi annulé » manque");
        /* depuis le 11/12/2026 (demande de Jalal, script 59) : le fichier n'est plus retiré, il est gardé pour le nouvel envoi */
        if (v3.bouton && v3.retraits.length) note("annulation acceptée : le fichier du travail a été retiré du stockage (" + v3.retraits.join(" | ") + ")");
        if (v3.bouton && !/travail\.pdf[\s\S]*déjà déposé/.test(v3.page)) note("annulation acceptée : le fichier déjà déposé n'est pas gardé dans « Ton travail »");
      }
      await page.evaluate(async () => { const T = window.__ppTest, DB = window.__PP_BOUCHON.DB; DB.rendus = DB.rendus.filter(r => r.id !== 901); T.etat().nonAnnulable = null; await T.rafraichir(); });
    }
    /* pas de fichier Word dans un rendu (règle de Jalal, 01/12/2026) */
    let vuWord = false;
    for (const n of [1, 2, 3]) {
      await page.evaluate(k => { location.hash = "#/devoir/" + k; }, n); await page.waitForTimeout(700);
      if (!await page.$("#fileIn")) continue;
      vuWord = true;
      await page.setInputFiles("#fileIn", [{ name: "travail.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: Buffer.from("x") },
        { name: "Travail.DOC", mimeType: "", buffer: Buffer.from("x") }, { name: "travail.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") }]);
      await page.waitForTimeout(500);
      const w = await page.evaluate(() => ({ modal: (document.querySelector(".modal") || {}).innerText || "", cartes: [...document.querySelectorAll(".dv .att.rcards")].map(x => x.innerText).join(" ") }));
      if (!/Pas de fichier Word/.test(w.modal) || !/PDF/.test(w.modal)) note("rendu Word : la fenêtre « Pas de fichier Word » ne s'affiche pas");
      if (/travail\.docx|Travail\.DOC/.test(w.cartes)) note("rendu Word : le fichier Word a été ajouté au travail");
      if (!/travail\.pdf/.test(w.cartes)) note("rendu Word : le PDF choisi en même temps n'a pas été gardé");
      await page.click('.modal [data-act="mclose"]').catch(() => note("rendu Word : pas de bouton pour fermer la fenêtre"));
      break;
    }
    if (!vuWord) note("rendu Word : aucun devoir ouvert avec un bouton Fichier pour essayer");
  }
  if (role === "prof") {
    await page.evaluate(() => { location.hash = "#/devoir/1"; }); await page.waitForTimeout(800);
    const sel = await page.$('button.st[data-act="sel"][data-n*="@"]');
    if (sel) { await sel.click(); await page.waitForTimeout(500); }
    const b = await page.$('[data-act="sanscopie"]');
    if (!b) note("devoir : bouton « Noter sans copie » absent pour un élève sans dépôt : " + (await page.evaluate(() => document.querySelector("#app").innerText)).slice(0, 1500).replace(/\n/g, " | "));
    else {
      await b.click(); await page.waitForTimeout(800);
      if (!await page.$(".att.sanscopie")) note("devoir : la fiche sans copie ne s'affiche pas après le clic");
      const c = await page.$("#noteCom");
      if (!c) note("devoir : pas de champ de note après « Noter sans copie »");
      else { await c.fill("Copie corrigée : https://drive.google.com/file/d/abc/view."); await page.waitForTimeout(200);
        const h = await page.evaluate(() => { const a = document.querySelector("#noteComApercu a"); return a ? a.getAttribute("href") : null; });
        if (h !== "https://drive.google.com/file/d/abc/view") note("devoir : l'aperçu du commentaire ne rend pas le lien cliquable (" + h + ")"); }
    }
    /* « Marquer comme non rendu » (01/12/2026) : sur un élève qui a rendu */
    let vuNR = false;
    for (const n of [1, 2, 3, 4]) {
      await page.evaluate(k => { location.hash = "#/devoir/" + k; }, n); await page.waitForTimeout(700);
      const nb = (await page.$$('button.st[data-act="sel"][data-n*="@"]')).length;
      for (let j = 0; j < nb; j++) {
        const s2 = (await page.$$('button.st[data-act="sel"][data-n*="@"]'))[j]; if (!s2) break;
        await s2.click(); await page.waitForTimeout(400);
        const nr = await page.$('[data-act="nonrendu"]'); if (!nr) continue;
        vuNR = true; await nr.click(); await page.waitForTimeout(300);
        if (!/non rendu/.test(await page.evaluate(() => (document.querySelector(".modal") || {}).innerText || ""))) note("non rendu : la confirmation ne s'affiche pas");
        await page.click('.modal [data-act="mok"]'); await page.waitForTimeout(700);
        if (await page.$('[data-act="nonrendu"]')) note("non rendu : le rendu est toujours affiché après confirmation");
        break;
      }
      if (vuNR) break;
    }
    if (!vuNR) note("non rendu : bouton « Marquer comme non rendu » introuvable");
    /* liste des élèves de la page de correction (11/12/2026) : elle garde sa place quand on choisit un élève, et l'élève choisi reste visible */
    await page.evaluate(() => { location.hash = "#/devoir/1"; }); await page.waitForTimeout(700);
    await page.addStyleTag({ content: ".sw .list{max-height:300px!important}.sw .list .st{min-height:150px!important}" }); await page.waitForTimeout(100);
    const liste = await page.evaluate(() => { const l = document.querySelector(".sw .list"); if (!l || l.scrollHeight <= l.clientHeight + 20) return null; l.scrollTop = l.scrollHeight;
      const bs = [...l.querySelectorAll('button.st[data-n*="@"]')], b = bs[bs.length - 1]; if (bs.length < 2) return null;
      l.scrollTop += b.getBoundingClientRect().top - (l.getBoundingClientRect().top + l.querySelector(".swtools").offsetHeight + 10); return { h: l.scrollTop, n: b.dataset.n }; });
    if (!liste || !liste.h) note("liste des élèves : impossible de la faire défiler pour l'essai");
    else {
      await page.click('.sw .list button.st[data-n="' + liste.n + '"]'); await page.waitForTimeout(500);
      const apres = await page.evaluate(() => document.querySelector(".sw .list").scrollTop);
      if (Math.abs(apres - liste.h) > 2) note("liste des élèves : elle remonte quand on choisit un élève (" + liste.h + " → " + apres + ")");
      await page.keyboard.press("Alt+ArrowLeft"); await page.waitForTimeout(500);
      const vu = await page.evaluate(n => { const l = document.querySelector(".sw .list"), b = l.querySelector('button.st[aria-current="true"][data-n*="@"]'); if (!b) return "aucun élève choisi"; if (b.dataset.n === n) return "Alt+← n'a pas changé d'élève";
        const t = l.querySelector(".swtools"), lr = l.getBoundingClientRect(), br = b.getBoundingClientRect(), haut = lr.top + (t ? t.offsetHeight : 0);
        return br.top >= haut - 1 && br.bottom <= lr.bottom + 1 ? "" : "élève choisi caché (" + Math.round(br.top) + "/" + Math.round(haut) + ")"; }, liste.n);
      if (vu) note("liste des élèves (Alt+←) : " + vu);
    }
    await page.evaluate(() => { location.hash = "#/classe/tle/notes"; }); await page.waitForTimeout(800);
    if (!await page.$('.gradebook [data-act="sanscopie"]')) note("tableau des notes : pas de bouton « Noter » pour un élève sans dépôt");
  }
  /* 11/12/2026 : « Copier le lien » dans le menu ⋮ d'un travail et d'un thème ; le lien ouvre vraiment le travail (élève comme prof) */
  {
    const base0 = await page.evaluate(() => location.origin + location.pathname);
    if (role === "prof") {
      await contexte.grantPermissions(["clipboard-read", "clipboard-write"], { origin: new URL(base0).origin }).catch(() => {});
      const essais = [['[data-wk="devoir:1"] [data-act="menu"]', "#/devoir/1"], ['[data-wk="quiz:1"] [data-act="menu"]', "#/quiz/1"], ['[data-wk="support:1"] [data-act="menu"]', "#/classe/tle/travaux/s1"],
        ['section.theme[data-tid="1"] .themehead [data-act="menu"]', "#/classe/tle/travaux/t1"]];
      for (const [sel, attendu] of essais) {
        await page.evaluate(() => { location.hash = "#/classe/tle/travaux"; }); await page.waitForTimeout(700);
        if (!(await page.$(sel))) { note("copier le lien : menu introuvable " + sel); continue; }
        await page.click(sel); await page.waitForTimeout(250);
        const b = await page.$('.dd-menu [data-act="copierlien"]');
        if (!b || !/Copier le lien/.test(await b.innerText())) { note("copier le lien : absent du menu " + sel); continue; }
        await b.click(); await page.waitForTimeout(500);
        const vu = await page.evaluate(async () => ({ toast: (document.getElementById("toast") || {}).textContent, cp: await navigator.clipboard.readText().catch(() => "") }));
        if (vu.toast !== "Lien copié") note("copier le lien : message « Lien copié » absent (" + vu.toast + ")");
        if (vu.cp !== base0 + attendu) note("copier le lien : lien copié inattendu " + vu.cp + " (attendu " + base0 + attendu + ")");
      }
    }
    if (role === "eleve" || role === "prof") {
      await page.evaluate(() => { location.hash = "#/accueil"; }); await page.waitForTimeout(500);
      await page.evaluate(() => { location.hash = "#/classe/tle/travaux/s1"; }); await page.waitForTimeout(1200);
      const r1 = await page.evaluate(() => { const w = document.getElementById("w-s1"); if (!w) return null; const b = w.getBoundingClientRect(); return { ouvert: !!w.querySelector(".workd"), haut: b.top, vh: innerHeight }; });
      if (!r1) note("lien d'une documentation : documentation introuvable dans le cours");
      else { if (!r1.ouvert) note("lien d'une documentation : la documentation n'est pas ouverte"); if (r1.haut < 0 || r1.haut > r1.vh * 0.6) note("lien d'une documentation : pas amenée à l'écran (haut " + Math.round(r1.haut) + ")"); }
      await page.evaluate(() => { location.hash = "#/classe/tle/travaux/t2"; }); await page.waitForTimeout(1200);
      const r2 = await page.evaluate(() => { const t = document.querySelector('section.theme[data-tid="2"]'); if (!t) return null; const h = t.getBoundingClientRect().top, reste = document.documentElement.scrollHeight - innerHeight - scrollY; return h > 500 && reste < h - 120 ? 0 : h; });
      if (r2 == null || r2 < 0 || r2 > 500) note("lien d'un thème : thème pas amené à l'écran (" + r2 + ")");
      await page.evaluate(() => { location.hash = "#/classe/tle/travaux/s999"; }); await page.waitForTimeout(900);
      if (!/pas \(ou plus\) visible/.test(await page.evaluate(() => (document.getElementById("toast") || {}).textContent))) note("lien d'une documentation inconnue : pas de message");
    }
  }
  await contexte.close();
  return { erreurs, inconnus };
}

(async () => {
  const serveur = await demarrer(0), base = "http://127.0.0.1:" + serveur.address().port;
  const navigateur = await chromium.launch({ headless: !VOIR });
  let total = 0;
  try {
    for (const role of ["visiteur", "eleve", "prof"]) {
      const { erreurs, inconnus } = await testerRole(navigateur, base, role);
      total += erreurs.length;
      console.log((erreurs.length ? "ÉCHEC " : "OK    ") + role.padEnd(9) + " " + PAGES[role].length + " pages, " + erreurs.length + " erreur" + (erreurs.length > 1 ? "s" : ""));
      erreurs.forEach(e => console.log("        - " + e));
      if (inconnus.length) console.log("        (à compléter dans faux-supabase.js : " + inconnus.join(", ") + ")");
    }
  } finally { await navigateur.close(); serveur.close(); }
  console.log(total ? "\nRésultat : " + total + " erreur(s)." : "\nRésultat : aucune erreur.");
  process.exit(total ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
