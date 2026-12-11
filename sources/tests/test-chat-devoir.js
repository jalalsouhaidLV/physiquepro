/* =====================================================================
   PhysiquePro · test de la discussion privée sous la note d'un devoir (script 60, 11/12/2026)
   ---------------------------------------------------------------------
   Faux Supabase (données fictives). Vérifie :
     - prof, page de correction : la boîte de discussion est SOUS le cadre de la note, avec l'élève choisi ;
       elle ne montre que les messages marqués de ce devoir ; un envoi part dans la conversation privée de
       cet élève, marqué du devoir ; un message reçu en direct sur ce devoir s'affiche, pas celui d'un autre devoir ;
       passer à l'élève suivant change de conversation ; élève jamais connecté : phrase d'explication, pas de zone pour écrire ;
     - prof, visionneuse : la même boîte sous la note ;
     - prof, onglet Discussion : le message porte le nom du devoir, et ce nom ouvre la copie de l'élève ;
     - élève : la boîte dans son devoir, envoi marqué du devoir, jamais de marque dans le chat de la classe ;
     - téléphone (iPhone 13, petit Android 320 px) : boîte et zone pour écrire visibles, rien ne dépasse de l'écran.
   Lancer depuis la racine du dépôt : node sources/tests/test-chat-devoir.js [--captures]
   ===================================================================== */
"use strict";
const path = require("path"), fs = require("fs");
const { demarrer } = require("./serveur");
const { chromium, devices } = require("playwright");
const CAPTURES = process.argv.includes("--captures"), DOSSIER = path.join(__dirname, "captures");
let ok = 0; const erreurs = [];
const verifier = (cond, quoi) => { if (cond) ok++; else erreurs.push(quoi); };
const E1 = "00000000-0000-4000-8000-000000000002";

/* un message du prof marqué du devoir 1, dans la conversation privée de l'élève de test */
const donnees = () => { window.__PP_DONNEES = DB => {
  const b = DB.chat_messages.find(m => m.id === 4);
  /* l'élève de test a rendu le devoir 1 (une copie PDF) : la page de correction a un cadre de note et une visionneuse */
  DB.rendus.push({ id: 30, devoir_id: 1, auteur: b.eleve, auteur_email: "lv.eleve.test@lycee-verdun.edu.lb", binome_email: null, fichiers: [{ chemin: "1/" + b.eleve + "/1700000000300-copie.pdf", nom: "copie.pdf", taille: 1000 }], lien: null, rendu_le: new Date(Date.now() - 864e5).toISOString(), reponse: null });
  /* un élève inscrit qui ne s'est jamais connecté (pas de compte) */
  DB.inscriptions.push({ classe_id: "tle", email: "lv.sans.compte@lycee-verdun.edu.lb", nom: "Sans Compte" });
  DB.chat_messages.push({ ...b, id: 50, auteur: "00000000-0000-4000-8000-000000000001", auteur_nom: "Professeur Test", de_prof: true, devoir_id: 1, texte: "Pense à justifier la question 2 (message de test sur le devoir).", cree_le: new Date(Date.now() - 3600e3).toISOString() });
}; };

async function ouvrir(nav, base, role, opts = {}) {
  const ctx = await nav.newContext({ serviceWorkers: "block", locale: "fr-FR", ...(opts.appareil ? devices[opts.appareil] : opts.vue ? { viewport: opts.vue, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: devices["Pixel 7"].userAgent } : { viewport: { width: 1366, height: 900 } }) });
  await ctx.addInitScript(r => { window.__PP_ROLE = r; }, role);
  await ctx.addInitScript(uid => { try { localStorage.setItem("pp_tel_" + uid + "_visite", "1"); localStorage.setItem("pp_tel_" + uid + "_installvu", "1"); } catch (_) {} }, E1);
  await ctx.addInitScript(donnees);
  const page = await ctx.newPage();
  await page.route("**/*", r => { const u = new URL(r.request().url()); if (["127.0.0.1", "localhost"].includes(u.hostname) || /^(data|blob):/.test(u.protocol)) return r.continue(); return r.abort(); });
  page.on("pageerror", e => erreurs.push(role + " : erreur JavaScript " + e.message));
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) erreurs.push(role + " : console " + m.text()); });
  await page.goto(base + "/#/accueil"); await page.waitForSelector("#app > :not(.loading)");
  return { ctx, page };
}
const aller = async (page, h) => { await page.evaluate(x => { location.hash = x; }, h); await page.waitForTimeout(900); };
const capture = async (page, nom) => { if (CAPTURES) { fs.mkdirSync(DOSSIER, { recursive: true }); await page.screenshot({ path: path.join(DOSSIER, "chatdevoir-" + nom + ".png"), fullPage: true }); } };
const textes = page => page.$$eval("#chatListe .chatbulle p", L => L.map(p => p.textContent));

(async () => {
  const serveur = await demarrer(0), base = "http://127.0.0.1:" + serveur.address().port;
  const nav = await chromium.launch();
  try {
    /* ---------- prof : page de correction ---------- */
    {
      const { ctx, page } = await ouvrir(nav, base, "prof");
      await aller(page, "#/devoir/1");
      await page.click('[data-act="sel"][data-n="lv.eleve.test@lycee-verdun.edu.lb"]'); await page.waitForTimeout(900);
      const place = await page.evaluate(() => { const b = document.querySelector(".chatboite.chatdevoir"), n = document.querySelector(".gradeline, #noteCom");
        return { boite: !!b, apres: !!(b && n && (n.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)), conv: b && b.dataset.chatconv, d: b && b.dataset.chatd, n: document.querySelectorAll("#chatListe").length }; });
      verifier(place.boite, "prof : pas de boîte de discussion dans la page de correction");
      verifier(place.apres, "prof : la boîte n'est pas sous le cadre de la note");
      verifier(place.conv === E1 && place.d === "1", "prof : la boîte n'est pas celle de l'élève choisi et du devoir 1 (" + place.conv + ", " + place.d + ")");
      verifier(place.n === 1, "prof : " + place.n + " listes de messages dans la page (attendu 1)");
      let T = await textes(page);
      verifier(T.some(t => /question 2/.test(t)), "prof : le message marqué du devoir n'est pas affiché");
      verifier(!T.some(t => /absent demain/.test(t)), "prof : un message privé sans devoir est affiché dans la boîte du devoir");
      verifier(!(await page.$("#chatListe .chatdevtag")), "prof : l'étiquette du devoir s'affiche dans la boîte du devoir lui-même");
      await capture(page, "prof-correction");
      await page.fill("#chatTxt", "Réponse du prof sur le devoir (test)"); await page.click('[data-act="chatenv"]'); await page.waitForTimeout(700);
      const env = await page.evaluate(() => window.__PP_BOUCHON.DB.chat_messages.find(m => /Réponse du prof sur le devoir/.test(m.texte)));
      verifier(env && env.devoir_id === 1 && env.eleve === E1 && env.classe_id === "tle", "prof : le message envoyé n'est pas marqué du devoir 1 dans la conversation de l'élève (" + JSON.stringify(env && { d: env.devoir_id, e: env.eleve }) + ")");
      T = await textes(page); verifier(T.some(t => /Réponse du prof sur le devoir/.test(t)), "prof : le message envoyé n'apparaît pas dans la boîte");
      verifier(await page.$eval("#chatTxt", t => t.value === ""), "prof : la zone pour écrire n'est pas vidée après l'envoi");
      /* reçus en direct : sur ce devoir (affiché), sur un autre devoir (pas affiché) */
      await page.evaluate(u => { const b = window.__PP_BOUCHON, m = b.DB.chat_messages.find(x => x.id === 4);
        b.direct("INSERT", "chat_messages", { ...m, id: 60, devoir_id: 1, texte: "Question de l'élève sur ce devoir (direct)", cree_le: new Date().toISOString() });
        b.direct("INSERT", "chat_messages", { ...m, id: 61, devoir_id: 2, texte: "Question sur un autre devoir (direct)", cree_le: new Date().toISOString() }); }, E1);
      await page.waitForTimeout(500);
      T = await textes(page);
      verifier(T.some(t => /sur ce devoir \(direct\)/.test(t)), "prof : le message reçu en direct sur ce devoir n'apparaît pas");
      verifier(!T.some(t => /autre devoir \(direct\)/.test(t)), "prof : un message sur un autre devoir apparaît dans la boîte");
      /* Ctrl + Entrée dans la zone de discussion : pas d'envoi de message (raccourci « rendre et passer au suivant ») */
      const avant = await page.evaluate(() => window.__PP_BOUCHON.DB.chat_messages.length);
      await page.fill("#chatTxt", "ne doit pas partir"); await page.press("#chatTxt", "Control+Enter"); await page.waitForTimeout(600);
      verifier(!(await page.evaluate(() => window.__PP_BOUCHON.DB.chat_messages.some(m => m.texte === "ne doit pas partir"))), "prof : Ctrl + Entrée envoie le message de la discussion");
      void avant;
      /* élève suivant : autre conversation */
      await aller(page, "#/devoir/1");
      await page.click('[data-act="sel"][data-n="lv.binome.test@lycee-verdun.edu.lb"]').catch(e => erreurs.push("prof : deuxième élève introuvable " + e.message)); await page.waitForTimeout(800);
      const autre = await page.evaluate(() => { const b = document.querySelector(".chatdev"); return b ? { conv: (b.querySelector(".chatboite") || {}).dataset ? b.querySelector(".chatboite") && b.querySelector(".chatboite").dataset.chatconv : null, txt: b.textContent } : null; });
      verifier(autre && autre.conv !== E1, "prof : en changeant d'élève, la boîte reste sur l'ancienne conversation");
      verifier(autre && !/question 2/.test(autre.txt), "prof : les messages d'un élève s'affichent chez un autre");
      /* élève jamais connecté (pas de compte) : explication, pas de zone pour écrire */
      const sans = "lv.sans.compte@lycee-verdun.edu.lb";
      { verifier(await page.$(`[data-act="sel"][data-n="${sans}"]`), "prof : l'élève sans compte n'est pas dans la liste"); await page.click(`[data-act="sel"][data-n="${sans}"]`); await page.waitForTimeout(700);
        const t = await page.evaluate(() => { const b = document.querySelector(".chatdev"); return b ? { txt: b.textContent, saisie: !!b.querySelector("#chatTxt") } : null; });
        verifier(t && /jamais connecté/.test(t.txt) && !t.saisie, "prof : élève sans compte, la boîte devrait expliquer et ne pas proposer d'écrire"); }
      /* onglet Discussion : étiquette du devoir, qui ouvre la copie de l'élève */
      await aller(page, "#/chat/tle/" + E1);
      const tag = await page.$('#chatListe a.chatdevtag[data-d="1"]');
      verifier(tag, "prof : dans l'onglet Discussion, le message n'a pas l'étiquette du devoir");
      verifier(await page.$eval("#chatListe", b => /Exercices sur les ondes/.test(b.textContent)), "prof : l'étiquette ne porte pas le titre du devoir");
      await capture(page, "prof-discussion");
      if (tag) { await tag.click(); await page.waitForTimeout(900);
        const r = await page.evaluate(() => ({ h: location.hash, sel: (document.querySelector('[data-act="sel"][aria-current="true"]') || {}).dataset?.n, b: !!document.querySelector('.chatboite.chatdevoir[data-chatd="1"]') }));
        verifier(r.h === "#/devoir/1" && r.sel === "lv.eleve.test@lycee-verdun.edu.lb" && r.b, "prof : l'étiquette n'ouvre pas la copie de l'élève avec la discussion (" + JSON.stringify(r) + ")"); }
      /* visionneuse */
      await page.evaluate(() => { const b = document.querySelector('[data-act="voir"]'); if (b) b.click(); }); await page.waitForTimeout(900);
      const v = await page.evaluate(() => ({ vue: !!document.querySelector(".viewer"), b: !!document.querySelector(".vside .chatboite.chatdevoir"), n: document.querySelectorAll("#chatListe").length }));
      if (v.vue) { verifier(v.b && v.n === 1, "prof : pas de boîte de discussion (unique) dans la visionneuse"); await capture(page, "prof-visionneuse"); }
      else verifier(false, "prof : la visionneuse ne s'ouvre pas pour le test");
      await ctx.close();
    }
    /* ---------- élève : son devoir ---------- */
    {
      const { ctx, page } = await ouvrir(nav, base, "eleve");
      await aller(page, "#/devoir/1");
      const b = await page.evaluate(() => { const x = document.querySelector(".chatboite.chatdevoir"); return x ? { conv: x.dataset.chatconv, d: x.dataset.chatd } : null; });
      verifier(b && b.conv === E1 && b.d === "1", "élève : pas de boîte de discussion dans son devoir");
      let T = await textes(page);
      verifier(T.some(t => /question 2/.test(t)), "élève : le message du prof sur ce devoir n'est pas affiché");
      verifier(!T.some(t => /absent demain/.test(t)), "élève : un message privé sans devoir est affiché dans le devoir");
      verifier(!(await page.$("#cpIn")), "élève : l'ancienne zone « Commentaires privés » est encore proposée");
      await capture(page, "eleve-devoir");
      await page.fill("#chatTxt", "Question de l'élève sur le devoir (test)"); await page.click('[data-act="chatenv"]'); await page.waitForTimeout(700);
      const env = await page.evaluate(() => window.__PP_BOUCHON.DB.chat_messages.find(m => /Question de l'élève sur le devoir/.test(m.texte)));
      verifier(env && env.devoir_id === 1 && env.eleve === E1, "élève : le message envoyé n'est pas marqué du devoir 1 dans sa conversation privée");
      /* chat de la classe : aucun envoi marqué d'un devoir */
      await aller(page, "#/chat/tle");
      await page.fill("#chatTxt", "Message à la classe (test)"); await page.click('[data-act="chatenv"]'); await page.waitForTimeout(700);
      const cl = await page.evaluate(() => window.__PP_BOUCHON.DB.chat_messages.find(m => /Message à la classe \(test\)/.test(m.texte)));
      verifier(cl && cl.eleve == null && cl.devoir_id == null, "élève : un message au chat de la classe est marqué d'un devoir");
      await aller(page, "#/chat/tle/prive");
      verifier(await page.$('#chatListe .chatdevtag'), "élève : dans l'onglet Discussion, pas d'étiquette du devoir");
      await ctx.close();
    }
    /* ---------- téléphones ---------- */
    for (const [nom, o] of [["iPhone 13", { appareil: "iPhone 13" }], ["Android 320 px", { vue: { width: 320, height: 640 } }]]) {
      for (const role of ["eleve", "prof"]) {
        const { ctx, page } = await ouvrir(nav, base, role, o);
        await aller(page, "#/devoir/1");
        if (role === "prof") { await page.click('[data-act="sel"][data-n="lv.eleve.test@lycee-verdun.edu.lb"]'); await page.waitForTimeout(900); }
        await page.evaluate(() => { const b = document.querySelector(".chatdev"); if (b) b.scrollIntoView({ block: "center" }); }); await page.waitForTimeout(400);
        const m = await page.evaluate(() => { const b = document.querySelector(".chatboite.chatdevoir"), t = document.getElementById("chatTxt"), env = document.querySelector('.chatdevoir [data-act="chatenv"]');
          const rb = b && b.getBoundingClientRect(), rt = t && t.getBoundingClientRect(), re = env && env.getBoundingClientRect();
          return { b: !!b, large: document.documentElement.scrollWidth - innerWidth, h: rb && Math.round(rb.height), tw: rt && Math.round(rt.width), envDans: !!(re && rb && re.right <= rb.right + 1 && re.left >= rb.left - 1), dep: rb && rb.right - innerWidth }; });
        verifier(m.b, nom + " " + role + " : pas de boîte de discussion");
        verifier(m.large <= 0, nom + " " + role + " : la page dépasse l'écran de " + m.large + " px");
        verifier(m.h >= 250, nom + " " + role + " : boîte trop basse (" + m.h + " px)");
        verifier(m.tw >= 80, nom + " " + role + " : zone pour écrire trop étroite (" + m.tw + " px)");
        verifier(m.envDans && m.dep <= 0, nom + " " + role + " : bouton Envoyer hors de la boîte");
        await capture(page, nom.replace(/\W+/g, "-") + "-" + role);
        await ctx.close();
      }
    }
  } catch (e) { erreurs.push("arrêt du test : " + (e && e.stack || e)); }
  await nav.close(); serveur.close();
  console.log(erreurs.length ? "ÉCHEC" : "OK", "· " + ok + " vérifications réussies" + (erreurs.length ? ", " + erreurs.length + " échec(s) :" : ""));
  erreurs.forEach(x => console.log("  - " + x));
  process.exit(erreurs.length ? 1 : 0);
})();
