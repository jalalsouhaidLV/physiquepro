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
     - prof sur petit téléphone : l'onglet « Discussion » a sa ligne à lui (audit du 09/12/2026, point 4), il reste entier
       quand sa pastille grossit après l'affichage, et la barre des onglets ne défile plus ;
     - lire les anciens messages : un message reçu, un retour sur l'onglet ou un message effacé ne ramène plus en bas (10/12/2026) ;
     - messages oraux : enregistrés en MP4 (iPhone) ou WAV (autres), anciens WebM transformés sur iPhone (10/12/2026) ;
     - petits écrans et téléphones couchés : la zone pour écrire reste au-dessus de la barre du bas, à l'ouverture, après un
       envoi, quand la barre d'adresse se replie ou revient, et quand on tourne le téléphone.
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
  /* opts.vue = { width, height } : un téléphone de cette taille (opts.petit : 320 × 640) */
  const vue = opts.petit ? { width: 320, height: 640 } : opts.vue;
  const ctx = await nav.newContext({ serviceWorkers: "block", locale: "fr-FR", ...(opts.tel ? devices["iPhone 13"] : vue ? { viewport: vue, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: devices["Pixel 7"].userAgent } : { viewport: { width: 1280, height: 860 } }) });
  await ctx.addInitScript(r => { window.__PP_ROLE = r; }, role);
  /* opts.sansAide : la visite guidée du téléphone et l'invitation à installer l'appli sont déjà vues */
  if (opts.sansAide) await ctx.addInitScript(uid => { try { localStorage.setItem("pp_tel_" + uid + "_visite", "1"); localStorage.setItem("pp_tel_" + uid + "_installvu", "1"); } catch (_) {} }, "00000000-0000-4000-8000-000000000002");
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
      /* « Effacer tout » : tout le chat de la classe (15/12/2026, demande de Jalal) */
      await aller(page, "#/chat/tle"); await page.waitForTimeout(500);
      verifier(await page.$('.chatavec [data-act="chateff"][data-uid="classe"]'), "prof : pas de bouton « Effacer tout » dans le chat de la classe");
      await page.click('.chatavec [data-act="chateff"][data-uid="classe"]'); await page.waitForTimeout(200);
      verifier(await page.$('.chatavec [data-act="chateffok"][data-uid="classe"]'), "prof : pas de confirmation avant « Effacer tout »");
      await capture(page, "prof-effacer-tout");
      await page.click('.chatavec [data-act="chateffok"][data-uid="classe"]'); await page.waitForTimeout(900);
      verifier(!(await page.evaluate(() => window.__PP_BOUCHON.DB.chat_messages.some(m => m.classe_id === "tle" && m.eleve == null))), "prof : « Effacer tout » laisse des messages de la classe dans la base");
      verifier(!(await page.$("#chatListe .chatmsg")), "prof : des messages restent affichés après « Effacer tout »");
      verifier(/#\/chat\/tle$/.test(await page.evaluate(() => location.hash)), "prof : « Effacer tout » quitte le chat de la classe");
      verifier(await page.$("#chatTxt"), "prof : plus de zone de saisie après « Effacer tout »");
      verifier(!(await page.$('.chatavec [data-act="chateff"][data-uid="classe"]')), "prof : « Effacer tout » reste affiché dans un chat vide");
      await ctx.close(); }
    /* ---------- barre des onglets du cours, prof sur petit téléphone (320 px) : « Discussion » a sa ligne à lui ----------
       Audit du 09/12/2026, point 4 (choix de Jalal du 10/12/2026). Avant, « Discussion » était le dernier onglet d'une barre qui
       défilait de gauche à droite : il glissait sous les icônes de droite, et la pastille des messages non lus, qui arrive après
       l'affichage, le coupait encore de sa largeur. Maintenant il est seul sur la deuxième ligne, écrit en toutes lettres, les
       icônes au bout de sa ligne : la barre ne défile plus, et la pastille grossit sans rien cacher ni rien pousser. */
    { const { ctx, page } = await ouvrir(nav, base, "prof", { petit: true, heure: jour });
      await aller(page, "#/chat/tle");
      const E1 = "00000000-0000-4000-8000-000000000002";
      const barre = () => page.evaluate(() => { const bar = document.querySelector(".tabsbar"), sc = bar && bar.querySelector(".tabs"), t = sc && sc.querySelector('a[aria-selected="true"]'); if (!t) return { coupe: -1 };
        const R = e => e.getBoundingClientRect(), z = R(bar), b = R(t), on = [...sc.querySelectorAll("a")], ics = [...bar.querySelectorAll(".tabicons .ib")].filter(x => getComputedStyle(x).display !== "none");
        const croise = (p, q) => Math.min(p.right, q.right) - Math.max(p.left, q.left) > .5 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > .5;
        return { coupe: Math.max(0, Math.round(b.right - Math.min(z.right, innerWidth)), Math.round(Math.max(z.left, 0) - b.left)), defile: sc.scrollWidth - sc.clientWidth, gauche: Math.round(sc.scrollLeft),
          horsEcran: on.filter(a => R(a).left < -.5 || R(a).right > innerWidth + .5).length, lignes: new Set(on.map(a => Math.round(R(a).top))).size, seul: on.every(a => a === t || R(a).bottom <= b.top + 1),
          texte: (t.innerText || "").replace(/\s+/g, " ").trim(), icones: ics.length, sousIcones: ics.filter(i => croise(R(i), b)).length, iconesSurSaLigne: ics.every(i => R(i).top >= b.top - 1 && R(i).bottom <= b.bottom + 1),
          pastille: (t.querySelector(".chatn") || {}).textContent || "", onglet: Math.round(b.width), barre: Math.round(z.width), hauteur: Math.round(z.height), x: Math.round(b.left), y: Math.round(b.top + scrollY) }; });
      /* un élève écrit en privé au prof, qui lit le chat de la classe : n messages arrivent en direct */
      const arrivent = n => page.evaluate(([n, e]) => { let recu = 0; for (let i = 0; i < n; i++) recu += window.__PP_BOUCHON.direct("INSERT", "chat_messages", { id: 900000 + Math.floor(Math.random() * 1e9), classe_id: "tle", eleve: e, auteur: e, auteur_nom: "Élève Test", de_prof: false, texte: "message en direct " + i, cree_le: new Date().toISOString() }); return recu; }, [n, E1]);
      const a = await barre();
      verifier(a.coupe === 0, "prof, petit téléphone : onglet Discussion coupé de " + a.coupe + " px à l'ouverture");
      verifier(a.onglet > 0 && a.onglet < a.barre, "prof, petit téléphone : l'onglet Discussion (" + a.onglet + " px) ne tient pas dans la barre (" + a.barre + " px)");
      verifier(a.lignes === 2 && a.seul, "prof, petit téléphone : l'onglet Discussion n'est pas seul sur la deuxième ligne (" + a.lignes + " ligne(s) d'onglets)");
      verifier(/^💬 Discussion/.test(a.texte), "prof, petit téléphone : l'onglet s'appelle « " + a.texte + " » au lieu de « 💬 Discussion »");
      verifier(a.defile <= 1 && a.horsEcran === 0, "prof, petit téléphone : la barre des onglets défile encore (" + a.defile + " px) ou " + a.horsEcran + " onglet(s) dépassent de l'écran");
      verifier(a.icones > 0 && a.sousIcones === 0 && a.iconesSurSaLigne, "prof, petit téléphone : les icônes (" + a.icones + ") recouvrent l'onglet Discussion (" + a.sousIcones + ") ou ne sont pas au bout de sa ligne");
      verifier((await arrivent(120)) === 120, "prof, petit téléphone : les messages en direct ne sont pas reçus par la page");
      await page.waitForTimeout(400);
      const b = await barre();
      verifier(b.pastille === "99+" && b.onglet > a.onglet, "prof, petit téléphone : la pastille de l'onglet Discussion n'a pas grossi (« " + b.pastille + " », " + a.onglet + " puis " + b.onglet + " px)");
      verifier(b.coupe === 0 && b.sousIcones === 0 && b.horsEcran === 0, "prof, petit téléphone : onglet Discussion coupé de " + b.coupe + " px, ou sous une icône (" + b.sousIcones + "), quand sa pastille grossit après l'affichage");
      verifier(b.lignes === 2 && b.seul && b.iconesSurSaLigne && b.hauteur === a.hauteur && b.defile <= 1, "prof, petit téléphone : la barre des onglets change de forme quand la pastille grossit (" + b.lignes + " lignes, " + a.hauteur + " puis " + b.hauteur + " px de haut)");
      /* un message de plus, la pastille reste « 99+ » : rien ne bouge dans la barre */
      await arrivent(1); await page.waitForTimeout(400);
      const c = await barre();
      verifier(c.gauche === 0 && c.x === b.x && c.y === b.y && c.onglet === b.onglet && c.hauteur === b.hauteur && c.coupe === 0, "prof, petit téléphone : la barre des onglets a bougé à l'arrivée d'un message (onglet en " + b.x + "," + b.y + " puis " + c.x + "," + c.y + ")");
      await capture(page, "prof-petit-onglets");
      await ctx.close(); }
    /* ---------- la zone pour écrire reste visible sur les petits écrans et les téléphones couchés (audit du 09/12/2026, point 4) ----------
       Deux lignes d'onglets prennent une ligne de plus : sur téléphone la page Discussion est resserrée, et quand la boîte des
       messages n'a pas 240 px sous les onglets, la page descend juste ce qu'il faut (ajusterHauteurChat, 40-chat.js). Dans tous les
       cas : la zone pour écrire finit juste au-dessus de la barre du bas (jamais dessous, jamais loin au-dessus), le haut de la
       boîte ne passe pas sous la barre du haut, et il reste de la place pour lire les messages.
       (Dans la version d'avant, la zone pour écrire passait sous la barre du bas sur 320 × 460, 320 × 500, 360 × 520, 844 × 390
       et 932 × 430.) */
    { const E1 = "00000000-0000-4000-8000-000000000002", E2 = "00000000-0000-4000-8000-000000000003";
      const zone = page => page.evaluate(() => { const H = innerHeight, R = e => e.getBoundingClientRect();
        const nav = [...document.querySelectorAll("nav")].find(n => getComputedStyle(n).position === "fixed" && R(n).top > H / 2 && n.offsetHeight), bas = nav ? R(nav).top : H;
        const s = document.querySelector(".chatsaisie, .chatferme"), B = document.querySelector(".chatboite"), L = document.getElementById("chatListe"), tb = document.querySelector(".topbar");
        if (!s || !B || !tb) return { absent: true, page: Math.round(scrollY) };
        return { dessous: Math.round(R(s).bottom - bas), sousBarre: Math.round(R(tb).bottom - R(B).top), liste: L ? Math.round(R(L).height) : 0, page: Math.round(scrollY),
          zoom: window.visualViewport ? Math.round(visualViewport.scale * 1000) / 1000 : 1, large: document.documentElement.scrollWidth - Math.round(window.visualViewport ? visualViewport.width * visualViewport.scale : innerWidth) }; });
      /* dessous : de combien la zone pour écrire dépasse sous la barre du bas (négatif = elle est au-dessus, c'est ce qu'il faut) */
      /* zoom ≠ 1 ou page plus large que l'écran : une page a débordé sur le côté, le téléphone l'affiche agrandie et toutes les
         mesures qui suivent seraient fausses : on le dit en premier */
      const defaut = m => m.absent ? "pas de boîte de discussion" : m.zoom !== 1 ? "la page est affichée agrandie (× " + m.zoom + ") : une page a débordé sur le côté" : m.large > 1 ? "la page dépasse de l'écran de " + m.large + " px sur le côté" : m.dessous > 0 ? "la zone pour écrire passe de " + m.dessous + " px sous la barre du bas" : m.dessous < -16 ? "un vide de " + (-m.dessous) + " px sous la zone pour écrire"
        : m.sousBarre > 0 ? "le haut de la boîte passe de " + m.sousBarre + " px sous la barre du haut" : m.liste < 70 ? "il ne reste que " + m.liste + " px pour lire les messages" : "";
      const taille = async (page, w, h) => { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(450); };
      const VUES = [[320, 460], [320, 500], [320, 548], [360, 520], [375, 553], [390, 664], [568, 320], [750, 342], [844, 390], [932, 430]];
      for (const role of ["eleve", "prof"]) {
        const { ctx, page } = await ouvrir(nav, base, role, { vue: { width: 390, height: 664 }, heure: jour, sansAide: true });
        const pages = role === "eleve" ? [["chat de la classe", "#/chat/tle"], ["conversation privée", "#/chat/tle/prive"]] : [["chat de la classe", "#/chat/tle"], ["conversation privée", "#/chat/tle/" + E1]];
        /* à l'ouverture, sur dix tailles d'écran */
        for (const [w, h] of VUES) for (const [nomPage, hash] of pages) {
          await aller(page, "#/accueil"); await taille(page, w, h); await aller(page, hash);
          const d = defaut(await zone(page));
          verifier(!d, role + ", écran " + w + " × " + h + ", " + nomPage + " : " + d); }
        /* les gestes du quotidien, sur trois petits écrans (la page descend d'une ligne d'onglets, de deux, ou jusqu'à la boîte) */
        for (const [w, h] of [[320, 500], [320, 460], [568, 320]]) {
          const ou = role + ", écran " + w + " × " + h + " : ";
          await aller(page, "#/accueil"); await taille(page, w, h); await aller(page, "#/chat/tle");
          const depart = await zone(page);
          verifier(depart.page > 0, ou + "la page n'est pas descendue pour montrer la zone pour écrire (page à " + depart.page + ")");
          await page.fill("#chatTxt", "Un essai sur petit écran"); await page.click('[data-act="chatenv"]'); await page.waitForTimeout(900);
          let m = await zone(page), d = defaut(m);
          verifier(!d && m.page === depart.page, ou + "après l'envoi d'un message, " + (d || "la page a bougé (" + depart.page + " puis " + m.page + ")"));
          await page.evaluate(e => { for (let i = 0; i < 3; i++) window.__PP_BOUCHON.direct("INSERT", "chat_messages", { id: 900000 + Math.floor(Math.random() * 1e9), classe_id: "tle", eleve: null, auteur: e, auteur_nom: "Autre Élève", de_prof: false, texte: "message en direct " + i, cree_le: new Date().toISOString() }); }, E2);
          await page.waitForTimeout(500);
          m = await zone(page); d = defaut(m);
          verifier(!d && m.page === depart.page, ou + "après trois messages reçus en direct, " + (d || "la page a bougé (" + depart.page + " puis " + m.page + ")"));
          /* la barre d'adresse du téléphone revient (48 px de moins), se replie (48 px de plus), puis l'écran reprend sa taille :
             la boîte suit, et la page ne bouge pas toute seule tant que l'écran reste trop bas */
          for (const [quoi, dh] of [["la barre d'adresse du téléphone revient", -48], ["la barre d'adresse se replie", 48], ["l'écran reprend sa taille", 0]]) {
            await taille(page, w, h + dh); m = await zone(page); d = defaut(m);
            verifier(!d, ou + quoi + " (" + (h + dh) + " px de haut) : " + d);
            if (dh <= 0) verifier(m.page === depart.page, ou + quoi + " : la page a bougé toute seule (" + depart.page + " puis " + m.page + ")"); }
          /* téléphone tourné, puis remis comme avant */
          await taille(page, h, w); d = defaut(await zone(page));
          verifier(!d, ou + "téléphone tourné (" + h + " × " + w + ") : " + d);
          await taille(page, w, h); m = await zone(page); d = defaut(m);
          verifier(!d && m.page === depart.page, ou + "téléphone remis comme avant : " + (d || "la page n'est pas revenue à sa place (" + depart.page + " puis " + m.page + ")"));
          /* on remonte la page à la main pour voir tous les onglets, un message arrive : la page ne redescend pas toute seule */
          await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(200);
          await page.evaluate(e => { window.__PP_BOUCHON.direct("INSERT", "chat_messages", { id: 900000 + Math.floor(Math.random() * 1e9), classe_id: "tle", eleve: null, auteur: e, auteur_nom: "Autre Élève", de_prof: false, texte: "encore un message", cree_le: new Date().toISOString() }); }, E2);
          await page.waitForTimeout(500);
          m = await zone(page);
          verifier(m.page === 0, ou + "page remontée à la main, un message arrive : la page est redescendue toute seule (" + m.page + ")");
          /* une autre conversation, ou la liste des élèves, puis retour : tout est replacé */
          await aller(page, role === "eleve" ? "#/chat/tle/prive" : "#/chat/tle/eleves"); await aller(page, "#/chat/tle");
          m = await zone(page); d = defaut(m);
          verifier(!d && m.page === depart.page, ou + "retour au chat de la classe après " + (role === "eleve" ? "la conversation privée" : "la liste des élèves") + " : " + (d || "la page n'est pas à sa place (" + depart.page + " puis " + m.page + ")"));
        }
        /* grand téléphone : la page reste tout en haut, et elle y revient quand on redresse le téléphone */
        await aller(page, "#/accueil"); await taille(page, 390, 664); await aller(page, "#/chat/tle");
        let g = await zone(page); verifier(!defaut(g) && g.page === 0, role + ", écran 390 × 664 : " + (defaut(g) || "la page a défilé toute seule (" + g.page + ")"));
        await taille(page, 750, 342); g = await zone(page); verifier(!defaut(g) && g.page > 0, role + ", téléphone couché (750 × 342) : " + (defaut(g) || "la page n'est pas descendue vers la boîte"));
        await taille(page, 390, 664); g = await zone(page); verifier(!defaut(g) && g.page === 0, role + ", téléphone redressé (390 × 664) : " + (defaut(g) || "la page n'est pas revenue en haut (" + g.page + ")"));
        await capture(page, role + "-petit-ecran");
        await ctx.close(); } }
    /* ---------- lire les anciens messages sans être ramené en bas (10/12/2026, signalé par Jalal sur iPhone et Android) ---------- */
    for (const tel of [true, false]) {
      const nomTel = tel ? "iPhone" : "Android";
      const { ctx, page } = await ouvrir(nav, base, "eleve", tel ? { tel: true, heure: jour } : { vue: { width: 412, height: 915 }, heure: jour });
      await page.evaluate(() => { const D = window.__PP_BOUCHON.DB.chat_messages, b = D[1]; for (let i = 0; i < 40; i++) D.push({ ...b, id: 100 + i, texte: "Ancien message numéro " + i + " assez long pour remplir l'écran du téléphone", cree_le: new Date(Date.now() - 3600e3 + i * 1000).toISOString() }); });
      await aller(page, "#/chat/tle");
      const etat = () => page.evaluate(() => { const b = document.getElementById("chatListe"), h = b.getBoundingClientRect().top, e = [...b.querySelectorAll(".chatmsg")].find(x => x.getBoundingClientRect().bottom > h + 1);
        return { bas: b.scrollHeight - b.scrollTop - b.clientHeight, top: b.scrollTop, repere: e ? e.dataset.id + "@" + Math.round(e.getBoundingClientRect().top - h) : "", bouton: !!document.querySelector(".chatnouv") }; });
      const recu = (id, auteur, texte) => page.evaluate(([id, auteur, texte]) => { const b = window.__PP_BOUCHON; b.direct("INSERT", "chat_messages", { ...b.DB.chat_messages[1], id, auteur: auteur || b.DB.chat_messages[1].auteur, texte, cree_le: new Date().toISOString() }); }, [id, auteur, texte]);
      let e = await etat(); verifier(e.bas < 2, nomTel + " : la discussion ne s'ouvre pas sur le dernier message");
      await page.evaluate(() => { document.getElementById("chatListe").scrollTop = 150; }); await page.waitForTimeout(300);
      const avant = await etat();
      await recu(990, null, "Message d'un camarade pendant la lecture"); await page.waitForTimeout(600);
      e = await etat(); verifier(e.repere === avant.repere, nomTel + " : un message reçu fait bouger la lecture des anciens messages (" + avant.repere + " → " + e.repere + ")");
      verifier(e.bouton, nomTel + " : pas de bouton « Nouveaux messages » quand un message arrive pendant la lecture");
      await page.waitForTimeout(3000); e = await etat(); verifier(e.repere === avant.repere, nomTel + " : la liste bouge toute seule pendant la lecture");
      await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await page.waitForTimeout(900);
      e = await etat(); verifier(e.repere === avant.repere, nomTel + " : retour sur l'onglet : la lecture a bougé (" + avant.repere + " → " + e.repere + ")");
      await page.evaluate(() => window.__PP_BOUCHON.direct("DELETE", "chat_messages", { id: 105 })); await page.waitForTimeout(600);
      e = await etat(); verifier(e.repere === avant.repere, nomTel + " : un message effacé fait bouger la lecture (" + avant.repere + " → " + e.repere + ")");
      await page.click(".chatnouv"); await page.waitForTimeout(1200);
      e = await etat(); verifier(e.bas < 2 && !e.bouton, nomTel + " : le bouton « Nouveaux messages » ne descend pas au dernier message");
      await recu(991, null, "Message reçu en bas"); await page.waitForTimeout(600);
      e = await etat(); verifier(e.bas < 2 && !e.bouton, nomTel + " : en bas, un nouveau message ne s'affiche pas en bas");
      await page.evaluate(() => { document.getElementById("chatListe").scrollTop = 150; }); await page.waitForTimeout(300);
      await recu(992, "00000000-0000-4000-8000-000000000002", "Mon message envoyé d'un autre appareil"); await page.waitForTimeout(600);
      e = await etat(); verifier(e.bas < 2, nomTel + " : son propre message n'amène pas en bas");
      await ctx.close();
    }
    /* ---------- messages oraux lisibles sur iPhone (10/12/2026, signalé par Jalal) ----------
       ancien message WebM (enregistré par Chrome) : sur iPhone, transformé en WAV dans le téléphone ; ailleurs, lu tel quel */
    for (const tel of [true, false]) {
      const nomTel = tel ? "iPhone" : "Android";
      const { ctx, page } = await ouvrir(nav, base, "eleve", tel ? { tel: true, heure: jour } : { vue: { width: 412, height: 915 }, heure: jour });
      await aller(page, "#/chat/tle/prive"); await page.waitForTimeout(1500);
      const a = await page.evaluate(() => { const x = document.querySelector("#chatListe audio.chataudio"); return x ? { src: x.src, duree: x.duration, ko: !!document.querySelector(".chatoralko") } : null; });
      verifier(a && !a.ko, nomTel + " : le message oral du prof n'a pas de lecteur");
      if (a) { verifier(tel ? /^blob:/.test(a.src) : /oral-test\.webm/.test(a.src), nomTel + " : message oral WebM " + (tel ? "non transformé pour l'iPhone" : "transformé sans raison") + " (" + a.src.slice(0, 40) + ")");
        verifier(a.duree > 1, nomTel + " : le message oral ne se charge pas (durée " + a.duree + ")"); }
      await ctx.close();
    }
    /* enregistrement : iPhone en MP4, les autres en WAV (lisibles partout) */
    { const nav2 = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
      try {
        for (const tel of [true, false]) {
          const nomTel = tel ? "iPhone" : "Android";
          const { ctx, page } = await ouvrir(nav2, base, "eleve", tel ? { tel: true, heure: jour } : { vue: { width: 412, height: 915 }, heure: jour });
          await aller(page, "#/chat/tle/prive");
          await page.click('[data-act="chatoral"]'); await page.waitForTimeout(2200);
          await page.click('[data-act="chatoralstop"]:not([data-annuler])'); await page.waitForTimeout(2000);
          const m = await page.evaluate(() => { const D = window.__PP_BOUCHON.DB.chat_messages; return D[D.length - 1]; });
          verifier(m && m.oral_secondes >= 1 && (tel ? m.fichier_type === "audio/mp4" && /\.m4a$/.test(m.fichier_nom) : m.fichier_type === "audio/wav" && /\.wav$/.test(m.fichier_nom)), nomTel + " : message oral enregistré dans un format que l'iPhone ne lit pas (" + (m && m.fichier_type) + ")");
          verifier(await page.$("#chatListe .chatmsg.moi audio.chataudio"), nomTel + " : le message oral envoyé n'a pas de lecteur");
          await ctx.close();
        }
      } finally { await nav2.close(); } }
    /* élève : aucun bouton pour effacer une conversation */
    { const { ctx, page } = await ouvrir(nav, base, "eleve", { heure: jour });
      await aller(page, "#/chat/tle/prive");
      verifier(!(await page.$('[data-act="chateff"],[data-act="chatselmode"]')), "élève : un bouton pour effacer la conversation est visible");
      await aller(page, "#/chat/tle");
      verifier(!(await page.$('[data-act="chateff"]')), "élève : le bouton « Effacer tout » est visible dans le chat de la classe");
      await ctx.close(); }
  } catch (e) { erreurs.push("le test s'est arrêté : " + (e.stack || e.message || e)); }
  await nav.close(); serveur.close();
  console.log(ok + " vérifications réussies" + (erreurs.length ? ", " + erreurs.length + " échec(s) :\n - " + erreurs.join("\n - ") : ", aucune erreur."));
  process.exit(erreurs.length ? 1 : 0);
})();
