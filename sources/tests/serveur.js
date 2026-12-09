/* =====================================================================
   PhysiquePro · petit serveur local pour les tests
   ---------------------------------------------------------------------
   Sert les fichiers du dépôt. La page d'accueil (/ ou /index.html) est
   une COPIE d'index.html, transformée à la volée :
     - supabase-js (bibliotheques/supabase-js-…) remplacé par sources/tests/faux-supabase.js ;
     - msal-browser (bibliotheques/msal-browser-…) remplacé par sources/tests/faux-msal.js.
   Le vrai index.html n'est jamais modifié. Pour essayer les deux VRAIES bibliothèques
   avec la règle de sécurité du site : /__vraies-bibliotheques.html (page fabriquée ici
   à partir d'index.html : sa règle CSP et ses deux balises, rien d'autre).

   Utilisation seule (pour regarder le site avec les fausses données) :
     node sources/tests/serveur.js
   puis ouvrir http://localhost:8123/?role=eleve (ou ?role=prof, ?role=visiteur)
   ===================================================================== */
"use strict";
const http = require("http"), fs = require("fs"), path = require("path");

const RACINE = path.resolve(__dirname, "..", "..");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json",
  ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json", ".txt": "text/plain; charset=utf-8" };

/* les deux balises d'index.html (depuis le 09/12/2026, les deux bibliothèques sont dans le dépôt) */
const BALISE_SUPABASE = /<script src="bibliotheques\/supabase-js-[^"]*"><\/script>/, BALISE_MSAL = /<script(?: async)? src="bibliotheques\/msal-browser-[^"]*"><\/script>/;

function indexDeTest() {
  let h = fs.readFileSync(path.join(RACINE, "index.html"), "utf8");
  const avant = h;
  h = h.replace(BALISE_SUPABASE, '<script src="sources/tests/faux-supabase.js"></script>');
  h = h.replace(BALISE_MSAL, '<script src="sources/tests/faux-msal.js"></script>');
  if (!h.includes("faux-supabase.js") || !h.includes("faux-msal.js")) throw new Error("index.html : balises supabase-js ou msal-browser introuvables, le bouchon ne peut pas être branché");
  if (h === avant) throw new Error("index.html n'a pas été transformé");
  return h;
}

/* une page presque vide : la règle CSP d'index.html et ses deux balises de bibliothèques, telles quelles (sans « async », pour savoir quand elles ont fini) */
function vraiesBibliotheques() {
  const h = fs.readFileSync(path.join(RACINE, "index.html"), "utf8");
  const csp = h.match(/<meta http-equiv="Content-Security-Policy"[^>]*>/), s = h.match(BALISE_SUPABASE), m = h.match(BALISE_MSAL);
  if (!csp || !s || !m) throw new Error("index.html : règle CSP ou balises supabase-js / msal-browser introuvables");
  return '<!doctype html><html lang="fr"><head><meta charset="utf-8">' + csp[0] + '<title>Vraies bibliothèques</title></head><body>' + s[0] + m[0].replace("<script async ", "<script ") + '</body></html>';
}

function demarrer(port) {
  const serveur = http.createServer((req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      let p = decodeURIComponent(url.pathname);
      if (p === "/" || p === "/index.html") { res.writeHead(200, { "Content-Type": TYPES[".html"], "Cache-Control": "no-store" }); res.end(indexDeTest()); return; }
      if (p === "/__vraies-bibliotheques.html") { res.writeHead(200, { "Content-Type": TYPES[".html"], "Cache-Control": "no-store" }); res.end(vraiesBibliotheques()); return; }
      const f = path.normalize(path.join(RACINE, p));
      if (!f.startsWith(RACINE + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); res.end("introuvable : " + p); return; }
      res.writeHead(200, { "Content-Type": TYPES[path.extname(f).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-store" });
      fs.createReadStream(f).pipe(res);
    } catch (e) { res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" }); res.end(String(e.message || e)); }
  });
  return new Promise((ok, ko) => { serveur.once("error", ko); serveur.listen(port || 0, "127.0.0.1", () => ok(serveur)); });
}

module.exports = { demarrer, indexDeTest, vraiesBibliotheques };

if (require.main === module) {
  const port = Number(process.argv[2]) || 8123;
  demarrer(port).then(() => console.log("PhysiquePro (données fictives) : http://localhost:" + port + "/?role=eleve  |  ?role=prof  |  ?role=visiteur"));
}
