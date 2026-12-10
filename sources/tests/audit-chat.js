/* Audit de la Discussion (09/12/2026, demande de Jalal) : chaque appareil (ordinateur, iPhone, iPhone tenu couché, Android,
   petit Android 320 px), prof et élève, chaque écran du chat ; chaque champ essayé 3 fois (texte, lien, fichier, photo,
   message oral, effacer).
   Contrôles d'affichage : pas de débordement horizontal, zone de saisie et boutons entièrement visibles et assez grands,
   aucun texte coupé, aucune erreur JavaScript.
   Ajouts de l'audit complet du 09/12/2026 (points 14 et 15) : sur téléphone, textes d'au moins 12 px et boutons d'au moins
   44 px ; la boîte ne grandit pas quand la page a défilé puis que l'écran change de taille (barre d'adresse qui se replie) ;
   téléphone couché : les messages et la zone pour écrire tiennent entre la barre du haut et celle du bas dès l'ouverture ;
   la liste des messages se parcourt au clavier ; accessibilité axe-core de chaque écran du chat (si axe-core est installé :
   npm i axe-core dans un dossier hors du dépôt, puis NODE_PATH).  node audit-chat.js [--captures] */
const fs = require("fs"), path = require("path");
const { demarrer } = require("./serveur");
const { chromium, devices } = require("playwright");
const CAPTURES = process.argv.includes("--captures"), DOSSIER = path.join(__dirname, "captures", "audit-chat");
let ok = 0; const erreurs = [];
const verifier = (cond, quoi) => { if (cond) ok++; else erreurs.push(quoi); };
const APPAREILS = {
  ordinateur: { viewport: { width: 1280, height: 800 } },
  iphone: devices["iPhone 13"],
  "iphone-couche": devices["iPhone 13 landscape"],
  android: devices["Pixel 7"],
  "petit-android": { viewport: { width: 320, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: devices["Pixel 7"].userAgent }
};
const E1 = "00000000-0000-4000-8000-000000000002";
/* pour rejouer un seul appareil pendant une correction : node audit-chat.js --appareil=iphone-couche (le contrôle complet se fait sans cette option) */
const SEUL = (process.argv.find(a => a.startsWith("--appareil=")) || "").slice(11);
if (SEUL && !APPAREILS[SEUL]) { console.error("Appareil inconnu : " + SEUL + ". Choix : " + Object.keys(APPAREILS).join(", ")); process.exit(2); }

async function ouvrir(nav, base, role, app) {
  const ctx = await nav.newContext({ serviceWorkers: "block", locale: "fr-FR", permissions: ["microphone"], ...APPAREILS[app] });
  await ctx.addInitScript(r => { window.__PP_ROLE = r; }, role);
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date("2026-12-09T12:00:00Z"));
  await page.route("**/*", r => { const u = new URL(r.request().url()); if (["127.0.0.1", "localhost"].includes(u.hostname) || /^(data|blob):/.test(u.protocol)) return r.continue(); if (/supabase\.(co|in)$/.test(u.hostname)) return r.abort(); return r.fulfill({ status: 200, body: "" }); });
  page.on("pageerror", e => erreurs.push(`${app} ${role} : erreur JavaScript ${e.message}`));
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) erreurs.push(`${app} ${role} : console ${m.text()}`); });
  await page.goto(base + "/#/accueil"); await page.waitForSelector("#app > :not(.loading)");
  return { ctx, page };
}
const aller = async (page, h) => { await page.evaluate(x => { location.hash = x; }, h); await page.waitForTimeout(700); };

/* contrôles d'affichage de l'écran courant */
async function controler(page, quoi) {
  /* la VRAIE largeur de l'écran est donnée par le test : sur un téléphone simulé, une page trop large agrandit d'elle-même la
     largeur qu'elle annonce, et le débordement passait inaperçu (audit du 09/12/2026, constat G) */
  const r = await page.evaluate(largeur => {
    const W = Math.min(largeur, document.documentElement.clientWidth), H = innerHeight, pb = [];
    if (document.documentElement.scrollWidth > W + 1) pb.push("la page déborde en largeur (" + document.documentElement.scrollWidth + " px pour " + W + ")");
    const vis = el => { const s = getComputedStyle(el); const b = el.getBoundingClientRect(); return s.display !== "none" && s.visibility !== "hidden" && b.width > 0 && b.height > 0; };
    const zone = document.querySelector(".chatpage, .page");
    document.querySelectorAll(".chatpage *, .chateleves *, .chatselbar *").forEach(el => {
      if (!vis(el)) return; const b = el.getBoundingClientRect();
      const sc = el.closest(".tabs"); if (sc) { if (el.matches('a[aria-selected="true"]')) { const z = sc.getBoundingClientRect(); if (b.left < z.left - 1 || b.right > z.right + 1) pb.push("onglet actif caché dans la barre des onglets"); } return; }
      if (b.right > W + 1 || b.left < -1) pb.push("sort de l'écran : " + (el.className || el.tagName) + " « " + (el.innerText || "").slice(0, 30) + " »");
    });
    document.querySelectorAll(".chatpage button, .chatpage a[role=tab], .chatselbar button, .chateleve").forEach(el => {
      if (!vis(el)) return; const b = el.getBoundingClientRect();
      if (matchMedia("(pointer: coarse)").matches && (b.height < 44 || b.width < 44) && getComputedStyle(el).position !== "absolute") pb.push("bouton de moins de 44 px sous le doigt : « " + (el.innerText || el.getAttribute("aria-label") || "").trim().slice(0, 30) + " » " + Math.round(b.width) + "×" + Math.round(b.height));
      if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow !== "visible") pb.push("texte coupé dans « " + (el.innerText || "").trim().slice(0, 30) + " »");
    });
    const s = document.querySelector(".chatsaisie, .chatferme");
    if (s) { const b = s.getBoundingClientRect(), nav = [...document.querySelectorAll("nav")].find(n => getComputedStyle(n).position === "fixed" && n.getBoundingClientRect().top > H / 2 && n.offsetHeight);
      const bas = nav ? nav.getBoundingClientRect().top : H;
      if (b.bottom > bas + 1) pb.push("zone de saisie cachée sous le bas de l'écran (" + Math.round(b.bottom) + " > " + Math.round(bas) + ")"); }
    /* écran très bas (téléphone couché) : 207 px seulement entre la barre du haut et celle du bas, la liste ne peut pas faire 150 px */
    const court = H < 500, mini = court ? 90 : 150;
    const L = document.getElementById("chatListe"); if (L && L.getBoundingClientRect().height < mini) pb.push("liste des messages trop petite (" + Math.round(L.getBoundingClientRect().height) + " px)");
    /* téléphone couché : toute la boîte (messages et zone pour écrire) se voit entre la barre du haut et la barre du bas */
    const B = document.querySelector(".chatboite");
    if (court && B) { const b = B.getBoundingClientRect(), tb = document.querySelector(".topbar"), haut = tb ? tb.getBoundingClientRect().bottom : 0,
      nav = [...document.querySelectorAll("nav")].find(n => getComputedStyle(n).position === "fixed" && n.getBoundingClientRect().top > H / 2 && n.offsetHeight), bas = nav ? nav.getBoundingClientRect().top : H;
      if (b.top < haut - 1 || b.bottom > bas + 1) pb.push("téléphone couché : la boîte de discussion (" + Math.round(b.top) + " à " + Math.round(b.bottom) + ") ne tient pas entre la barre du haut (" + Math.round(haut) + ") et celle du bas (" + Math.round(bas) + ")"); }
    /* téléphone : aucun texte de moins de 12 px dans la Discussion */
    if (matchMedia("(pointer: coarse)").matches) document.querySelectorAll(".chatpage *, .chateleves *, .chatselbar *").forEach(el => {
      if (!vis(el) || el.closest("svg,textarea,input")) return;
      if (![...el.childNodes].some(c => c.nodeType === 3 && c.nodeValue.trim().length > 1)) return;
      const t = parseFloat(getComputedStyle(el).fontSize); if (t < 12) pb.push("texte de " + t + " px (moins de 12) : " + (el.className || el.tagName) + " « " + el.textContent.trim().slice(0, 25) + " »"); });
    /* la liste des messages se parcourt au clavier et dit ce qu'elle est */
    if (L && !(L.getAttribute("tabindex") === "0" && L.getAttribute("role") === "log" && (L.getAttribute("aria-label") || "").length > 5)) pb.push("la liste des messages n'a pas tabindex=0, role=log et un nom");
    document.querySelectorAll(".chatbulle").forEach(b => { if (b.getBoundingClientRect().right > W) pb.push("bulle qui dépasse"); });
    return pb;
  }, page.viewportSize().width);
  verifier(!r.length, quoi + " : " + r.join(" ; "));
}
/* la page a défilé, puis l'écran change de taille (barre d'adresse du téléphone qui se replie, clavier) : la boîte garde sa hauteur
   et la zone pour écrire reste au-dessus de la barre du bas */
async function controlerDefilement(page, quoi) {
  const mesure = () => page.evaluate(() => { const b = document.querySelector(".chatboite"), s = document.querySelector(".chatsaisie, .chatferme"); if (!b || !s) return null;
    const nav = [...document.querySelectorAll("nav")].find(n => getComputedStyle(n).position === "fixed" && n.getBoundingClientRect().top > innerHeight / 2 && n.offsetHeight);
    return { h: Math.round(b.getBoundingClientRect().height), saisie: Math.round(s.getBoundingClientRect().bottom), bas: Math.round(nav ? nav.getBoundingClientRect().top : innerHeight), y: Math.round(scrollY) }; });
  const m0 = await mesure(); if (!m0) { verifier(false, quoi + " : pas de boîte de discussion à mesurer"); return; }
  for (let i = 1; i <= 3; i++) {
    await page.evaluate(() => { scrollTo(0, 1e6); }); await page.waitForTimeout(120);
    await page.evaluate(() => { window.dispatchEvent(new Event("resize")); if (window.visualViewport) visualViewport.dispatchEvent(new Event("resize")); }); await page.waitForTimeout(120);
    const m = await mesure();
    verifier(m && Math.abs(m.h - m0.h) <= 1, quoi + ` : page défilée puis écran qui change de taille (essai ${i}), la boîte passe de ${m0.h} à ${m && m.h} px`);
    verifier(m && m.saisie <= m.bas + 1, quoi + ` : page défilée puis écran qui change de taille (essai ${i}), la zone pour écrire passe sous la barre du bas (${m && m.saisie} > ${m && m.bas})`);
  }
  await page.evaluate(y => { scrollTo(0, y); window.dispatchEvent(new Event("resize")); }, m0.y); await page.waitForTimeout(150);
  const m1 = await mesure();
  verifier(m1 && Math.abs(m1.h - m0.h) <= 1 && m1.saisie <= m1.bas + 1, quoi + ` : après le retour en haut, la boîte ne retrouve pas sa place (${m0.h} px au départ, ${m1 && m1.h} px ensuite)`);
}
/* clavier : la liste des messages prend le clavier, et « Page précédente » fait remonter les messages */
async function controlerClavier(page, quoi) {
  const r = await page.evaluate(() => { const L = document.getElementById("chatListe"); if (!L) return null; L.scrollTop = L.scrollHeight; L.focus();
    return { foc: document.activeElement === L, defile: L.scrollHeight > L.clientHeight + 60, haut: L.scrollTop }; });
  verifier(r && r.foc, quoi + " : la liste des messages ne prend pas le clavier");
  verifier(r && r.defile, quoi + " : la liste des messages ne défile pas, le contrôle au clavier n'a pas pu être fait");
  if (r && r.foc && r.defile) { await page.keyboard.press("PageUp"); await page.waitForTimeout(600);
    const h2 = await page.evaluate(() => document.getElementById("chatListe").scrollTop);
    verifier(h2 < r.haut - 10, quoi + ` : la touche « Page précédente » ne fait pas remonter la liste des messages (${r.haut} puis ${h2})`);
    await page.evaluate(() => { const L = document.getElementById("chatListe"); L.scrollTop = L.scrollHeight; L.blur(); }); await page.waitForTimeout(100); }
}
const capture = async (page, nom) => { if (CAPTURES) { fs.mkdirSync(DOSSIER, { recursive: true }); await page.screenshot({ path: path.join(DOSSIER, nom + ".png") }); } };
const nbMsgs = page => page.evaluate(() => window.__PP_BOUCHON.DB.chat_messages.length);

/* un essai de chaque champ dans la conversation ouverte */
async function essayerChamps(page, quoi, i) {
  const avant = await nbMsgs(page);
  await page.fill("#chatTxt", `Essai ${i} : bonjour, voici le lien https://example.org/essai-${i}`);
  await page.click('[data-act="chatenv"]'); await page.waitForTimeout(500);
  verifier(await nbMsgs(page) === avant + 1, quoi + ` essai ${i} : le texte n'est pas parti`);
  verifier(await page.$(`#chatListe a[href="https://example.org/essai-${i}"]`), quoi + ` essai ${i} : le lien n'est pas cliquable`);
  verifier(await page.inputValue("#chatTxt") === "", quoi + ` essai ${i} : la zone de saisie n'est pas vidée après l'envoi`);
  await page.setInputFiles("#chatFile", { name: `fiche-${i}.pdf`, mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 essai") }); await page.waitForTimeout(600);
  verifier(await nbMsgs(page) === avant + 2, quoi + ` essai ${i} : le fichier n'est pas parti`);
  verifier(new RegExp(`fiche-${i}\\.pdf`).test(await page.innerText("#chatListe")), quoi + ` essai ${i} : la carte du fichier n'apparaît pas`);
  await page.setInputFiles("#chatFile", { name: `tableau-${i}.docx`, mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: Buffer.from("PK essai") }); await page.waitForTimeout(600);
  verifier(await nbMsgs(page) === avant + 3, quoi + ` essai ${i} : le fichier Word n'est pas parti (Word est permis dans le chat)`);
  const png = fs.readFileSync(path.join(__dirname, "..", "..", "icon-192.png"));
  await page.setInputFiles("#chatPhoto", { name: `photo-${i}.png`, mimeType: "image/png", buffer: png }); await page.waitForTimeout(800);
  verifier(await nbMsgs(page) === avant + 4, quoi + ` essai ${i} : la photo n'est pas partie`);
  await page.click('[data-act="chatoral"]'); await page.waitForTimeout(1300);
  const rec = await page.$(".chatrec");
  verifier(rec, quoi + ` essai ${i} : l'enregistrement oral ne démarre pas`);
  if (rec) { await controler(page, quoi + ` essai ${i} (enregistrement oral)`);
    await page.click('[data-act="chatoralstop"]:not([data-annuler])'); await page.waitForTimeout(900);
    verifier(await nbMsgs(page) === avant + 5, quoi + ` essai ${i} : le message oral n'est pas parti`); }
  await page.waitForTimeout(300);
  await controler(page, quoi + ` essai ${i} (après les envois)`);
}

(async () => {
  const serveur = await demarrer(0), base = "http://127.0.0.1:" + serveur.address().port;
  const nav = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
  try {
    for (const app of Object.keys(APPAREILS).filter(a => !SEUL || a === SEUL)) {
      /* ---------- élève ---------- */
      { const { ctx, page } = await ouvrir(nav, base, "eleve", app);
        if (app !== "ordinateur") { await page.locator('[data-act="drawer"]:visible').first().click(); await page.waitForTimeout(500); }
        verifier(await page.$('.drawer a[href="#/chat"]'), `${app} élève : lien Discussion absent du menu`);
        await capture(page, `${app}-eleve-menu`);
        await aller(page, "#/chat"); await controler(page, `${app} élève, liste des cours`); await capture(page, `${app}-eleve-cours`);
        await aller(page, "#/chat/tle"); await controler(page, `${app} élève, chat de la classe`); await capture(page, `${app}-eleve-classe`);
        await controlerDefilement(page, `${app} élève, chat de la classe`);
        for (let i = 1; i <= 3; i++) await essayerChamps(page, `${app} élève, classe`, i);
        await controlerClavier(page, `${app} élève, classe`);
        await controlerDefilement(page, `${app} élève, classe après les envois`);
        await capture(page, `${app}-eleve-classe-apres`);
        await aller(page, "#/chat/tle/prive"); await controler(page, `${app} élève, privé`); await capture(page, `${app}-eleve-prive`);
        await controlerDefilement(page, `${app} élève, privé`);
        for (let i = 1; i <= 3; i++) await essayerChamps(page, `${app} élève, privé`, i);
        verifier(!(await page.$(".chattrash, [data-act=chateff]")), `${app} élève : un bouton pour effacer est visible`);
        await capture(page, `${app}-eleve-prive-apres`);
        await ctx.close(); }
      /* ---------- prof ---------- */
      { const { ctx, page } = await ouvrir(nav, base, "prof", app);
        await aller(page, "#/chat/tle"); await controler(page, `${app} prof, chat de la classe`); await capture(page, `${app}-prof-classe`);
        await controlerDefilement(page, `${app} prof, chat de la classe`);
        for (let i = 1; i <= 3; i++) await essayerChamps(page, `${app} prof, classe`, i);
        await controlerClavier(page, `${app} prof, classe`);
        await capture(page, `${app}-prof-classe-apres`);
        await aller(page, "#/chat/tle/eleves"); await controler(page, `${app} prof, liste des élèves`); await capture(page, `${app}-prof-eleves`);
        await aller(page, "#/chat/tle/" + E1); await controler(page, `${app} prof, privé`); await capture(page, `${app}-prof-prive`);
        await controlerDefilement(page, `${app} prof, privé`);
        for (let i = 1; i <= 3; i++) await essayerChamps(page, `${app} prof, privé`, i);
        /* effacer un message (3 fois) */
        for (let i = 1; i <= 3; i++) {
          const id = await page.evaluate(() => { const L = [...document.querySelectorAll("#chatListe .chatmsg")]; return L.length ? L[L.length - 1].dataset.id : null; });
          if (!id) break;
          const n0 = await nbMsgs(page);
          await page.hover(`#chatListe .chatmsg[data-id='${id}']`); await page.click(`#chatListe .chatmsg[data-id='${id}'] .chattrash`); await page.waitForTimeout(200);
          await controler(page, `${app} prof, confirmation d'effacement d'un message`);
          if (i === 1) await capture(page, `${app}-prof-effacer-message`);
          await page.click('[data-act="chatsupprok"]'); await page.waitForTimeout(400);
          verifier(await nbMsgs(page) === n0 - 1, `${app} prof : effacement du message ${i} raté`);
        }
        await page.click('.chatavec [data-act="chateff"]'); await page.waitForTimeout(200);
        await controler(page, `${app} prof, confirmation « Effacer la conversation »`); await capture(page, `${app}-prof-effacer-conv`);
        await page.click('.chatavec [data-act="chateffnon"]'); await page.waitForTimeout(200);
        verifier(await page.$('.chatavec [data-act="chateff"]'), `${app} prof : « Non » ne referme pas la confirmation`);
        await page.click('.chatavec [data-act="chateff"]'); await page.waitForTimeout(200);
        await page.click('.chatavec [data-act="chateffok"]'); await page.waitForTimeout(900);
        verifier(!(await page.evaluate(u => window.__PP_BOUCHON.DB.chat_messages.some(m => m.eleve === u), E1)), `${app} prof : conversation non effacée`);
        await page.click('[data-act="chatselmode"]'); await page.waitForTimeout(300);
        await controler(page, `${app} prof, sélection`);
        await page.click('[data-act="chatsel"]'); await page.waitForTimeout(200);
        await page.click('.chatselbar [data-act="chateff"]'); await page.waitForTimeout(200);
        await controler(page, `${app} prof, confirmation de la sélection`); await capture(page, `${app}-prof-selection`);
        await page.click('.chatselbar [data-act="chateffnon"]'); await page.waitForTimeout(200);
        await page.click('.chatselbar [data-act="chatselmode"]'); await page.waitForTimeout(200);
        verifier(!(await page.$('[data-act="chatsel"]')), `${app} prof : « Terminé » ne ferme pas la sélection`);
        await ctx.close(); }
    }
  } catch (e) { erreurs.push("l'audit s'est arrêté : " + (e.stack || e.message || e)); }
  await nav.close(); serveur.close();
  console.log((SEUL ? "(contrôle partiel : appareil « " + SEUL + " » seulement) " : "") + ok + " vérifications réussies" + (erreurs.length ? ", " + erreurs.length + " échec(s) :\n - " + [...new Set(erreurs)].join("\n - ") : ", aucune erreur."));
  process.exit(erreurs.length ? 1 : 0);
})();
