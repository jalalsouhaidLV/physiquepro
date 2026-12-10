"use strict";
/* =====================================================================
   PhysiquePro · ESSAI DE LA MESURE DU CONTRASTE DU CONTRÔLE COMPLET (10/12/2026)
   ---------------------------------------------------------------------
   Le contrôle complet (audit-complet.js, mesure 9, famille « contraste
   mesuré ») calcule lui-même le contraste des textes, parce que l'outil axe
   en laisse de côté sans le dire. Ce script essaie cette mesure sur une page
   fabriquée exprès : chaque cas dit s'il doit être signalé ou non, et sous
   quelle famille (chiffre seul d'une pastille, exemple en gris d'un champ
   vide, texte tapé dans un champ, dégradé clair ou foncé, photo, quadrillage
   léger, texte adouci, grand texte, bouton éteint, texte pour lecteur
   d'écran, fond dessiné par ::before, image posée derrière le texte, texte
   écrit par la feuille de style elle-même…).
   Lancer depuis la racine du dépôt (quelques secondes) :
     NODE_PATH=$(npm root -g) node sources/tests/essai-contraste.js
   (un autre fichier à essayer peut être donné en argument).
   Doit finir par « BILAN : 33 cas justes, 0 faux, sur 33 ».
   À relancer chaque fois que la mesure 9 change ; un nouveau cas de figure
   se décrit par une ligne de plus dans CAS.
   ===================================================================== */
const fs = require("fs");
const { chromium } = require("playwright");
const src = fs.readFileSync(process.argv[2] || require("path").join(__dirname, "audit-complet.js"), "utf8");
const debut = src.indexOf("function mesurer("), fin = src.indexOf("\n}\n", debut) + 2;
const MESURER = src.slice(debut, fin);
const POINT = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
/* [id, html, famille attendue ou null] */
const CAS = [
  ["c1", `<span id="c1" style="background:#F07A6C;color:#fff;font-size:10px;padding:2px 6px">5</span>`, "contraste mesuré"],
  ["c2", `<span id="c2" style="background:#F07A6C;color:#04141A;font-size:10px;padding:2px 6px">5</span>`, null],
  ["c3", `<div style="background:#0A161B;padding:8px"><input id="c3" placeholder="Ton message" style="background:transparent;border:1px solid #223C47;color:#E3EEF2"></div>`, "contraste mesuré (exemple en gris)"],
  ["c4", `<div style="background:#0A161B;padding:8px"><input id="c4" class="ph" placeholder="Ton message" style="background:transparent;border:1px solid #223C47;color:#E3EEF2"></div>`, null],
  ["c5", `<div style="background:#0F2028;padding:8px"><input id="c5" value="12,5" style="background:transparent;border:1px solid #223C47;color:#37474F"></div>`, "contraste mesuré (champ)"],
  ["c5b", `<div style="background:#0F2028;padding:8px"><input id="c5b" value="12,5" style="background:transparent;border:1px solid #223C47;color:#E3EEF2"></div>`, null],
  ["c6", `<div id="c6" style="background-image:linear-gradient(90deg,#116482,#9AD0E0);color:#fff;padding:8px">Texte sur un dégradé clair</div>`, "contraste mesuré (sur dégradé)"],
  ["c7", `<div id="c7" style="background-image:linear-gradient(90deg,#116482,#0F5A75);color:#fff;padding:8px">Texte sur un dégradé foncé</div>`, null],
  ["c8", `<div id="c8" style="background:#fff url(${POINT});color:#ccc;padding:8px">Texte sur une photo</div>`, null],
  ["c9", `<div id="c9" style="background-color:#3A7F2A;background-image:linear-gradient(rgba(255,255,255,.09) 1px,transparent 1px);background-size:16px 16px;color:#fff;padding:8px">Texte sur un quadrillage léger</div>`, null],
  ["c9b", `<div style="background-color:#3A7F2A;background-image:linear-gradient(rgba(255,255,255,.09) 1px,transparent 1px);background-size:16px 16px;color:#fff;padding:8px"><p id="c9b" style="margin:0;opacity:.92;font-size:14px">Texte adouci sur le même quadrillage</p></div>`, "contraste mesuré"],
  ["c10", `<div id="c10" style="background:#fff;color:#8A8A8A;font-size:24px">Grand texte de 24 px</div>`, null],
  ["c11", `<div id="c11" style="background:#fff;color:#8A8A8A;font-size:18.66px;font-weight:700">Texte gras de 18,66 px</div>`, null],
  ["c12", `<div id="c12" style="background:#fff;color:#8A8A8A;font-size:18px;font-weight:700">Texte gras de 18 px</div>`, "contraste mesuré"],
  ["c13", `<div id="c13" style="background:#fff;color:rgba(0,0,0,.4);font-size:14px">Texte à demi transparent</div>`, "contraste mesuré"],
  ["c14", `<div style="background:#fff"><div style="opacity:.5"><span id="c14" style="color:#000;font-size:14px">Texte dans un bloc à demi transparent</span></div></div>`, "contraste mesuré"],
  ["c15", `<div style="background:#fff;position:relative;height:40px"><img alt="" src="${POINT}" style="position:absolute;left:0;top:0;width:100%;height:100%"><span id="c15" style="position:relative;color:#ccc;font-size:14px">Texte posé sur une image voisine</span></div>`, null],
  ["c16", `<button id="c16" disabled style="background:#fff;color:#ccc;border:1px solid #ccc">Bouton éteint</button>`, null],
  ["c17", `<span id="c17" class="vh" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);color:#fff;background:#fff">Texte pour lecteur d'écran</span>`, null],
  ["c18", `<div class="fondavant" style="position:relative;padding:8px"><span id="c18" style="position:relative;color:#ccc;font-size:14px">Texte sur un fond dessiné par ::before</span></div>`, null],
  ["c20", `<div style="background:#0F2028;padding:8px"><select id="c20" style="background:transparent;color:#37474F;border:1px solid #223C47"><option>mètre</option></select></div>`, "contraste mesuré (champ)"],
  ["c21", `<span id="c21" style="display:inline-block;background:#81962C;color:#fff;font-size:20px;font-weight:500;padding:6px 12px">E</span>`, "contraste mesuré"],
  ["c22", `<span id="c22" style="display:inline-block;background:#81962C;color:#fff;font-size:20px;font-weight:700;padding:6px 12px">E</span>`, null],
  ["c23", `<div style="background:#0F2028;padding:8px"><div style="background:rgba(255,255,255,.5);padding:4px"><span id="c23" style="color:#fff;font-size:14px">Texte blanc sur un voile blanc à moitié</span></div></div>`, "contraste mesuré"],
  ["c24", `<div style="background:#116482;padding:8px"><small id="c24" style="color:#fff;opacity:.85;font-size:13px">Petit texte adouci sur la couleur d'accent</small></div>`, null],
  ["c25", `<div style="background:#B3500C;padding:8px"><small id="c25" style="color:#fff;opacity:.85;font-size:13px">Petit texte adouci sur l'ocre</small></div>`, "contraste mesuré"],
  ["c26", `<textarea id="c26" placeholder="Écris ici" style="background:#F0F4F9;border:1px solid #ccc"></textarea>`, "contraste mesuré (exemple en gris)"],
  ["c27", `<textarea id="c27" style="background:#F0F4F9;border:1px solid #ccc;color:#0B1F28">Texte tapé</textarea>`, null],
  /* textes écrits par la feuille de style (::before, ::after) : mesurés depuis le 10/12/2026 au soir */
  ["c28", `<div id="c28" class="psfaible" style="background:#fff;padding:8px;min-height:20px"></div>`, "contraste mesuré (texte de la feuille de style)"],
  ["c29", `<div id="c29" class="psbon" style="background:#fff;padding:8px;min-height:20px"></div>`, null],
  ["c30", `<div id="c30" class="psattr" data-ph="Ajoute les consignes pour les élèves" style="background:#FFF59D;padding:8px;min-height:20px"></div>`, "contraste mesuré (texte de la feuille de style)"],
  ["c31", `<span id="c31" class="psicone" style="background:#fff;color:#0B1F28">Fait</span>`, null],
  ["c32", `<div id="c32" class="psadouci" style="background:#fff;padding:8px;min-height:20px"></div>`, "contraste mesuré (texte de la feuille de style)"],
];
const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
  body{margin:0;padding:12px;background:#fff;color:#0B1F28;font:16px/1.4 sans-serif} body>*{margin:6px 0}
  .ph::placeholder{color:#8FA8B2;opacity:1}
  .fondavant::before{content:"";position:absolute;left:0;top:0;width:100%;height:100%;background:#333}
  .psfaible::before{content:"Écris ici ta réponse";color:#bbb}
  .psbon::before{content:"Écris ici ta réponse";color:#555}
  .psattr::before{content:attr(data-ph);color:#CDBE55}
  .psicone::before{content:"✓ ";color:#ddd}
  .psadouci::after{content:"glisse vers la droite";color:#000;opacity:.4}
</style></head><body>${CAS.map(c => "<div>" + c[1] + "</div>").join("\n")}</body></html>`;
(async () => {
  const nav = await chromium.launch(), page = await nav.newPage({ viewport: { width: 900, height: 2400 } });
  await page.setContent(html);
  const R = await page.evaluate("(" + MESURER + ")(" + JSON.stringify({ tel: false, zone: null, largeur: 900, seul: "contraste" }) + ")");
  /* à quel cas appartient chaque constat ? (le chemin donne l'identifiant de l'élément ou de son parent) */
  let ok = 0, ko = 0;
  for (const [id, , attendu] of CAS) {
    const trouves = R.filter(r => new RegExp("#" + id + "(\\b|$)").test(r.el.split(" > ").pop()));
    const bon = attendu ? trouves.length === 1 && trouves[0].f === attendu : trouves.length === 0;
    if (bon) ok++; else ko++;
    console.log((bon ? "OK  " : "XX  ") + id.padEnd(5) + (attendu ? "attendu : " + attendu : "attendu : rien").padEnd(48) + " obtenu : " + (trouves.map(r => r.f + " " + r.t).join(" ; ") || "rien"));
  }
  const autres = R.filter(r => !CAS.some(c => new RegExp("#" + c[0] + "(\\b|$)").test(r.el.split(" > ").pop())));
  autres.forEach(r => console.log("XX  constat hors des cas : " + r.f + " | " + r.el + " | " + r.t));
  console.log("BILAN : " + ok + " cas justes, " + (ko + autres.length) + " faux, sur " + CAS.length);
  await nav.close(); process.exit(ko + autres.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
