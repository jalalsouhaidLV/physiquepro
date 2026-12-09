/* =====================================================================
   PhysiquePro · test de la Discussion en direct (étape 51, 09/12/2026)
   ---------------------------------------------------------------------
   Faux Supabase (données fictives). Vérifie, sur téléphone et ordinateur :
     - l'onglet « Discussion » dans le cours ;
     - élève : chat de la classe (messages du prof et des élèves), envoi d'un message,
       conversation privée avec le prof (message oral, fichier effacé après 60 jours),
       jamais la conversation privée d'un autre élève ;
     - élève la nuit (22 h à Beyrouth) : la discussion reste ouverte (24 h sur 24 depuis le script 53) ;
     - prof : liste des élèves, conversation privée, effacement d'un message en 2 gestes ;
     - prof sur petit téléphone : l'onglet « Discussion » reste entier quand sa pastille grossit après l'affichage,
       et la barre des onglets ne revient pas toute seule pendant qu'on la fait défiler.
   Lancer depuis la racine du dépôt : node sources/tests/test-chat.js [--captures]
   ===================================================================== */
"use strict";
const path = require("path"), fs = require("fs");
const { demarrer } = require("./serveur");
const { chromium, devices } = require("playwright");
const CAPTURES = process.argv.includes("--captures"), DOSSIER = path.join(__dirname, "captures");
let ok = 0; const erreurs = [];
const verifier = (cond, quoi) => { if (cond) ok++; else erreurs.push(quoi); };

async function ouvrir(nav, base, role, opts = {}) {
  const ctx = await nav.newContext({ serviceWorkers: "block", locale: "fr-FR", ...(opts.tel ? devices["iPhone 13"] : opts.petit ? { viewport: { width: 320, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: devices["Pixel 7"].userAgent } : { viewport: { width: 1280, height: 860 } }) });
  await ctx.addInitScript(r => { window.__PP_ROLE = r; }, role);
  const page = await ctx.newPage();
  if (opts.heure) await page.clock.setFixedTime(new Date(opts.heure));
  await page.route("**/*", r => { const u = new URL(r.request().url()); if (["127.0.0.1", "localhost"].includes(u.hostname) || /^(data|blob):/.test(u.protocol)) return r.continue(); if (/supabase\.(co|in)$/.test(u.hostname)) { erreurs.push("requête vers Supabase : " + u.href); return r.abort(); } return r.fulfill({ status: 200, body: "" }); });
  page.on("pageerror", e => erreurs.push(role + " : erreur JavaScript " + e.message));
  page.on("console", m => { if (m.type() === "error") erreurs.push(role + " : console " + m.text()); });
  await page.goto(base + "/#/accueil"); await page.waitForSelector("#app > :not(.loading)");
  return { ctx, page };
}
const aller = async (page, h) => { await page.evaluate(x => { location.hash = x; }, h); await page.waitForTimeout(800); };
const capture = async (page, nom) => { if (CAPTURES) { fs.mkdirSync(DOSSIER, { recursive: true }); await page.screenshot({ path: path.join(DOSSIER, "chat-" + nom + ".png") }); } };

(async () => {
  const serveur = await demarrer(0), base = "http://127.0.0.1:" + serveur.address().port;
  const nav = await chromium.launch();
  const jour = "2026-12-09T12:00:00Z", nuit = "2026-12-09T20:30:00Z";   // 14 h et 22 h 30 à Beyrouth
  try {
    /* ---------- menu de gauche : « Discussion » juste sous « Rendez-vous » (09/12/2026) ---------- */
    for (const role of ["prof", "eleve"]) {
      const { ctx, page } = await ouvrir(nav, base, role, { heure: jour });
      await page.waitForTimeout(800);
      const ordre = await page.evaluate(() => { const L = [...document.querySelectorAll(".drawer a.it")].map(a => a.getAttribute("href")); const i = L.indexOf("#/rendezvous"); return { suivant: L[i + 1] || L[i + 2], visible: !!document.querySelector('.drawer a[href="#/chat"]')?.offsetParent, pastille: document.querySelector('.drawer a[href="#/chat"] .chatn')?.textContent || "" }; });
      verifier(ordre.visible, role + " : lien Discussion absent du menu de l'accueil");
      verifier(ordre.suivant === "#/chat" || (role === "eleve" && ordre.suivant && /outlook/.test(ordre.suivant)), role + " : Discussion n'est pas sous Rendez-vous (" + ordre.suivant + ")");
      verifier(/\d/.test(ordre.pastille), role + " : pas de pastille de messages non lus sur Discussion");
      await capture(page, "menu-" + role);
      await page.click('.drawer a[href="#/chat"]'); await page.waitForTimeout(600);
      verifier(await page.$('a.chateleve[href="#/chat/tle"]'), role + " : la page Discussions ne liste pas les cours");
      await ctx.close();
    }
    /* ---------- élève sur téléphone, de jour ---------- */
    { const { ctx, page } = await ouvrir(nav, base, "eleve", { tel: true, heure: jour });
      await aller(page, "#/classe/tle");
      verifier(await page.$('a[role=tab][href="#/chat/tle"]'), "élève : pas d'onglet Discussion dans le cours");
      await aller(page, "#/chat/tle");
      const t = await page.innerText("#chatListe");
      verifier(/TP de jeudi/.test(t), "élève : message du prof absent du chat de la classe");
      verifier(/Merci monsieur/.test(t), "élève : message d'un autre élève absent du chat de la classe");
      verifier(await page.$("#chatListe .chatimg img"), "élève : la photo n'est pas affichée");
      verifier(!/absent demain/.test(t), "élève : un message privé apparaît dans le chat de la classe");
      verifier(await page.$("#chatTxt"), "élève : pas de zone de saisie de jour");
      verifier(await page.$('[data-act="chatoral"]') && await page.$('[data-act="chatfich"]') && await page.$('[data-act="chatphoto"]'), "élève : boutons oral / fichier / photo absents");
      await capture(page, "eleve-classe-iphone");
      await page.fill("#chatTxt", "Bonjour, message envoyé par le test https://example.org/x");
      await page.click('[data-act="chatenv"]'); await page.waitForTimeout(500);
      const t2 = await page.innerText("#chatListe");
      verifier(/message envoyé par le test/.test(t2), "élève : le message envoyé n'apparaît pas");
      verifier(await page.$('#chatListe .chatmsg.moi a[href="https://example.org/x"]'), "élève : le lien envoyé n'est pas cliquable");
      verifier((await page.inputValue("#chatTxt")) === "", "élève : la zone de saisie n'est pas vidée après l'envoi");
      const envoye = await page.evaluate(() => window.__PP_BOUCHON.DB.chat_messages.find(m => /envoyé par le test/.test(m.texte)));
      verifier(envoye && envoye.eleve === null && envoye.classe_id === "tle", "élève : le message n'est pas rangé dans le chat de la classe");
      await aller(page, "#/chat/tle/prive");
      const t3 = await page.innerText("#chatListe");
      verifier(/absent demain/.test(t3), "élève : sa conversation privée n'apparaît pas");
      verifier(await page.$("#chatListe audio"), "élève : le message oral du prof n'a pas de lecteur");
      verifier(/retiré automatiquement après 60 jours/.test(t3), "élève : fichier effacé après 60 jours non signalé");
      verifier(!/autre élève/.test(t3), "élève : il voit la conversation privée d'un autre élève");
      verifier(!(await page.$(".chattrash")), "élève : il a un bouton pour effacer");
      await capture(page, "eleve-prive-iphone");
      /* aucune largeur qui dépasse sur téléphone */
      const deborde = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      verifier(!deborde, "élève : la page déborde en largeur sur iPhone");
      const visible = await page.evaluate(() => { const z = document.querySelector(".chatsaisie").getBoundingClientRect(), n = document.querySelector(".navbas"); return z.bottom <= (n ? n.getBoundingClientRect().top : innerHeight) + 1; });
      verifier(visible, "élève : la zone de saisie est cachée par la barre du bas sur iPhone");
      await ctx.close(); }

    /* ---------- élève la nuit : ouvert 24 h sur 24 (script 53) ---------- */
    { const { ctx, page } = await ouvrir(nav, base, "eleve", { tel: true, heure: nuit });
      await aller(page, "#/chat/tle");
      verifier(await page.$("#chatTxt"), "élève la nuit : la saisie est fermée (le chat doit être ouvert 24 h sur 24)");
      verifier(!/fermée de 21 h/.test(await page.innerText(".chatboite")), "élève la nuit : message « fermée de 21 h à 7 h » encore affiché");
      verifier(/TP de jeudi/.test(await page.innerText("#chatListe")), "élève la nuit : il ne peut plus lire");
      await capture(page, "eleve-nuit-iphone");
      await ctx.close(); }

    /* ---------- prof sur ordinateur, la nuit (le prof écrit à toute heure) ---------- */
    { const { ctx, page } = await ouvrir(nav, base, "prof", { heure: nuit });
      await aller(page, "#/chat/tle");
      verifier(await page.$("#chatTxt"), "prof la nuit : pas de zone de saisie");
      verifier(await page.$(".chattrash"), "prof : pas de bouton pour effacer");
      await capture(page, "prof-classe");
      await aller(page, "#/chat/tle/eleves");
      const l = await page.innerText(".chateleves");
      verifier(/Élève Test/.test(l) && /Binôme Test/.test(l), "prof : liste des élèves incomplète");
      verifier(!/Professeur Test/.test(l), "prof : le prof apparaît dans la liste des élèves");
      await capture(page, "prof-eleves");
      await page.click('a.chateleve[href="#/chat/tle/00000000-0000-4000-8000-000000000002"]'); await page.waitForTimeout(800);
      verifier(/absent demain/.test(await page.innerText("#chatListe")), "prof : conversation privée de l'élève vide");
      verifier(!/autre élève/.test(await page.innerText("#chatListe")), "prof : la conversation d'un autre élève est mélangée");
      await page.fill("#chatTxt", "Réponse privée du prof (test)"); await page.click('[data-act="chatenv"]'); await page.waitForTimeout(500);
      const env = await page.evaluate(() => window.__PP_BOUCHON.DB.chat_messages.find(m => /Réponse privée du prof/.test(m.texte)));
      verifier(env && env.eleve === "00000000-0000-4000-8000-000000000002", "prof : le message privé n'est pas rangé chez le bon élève");
      await page.hover("#chatListe .chatmsg[data-id='4']"); await page.click("#chatListe .chatmsg[data-id='4'] .chattrash"); await page.waitForTimeout(200);
      verifier(await page.$('[data-act="chatsupprok"]'), "prof : pas de confirmation avant d'effacer");
      await page.click('[data-act="chatsupprok"]'); await page.waitForTimeout(400);
      verifier(!/absent demain/.test(await page.innerText("#chatListe")), "prof : le message effacé reste affiché");
      verifier(!(await page.evaluate(() => window.__PP_BOUCHON.DB.chat_messages.some(m => m.id === 4))), "prof : le message n'est pas effacé dans la base");
      await capture(page, "prof-prive");
      /* effacer une conversation entière (09/12/2026) */
      const E1 = "00000000-0000-4000-8000-000000000002";
      await page.click('.chatavec [data-act="chateff"]'); await page.waitForTimeout(200);
      verifier(await page.$('.chatavec [data-act="chateffok"]'), "prof : pas de confirmation avant d'effacer la conversation");
      await capture(page, "prof-effacer-une");
      await page.click('.chatavec [data-act="chateffok"]'); await page.waitForTimeout(900);
      verifier(!(await page.evaluate(u => window.__PP_BOUCHON.DB.chat_messages.some(m => m.eleve === u), E1)), "prof : la conversation effacée reste dans la base");
      verifier(/\/eleves$/.test(await page.evaluate(() => location.hash)), "prof : pas de retour à la liste après l'effacement");
      /* plusieurs conversations à la fois */
      await page.click('[data-act="chatselmode"]'); await page.waitForTimeout(200);
      verifier((await page.$$('[data-act="chatsel"]')).length >= 2, "prof : pas de cases à cocher dans la liste des élèves");
      await page.click('[data-act="chatseltout"]'); await page.waitForTimeout(200);
      await page.click('.chatselbar [data-act="chateff"]'); await page.waitForTimeout(200);
      await capture(page, "prof-effacer-plusieurs");
      await page.click('.chatselbar [data-act="chateffok"]'); await page.waitForTimeout(900);
      const reste = await page.evaluate(() => window.__PP_BOUCHON.DB.chat_messages.map(m => m.eleve));
      verifier(reste.every(x => x == null), "prof : des conversations privées choisies restent dans la base");
      verifier(reste.length >= 3, "prof : le chat de la classe a été effacé avec les conversations privées");
      verifier(!(await page.$('[data-act="chatsel"]')), "prof : la sélection reste ouverte après l'effacement");
      await ctx.close(); }
    /* ---------- barre des onglets du cours, prof sur petit téléphone (320 px) : l'onglet ouvert reste ENTIER (09/12/2026) ----------
       La pastille des messages non lus arrive après l'affichage et élargit l'onglet « Discussion », le dernier de la barre :
       il restait coupé de la largeur de la pastille. Et la barre ne doit pas revenir toute seule quand rien ne change de taille. */
    { const { ctx, page } = await ouvrir(nav, base, "prof", { petit: true, heure: jour });
      await aller(page, "#/chat/tle");
      const E1 = "00000000-0000-4000-8000-000000000002";
      const barre = () => page.evaluate(() => { const sc = document.querySelector(".tabsbar .tabs"), t = sc && sc.querySelector('a[aria-selected="true"]'); if (!t) return { coupe: -1 };
        const z = sc.getBoundingClientRect(), b = t.getBoundingClientRect(); return { coupe: Math.max(0, Math.round(b.right - z.right), Math.round(z.left - b.left)), gauche: Math.round(sc.scrollLeft), pastille: (t.querySelector(".chatn") || {}).textContent || "", onglet: Math.round(b.width), barre: Math.round(z.width) }; });
      /* un élève écrit en privé au prof, qui lit le chat de la classe : n messages arrivent en direct */
      const arrivent = n => page.evaluate(([n, e]) => { let recu = 0; for (let i = 0; i < n; i++) recu += window.__PP_BOUCHON.direct("INSERT", "chat_messages", { id: 900000 + Math.floor(Math.random() * 1e9), classe_id: "tle", eleve: e, auteur: e, auteur_nom: "Élève Test", de_prof: false, texte: "message en direct " + i, cree_le: new Date().toISOString() }); return recu; }, [n, E1]);
      const a = await barre();
      verifier(a.coupe === 0, "prof, petit téléphone : onglet Discussion coupé de " + a.coupe + " px à l'ouverture");
      verifier(a.onglet > 0 && a.onglet < a.barre, "prof, petit téléphone : l'onglet Discussion (" + a.onglet + " px) ne tient pas dans la barre (" + a.barre + " px)");
      verifier((await arrivent(120)) === 120, "prof, petit téléphone : les messages en direct ne sont pas reçus par la page");
      await page.waitForTimeout(400);
      const b = await barre();
      verifier(b.pastille === "99+" && b.onglet > a.onglet, "prof, petit téléphone : la pastille de l'onglet Discussion n'a pas grossi (« " + b.pastille + " », " + a.onglet + " puis " + b.onglet + " px)");
      verifier(b.coupe === 0, "prof, petit téléphone : onglet Discussion coupé de " + b.coupe + " px quand sa pastille grossit après l'affichage");
      /* le prof fait défiler la barre vers le premier onglet ; un message arrive, la pastille reste « 99+ » : la barre ne bouge pas */
      await page.evaluate(() => { document.querySelector(".tabsbar .tabs").scrollLeft = 0; });
      await page.waitForTimeout(300);
      await arrivent(1); await page.waitForTimeout(400);
      const c = await barre();
      verifier(c.gauche === 0 && c.coupe > 0, "prof, petit téléphone : la barre des onglets est revenue toute seule pendant qu'on la faisait défiler (position " + c.gauche + ")");
      await ctx.close(); }
    /* élève : aucun bouton pour effacer une conversation */
    { const { ctx, page } = await ouvrir(nav, base, "eleve", { heure: jour });
      await aller(page, "#/chat/tle/prive");
      verifier(!(await page.$('[data-act="chateff"],[data-act="chatselmode"]')), "élève : un bouton pour effacer la conversation est visible");
      await ctx.close(); }
  } catch (e) { erreurs.push("le test s'est arrêté : " + (e.stack || e.message || e)); }
  await nav.close(); serveur.close();
  console.log(ok + " vérifications réussies" + (erreurs.length ? ", " + erreurs.length + " échec(s) :\n - " + erreurs.join("\n - ") : ", aucune erreur."));
  process.exit(erreurs.length ? 1 : 0);
})();
