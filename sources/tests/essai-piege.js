"use strict";
/* =====================================================================
   PhysiquePro · PREUVE DU CONTRÔLE COMPLET PAR LE PIÈGE (10/12/2026)
   ---------------------------------------------------------------------
   Le contrôle complet (audit-complet.js) ouvre ce qui est replié dans les
   pages (blocs repliables, autres onglets, lignes à déplier, texte d'une
   annonce, fenêtre « Écrire dans ta copie », travail d'un élève côté
   professeur), repeint chaque page dans les cinq couleurs de cours et,
   depuis le 10/12/2026 au soir, ouvre chaque fenêtre qu'un bouton ouvre
   (fenêtres ordinaires, Coin Perso et ses palettes, écran partagé,
   recherche, accessibilité, laboratoires, visite guidée étape par étape,
   image agrandie, simulation en plein écran). Depuis le 11/12/2026, il mesure
   aussi l'intérieur des simulations du site (pages à part, dans leur cadre)
   et chaque carte « du jour » de l'accueil, affichée à son tour.
   Ce script prouve qu'il le fait vraiment : il glisse un défaut connu, un
   « piège », dans chacun de ces contenus, puis lance le VRAI contrôle, sans
   le modifier. Chaque contenu que le contrôle dit avoir ouvert doit rendre
   son piège : sinon il l'a ouvert sans le mesurer.
   - Piège de texte : le mot « undefined », que la mesure signale comme
     « valeur brute », posé dans chaque contenu replié et au bout de chaque
     fenêtre (les racines de fenêtre sont lues dans le contrôle : FENETRES),
     au bout de chaque simulation du site, au bout du bloc des cartes du jour
     et dans la carte du défi une fois la réponse donnée.
   - Piège de couleur : un texte écrit dans la couleur du cours sur un fond
     de la même couleur (contraste 1), posé dans le premier bloc coloré
     affiché de la page. Chacune des cinq couleurs de cours doit le
     signaler (« contraste mesuré ») ; de même pour la couleur des bannières.
   Lancer depuis la racine du dépôt, seul (3 écrans : téléphone d'élève,
   ordinateur d'élève, ordinateur de professeur ; la durée est écrite à la fin) :
     NODE_PATH=$(npm root -g) node sources/tests/essai-piege.js
   PP_AUDIT_PAGES='^/devoir' ne rejoue que certaines pages (preuve partielle).
   Code de sortie 1 si un contenu ouvert n'a pas rendu son piège, si une
   sorte de contenu replié n'a été ouverte sur aucun des trois écrans, ou si
   moins de 56 sortes de fenêtres ont été ouvertes (59 le 10/12/2026).
   À relancer chaque fois que le contrôle complet apprend à ouvrir autre chose
   (ajouter alors son piège dans « poser », plus bas).
   ===================================================================== */
const path = require("path"), fs = require("fs");
const AUDIT = path.join(__dirname, "audit-complet.js");
const fils = /^--ecran=([\w-]+)$/.exec(process.argv[2] || "");
/* les racines des fenêtres que le contrôle sait reconnaître : lues dans le contrôle lui-même */
const RACINES = Object.keys(JSON.parse(/const FENETRES = (\{[\s\S]*?\});/.exec(fs.readFileSync(AUDIT, "utf8"))[1])).join(", ");
/* les boutons qui ne font que changer la page (partie B du niveau 3) : lus dans le contrôle lui-même */
const MONTRE_L = /\n  montre: "([^"]+)"/.exec(fs.readFileSync(AUDIT, "utf8"))[1].split(" ");

/* ----- le piège : ce script est exécuté dans chaque page, avant le site ----- */
const PIEGE = ([RACINES, MONTRE_L]) => {
  /* un bouton qui ne fait que changer la page (« montré ») : un piège au bout de la page tant que la page n'est pas rechargée ;
     le piège d'un bouton touché avant est retiré, car la mesure ne signale que le PREMIER texte suspect qu'elle lit */
  let montre = null;
  document.addEventListener("click", ev => { const b = ev.target.closest && ev.target.closest("[data-act]"); if (b) montre = MONTRE_L.includes(b.dataset.act) ? b.dataset.act : null; setTimeout(() => poser(), 150); }, true);   /* un simple changement de classe (carte retournée, fiche ouverte) ne passe pas par l'observateur */   /* tout autre bouton touché remet la page « comme avant » : pas de piège dans les onglets et les élèves */
  const COURS = /^var\(--(pc|snt|si|tech|pix)\)$/, BANNIERE = /^var\(--b-(pc|snt|si|tech|pix)\)$/;
  const affiche = x => x.getBoundingClientRect().width > 0 && (!x.checkVisibility || x.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
  const poser = () => {
    /* l'intérieur d'une simulation du site (page à part, dans son cadre ou seule) : un piège au bout du document, rien d'autre */
    if (/\/simulations\/.+\.html$/.test(location.pathname)) { const b = document.body; if (b && !b.querySelector(":scope > .pp-piege")) { const s = document.createElement("span"); s.className = "pp-piege"; s.textContent = " piège undefined simulation "; b.appendChild(s); } return; }
    const mk = (parent, nom) => { if (!parent || parent.querySelector(":scope > .pp-piege")) return; const s = document.createElement("span"); s.className = "pp-piege"; s.textContent = " piège undefined " + nom + " "; parent.appendChild(s); };
    /* blocs repliables : seulement ceux qui sont fermés. Un bloc ouvert d'office fait partie de la page ; la mesure ne signale
       que le PREMIER texte suspect qu'elle lit, et son piège cacherait celui d'un onglet ou du travail d'un élève. */
    document.querySelectorAll("#app details, .modal details").forEach(d => { if (!d.open) mk(d, "details." + (d.classList[0] || "?")); });
    document.querySelectorAll("#app .workd").forEach(d => mk(d, "ligne travaux"));
    document.querySelectorAll("#app .suividetail").forEach(d => mk(d, "ligne suivi"));
    document.querySelectorAll("#app .post.composer").forEach(d => mk(d, "annonce"));
    document.querySelectorAll(".modal").forEach(d => { if (d.querySelector(".wordaide")) mk(d, "fenêtre copie Word"); });
    /* fenêtres ouvertes par un bouton : un piège au bout de chacune (la fenêtre « Écrire dans ta copie » garde le sien, posé juste au-dessus) */
    document.querySelectorAll(RACINES).forEach(d => mk(d, "fenêtre"));
    /* les cartes « du jour » affichées une à une (page à part du contrôle, qui la marque par __PP_CARTES) : un piège au bout du
       bloc des cartes, et un autre dans la carte du défi une fois la réponse donnée (elle est alors mesurée seule) */
    if (window.__PP_CARTES) { mk(document.querySelector(".decouvertes"), "carte du jour"); const d = document.querySelector("#decDefi"); if (d && d.querySelector(".defiopt[disabled]")) mk(d, "carte défi"); }
    /* autre onglet, travail d'un élève : la page entière est mesurée dans cet état ; le piège est posé au bout de la page tant
       que l'état dure, et retiré quand la page revient à son état de départ */
    let S = null; try { S = window.__ppTest.etat(); } catch (_) {}
    const pg = document.querySelector("#app .page"), h = location.hash;
    if (S && pg) {
      const etat = /^#\/devoir\//.test(h) && S.prof && (S.ptab || "travaux") !== "travaux" ? "onglet ptab" : /^#\/devoir\//.test(h) && S.prof && S.sel ? "élève"
        : /^#\/todo/.test(h) && S.todoTab !== "attribues" ? "onglet todotab" : /^#\/physique/.test(h) && (S.phyOng || "phys") !== "phys" ? "onglet phyong" : "";
      const vieux = pg.querySelector(":scope > .pp-piege"); if (vieux && !etat) vieux.remove(); else if (etat) mk(pg, etat);
    }
    if (montre) { const pg2 = document.querySelector("#app .page") || document.querySelector("#app"); const v = document.querySelector(".pp-piege-m");
      if (pg2 && (!v || v.dataset.m !== montre || !pg2.contains(v))) { if (v) v.remove(); const s = document.createElement("span"); s.className = "pp-piege-m";   /* pas « pp-piege » : le piège des onglets retirerait celui-ci, qui serait reposé aussitôt, sans fin */ s.dataset.m = montre; s.textContent = " piège undefined montré " + montre + " "; pg2.insertBefore(s, pg2.firstChild); }   /* en tête de page : la mesure ne signale que le premier texte suspect, et un autre piège (bloc replié) le cacherait */ }
    /* couleurs de cours : un seul piège par page et par sorte (couleur du cours, couleur de la bannière), dans le premier bloc
       affiché qui porte une des cinq couleurs (les mêmes blocs que ceux que le contrôle repeint) */
    for (const [v, re, cl, nom] of [["--c", COURS, "pp-piege-c", "piège couleur"], ["--bb", BANNIERE, "pp-piege-b", "piège bannière"]]) {
      if (document.querySelector("." + cl)) continue;
      const hote = [...document.querySelectorAll("#app [style*='" + v + ":']")].find(x => re.test(x.style.getPropertyValue(v).trim()) && affiche(x));
      if (!hote) continue;
      const s = document.createElement("span"); s.className = cl; s.textContent = nom; s.style.cssText = "color:var(" + v + ");background:var(" + v + ");font-size:14px;font-weight:400;opacity:1"; hote.appendChild(s);
    }
  };
  new MutationObserver(() => poser()).observe(document, { childList: true, subtree: true });
};

if (fils) {
  /* un écran : le vrai contrôle, lancé tel quel ; seul le navigateur qu'il ouvre reçoit le piège */
  const pw = require("playwright");
  const lancer = pw.chromium.launch.bind(pw.chromium);
  pw.chromium.launch = async (...a) => { const nav = await lancer(...a), nc = nav.newContext.bind(nav);
    nav.newContext = async o => { const ctx = await nc(o); await ctx.addInitScript(PIEGE, [RACINES, MONTRE_L]); return ctx; }; return nav; };
  process.argv = [process.argv[0], AUDIT, "@" + fils[1]];
  require(AUDIT);
} else {
  const DEBUT = Date.now();
  const ECRANS = ["iphone-13", "eleve-1280", "prof-1280"];
  const { execFile } = require("child_process");
  const un = ecran => new Promise(ok => execFile(process.execPath, [__filename, "--ecran=" + ecran], { maxBuffer: 1 << 28, env: process.env },
    (e, out) => { try { ok(JSON.parse(out.slice(out.indexOf("[")))); } catch (_) { console.error("écran " + ecran + " : échec", e || ""); ok(null); } }));
  /* les sortes de contenu replié que le contrôle doit ouvrir : lues dans le contrôle lui-même */
  const ATTENDUS = JSON.parse(/const REPLIES_ATTENDUS = (\[[\s\S]*?\]);/.exec(fs.readFileSync(AUDIT, "utf8"))[1]);
  const sorte = el => el.replace(/^(élève|ligne travaux) .*/, "$1").replace(/^fenêtre (?!copie Word$).*/, "fenêtre").replace(/^simulation .*/, "simulation").replace(/^carte du jour \(défi .*/, "carte défi");
  /* niveau 3 : ces trois sortes doivent avoir été ouvertes sur au moins un des trois écrans */
  const ATTENDUS3 = ["simulation", "carte du jour", "carte défi"];
  const fenetres = new Set();                                                           /* les noms des fenêtres ouvertes, tous écrans confondus */
  Promise.all(ECRANS.map(un)).then(ls => {
    let faux = 0; const ouvertes = new Set();
    ls.forEach((l, i) => {
      const ecran = ECRANS[i];
      if (!l) { faux++; console.log("== écran " + ecran + " : le contrôle n'a pas rendu de résultat"); return; }
      const texte = l.filter(r => r.f === "valeur brute" && /piège undefined/.test(r.t));
      const nomPiege = r => (/piège undefined (details\.[\w?-]+|onglet \w+|ligne \w+|fenêtre copie Word|fenêtre|annonce|élève|simulation|carte défi|carte du jour|montré \w+)/.exec(r.t) || [])[1] || "?";
      const ouverts = l.filter(r => r.f === "(ouvert)" && !/^couleur de cours /.test(r.el));
      /* un contenu ouvert a rendu son piège si la même page, dans le même état, signale le piège de sa sorte */
      const rendu = o => texte.some(r => r.page === o.page && r.etat === o.etat && nomPiege(r) === sorte(o.el));
      const k = {}; ouverts.forEach(o => { const n = sorte(o.el); ouvertes.add(n); k[n] = k[n] || [0, 0]; k[n][0]++; if (rendu(o)) k[n][1]++; if (n === "fenêtre") fenetres.add(o.el.slice(8).replace(/ > .*| étape$/, "")); });
      /* Une seule exception, dite ici : la page préparée « /outils ~modifie » clique elle-même « Ajouter un outil » pour s'ouvrir (la
         préparation PREPARATIONS.modifie du contrôle), puis le contrôle y clique de nouveau : le piège de ce bouton est déjà posé
         depuis la préparation et la deuxième mesure ne le revoit pas. Le bouton « Ajouter un outil » est prouvé sur les autres pages. */
      const manque = ouverts.filter(o => !rendu(o) && !(o.page === "/outils ~modifie" && o.el === "montré adadd")); faux += manque.length;
      console.log("== écran " + ecran + " : " + ouverts.length + " contenus ouverts, " + (ouverts.length - manque.length) + " pièges rendus");
      Object.keys(k).sort().forEach(n => console.log("   " + n.padEnd(22) + " ouvert ×" + String(k[n][0]).padEnd(4) + " piège rendu ×" + k[n][1]));
      manque.forEach(o => console.log("   XX sans piège rendu : " + o.page + " [" + o.etat + "] " + o.el));
      l.filter(r => /ne s'ouvre pas|redessiné|ne se déplie pas/.test(r.f)).forEach(r => console.log("   XX " + r.f + " : " + r.page + " [" + r.etat + "] " + r.el));
      faux += l.filter(r => /ne s'ouvre pas|redessiné|ne se déplie pas/.test(r.f)).length;
      /* couleurs : pour chaque page où le piège est affiché (signalé sur la page de départ), les cinq couleurs doivent l'être */
      for (const [nom, titre] of [["piège couleur", "couleur du cours"], ["piège bannière", "couleur de la bannière"]]) {
        const c = l.filter(r => /^contraste mesuré/.test(r.f) && r.t.includes(nom) && (r.etat === "page" || /^couleur de cours:/.test(r.etat)));
        const pages = [...new Set(c.filter(r => r.etat === "page").map(r => r.page))];
        const teintes = p => new Set(c.filter(r => r.page === p).map(r => (/\((#[0-9a-f]{6}) sur /.exec(r.t) || [])[1]));
        const incompletes = pages.filter(p => teintes(p).size !== 5);
        console.log("   " + titre + " : piège affiché dans " + pages.length + " page" + (pages.length > 1 ? "s" : "") + ", les cinq couleurs signalées dans " + (pages.length - incompletes.length));
        incompletes.forEach(p => console.log("   XX " + titre + " : " + p + " n'a signalé que " + [...teintes(p)].join(", ")));
        faux += incompletes.length; if (!pages.length) { faux++; console.log("   XX " + titre + " : le piège n'a été affiché dans aucune page"); }
      }
      const repeintes = new Set(l.filter(r => r.f === "(ouvert)" && /^couleur de cours /.test(r.el)).map(r => r.page)).size;
      console.log("   pages repeintes dans les cinq couleurs : " + repeintes);
      l.filter(r => r.f === "(ouvert)" && /^couleur de cours /.test(r.el)).forEach(r => ouvertes.add(r.el));
    });
    const jamais = process.env.PP_AUDIT_PAGES ? [] : ATTENDUS.concat(ATTENDUS3).filter(n => !ouvertes.has(n));
    jamais.forEach(n => console.log("XX sorte de contenu replié ouverte sur aucun des trois écrans : " + n)); faux += jamais.length;
    console.log("\nFenêtres ouvertes sur ces trois écrans : " + fenetres.size + " sortes (" + [...fenetres].sort().join(", ") + ").");
    /* 59 sortes le 10/12/2026 : en dessous de 56, le contrôle a cessé d'ouvrir des fenêtres qu'il ouvrait (relever ce plancher quand il en ouvre de nouvelles) */
    if (!process.env.PP_AUDIT_PAGES && fenetres.size < 56) { faux++; console.log("XX moins de 56 sortes de fenêtres ouvertes : le contrôle n'ouvre plus tout ce qu'il ouvrait"); }
    console.log("Durée : " + Math.round((Date.now() - DEBUT) / 60000) + " min.");
    console.log("BILAN : " + (faux ? faux + " défaut(s) de preuve : le contrôle ne mesure pas tout ce qu'il ouvre." : "chaque contenu ouvert a rendu son piège" + (process.env.PP_AUDIT_PAGES ? " (preuve partielle : pages « " + process.env.PP_AUDIT_PAGES + " » seulement)." : ", et les " + ATTENDUS.length + " sortes de contenu replié ont été ouvertes.")));
    process.exit(faux ? 1 : 0);
  });
}
