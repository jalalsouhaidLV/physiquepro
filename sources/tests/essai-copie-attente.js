"use strict";
const { demarrer } = require("./serveur");
const { chromium, devices } = require("playwright");
(async () => {
  const srv = await demarrer(0), base = "http://127.0.0.1:" + srv.address().port;
  const nav = await chromium.launch(); let ok = true; const err = [];
  for (const tel of [false, true]) {
    const ctx = await nav.newContext(tel ? { ...devices["iPhone 13"], serviceWorkers: "block" } : { viewport: { width: 1280, height: 860 }, serviceWorkers: "block" });
    await ctx.addInitScript(() => { window.__PP_ROLE = "eleve"; window.__PP_DONNEES = DB => { window.__DB = DB; DB.copies = []; }; });
    const page = await ctx.newPage();
    page.on("pageerror", e => err.push(String(e)));
    await ctx.route("**/*", r => { const u = new URL(r.request().url()); if (u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:") return r.continue(); if (/sharepoint/.test(u.hostname)) return r.fulfill({ status: 200, contentType: "text/html", body: "copie" }); return r.fulfill({ status: 200, body: "" }); });
    await page.goto(base + "/#/devoir/1"); await page.waitForTimeout(2500);
    const txt = await page.innerText("#app");
    const a = /se prépare/.test(txt); console.log((tel ? "tél" : "ordi") + " carte « se prépare » :", a); ok = ok && a;
    await page.click('[data-act="copieattente"]'); await page.waitForTimeout(1200);
    const m = await page.$("text=Ta copie arrive"); console.log("  fenêtre « Ta copie arrive » :", !!m); ok = ok && !!m;
    for (const p of ctx.pages()) if (p !== page) await p.close();
    await page.evaluate(() => window.__DB.copies.push({ id: 9, classe_id: "tle", objet: "devoir", objet_id: 1, source: "OD-FICHE", eleve_email: "lv.eleve.test@lycee-verdun.edu.lb", nom: "Fiche ondes.docx", od_id: "X", web: "https://exemple.sharepoint.com/macopie", fichier: "https://exemple.sharepoint.com/f.docx", cree_le: new Date().toISOString() }));
    await page.evaluate(() => { const c = window.__DB.copies[0]; if (!c.eleve_email) c.eleve_email = (window.__PP_BOUCHON && window.__PP_BOUCHON.email) || ""; });
    const em = await page.evaluate(() => window.__DB.copies[0].eleve_email); console.log("  email :", em);
    const pop = tel ? null : ctx.waitForEvent("page", { timeout: 5000 }).catch(() => null);
    await page.click('.modal [data-act="copieattente"]'); await page.waitForTimeout(1500);
    if (tel) { const w = await page.$("text=Écrire dans ta copie"); console.log("  fenêtre appli Word :", !!w); ok = ok && !!w; }
    else { const p = await pop; if (p) await p.waitForTimeout(800); const u = p ? p.url() : ""; console.log("  onglet ouvert :", u); ok = ok && /macopie/.test(u); }
    await ctx.close();
  }
  console.log(err.length ? "ERREURS " + err.join("\n") : "pas d'erreur JS", ok ? "→ OK" : "→ ÉCHEC");
  await nav.close(); srv.close && srv.close(); process.exit(ok && !err.length ? 0 : 1);
})();
