/* =====================================================================
   PhysiquePro · test des fonctions « téléphone » (module 31, 11/11/2026)
   ---------------------------------------------------------------------
   En ÉLÈVE, sur un iPhone et un Android simulés (Playwright + faux Supabase,
   données fictives), vérifie une par une les 29 améliorations pour téléphone.
   Lancer depuis la racine du dépôt :  node sources/tests/test-telephone.js
   Options : --voir (navigateur visible), --captures (sources/tests/captures/telephone/)
   ===================================================================== */
"use strict";
const path = require("path"), fs = require("fs");
const { demarrer } = require("./serveur");
const { chromium, devices } = require("playwright");

const VOIR = process.argv.includes("--voir"), CAPTURES = process.argv.includes("--captures");
const DOSSIER = path.join(__dirname, "captures", "telephone");
const UID = "00000000-0000-4000-8000-000000000002";
const res = [];
/* le site met des espaces insécables (avant « : ? ! ») et des gluons invisibles autour des traits d'union : on les ramène à du texte simple */
const N = t => String(t == null ? "" : t).replace(/\u2060/g, "").replace(/\u00a0/g, " ");
const verif = (n, ok, detail = "") => { res.push({ n, ok: !!ok, detail }); console.log((ok ? "OK    " : "ÉCHEC ") + n + (detail ? "  (" + detail + ")" : "")); };

let base, nav;
async function contexte(appareil, o = {}) {
  const dev = devices[appareil];
  const ctx = await nav.newContext({ ...(dev || {}), ...(o.vue ? { viewport: o.vue } : {}), locale: "fr-FR", serviceWorkers: o.sw ? "allow" : "block", acceptDownloads: true });
  await ctx.addInitScript(([uid, flags, extra]) => {
    window.__PP_ROLE = extra.role || "eleve";
    if (extra.long) window.__PP_LONG = 1;                                           /* textes très longs, très long lien, très long nom de fichier */
    try { if (!sessionStorage.getItem("pp_test_init")) { sessionStorage.setItem("pp_test_init", "1"); for (const [k, v] of Object.entries(flags)) localStorage.setItem("pp_tel_" + uid + "_" + k, v); } } catch (_) {}
    window.__BADGE = null; navigator.setAppBadge = n => { window.__BADGE = n; return Promise.resolve(); }; navigator.clearAppBadge = () => { window.__BADGE = 0; return Promise.resolve(); };
    if (extra.standalone) Object.defineProperty(navigator, "standalone", { get: () => true });
  }, [UID, o.flags || { visite: "1", installvu: "1" }, { standalone: !!o.standalone, role: o.role, long: !!o.long }]);
  await ctx.route("**/*", r => {
    const u = new URL(r.request().url());
    if (u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:") return r.continue();
    if (u.hostname === "s.wordpress.com") return r.fulfill({ status: 200, contentType: "image/png", body: fs.readFileSync(path.join(__dirname, "..", "..", "icon-192.png")) });   /* aperçu d'un site joint */
    return r.fulfill({ status: 200, contentType: /fonts\.googleapis/.test(u.hostname) ? "text/css" : "text/html", body: "" });
  });
  const page = await ctx.newPage(); page.erreurs = [];
  page.on("pageerror", e => page.erreurs.push(String(e.message || e)));
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) page.erreurs.push(m.text()); });
  page.on("dialog", d => d.dismiss().catch(() => {}));
  return { ctx, page };
}
const aller = async (page, h, ms = 700) => { await page.evaluate(x => { location.hash = x; }, h); await page.waitForTimeout(ms); };
const ouvrir = async (page, h = "#/accueil") => { await page.goto(base + "/" + h, { waitUntil: "load" }); await page.waitForSelector("#app > :not(.loading)", { timeout: 15000 }); await page.waitForTimeout(600); };
const capture = async (page, nom) => { if (!CAPTURES) return; fs.mkdirSync(DOSSIER, { recursive: true }); await page.screenshot({ path: path.join(DOSSIER, nom + ".png") }); };
const appels = page => page.evaluate(() => window.__PP_APPELS.slice());
/* une grande photo (JPEG ~ 5 Mo) créée dans la page, pour tester l'allègement */
const grossePhoto = page => page.evaluate(async () => {
  const c = document.createElement("canvas"); c.width = 3000; c.height = 2200; const g = c.getContext("2d");
  const im = g.createImageData(3000, 2200); for (let i = 0; i < im.data.length; i++) im.data[i] = (Math.random() * 255) | 0; g.putImageData(im, 0, 0);
  const b = await new Promise(r => c.toBlob(r, "image/jpeg", 1)); const t = new DataTransfer(); t.items.add(new File([b], "photo-cahier.jpg", { type: "image/jpeg" })); return b.size;
});
async function choisirFichier(page, sel, nom, mime, octets) {
  await page.evaluate(([sel, nom, mime, octets]) => {
    const i = document.querySelector(sel); const t = new DataTransfer();
    let f;
    if (mime === "image/jpeg" && octets > 1e6) {
      const c = document.createElement("canvas"); c.width = 3000; c.height = 2200; const g = c.getContext("2d");
      const im = g.createImageData(3000, 2200); for (let k = 0; k < im.data.length; k++) im.data[k] = (k % 4 === 3) ? 255 : (Math.random() * 255) | 0; g.putImageData(im, 0, 0);
      return new Promise(ok => c.toBlob(b => { f = new File([b], nom, { type: mime }); t.items.add(f); i.files = t.files; i.dispatchEvent(new Event("change", { bubbles: true })); ok(); }, "image/jpeg", 1));
    }
    f = new File([new Uint8Array(octets || 2000)], nom, { type: mime || "application/pdf" }); t.items.add(f); i.files = t.files; i.dispatchEvent(new Event("change", { bubbles: true }));
  }, [sel, nom, mime, octets]);
  await page.waitForTimeout(500);
}

async function testsIPhone() {
  console.log("\n— iPhone 13 (Safari simulé), élève —");
  const { ctx, page } = await contexte("iPhone 13");
  await ouvrir(page);

  /* B12 */
  const pr = await page.evaluate(() => { const s = document.querySelector(".tel-prochain"); return s && { titre: s.querySelector(".tptitre")?.textContent, go: s.querySelector(".tpgo")?.getAttribute("href"), cl: s.className, qui: !!s.querySelector('[data-act="pasmoi"]') }; });
  verif("B12 Accueil : carte « Ton prochain travail » (le plus urgent en premier)", pr && N(pr.titre) === "Entraînement : célérité" && pr.go === "#/quiz/2" && /rouge/.test(pr.cl), pr && pr.titre + " · " + pr.cl);
  await capture(page, "B12-accueil");
  /* C19 */
  await page.waitForTimeout(1000);
  const badge = await page.evaluate(() => window.__BADGE);
  verif("C19 Pastille de l'icône = nombre de travaux à faire (2 devoirs + 2 questionnaires)", badge === 4, "pastille " + badge);
  /* A2 */
  await aller(page, "#/devoir/3");
  const fs16 = await page.evaluate(() => parseFloat(getComputedStyle(document.getElementById("repQ")).fontSize));
  verif("A2 Pas de zoom iPhone : texte des cases ≥ 16 px", fs16 >= 16, fs16 + " px");
  /* A5 */
  const qui = await page.evaluate(() => document.querySelector(".quirend")?.textContent || "");
  verif("A5 « Tu rends en tant que … » au-dessus du bouton Rendre", /Élève Test/.test(qui) && /Ce n'est pas moi/.test(qui));
  await page.click('.quirend [data-act="pasmoi"]'); await page.waitForTimeout(300);
  const pm = await page.evaluate(() => document.querySelector(".modal")?.innerText || "");
  verif("A5 « Ce n'est pas moi » : fenêtre avec « Changer de compte »", /Changer de compte/.test(pm) && /Élève Test/.test(pm));
  await capture(page, "A5-pas-moi");
  await page.click('.modal [data-act="mclose"]'); await page.waitForTimeout(300);
  /* A1 réponse texte (devoir « question ») gardée après rechargement */
  await page.fill("#repQ", "Un routeur relie des réseaux."); await page.waitForTimeout(600);
  await page.reload({ waitUntil: "load" }); await page.waitForSelector("#repQ"); await page.waitForTimeout(900);
  const rq = await page.inputValue("#repQ");
  verif("A1 Réponse écrite gardée si la page se recharge", rq === "Un routeur relie des réseaux.", JSON.stringify(rq));
  /* A4 */
  await page.click('[data-act="submit"]'); await page.waitForTimeout(900);
  const rendu = await page.evaluate(() => { const x = document.getElementById("ppRendu"); return x && getComputedStyle(x).position === "fixed" ? x.innerText : ""; });
  verif("A4 Écran vert « Réponse envoyée ! » après l'envoi", /Réponse envoyée/.test(rendu) && /Envoyé le/.test(rendu), rendu.replace(/\n+/g, " · ").slice(0, 90));
  await capture(page, "A4-rendu");
  await page.click("#ppRendu [data-rendu-ok]"); await page.waitForTimeout(200);

  /* A1 fichier choisi gardé + A3 allègement / progression / nouvel essai */
  await aller(page, "#/devoir/1", 900);
  await choisirFichier(page, "#fileIn", "photo-cahier.jpg", "image/jpeg", 5e6); await page.waitForTimeout(500);
  const taille0 = await page.evaluate(() => document.querySelector(".att.rcards.mini")?.innerText || "");
  await page.reload({ waitUntil: "load" }); await page.waitForTimeout(1500);
  const apres = await page.evaluate(() => document.querySelector(".att.rcards.mini")?.innerText || "");
  verif("A1 Fichier choisi (pas encore rendu) retrouvé après rechargement", /photo-cahier\.jpg/.test(apres), (taille0.match(/[\d,]+ Mo/) || [""])[0]);
  /* C20 cases à cocher */
  const nbc = await page.$$eval(".dvbody .richtext .etapecase", l => l.length);
  verif("C20 Les étapes de la consigne ont des cases à cocher", nbc === 3, nbc + " cases");
  await page.click('.etapecase[data-etape="1"]'); await page.waitForTimeout(200);
  await capture(page, "C20-A1-devoir");
  /* B14 zoom */
  await page.click('.rcard a.rtxt[data-path="tle/schema.png"]'); await page.waitForTimeout(600);
  const zm = await page.$("#ppZoom img");
  verif("B14 Toucher une image jointe l'ouvre en grand dans le site (zoom au doigt)", !!zm);
  await capture(page, "B14-zoom");
  await page.click("#ppZoom .zx"); await page.waitForTimeout(200);
  /* A3 */
  await page.evaluate(() => { window.__PP_PANNE = 1; window.__VU_ENVOI = false; window.__VU_ESSAI = false;
    new MutationObserver(() => { const o = document.getElementById("ppEnvoi"); if (o) { window.__VU_ENVOI = true; if (/nouvel essai/.test(o.innerText)) window.__VU_ESSAI = true; } }).observe(document.body, { childList: true, subtree: true }); });
  await page.click('[data-act="submit"]'); await page.waitForTimeout(5000);
  const A = await appels(page), up = A.filter(x => x.op === "upload"), panne = A.filter(x => x.op === "upload-panne").length;
  const vu = await page.evaluate(() => ({ e: window.__VU_ENVOI, s: window.__VU_ESSAI }));
  verif("A3 Photo allégée avant l'envoi (moins de 1,2 Mo)", up.length && up[up.length - 1].taille < 1.2e6 && up[up.length - 1].type === "image/jpeg", up.length ? Math.round(up[up.length - 1].taille / 1e3) + " Ko envoyés" : "aucun envoi");
  verif("A3 Barre de progression pendant l'envoi", vu.e);
  verif("A3 Réseau coupé : nouvel essai automatique, puis envoi réussi", panne === 1 && vu.s && up.length >= 1);
  const rendu2 = await page.evaluate(() => document.getElementById("ppRendu")?.innerText || "");
  verif("A4 Écran vert « C'est rendu ! » après un devoir", /C'est rendu/.test(rendu2));
  await page.evaluate(() => document.getElementById("ppRendu")?.remove());
  /* C20 bis : la case reste cochée */
  await aller(page, "#/accueil"); await aller(page, "#/devoir/1", 900);
  const coche = await page.evaluate(() => document.querySelector('.etapecase[data-etape="1"]')?.checked);
  verif("C20 Une étape cochée reste cochée quand on revient", coche === true);
  /* A3 bis : hors connexion */
  await aller(page, "#/devoir/3", 900);
  await page.evaluate(() => document.querySelector('[data-act="unsubmit"]')?.click()); await page.waitForTimeout(700);
  await ctx.setOffline(true);
  if (await page.$("#repQ")) { await page.fill("#repQ", "Réponse hors connexion"); await page.click('[data-act="submit"]'); await page.waitForTimeout(500); }
  const hl = await page.evaluate(() => (document.getElementById("depErr")?.textContent || "") + " | " + (document.getElementById("ppHorsLigne")?.innerText || ""));
  verif("A3 Sans réseau : message clair, le travail reste gardé", /Pas de connexion Internet/.test(hl), hl.slice(0, 80));
  verif("D24 Bandeau « Hors connexion » quand le réseau coupe", /Hors connexion/.test(hl));
  await ctx.setOffline(false); await page.waitForTimeout(300);

  /* B16 agenda (.ics sur iPhone) + D26 WhatsApp */
  await aller(page, "#/devoir/1", 900);
  const wa = await page.getAttribute(".teloutils a.wa", "href");
  verif("D26 « Prévenir un camarade » ouvre WhatsApp avec le lien du devoir", /^https:\/\/wa\.me\/\?text=/.test(wa || "") && decodeURIComponent(wa).includes("#/devoir/1"));
  const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 5000 }).catch(() => null), page.click('[data-act="agendatel"]')]);
  let ics = ""; if (dl) { const p = await dl.path(); ics = fs.readFileSync(p, "utf8"); }
  verif("B16 « Ajouter à mon agenda » : fichier .ics avec rappels la veille et 2 h avant", /BEGIN:VEVENT/.test(ics) && /TRIGGER:-P1D/.test(ics) && /TRIGGER:-PT2H/.test(ics) && /Exercices sur les ondes/.test(ics), dl ? dl.suggestedFilename() : "pas de téléchargement");
  await capture(page, "B16-D26-outils");
  /* C21 photo envoyée au professeur : depuis le 11/12/2026 (script 60), dans la discussion privée du devoir (bouton appareil photo) */
  verif("C21 bouton « Prendre ou joindre une photo » visible dans la discussion du devoir", await page.isVisible('.chatdevoir [data-act="chatphoto"]'));
  await choisirFichier(page, "#chatPhoto", "exercice.jpg", "image/jpeg", 3000); await page.waitForTimeout(1200);
  const cp = await page.evaluate(() => ({ img: !!document.querySelector(".chatdevoir .chatimg img"), ins: window.__PP_BOUCHON.DB.chat_messages.slice(-1)[0] }));
  verif("C21 Question au professeur avec une photo", cp.img && cp.ins && cp.ins.devoir_id === 1 && /^image\//.test(cp.ins.fichier_type || "") && /-exercice\.jpg$/.test(cp.ins.fichier_chemin || ""), cp.ins ? cp.ins.fichier_chemin : "");
  /* C22 reprise de lecture */
  await page.evaluate(() => { document.body.style.paddingBottom = "1500px"; window.scrollTo(0, 700); }); await page.waitForTimeout(700);
  await aller(page, "#/accueil"); await aller(page, "#/devoir/1", 1200);
  const y = await page.evaluate(() => window.scrollY);
  verif("C22 Une page longue se rouvre là où on s'était arrêté", y > 400, "scrollY = " + Math.round(y));
  await page.evaluate(() => { document.body.style.paddingBottom = ""; });

  /* C17 + C18 + A6 + A7 + A1 (questionnaire) */
  await aller(page, "#/quiz/2", 900);
  const q1 = await page.evaluate(() => ({ vis: [...document.querySelectorAll("section.uneq > .q")].filter(x => getComputedStyle(x).display !== "none").length, txt: document.querySelector(".qnavtop")?.innerText || "", conc: document.documentElement.classList.contains("concentre"), top: getComputedStyle(document.querySelector(".topbar")).display }));
  verif("C17 Questionnaire : une seule question par écran, « Question 1 sur 3 »", q1.vis === 1 && /Question 1 sur 3/.test(q1.txt), q1.vis + " visible(s)");
  verif("C18 Mode concentration : barres du haut et du bas cachées", q1.conc && q1.top === "none");
  await capture(page, "C17-question-1");
  /* A7 */
  await page.click("input.qans"); await page.keyboard.type("1,5");
  await page.click('.kp[data-v="×10^"]'); await page.keyboard.type("3");
  const v = await page.inputValue("input.qans");
  verif("A7 Clavier de physique : ×10^ s'insère dans la réponse", v === "1,5×10^3", JSON.stringify(v));
  await capture(page, "A7-clavier");
  await page.click('[data-qnav="1"]'); await page.waitForTimeout(300);
  const q2 = await page.evaluate(() => document.querySelector(".qnavtop")?.innerText || "");
  verif("C17 « Suivante » passe à la question 2", /Question 2 sur 3/.test(q2));
  const h = await page.evaluate(() => { const o = [...document.querySelectorAll("section.uneq > .q:not([hidden]) .opt")][0]; return o ? o.getBoundingClientRect().height : 0; });
  verif("A6 Gros boutons de réponse (au moins 48 px de haut)", h >= 48, Math.round(h) + " px");
  await page.click("section.uneq > .q:not([hidden]) .opt"); await page.waitForTimeout(400);
  await page.reload({ waitUntil: "load" }); await page.waitForTimeout(1500);
  const garde = await page.evaluate(() => ({ txt: document.querySelector(".qnavtop")?.innerText || "", ck: !!document.querySelector("section.uneq > .q:not([hidden]) input:checked"), v: document.querySelector("input.qans")?.value }));
  verif("A1 Questionnaire : réponses et question en cours retrouvées après rechargement", /Question 2 sur 3/.test(garde.txt) && garde.ck && garde.v === "1,5×10^3", garde.v);
  await page.click("#ppConc"); await page.waitForTimeout(300);
  const sortie = await page.evaluate(() => getComputedStyle(document.querySelector(".topbar")).display);
  verif("C18 « Quitter le plein écran » remet les barres", sortie !== "none");
  await page.click('[data-qnav="=2"]'); await page.waitForTimeout(300);
  await page.click("section.uneq > .q:not([hidden]) .opt"); await page.waitForTimeout(200);
  await page.click('[data-act="valider"]'); await page.waitForTimeout(900);
  const fin = await page.evaluate(() => ({ grade: !!document.querySelector(".grade"), uneq: !!document.querySelector("section.uneq"), ls: Object.keys(localStorage).filter(k => /_q2$/.test(k)).length }));
  verif("C17 Après l'envoi : correction complète affichée, brouillon effacé", fin.grade && !fin.uneq && fin.ls === 0);

  /* B10 */
  await aller(page, "#/telephone", 2000);
  const t = await page.evaluate(() => document.querySelector("main")?.innerText || "");
  verif("B10 « Mon téléphone est-il prêt ? » : système, navigateur, installation, notifications", /iOS 15/.test(t) || /iOS \d+/.test(t), (t.match(/iOS [\d.]+/) || [""])[0]);
  verif("B10 Conseils clairs pour ce qui manque (installer, mettre à jour)", /Pas encore/.test(t) && /Installe PhysiquePro/.test(t));
  await capture(page, "B10-telephone");
  /* B9 */
  await page.evaluate(uid => { localStorage.removeItem("pp_tel_" + uid + "_installvu"); }, UID);
  await aller(page, "#/accueil", 1200);
  const inst = await page.evaluate(() => document.querySelector(".modal")?.innerText || "");
  verif("B9 1re connexion : installation guidée pas à pas (iPhone)", /Sur l'écran d'accueil/.test(inst) && /Partager/.test(inst));
  await capture(page, "B9-installation-iphone");
  await page.click('.modal [data-act="mclose"]').catch(() => {});
  /* D25 économie de données */
  await page.evaluate(() => localStorage.setItem("pp_eco", "1"));
  await aller(page, "#/admin/profil", 800);
  const eco = await page.evaluate(() => !!document.querySelector('input[data-eco="1"]:checked'));
  await aller(page, "#/devoir/1", 1500);
  const vign = await page.$$eval("img.rimg, .rthumb.yt img", l => l.length);
  verif("D25 Économie de données (réglage du Profil) : pas d'aperçus d'images à télécharger", eco && vign === 0, vign + " aperçu(s)");
  await page.evaluate(() => localStorage.removeItem("pp_eco")); await aller(page, "#/accueil"); await aller(page, "#/devoir/1", 1500);
  const vign2 = await page.evaluate(() => (document.querySelector("main")?.innerHTML.match(/mshots|i\.ytimg/g) || []).length + document.querySelectorAll("img.rimg").length);
  verif("D25 Sans économie de données : les aperçus reviennent", vign2 > 0, vign2 + " aperçu(s)");
  await page.evaluate(() => localStorage.removeItem("pp_eco"));
  /* C23 + D27 : simulation dans le site, en plein écran, capture jointe */
  await aller(page, "#/simulations", 900);
  await page.click('[data-act="simu"][data-u="simulations/ch12/lancer.html"]').catch(() => {});
  await page.waitForTimeout(1500);
  const sim = await page.evaluate(() => ({ o: !!document.getElementById("ppSimu"), rot: document.querySelector("#ppSimu .simtelrot") && getComputedStyle(document.querySelector("#ppSimu .simtelrot")).display !== "none" }));
  verif("C23 Simulation ouverte en plein écran dans le site (plus de nouvel onglet)", sim.o);
  verif("C23 Message « Tourne ton téléphone » en portrait", sim.rot);
  await capture(page, "C23-simulation");
  await page.click('[data-simtel="joindre"]'); await page.waitForTimeout(800);
  const jt = await page.evaluate(() => document.querySelector(".modal")?.innerText || "");
  verif("D27 « Joindre à mon devoir » : image de la simulation + choix du devoir", /simulation-/.test(jt) && /Exercices sur les ondes/.test(jt));
  await capture(page, "D27-joindre");
  await page.click('.modal [data-act="joindrevers"][data-id="1"]').catch(() => {}); await page.waitForTimeout(2000);
  const ajout = await page.evaluate(() => (location.hash) + " " + (document.querySelector(".att.rcards.mini")?.innerText || ""));
  verif("D27 L'image arrive dans le travail du devoir, prête à rendre", /#\/devoir\/1/.test(ajout) && /simulation-/.test(ajout), ajout.slice(0, 70));
  /* D29 */
  await aller(page, "#/mesnotes", 900);
  verif("D29 Raccourci « Mes notes » : la page existe", /Mes notes/.test(await page.evaluate(() => document.querySelector("main")?.innerText || "")));
  verif("Aucune erreur JavaScript (iPhone)", !page.erreurs.length, page.erreurs.slice(0, 3).join(" | "));
  await ctx.close();
}

async function testsVisite() {
  console.log("\n— 1re connexion (visite guidée) —");
  const { ctx, page } = await contexte("iPhone SE", { flags: {} });
  await ouvrir(page); await page.waitForTimeout(1200);
  let n = 0, titres = [];
  while (await page.$("#ppVisite") && n < 8) { titres.push(await page.evaluate(() => document.querySelector("#ppVisite .vbulle b")?.textContent)); if (n === 0) await capture(page, "B13-visite"); await page.click('#ppVisite [data-vis="suivant"]'); await page.waitForTimeout(250); n++; }
  const ls = await page.evaluate(uid => localStorage.getItem("pp_tel_" + uid + "_visite"), UID);
  verif("B13 Visite guidée à la 1re connexion (" + n + " bulles)", n >= 4 && ls === "1", titres.join(" › "));
  await page.waitForTimeout(800);
  await aller(page, "#/agenda"); await aller(page, "#/accueil", 1000);
  const inst = await page.evaluate(() => document.querySelector(".modal")?.innerText || "");
  verif("B9 Après la visite : la carte d'installation s'affiche une seule fois", /Installe PhysiquePro/.test(inst));
  verif("Aucune erreur JavaScript (visite)", !page.erreurs.length, page.erreurs.slice(0, 3).join(" | "));
  await ctx.close();
}

async function testsAndroid() {
  console.log("\n— Android (Pixel 7, Chrome), élève —");
  const { ctx, page } = await contexte("Pixel 7");
  await ouvrir(page, "#/devoir/1");
  const [pop] = await Promise.all([ctx.waitForEvent("page", { timeout: 4000 }).catch(() => null), page.click('[data-act="agendatel"]')]);
  verif("B16 Android : « Ajouter à mon agenda » ouvre Google Agenda", pop && /calendar\.google\.com\/calendar\/render\?action=TEMPLATE/.test(pop.url()), pop ? pop.url().slice(0, 70) : "");
  if (pop) await pop.close();
  await aller(page, "#/telephone", 1800);
  const t = await page.evaluate(() => document.querySelector("main")?.innerText || "");
  verif("B10 Android : version et navigateur reconnus", /Android 14/.test(t) && /Chrome/.test(t));
  await page.evaluate(uid => localStorage.removeItem("pp_tel_" + uid + "_installvu"), UID);
  await aller(page, "#/accueil", 1200);
  const inst = await page.evaluate(() => document.querySelector(".modal")?.innerText || "");
  verif("B9 Android : étapes avec le menu ⋮ de Chrome", /Installer l'application/.test(inst));
  await capture(page, "B9-installation-android");
  await page.click('.modal [data-act="mclose"]').catch(() => {});
  /* labo animé : boutons plein écran et joindre */
  await aller(page, "#/simulations", 900);
  await page.click('[data-act="labouvrir"]'); await page.waitForTimeout(900);
  const lab = await page.evaluate(() => ({ p: !!document.querySelector('#labPanel [data-labtel="plein"]'), j: !!document.querySelector('#labPanel [data-labtel="joindre"]') }));
  verif("C23 Labo animé : boutons « Plein écran » et « Joindre à mon devoir »", lab.p && lab.j);
  await page.click('#labPanel [data-labtel="joindre"]'); await page.waitForTimeout(800);
  verif("D27 Labo animé : capture prête à joindre", /simulation-/.test(await page.evaluate(() => document.querySelector(".modal")?.innerText || "")));
  verif("Aucune erreur JavaScript (Android)", !page.erreurs.length, page.erreurs.slice(0, 3).join(" | "));
  await ctx.close();
}

async function testsAppli() {
  console.log("\n— Application installée (service worker actif) —");
  const { ctx, page } = await contexte("Pixel 7", { sw: true, standalone: true });
  await ouvrir(page);
  await page.evaluate(async () => { const r = await navigator.serviceWorker.register("sw.js"); await navigator.serviceWorker.ready; });
  await page.reload({ waitUntil: "load" }); await page.waitForTimeout(1500);
  verif("Service worker actif", await page.evaluate(() => !!navigator.serviceWorker.controller));
  /* B15 tirer pour actualiser */
  const avant = (await appels(page)).length;
  await page.evaluate(async () => {
    const t = document.querySelector("main") || document.body, ev = (type, y) => { const tc = new Touch({ identifier: 1, target: t, clientX: 150, clientY: y }); t.dispatchEvent(new TouchEvent(type, { touches: type === "touchend" ? [] : [tc], changedTouches: [tc], bubbles: true, cancelable: true })); };
    window.scrollTo(0, 0); ev("touchstart", 120); for (let y = 130; y <= 260; y += 20) { ev("touchmove", y); await new Promise(r => setTimeout(r, 16)); } window.__TIRER = document.getElementById("ppTirer")?.innerText; ev("touchend", 260);
  });
  await page.waitForTimeout(1500);
  const apres = (await appels(page)).length, tir = await page.evaluate(() => window.__TIRER);
  verif("B15 Appli installée : tirer vers le bas actualise la page", /Lâche pour actualiser/.test(tir || "") && apres > avant + 3, "requêtes : " + (apres - avant));
  /* D28 partage depuis la galerie (le service worker reçoit le fichier) */
  await page.evaluate(async () => { const fd = new FormData(); fd.append("title", "photo"); fd.append("fichiers", new File([new Uint8Array(5000)], "IMG_2041.jpg", { type: "image/jpeg" })); const r = await fetch("partage", { method: "POST", body: fd, redirect: "manual" }); window.__PART = r.type + " " + r.status; });
  await ouvrir(page, "#/partage"); await page.waitForTimeout(1200);
  const pa = await page.evaluate(() => document.querySelector("main")?.innerText || "");
  verif("D28 « Partager vers PhysiquePro » : le fichier partagé arrive dans le site", /IMG_2041\.jpg/.test(pa) && /Exercices sur les ondes/.test(pa), pa.replace(/\n+/g, " · ").slice(0, 80));
  await page.click('[data-act="joindrevers"][data-id="1"]'); await page.waitForTimeout(1800);
  verif("D28 … puis dans le devoir choisi", /IMG_2041\.jpg/.test(await page.evaluate(() => document.querySelector(".att.rcards.mini")?.innerText || "")));
  /* D24 hors connexion : le site s'ouvre avec la dernière version gardée */
  await aller(page, "#/classe/tle", 1500); await page.waitForTimeout(2000);
  await ctx.setOffline(true);
  await page.reload({ waitUntil: "load" }).catch(() => {}); await page.waitForTimeout(2500);
  const off = await page.evaluate(() => ({ t: document.querySelector("main")?.innerText || document.body.innerText, b: document.getElementById("ppHorsLigne")?.innerText || "" }));
  verif("D24 Sans réseau : le site s'ouvre quand même (dernière version gardée)", /Tle spé PC/.test(off.t) && /Hors connexion/.test(off.b), off.b.slice(0, 70));
  await aller(page, "#/devoir/1", 900);
  verif("D24 Sans réseau : la consigne d'un devoir reste lisible", /Faire les exercices 3 et 4/.test(await page.evaluate(() => document.querySelector("main")?.innerText || "")));
  await ctx.setOffline(false);
  verif("Aucune erreur JavaScript (appli)", !page.erreurs.filter(e => !/Failed to fetch|ERR_INTERNET_DISCONNECTED/.test(e)).length, page.erreurs.slice(0, 3).join(" | "));
  await ctx.close();
}

/* 2e évaluation (11/11/2026) : menu du bas, petit écran de 320 px, message du questionnaire */
async function testsPetitEcran() {
  console.log("\n— Petit Android (320 px) et menu du bas, élève —");
  const { ctx, page } = await contexte("Galaxy S9+");
  for (const h of ["#/accueil", "#/todo"]) {
    await ouvrir(page, h);
    await page.tap('.navbas [data-act="drawer"]'); await page.waitForTimeout(700);
    const m = await page.evaluate(() => { const d = document.querySelector(".drawer"); return { vu: !!d && !d.hidden && d.getBoundingClientRect().width > 100, h: location.hash }; });
    verif("E Menu du bas : il s'ouvre et reste ouvert (" + h + ")", m.vu && m.h === h, m.h);
    await capture(page, "E-menu" + h.replace(/[#/]/g, "-"));
    await page.tap('.drawer a[href="#/revisions"]'); await page.waitForTimeout(700);
    verif("E Menu du bas : un lien du menu ouvre la page et referme le menu (" + h + ")", await page.evaluate(() => location.hash === "#/revisions" && document.querySelector(".drawer").hidden));
  }
  /* #/devoir/4 (ajouté le 10/12/2026) : devoir noté, avec un lien dans le commentaire du prof. Une adresse ne se coupe pas toute
     seule : elle élargissait la page de 21 px. */
  for (const h of ["#/accueil", "#/todo", "#/classe/tle", "#/classe/tle/travaux", "#/devoir/1", "#/devoir/4", "#/quiz/1", "#/simulations", "#/semaine", "#/revisions"]) {
    await aller(page, h, 900);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    verif("F 320 px : rien ne dépasse sur le côté (" + h + ")", w <= 320, w + " px");
  }
  /* le prof sur le même petit téléphone (10/12/2026) : son accueil faisait 347 px de large, à cause du bouton « Rechercher un
     cours, un devoir, un élève… ». Sous 360 px, le bouton dit « Rechercher un cours, un devoir… », en entier. */
  { const p = await contexte("Galaxy S9+", { role: "prof" }); await ouvrir(p.page);
    const e = await p.page.evaluate(() => { const b = document.querySelector(".tdbsearch span"); return { w: document.documentElement.scrollWidth, iw: innerWidth, coupe: b ? b.scrollWidth - b.clientWidth : -1, texte: b ? b.innerText.replace(/\s+/g, " ").trim() : "" }; });
    verif("F 320 px, prof : l'accueil ne dépasse pas sur le côté", e.w <= 320 && e.iw === 320, e.w + " px, fenêtre de " + e.iw + " px");
    verif("F 320 px, prof : le bouton Rechercher affiche son texte en entier", e.coupe <= 1 && e.texte === "Rechercher un cours, un devoir…", "« " + e.texte + " », coupé de " + e.coupe + " px");
    verif("Aucune erreur JavaScript (petit écran, prof)", !p.page.erreurs.length, p.page.erreurs.slice(0, 3).join(" | "));
    await p.ctx.close(); }
  await aller(page, "#/todo", 900);
  const tt = await page.evaluate(() => Math.min(...[...document.querySelectorAll(".work .workrow .tt")].map(e => e.getBoundingClientRect().width)));
  verif("F 320 px : « À faire », titres sur une largeur lisible (pas coupés lettre par lettre)", tt >= 160, Math.round(tt) + " px");
  await capture(page, "F-a-faire-320");
  await aller(page, "#/quiz/2", 1200);
  await page.click('[data-qnav="=2"]').catch(() => {}); await page.waitForTimeout(400);
  await page.click('[data-act="valider"]').catch(() => {}); await page.waitForTimeout(500);
  const t = await page.evaluate(() => document.getElementById("toast")?.textContent || "");
  verif("G Questionnaire : le message nomme les questions sans réponse", /question/.test(t) && /\d/.test(t), t);
  verif("Aucune erreur JavaScript (petit écran)", !page.erreurs.length, page.erreurs.slice(0, 3).join(" | "));
  await ctx.close();
}

/* 3e évaluation (11/11/2026) : touche Retour, téléphone en paysage, finitions */
async function testsTroisieme() {
  console.log("\n— 3e évaluation : touche Retour, paysage, finitions —");
  const ouvert = page => page.evaluate(() => ({ h: location.hash, menu: !document.querySelector(".drawer").hidden, cloche: !!document.querySelector(".bellmenu") }));
  let { ctx, page } = await contexte("Pixel 7");
  await ouvrir(page, "#/accueil"); await aller(page, "#/devoir/1", 900);
  await page.tap('.navbas [data-act="drawer"]'); await page.waitForTimeout(600);
  await page.goBack(); await page.waitForTimeout(700);
  let e = await ouvert(page);
  verif("I Retour avec le menu ouvert : le menu se ferme, on reste sur le devoir", !e.menu && e.h === "#/devoir/1", JSON.stringify(e));
  await page.tap('[data-act="bell"]'); await page.waitForTimeout(600);
  await page.goBack(); await page.waitForTimeout(700);
  e = await ouvert(page);
  verif("I Retour avec la cloche ouverte : la cloche se ferme, on reste sur le devoir", !e.cloche && e.h === "#/devoir/1", JSON.stringify(e));
  await page.tap('.navbas [data-act="drawer"]'); await page.waitForTimeout(600);
  await page.touchscreen.tap(400, 420); await page.waitForTimeout(800);
  await page.goBack(); await page.waitForTimeout(800);
  e = await ouvert(page);
  verif("I Menu fermé par le voile, puis Retour : on revient à la page d'avant en un seul appui", e.h === "#/accueil" && !e.menu, JSON.stringify(e));
  await aller(page, "#/devoir/1", 900);
  await page.tap('.navbas [data-act="drawer"]'); await page.waitForTimeout(600);
  await page.tap('.drawer a[href="#/revisions"]'); await page.waitForTimeout(800);
  await page.goBack(); await page.waitForTimeout(800);
  e = await ouvert(page);
  verif("I Lien du menu, puis Retour : on revient au devoir, menu fermé", e.h === "#/devoir/1" && !e.menu, JSON.stringify(e));
  verif("K Notification d'une note : « Note reçue »", await page.evaluate(async () => { document.querySelector('[data-act="bell"]').click(); await new Promise(r => setTimeout(r, 800)); return /Note reçue/.test(document.querySelector(".bellmenu").innerText); }));
  await page.goBack(); await page.waitForTimeout(500);
  await aller(page, "#/devoir/1", 900);
  const termine = page.locator('button:has-text("Marquer comme terminé")');
  if (await termine.count()) { await termine.first().tap(); await page.waitForTimeout(1500); }
  verif("L Faux Supabase : la date du rendu est enregistrée (pas « Invalid Date »)", !(await page.evaluate(() => /Invalid Date/.test(document.body.innerText))));
  await ctx.close();
  ({ ctx, page } = await contexte("Pixel 7 landscape"));
  await ouvrir(page, "#/accueil");
  e = await page.evaluate(() => ({ nb: getComputedStyle(document.querySelector(".navbas")).display, quick: [...document.querySelectorAll(".topbar .quick")].every(q => getComputedStyle(q).display === "none"), w: document.documentElement.scrollWidth - innerWidth }));
  verif("J Téléphone en paysage : barre du bas visible, logos du haut retirés, rien ne dépasse", e.nb !== "none" && e.quick && e.w <= 0, JSON.stringify(e));
  await capture(page, "J-paysage");
  await ctx.close();
  ({ ctx, page } = await contexte("Galaxy S9+"));
  await ouvrir(page, "#/todo");
  e = await page.evaluate(() => Math.round(Math.max(...[...document.querySelectorAll(".tabs3 button")].map(b => b.getBoundingClientRect().right))));
  verif("K 320 px : les 3 onglets de « À faire » tiennent dans l'écran", e <= 320, e + " px");
  await capture(page, "K-onglets-320");
  await ctx.close();
  ({ ctx, page } = await contexte(null, { vue: { width: 1366, height: 768 } }));
  await ouvrir(page, "#/accueil");
  await page.keyboard.press("Tab");
  const t = await page.evaluate(() => document.activeElement.innerText.trim());
  await page.keyboard.press("Enter"); await page.waitForTimeout(300);
  verif("K Clavier : 1er Tab = « Aller au contenu », Entrée place le clavier sur la page", t === "Aller au contenu" && await page.evaluate(() => document.activeElement.matches("main.content") && location.hash === "#/accueil"), t);
  await ctx.close();
  ({ ctx, page } = await contexte(null, { vue: { width: 1366, height: 768 }, role: "prof" }));
  await ouvrir(page, "#/accueil");
  verif("K Prof : la liste des travaux n'est plus sur l'accueil (27/11/2026)", await page.evaluate(() => !document.querySelector(".recentrow")));
  await ctx.close();
}

async function testsQuatrieme() {
  console.log("\n— 4e évaluation : paysage étroit, visite guidée —");
  for (const dv of ["iPhone 13 landscape", "Galaxy S9+ landscape"]) {
    const { ctx, page } = await contexte(dv);
    await ouvrir(page, "#/accueil");
    const e = await page.evaluate(() => ({ nb: getComputedStyle(document.querySelector(".navbas")).display, quick: [...document.querySelectorAll(".topbar .quick")].every(q => getComputedStyle(q).display === "none"), bande: [...document.querySelectorAll(".page > .headband")].every(b => getComputedStyle(b).display === "none"), w: document.documentElement.scrollWidth - innerWidth, larg: innerWidth }));
    verif("M " + dv + " : barre du bas, pas de logos ni de bande en haut, rien ne dépasse", e.nb !== "none" && e.quick && e.bande && e.w <= 0, JSON.stringify(e));
    await capture(page, "M-" + dv.replace(/\W+/g, "-"));
    await ctx.close();
  }
  let { ctx, page } = await contexte("Pixel 7", { flags: { installvu: "1" } });
  await ouvrir(page, "#/accueil"); await page.waitForTimeout(1200);
  const vis = () => page.evaluate(() => ({ h: location.hash, v: !!document.getElementById("ppVisite") }));
  let e = await vis();
  verif("N La visite guidée démarre sur l'accueil", e.v && e.h === "#/accueil", JSON.stringify(e));
  await page.goBack(); await page.waitForTimeout(800); e = await vis();
  verif("N Touche Retour pendant la visite : la visite se ferme, on reste sur l'accueil", !e.v && e.h === "#/accueil", JSON.stringify(e));
  await ctx.close();
  ({ ctx, page } = await contexte("Pixel 7", { flags: { installvu: "1" } }));
  await ouvrir(page, "#/accueil"); await page.waitForTimeout(1200);
  await aller(page, "#/devoir/1", 900); e = await vis();
  verif("N Changement de page pendant la visite : la visite s'arrête", !e.v && e.h === "#/devoir/1", JSON.stringify(e));
  await ctx.close();
  ({ ctx, page } = await contexte("iPhone 13"));
  await ouvrir(page, "#/accueil");
  const hmin = await page.evaluate(() => Math.round(Math.min(...[...document.querySelectorAll(".ccard .body > a")].map(a => a.getBoundingClientRect().height))));
  verif("N Travaux des cartes de cours : 24 px de haut au moins", hmin >= 24, hmin + " px");
  const q = await page.evaluate(() => [...document.querySelectorAll(".topbar .quick a")].filter(a => a.offsetWidth).length);
  verif("H Logos par défaut de l'élève : Pronote, PIX, WhatsApp, Outlook, OneDrive, NumWorks", await page.evaluate(() => [...document.querySelectorAll(".topbar .quick a")].map(a => a.title).join(",")) === "Pronote Verdun,PIX,WhatsApp Web,E-mail Outlook,OneDrive,NumWorks");
  verif("H Téléphone : les logos favoris de l'élève sont visibles en haut (3 sur un iPhone 13)", q === 3, q + " logos");
  await page.tap('button[data-act="me"]'); await page.waitForTimeout(500);
  const m = await page.evaluate(() => { const r = document.querySelector(".ddme .dd-menu").getBoundingClientRect(); return { g: Math.round(r.left), d: Math.round(r.right), w: innerWidth }; });
  verif("Menu du compte sur téléphone : entièrement dans l'écran", m.g >= 0 && m.d <= m.w, JSON.stringify(m));
  await ctx.close();
}

async function testsCinquieme() {
  console.log("\n— 5e évaluation : rendre sur téléphone, À faire, accueil du prof, logos —");
  let { ctx, page } = await contexte("iPhone 13");
  await ouvrir(page); await aller(page, "#/quiz/1", 900);
  await page.click('[data-qnav="=1"]'); await page.waitForTimeout(300);
  let e = await page.evaluate(() => { const v = document.querySelector('section.uneq [data-act="valider"]'), p = document.querySelector('section.uneq [data-qnav="-1"]'); if (!v || !p) return null; const rv = v.getBoundingClientRect(), rp = p.getBoundingClientRect(); return { h: Math.round(rv.height), w: Math.round(rv.width), dessus: rv.top < rp.top, vis: getComputedStyle(v).display !== "none" }; });
  verif("Q Dernière question : grand bouton « Envoyer » (toute la largeur, au-dessus de « Précédente »)", e && e.vis && e.h >= 52 && e.w >= 280 && e.dessus, JSON.stringify(e));
  await page.click("section.uneq > .q:not([hidden]) .opt"); await page.click('[data-qnav="=0"]'); await page.waitForTimeout(200);
  await page.click("section.uneq > .q:not([hidden]) .opt"); await page.click('[data-qnav="=1"]'); await page.waitForTimeout(200);
  await page.click('section.uneq [data-act="valider"]'); await page.waitForTimeout(1200);
  const vert = await page.evaluate(() => document.getElementById("ppRendu")?.innerText || "");
  verif("Q Écran vert du questionnaire : la note y est écrite", /Ta note : \d/.test(N(vert)), vert.replace(/\s+/g, " ").slice(0, 80));
  await page.click("#ppRendu [data-rendu-ok]"); await page.waitForTimeout(400);
  e = await page.evaluate(() => { const b = document.querySelector(".quizbilan"); return b && { top: Math.round(b.getBoundingClientRect().top), y: Math.round(scrollY), txt: b.innerText.replace(/\s+/g, " ") }; });
  verif("Q Après l'envoi : le résultat est en haut de la page, visible tout de suite", e && e.top < 500 && e.y < 50 && /Ta note/.test(e.txt), e && e.txt.slice(0, 70));
  await aller(page, "#/devoir/1", 900);
  e = await page.evaluate(() => { const w = [...document.querySelectorAll(".dvside > .yourwork")][0], c = document.querySelector(".dvcoms"); return w && c && { w: Math.round(w.getBoundingClientRect().top), c: Math.round(c.getBoundingClientRect().top) }; });
  verif("Q Page d'un devoir sur téléphone : « Ton travail » avant les commentaires de la classe", e && e.w < e.c, JSON.stringify(e));
  await aller(page, "#/todo", 800);
  e = await page.evaluate(() => ({ onglets: [...document.querySelectorAll(".tabs3 button")].map(b => b.innerText.replace(/\s+\d+$/, "").trim()), titres: [...document.querySelectorAll(".workrow .tt")].map(t => t.firstChild.textContent.trim()) }));
  verif("Q « À faire » : mots simples (À faire, En retard, Terminés)", e.onglets.join(",") === "À faire,En retard,Terminés", e.onglets.join(","));
  verif("Q « À faire » : l'entraînement de demain est en tête (du plus urgent au moins urgent)", N(e.titres[0]) === "Entraînement : célérité", e.titres.join(" / "));
  const pill = await page.evaluate(() => { location.hash = "#/accueil"; return new Promise(ok => setTimeout(() => ok([...document.querySelectorAll(".recentrow .pill")].map(p => p.innerText)), 700)); });
  verif("Q Élève : « À faire » au lieu de « Attribué »", pill.length && !pill.includes("Attribué") && pill.includes("À faire"), pill.join(","));
  e = await page.evaluate(() => [...document.querySelectorAll(".topbar .ib, .topbar .avatar")].filter(b => b.offsetWidth).map(b => Math.round(Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height))));
  verif("Q Boutons du haut : 44 px au moins (lot A de l'audit sur 20)", e.every(x => x >= 44), e.join(","));
  await ctx.close();
  for (const dv of ["Pixel 7", "Galaxy S9+"]) {
    ({ ctx, page } = await contexte(dv)); await ouvrir(page);
    /* lot T : on mesure le cadre vert (.qi + anneau de 2 px), pas seulement le lien */
    e = await page.evaluate(() => { const n = document.querySelector(".topbar .quick"), r = n.getBoundingClientRect().right; return [...n.querySelectorAll(":scope > a")].filter(a => a.offsetWidth).map(a => { const q = a.querySelector(".qi"); return Math.max(a.getBoundingClientRect().right, q ? q.getBoundingClientRect().right + 2 : 0) <= r + 0.5; }); });
    verif("P " + dv + " : chaque logo du haut est visible en entier (cadre vert compris)", e.length >= 1 && e.every(Boolean), e.length + " logos");
    if (dv === "Pixel 7") verif("T Pixel 7 : 3 logos du haut", e.length === 3, e.length + " logos");
    await ctx.close();
  }
  ({ ctx, page } = await contexte(null, { vue: { width: 1024, height: 700 }, role: "prof" }));
  await ouvrir(page, "#/accueil");
  e = await page.evaluate(() => { const n = document.querySelector(".topbar .quick"), r = n.getBoundingClientRect().right, L = [...n.querySelectorAll("a")].filter(a => a.offsetWidth); return { n: L.length, entiers: L.every(a => a.getBoundingClientRect().right <= r + 0.5 && a.getBoundingClientRect().left >= n.getBoundingClientRect().left - 0.5) }; });
  verif("P Ordinateur 1024 px : les logos du haut visibles le sont en entier", e.n >= 3 && e.entiers, JSON.stringify(e));
  e = await page.evaluate(() => ({ ok: document.querySelector(".kpiok")?.innerText, k: document.querySelector(".kpis .kpi")?.innerText.replace(/\s+/g, " "), h: document.querySelector(".recent h2")?.innerText, r: [...document.querySelectorAll(".recentrow .rrendus")].map(x => x.innerText) }));
  verif("P Accueil du prof : plus de rangée de cartes (retirée à la demande de Jalal le 27/11/2026)", !e.k && !e.ok, e.k || e.ok);
  verif("P Accueil du prof : plus de bloc « Travaux en cours » (retiré à la demande de Jalal le 27/11/2026)", e.h !== "Travaux en cours", e.h || "");
  await aller(page, "#/quiz/1", 800);
  e = await page.evaluate(() => [...document.querySelectorAll("td .pill")].map(p => p.innerText));
  verif("P Questionnaire (prof) : « À faire » avant l'échéance, pas « Non fait »", e.length && e.every(x => x === "À faire"), e.join(","));
  await aller(page, "#/devoir/2", 900);
  await page.click("text=Élève Test"); await page.waitForTimeout(700);
  const nv = await page.inputValue("#note").catch(() => "");
  verif("P Case de la note avec une virgule (15,5)", nv === "15,5", nv);
  await aller(page, "#/classe/tle/travaux", 800);
  e = await page.evaluate(() => { const h = [...document.querySelectorAll("main.content h1")]; return h.length + ":" + (h[0] ? h[0].innerText : ""); });
  verif("S Chaque page a un titre principal (onglet Travaux : titre caché pour les lecteurs d'écran)", /^1:/.test(e), e);
  await aller(page, "#/admin/cours", 800);
  e = await page.evaluate(() => { const w = document.querySelector(".tablewrap"), t = w.querySelector("table"); return { t: t.scrollWidth, w: w.clientWidth, page: document.documentElement.scrollWidth - document.documentElement.clientWidth }; });
  verif("T Paramètres > Cours (1024 px) : colonne Actions visible sans défiler, page sans débordement", e.t <= e.w + 1 && e.page <= 0, JSON.stringify(e));
  await aller(page, "#/accueil", 800);
  e = await page.evaluate(() => document.querySelectorAll("main.content h1").length);
  verif("T Accueil : un seul titre principal", e === 1, e + " h1");
  await ctx.close();
}

/* ---------- audit du 09/12/2026, point 4 : barre des onglets d'un cours (10/12/2026, choix de Jalal) ----------
   Téléphone, droit ou couché (760 px de large au plus) : « 💬 Discussion » seul sur la dernière ligne, en toutes lettres, avec sa
   pastille, les icônes au bout de cette ligne ; les autres onglets sur UNE ligne au-dessus ; aucun onglet coupé ni caché, la
   barre ne défile plus de gauche à droite, rien ne se chevauche, tout fait au moins 44 px sous le doigt.
   Plus large : tout sur une ligne quand ça tient (ordinateur), sinon un onglet passe à la ligne au lieu de se cacher sous les icônes.
   Page Discussion sur téléphone : la barre est à la même place que sur les autres onglets du cours (même largeur, même hauteur).
   Page Discussion sur un écran plus large : la barre est dans la page (32 px de moins qu'ailleurs, comme avant) ; sur une tablette
   de 768 px, dans le cas le plus chargé, le dernier onglet y passe donc à la ligne (avant, il se cachait sous les icônes).
   Chaque écran est essayé dans le cas le plus chargé : visio Teams visible, dossier OneDrive, pastille « 99+ ». */
async function testsOnglets() {
  console.log("\n— Barre des onglets d'un cours (audit du 09/12/2026, point 4) —");
  const mesure = page => page.evaluate(() => {
    const bar = document.querySelector(".tabsbar"), tabs = bar.querySelector(".tabs"), R = e => e.getBoundingClientRect();
    const on = [...tabs.querySelectorAll("a")], chat = tabs.querySelector("a[data-chatbadge]"), ics = [...bar.querySelectorAll(".tabicons .ib")].filter(x => getComputedStyle(x).display !== "none");
    const croise = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
    const nom = x => (x.innerText || x.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim(), rb = R(bar), rc = R(chat), tous = [...on, ...ics];
    return { gauche: Math.round(rb.left), largeur: Math.round(rb.width), haut: Math.round(rb.top + scrollY), hauteur: Math.round(rb.height),
      lignes: new Set(on.map(a => Math.round(R(a).top))).size, defile: tabs.scrollWidth - tabs.clientWidth,
      coupes: tous.filter(x => R(x).left < rb.left - 0.5 || R(x).right > rb.right + 0.5 || R(x).right > innerWidth + 0.5 || R(x).top < rb.top - 0.5 || R(x).bottom > rb.bottom + 0.5).map(nom),
      chevauche: tous.flatMap((a, i) => tous.slice(i + 1).filter(b => croise(R(a), R(b))).map(b => nom(a) + " / " + nom(b))),
      petits: tous.filter(x => R(x).width < 43.5 || R(x).height < 43.5).map(x => nom(x) + " " + Math.round(R(x).width) + "×" + Math.round(R(x).height)),
      chatTexte: nom(chat), chatSeul: on.every(a => a === chat || R(a).bottom <= rc.top + 1), pastille: !!chat.querySelector(".chatn") && R(chat.querySelector(".chatn")).width > 0,
      icones: ics.length, iconesLigneChat: ics.every(i => R(i).top >= rc.top - 1 && R(i).bottom <= rc.bottom + 1),
      masque: getComputedStyle(tabs).maskImage || getComputedStyle(tabs).webkitMaskImage || "none" };
  });
  const charger = async page => {            /* cas le plus chargé : visio Teams visible, dossier OneDrive */
    await page.evaluate(() => { window.__ppTest.etat().classes.forEach(c => { c.teams_url = "https://teams.microsoft.com/l/meetup-join/essai"; c.teams_visible = true; c.dossier_onedrive = "https://exemple.sharepoint.com/dossier"; }); }); };
  const pastille99 = async page => { await page.evaluate(() => { const a = document.querySelector(".tabsbar a[data-chatbadge]"), b = a.querySelector(".chatn"); if (b) b.textContent = "99+"; else a.insertAdjacentHTML("beforeend", '<span class="chatn">99+</span>'); }); await page.waitForTimeout(250); };
  /* [nom, rôle, appareil Playwright ou null (ordinateur), écran, forme attendue : "tel" (deux lignes), "ligne" (une ligne),
     "libre" (une ou deux lignes), forme attendue sur la page Discussion si elle diffère] */
  const CAS = [
    ["élève, petit Android 320 px", "eleve", "Pixel 7", { width: 320, height: 640 }, "tel"],
    ["élève, iPhone 13", "eleve", "iPhone 13", null, "tel"],
    ["élève, Pixel 7", "eleve", "Pixel 7", null, "tel"],
    ["élève, petit téléphone couché (568 px)", "eleve", "Pixel 7", { width: 568, height: 320 }, "tel"],
    ["élève, iPhone 13 couché (750 px)", "eleve", "iPhone 13 landscape", null, "tel"],
    ["élève, tablette (768 px)", "eleve", "Pixel 7", { width: 768, height: 1024 }, "ligne", "libre"],
    ["élève, ordinateur 1280 px", "eleve", null, { width: 1280, height: 860 }, "ligne"],
    ["prof, petit Android 320 px", "prof", "Pixel 7", { width: 320, height: 640 }, "tel"],
    ["prof, iPhone 13", "prof", "iPhone 13", null, "tel"],
    ["prof, téléphone large (700 px)", "prof", "Pixel 7", { width: 700, height: 500 }, "tel"],
    ["prof, téléphone couché (844 px)", "prof", "Pixel 7", { width: 844, height: 390 }, "libre"],
    ["prof, tablette (768 px)", "prof", "Pixel 7", { width: 768, height: 1024 }, "libre"],
    ["prof, ordinateur étroit (1100 px)", "prof", null, { width: 1100, height: 800 }, "libre"],
    ["prof, ordinateur 1024 px", "prof", null, { width: 1024, height: 768 }, "ligne"],
    ["prof, ordinateur 1280 px", "prof", null, { width: 1280, height: 860 }, "ligne"]
  ];
  for (const [nom, role, appareil, vue, forme, formeChat] of CAS) {
    const { ctx, page } = await contexte(appareil, { role, ...(vue ? { vue } : {}) });
    await ouvrir(page); await charger(page);
    const pb = (m, forme) => { const p = [];
      if (m.coupes.length) p.push("coupé ou hors de la barre : " + m.coupes.join(", "));
      if (m.defile > 1) p.push("la barre défile encore de " + m.defile + " px");
      if (m.masque !== "none") p.push("dégradé de défilement encore là");
      if (m.chevauche.length) p.push("se chevauchent : " + m.chevauche.join(" ; "));
      if (!/Discussion/.test(m.chatTexte)) p.push("l'onglet s'appelle « " + m.chatTexte + " »");
      if (!m.pastille) p.push("pastille des messages non lus absente");
      if (appareil && m.petits.length) p.push("moins de 44 px : " + m.petits.join(", "));
      if (forme === "tel") { if (m.lignes !== 2) p.push(m.lignes + " ligne(s) d'onglets au lieu de 2"); if (!m.chatSeul) p.push("« Discussion » n'est pas seul sur la dernière ligne"); if (!m.icones || !m.iconesLigneChat) p.push("les icônes ne sont pas sur la ligne de « Discussion »"); }
      if (forme === "ligne") { if (m.lignes !== 1) p.push(m.lignes + " lignes d'onglets au lieu d'une"); if (m.hauteur > 53) p.push("barre haute de " + m.hauteur + " px"); }
      if (forme === "libre" && m.lignes > 2) p.push(m.lignes + " lignes d'onglets");
      return p.join(" | "); };
    await aller(page, "#/classe/tle/travaux", 900); await pastille99(page);
    const a = await mesure(page), pa = pb(a, forme);
    verif("P4 Onglets du cours, " + nom + " : aucun onglet caché, rien ne se chevauche", !pa, pa);
    await aller(page, "#/chat/tle", 1100); await pastille99(page);
    const b = await mesure(page); let pc = pb(b, formeChat || forme);
    if (forme === "tel" && (b.gauche !== a.gauche || b.largeur !== a.largeur || b.haut !== a.haut)) pc += (pc ? " | " : "") + "la barre change de place sur la page Discussion (" + [b.gauche, b.haut, b.largeur].join(",") + " au lieu de " + [a.gauche, a.haut, a.largeur].join(",") + ")";
    if (page.erreurs.length) pc += (pc ? " | " : "") + "erreur JavaScript : " + page.erreurs[0];
    verif("P4 Onglets du cours, " + nom + ", page Discussion : même barre, à la même place sur téléphone", !pc, pc);
    await capture(page, "P4-onglets-" + nom.replace(/[^a-z0-9]+/gi, "-"));
    await ctx.close();
  }
}

/* ---------- audit du 09/12/2026, constat G : aucune page plus large que l'écran (10/12/2026) ----------
   Une page plus large que l'écran se promène de gauche à droite sous le doigt. Chaque page du site (élève et professeur) est
   mesurée à 21 largeurs d'écran, du petit téléphone à l'ordinateur, juste au-dessus de chaque seuil de la feuille de style
   (là où la mise en page change), avec les données normales puis avec des textes très longs, un très long lien et un très long
   nom de fichier écrits d'un seul bloc.
   La largeur de la page est comparée à la VRAIE largeur de l'écran, donnée par le test : sur un téléphone simulé, une page trop
   large agrandit d'elle-même la largeur qu'elle annonce (innerWidth, clientWidth), et le défaut passerait inaperçu.
   Barre du haut, dans un cours, sur un écran de largeur moyenne (601 à 900 px) : rien ne dépasse, rien ne se chevauche, le logo
   reste, le nom du cours tient sur deux lignes au plus.
   Les quatre cas (élève / professeur, données normales / longues) sont mesurés en même temps, pour gagner du temps. */
async function testsLargeur() {
  console.log("\n— Aucune page plus large que l'écran (audit du 09/12/2026, constat G) —");
  const PAGES = {
    eleve: ["/accueil", "/classe/tle", "/classe/tle/flux", "/classe/tle/travaux", "/classe/tle/personnes", "/classe/tle/notes", "/classe/snt", "/devoir/1", "/devoir/2", "/devoir/3", "/devoir/4", "/quiz/1", "/quiz/2",
      "/todo", "/agenda", "/semaine", "/revisions", "/outils", "/simulations", "/physique", "/rendezvous", "/admin/profil", "/donnees", "/chat", "/chat/tle", "/chat/tle/prive"],
    prof: ["/accueil", "/classe/tle", "/classe/tle/flux", "/classe/tle/travaux", "/classe/tle/personnes", "/classe/tle/notes", "/classe/tle/corriger", "/classe/tle/parametres", "/classe/snt", "/devoir/1", "/devoir/2", "/devoir/3",
      "/devoir/4", "/quiz/1", "/todo", "/agenda", "/semaine", "/revisions", "/programmes", "/corbeille", "/suivi", "/urgences", "/rendezvous", "/outils", "/simulations", "/physique", "/admin/profil", "/admin/site", "/admin/cours",
      "/admin/eleves", "/admin/fichiers", "/admin/import", "/admin/sauvegarde", "/donnees", "/chat", "/chat/tle", "/chat/tle/eleves", "/chat/tle/" + UID]
  };
  const ECRANS = [["téléphone tenu droit (320 à 441 px)", [320, 350, 360, 381, 401, 421, 441]], ["téléphone tenu couché et tablette (481 à 900 px)", [481, 521, 561, 601, 641, 700, 761, 821, 861, 900]], ["grand écran (901 à 1280 px)", [901, 1024, 1101, 1280]]];
  const mesurer = W => {
    const large = document.documentElement.scrollWidth, R = { trop: null, barre: [] };
    if (large > W + 1) {                                                             /* l'élément le plus profond qui dépasse, pour savoir où chercher */
      const nom = x => x.tagName.toLowerCase() + (typeof x.className === "string" && x.className.trim() ? "." + x.className.trim().split(/\s+/).slice(0, 2).join(".") : "");
      const tous = [...document.querySelectorAll("#app *")].filter(e => { const b = e.getBoundingClientRect(); if (!(b.width > 0 && b.height > 0 && b.right > W + 1) || e.closest("svg")) return false;
        for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { if (/auto|scroll|hidden|clip/.test(getComputedStyle(a).overflowX) && a.getBoundingClientRect().right <= W + 1) return false; } return true; });
      const f = tous.filter(e => !tous.some(x => x !== e && e.contains(x)))[0];
      R.trop = "+" + (large - W) + " px" + (f ? " [" + (f.parentElement ? nom(f.parentElement) + " > " : "") + nom(f) + "]" : "");
    }
    const tb = document.querySelector("header.topbar"), cur = tb && tb.querySelector(".crumbs .cur");
    if (tb && cur && W >= 601 && W <= 900) {                                         /* barre du haut dans un cours, largeur moyenne */
      const vus = [...tb.children].filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(e).position !== "absolute" && !e.classList.contains("pp-saut"); }).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
      vus.forEach((e, i) => { const b = e.getBoundingClientRect(); if (b.right > W + 0.5 || b.left < -0.5) R.barre.push("dépasse de l'écran : " + e.className);
        if (i && b.left < vus[i - 1].getBoundingClientRect().right - 0.5) R.barre.push("se chevauchent : " + vus[i - 1].className + " / " + e.className); });
      const logo = tb.querySelector(".crumbs .brand"), n = cur.querySelector(".curnom"), bn = n && n.getBoundingClientRect(), bc = cur.getBoundingClientRect(), btb = tb.getBoundingClientRect();
      if (!logo || logo.getBoundingClientRect().width < 30) R.barre.push("le logo a disparu");
      if (!bn || bn.width < 60) R.barre.push("nom du cours trop étroit (" + (bn ? Math.round(bn.width) : 0) + " px)");
      else if (bn.height > 2.6 * parseFloat(getComputedStyle(n).lineHeight || 20)) R.barre.push("nom du cours sur plus de 2 lignes (" + Math.round(bn.height) + " px de haut)");
      if (bc.top < btb.top - 0.5 || bc.bottom > btb.bottom + 0.5) R.barre.push("le nom du cours sort de la barre en hauteur");
    }
    return R;
  };
  const un = async (role, long) => {
    const { ctx, page } = await contexte("Pixel 7", { role, long, vue: { width: 1000, height: 760 } });
    const trop = ECRANS.map(() => []), barre = [];
    await ouvrir(page);
    for (const p of PAGES[role]) {
      await page.setViewportSize({ width: 1000, height: 760 });
      await aller(page, "#" + p, 650);
      for (let i = 0; i < ECRANS.length; i++) for (const w of ECRANS[i][1]) {
        await page.setViewportSize({ width: w, height: 760 }); await page.waitForTimeout(60);
        const r = await page.evaluate(mesurer, w);
        if (r.trop) trop[i].push(p + " à " + w + " px : " + r.trop);
        r.barre.forEach(x => barre.push(p + " à " + w + " px : " + x));
      }
    }
    const erreurs = page.erreurs.slice(); await ctx.close();
    return { role, long, trop, barre, erreurs };
  };
  /* ---- La barre du haut sur de VRAIS écrans (10/12/2026) ----
     La série ci-dessus élargit un écran tactile de 760 px de haut : elle ne voit ni le téléphone tenu couché (500 px de haut
     au plus, où les liens rapides sont retirés), ni la fenêtre d'ordinateur réduite (sans écran tactile), ni la tablette
     couchée. Ici, chaque écran a sa vraie taille et la page est redessinée à cette taille (comme à l'ouverture du site).
     On vérifie : rien ne dépasse ni ne se chevauche ; les boutons de droite (Applications, cloche, +, compte) sont au bord
     droit ; le logo est là ; dans un cours, le nom tient sur 2 lignes au plus et sa section est écrite DESSOUS (elle était
     collée au nom, sur la même ligne) ; le texte « PhysiquePro / site de M. … » est là quand il a la place (téléphone couché,
     plus de 900 px) et laisse sa place aux liens rapides entre 601 et 900 px dans un cours ; avec des données normales, il
     reste au moins un lien rapide là où ils sont prévus. */
  const VRAIS = [
    ["téléphone tenu couché", true, [[568, 320], [640, 360], [667, 375], [740, 360], [844, 390], [932, 430]]],
    ["tablette tenue debout", true, [[601, 962], [768, 1024], [820, 1180]]],
    ["tablette tenue couchée", true, [[1024, 768], [1180, 820]]],
    ["fenêtre d'ordinateur réduite", false, [[601, 800], [700, 800], [761, 800], [900, 800], [901, 800]]]
  ];
  const mesurerBarre = ([W, o]) => {
    const pb = [], tb = document.querySelector("header.topbar"); if (!tb) return ["la barre du haut a disparu"];
    const vu = e => { if (!e) return null; const cs = getComputedStyle(e); if (cs.display === "none" || cs.visibility === "hidden") return null; const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 ? b : null; };
    const large = document.documentElement.scrollWidth; if (large > W + 1) pb.push("page plus large que l'écran (+" + (large - W) + " px)");
    const vus = [...tb.children].filter(e => vu(e) && getComputedStyle(e).position !== "absolute" && !e.classList.contains("pp-saut")).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
    vus.forEach((e, i) => { const b = e.getBoundingClientRect(); if (b.right > W + 0.5 || b.left < -0.5) pb.push("dépasse de l'écran : " + e.className);
      if (i && b.left < vus[i - 1].getBoundingClientRect().right - 0.5) pb.push("se chevauchent : " + vus[i - 1].className + " / " + e.className); });
    const moi = vu(tb.querySelector(".ddme"));
    if (!moi) pb.push("le bouton du compte a disparu"); else if (moi.right < W - 28) pb.push("les boutons de droite ne sont pas au bord droit (" + Math.round(W - moi.right) + " px vides après eux)");
    const logo = vu(tb.querySelector(".crumbs .brand")); if (!logo || logo.width < 30) pb.push("le logo a disparu");
    const cur = tb.querySelector(".crumbs .cur"), bc = vu(cur), btb = tb.getBoundingClientRect();
    if (o.cours && W >= 601) {
      const n = cur && cur.querySelector(".curnom"), bn = vu(n), bs = vu(cur && cur.querySelector("small"));
      if (!bc || !bn) pb.push("le nom du cours a disparu");
      else {
        if (bn.width < 60) pb.push("nom du cours trop étroit (" + Math.round(bn.width) + " px)");
        if (bn.height > 2.6 * parseFloat(getComputedStyle(n).lineHeight || 20)) pb.push("nom du cours sur plus de 2 lignes (" + Math.round(bn.height) + " px de haut)");
        if (!bs) pb.push("la section du cours a disparu sous son nom"); else if (bs.top < bn.bottom - 2) pb.push("la section est collée au nom du cours, sur la même ligne");
        if (bc.top < btb.top - 0.5 || bc.bottom > btb.bottom + 0.5) pb.push("le nom du cours sort de la barre en hauteur");
      }
    }
    if (o.texte != null) { const t = !!vu(tb.querySelector(".brandtx")); if (t !== o.texte) pb.push(o.texte ? "le texte « PhysiquePro / site de M. … » a disparu à côté du logo" : "le texte « PhysiquePro / site de M. … » est resté, à la place des liens rapides"); }
    if (o.liens != null) { const q = tb.querySelector("nav.quick"), bq = vu(q); let nb = 0;
      if (bq) for (const a of q.querySelectorAll(":scope > a")) { const b = vu(a); if (b && b.left >= bq.left - 1 && b.right <= Math.min(bq.right, W) + 1) nb++; }
      if (o.liens === 0 && nb) pb.push(nb + " lien(s) rapide(s) affiché(s) sur un téléphone couché");
      if (o.liens > 0 && nb < o.liens) pb.push("aucun lien rapide visible en entier"); }
    return pb;
  };
  const vrais = async (role, long) => {
    const pb = VRAIS.map(() => []), erreurs = [];
    for (const tactile of [true, false]) {
      const { ctx, page } = await contexte(tactile ? "Pixel 7" : "ordinateur", { role, long, vue: { width: 1000, height: 760 } });
      await ouvrir(page);
      for (let i = 0; i < VRAIS.length; i++) { if (VRAIS[i][1] !== tactile) continue;
        for (const [w, h] of VRAIS[i][2]) {
          await page.setViewportSize({ width: w, height: h });
          for (const p of ["/classe/tle", "/devoir/1", "/accueil"]) {
            await aller(page, "#" + p, 420);                                         /* la page est redessinée à cette taille */
            const couche = tactile && h <= 500, cours = p !== "/accueil";
            const o = { cours, texte: w < 601 ? null : couche || w > 900 || !cours, liens: couche ? (w >= 601 ? 0 : null) : (cours && !long ? 1 : null) };
            (await page.evaluate(mesurerBarre, [w, o])).forEach(x => pb[i].push(p + " à " + w + " × " + h + " : " + x));
          }
        } }
      erreurs.push(...page.erreurs); await ctx.close();
    }
    return { pb, erreurs };
  };
  const CAS = [["eleve", false], ["prof", false], ["eleve", true], ["prof", true]];
  const R = await Promise.all(CAS.map(([role, long]) => un(role, long)));
  const V = await Promise.all(CAS.map(([role, long]) => vrais(role, long)));
  const court = L => L.slice(0, 4).join(" ; ") + (L.length > 4 ? " … et " + (L.length - 4) + " autre(s)" : "");
  R.forEach((r, k) => {
    const qui = (r.role === "prof" ? "professeur" : "élève") + ", " + (r.long ? "textes et liens très longs" : "données normales");
    ECRANS.forEach(([nom], i) => verif("G Aucune page plus large que l'écran : " + qui + ", " + nom, !r.trop[i].length, court(r.trop[i])));
    verif("G Barre du haut dans un cours, de 601 à 900 px (" + qui + ") : rien ne dépasse ni ne se chevauche, nom du cours sur 2 lignes au plus", !r.barre.length && !r.erreurs.length, court(r.barre.concat(r.erreurs.map(e => "erreur JavaScript : " + e))));
    VRAIS.forEach(([nom], i) => verif("G Barre du haut, " + nom + " (" + qui + ") : rien ne dépasse, boutons au bord droit, section sous le nom du cours", !V[k].pb[i].length && !V[k].erreurs.length, court(V[k].pb[i].concat(V[k].erreurs.map(e => "erreur JavaScript : " + e)))));
  });
}

(async () => {
  const srv = await demarrer(0); base = "http://127.0.0.1:" + srv.address().port;
  nav = await chromium.launch({ headless: !VOIR });
  try {
    const man = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "manifest.json"), "utf8"));
    verif("D29 Raccourcis de l'icône (À faire, Agenda, Mes notes)", (man.shortcuts || []).map(x => x.name).join(",") === "À faire,Agenda,Mes notes");
    verif("D28 L'appli accepte les partages (share_target)", man.share_target && man.share_target.method === "POST" && man.share_target.params.files[0].accept.includes("image/*"));
    const SEUL = (process.argv.find(x => x.startsWith("--seul=")) || "").slice(7);   /* ex. --seul=testsCinquieme : une seule série, pour corriger vite */
    const SERIES = { testsIPhone, testsVisite, testsAndroid, testsPetitEcran, testsTroisieme, testsQuatrieme, testsCinquieme, testsAppli, testsOnglets, testsLargeur };
    for (const [nom, f] of Object.entries(SERIES)) if (!SEUL || SEUL === nom) await f();
  } catch (e) { verif("Le test a planté", false, String(e && e.stack || e).slice(0, 400)); }
  finally { await nav.close(); srv.close(); }
  const ko = res.filter(x => !x.ok);
  console.log("\nRésultat : " + (res.length - ko.length) + "/" + res.length + " vérifications réussies.");
  process.exit(ko.length ? 1 : 0);
})();
