"use strict";
/* =====================================================================
   PhysiquePro · AUDIT COMPLET (audit final du 12/11/2026)
   ---------------------------------------------------------------------
   Passe TOUT le site au crible, famille de défauts par famille, au lieu
   de regarder quelques pages : plus de 750 pages sur 20 écrans (le compte
   exact est écrit à la fin ; prof ordinateur et téléphone, élève
   ordinateur, iPhone SE/13/paysage, Pixel 7, Galaxy, Android 320 px, mode
   sombre, et données à TEXTES TRÈS LONGS), avec chaque menu et chaque
   fenêtre ouverts.
   Familles : mot coupé en fin de ligne, texte rogné, page plus large que
   l'écran, élément qui sort de
   l'écran, texte < 12 px et cible < 44 px sur téléphone, boutons qui se
   chevauchent, menu hors de l'écran, accords (1 élèves…), « ... »,
   espace avant ? ! ; :, image sans alt, accessibilité axe-core (si
   installé : npm i axe-core dans sources/tests), erreurs JavaScript.
   Lancer depuis la racine du dépôt, seul (il occupe les 4 processeurs) :
     node sources/tests/audit-complet.js          (les 20 écrans, quatre à la
                                                   fois, les plus longs d'abord)
   Un seul écran : node sources/tests/audit-complet.js @prof-1280 (rend ses
   constats bruts, en JSON) ; un groupe d'écrans : a, b, c ou d.
   Résultat : liste des constats par famille ; code de sortie 1 s'il en reste.
   L'avant-dernière ligne donne la durée (la fiche du site garde la dernière mesurée).
   Depuis l'audit du 09/12/2026 : les pages de la Discussion (/chat…) sont dans la
   liste. Pendant une correction, on peut ne rejouer que certaines pages :
     PP_AUDIT_PAGES='^/chat' node sources/tests/audit-complet.js
   (expression régulière sur l'adresse de la page ; la dernière ligne dit alors
   « audit partiel » : avant une mise en ligne, c'est l'audit entier qui compte).
   De même pour les écrans : PP_AUDIT_ECRANS='^prof-' (expression régulière sur le
   nom de l'écran).
   Depuis le 10/12/2026 : chaque page est descendue en entier avant d'être
   mesurée. Les cartes qui apparaissent en douceur (39-effets.js) restent
   transparentes tant qu'on n'est pas descendu jusqu'à elles, et ce contrôle
   ne mesure que ce qui se voit : sans cela, le bas des longues pages
   (accueil, flux d'un cours, simulations) n'était plus regardé. Une carte
   encore transparente après la descente est signalée (« carte restée
   transparente »). Un mot composé qui passe à la ligne après son trait
   d'union n'est pas un « mot coupé ».
   Depuis le 10/12/2026 aussi : ce qui est replié DANS la page est ouvert et
   mesuré, comme le ferait un lecteur d'un seul geste : blocs repliables
   (« Découverte du jour » sur téléphone, « Publier aussi dans d'autres
   cours », aides, compétences, unités du clavier de physique), autres
   onglets (Instructions d'un devoir, « En retard » et « Terminés », fiches
   de physique), lignes à déplier (travaux d'un cours, suivi), texte d'une
   annonce, fenêtre « Écrire dans ta copie » sur téléphone, et travail d'un
   élève côté professeur (panneau de notation). La dernière ligne en donne
   le compte ; pendant un contrôle entier, une sorte qui n'a été ouverte
   nulle part est un constat (« contenu replié jamais ouvert »).
   Depuis le 10/12/2026 encore : (1) le contraste est aussi mesuré par ce
   contrôle lui-même (mesure 9, famille « contraste mesuré »), parce que
   l'outil axe laisse de côté, sans rien dire, un texte d'une seule lettre
   ou d'un seul chiffre (le « 5 » d'une pastille), un texte posé sur un
   motif, le texte d'un champ et l'exemple écrit en gris dans un champ
   vide ; (2) chaque page est repeinte dans les cinq couleurs de cours
   (les données d'essai n'en montrent que deux) et son contraste est mesuré
   de nouveau ; (3) les règles du mode sombre sont comparées deux à deux
   (famille « mode sombre : règle sans jumelle ») : le mode « Automatique »
   et le mode « Sombre » choisi dans le menu doivent dire la même chose.
   Depuis le 10/12/2026 au soir (« niveau 2 ») : les fenêtres qu'un bouton
   ouvre sont ouvertes et mesurées comme une page : fenêtres ordinaires
   (confirmations, nouveau cours, code du cours, thèmes, programmation,
   rendez-vous, message urgent…), Coin Perso (avec ses deux palettes et la
   ligne du lien), écran partagé, recherche, accessibilité, raccourcis
   AZERTY, élèves connectés, laboratoires, visite guidée (étape par étape),
   image agrandie, simulation en plein écran. Le contrôle ne touche que les
   boutons qui ne font qu'OUVRIR (liste OUVRE) et referme sans rien cliquer
   dans la fenêtre : rien n'est écrit, envoyé ni supprimé.
   - Pages préparées (« /page ~état », voir PREPARATIONS) : la page est mise
     dans un état que les données d'essai n'ont pas d'office (lien Teams,
     cours archivé, fichiers inutilisés, copie Word pas encore créée, image
     dans une question, page Outils modifiée) pour ouvrir les fenêtres rares.
   - Pendant un contrôle entier, chaque sorte de fenêtre que le site sait
     ouvrir (lue dans sources/build) doit avoir été ouverte au moins une
     fois, sauf celles de FENETRES_NON_OUVERTES, écrites à la fin avec leur
     raison (familles « fenêtre jamais ouverte », « fenêtre qui ne s'ouvre
     pas », « fenêtre hors de l'écran »).
   - Le contraste et la taille sont aussi mesurés pour les textes écrits par
     la feuille de style (::before et ::after), que rien d'autre ne lit.
   - Un panneau (Coin Perso, écran partagé) qui resserre la page doit lui
     laisser 560 px (« page trop serrée par un panneau ») et s'arrêter
     au-dessus de la barre du bas (« barre du bas cachée par un panneau »).
   Preuve que tout cela est vraiment mesuré : sources/tests/essai-piege.js
   (un défaut glissé dans chaque contenu ouvert) et essai-contraste.js.
   Ce que ce contrôle ne regarde pas encore : les états d'une page qu'un
   bouton change sans ouvrir de fenêtre (le verso d'une fiche de révision,
   le panneau d'un e-mail aux élèves, la visionneuse d'un fichier) et
   l'intérieur des simulations (dossier simulations/, pages à part).
   Faux positifs connus déjà écartés (voir FAUX_POSITIFS plus bas).
   ===================================================================== */
const path = require("path"), fs = require("fs");
const REPO = path.join(__dirname, "..", "..");
const { demarrer } = require(REPO + "/sources/tests/serveur");
const { chromium, devices } = require("playwright");
let AXE = null; try { AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8"); } catch (_) { console.log("(axe-core absent : contrôle d'accessibilité sauté — npm i axe-core dans sources/tests)"); }
const UID = "00000000-0000-4000-8000-000000000002";
/* les simulations du site (pages à part du dossier simulations/ch12) : chacune est mesurée de l'intérieur (niveau 3) */
const SIMS_LOCALES = fs.readdirSync(path.join(REPO, "simulations", "ch12")).filter(f => /\.html$/.test(f)).map(f => f.replace(/\.html$/, "")).sort();
const PAGES = {
  visiteur: ["/accueil", "/outils", "/simulations", "/physique", "/donnees"],
  eleve: ["/accueil", "/classe/tle", "/classe/tle/flux", "/classe/tle/travaux", "/classe/tle/personnes", "/classe/tle/notes", "/classe/snt",
    "/devoir/1", "/devoir/2", "/devoir/3", "/devoir/4", "/quiz/1", "/quiz/2", "/todo", "/agenda", "/semaine", "/revisions", "/outils", "/simulations", "/physique",
    "/rendezvous", "/admin/profil", "/donnees", "/chat", "/chat/tle", "/chat/tle/prive", "/telephone", "/mesnotes", "/partage", "/rejoindre/abc2345",
    "/devoir/999", "/quiz/999", "/classe/inconnu", "/classe/tle ~visio", "/devoir/1 ~sanscopie", "/quiz/1 ~image"],
  prof: ["/accueil", "/classe/tle", "/classe/tle/flux", "/classe/tle/travaux", "/classe/tle/personnes", "/classe/tle/notes", "/classe/tle/corriger",
    "/classe/tle/parametres", "/classe/snt", "/devoir/1", "/devoir/2", "/devoir/3", "/devoir/4", "/quiz/1", "/quiz/2", "/todo", "/agenda", "/semaine", "/revisions", "/programmes",
    "/corbeille", "/suivi", "/urgences", "/rendezvous", "/outils", "/simulations", "/physique",
    "/admin/profil", "/admin/site", "/admin/cours", "/admin/eleves", "/admin/fichiers", "/admin/import", "/admin/sauvegarde", "/donnees",
    "/editer/devoir/new/tle", "/editer/questionnaire/new/tle", "/editer/question/new/tle", "/editer/documentation/new/tle",
    "/editer/devoir/1", "/editer/questionnaire/1", "/editer/documentation/1", "/editer/question/3",
    "/chat", "/chat/tle", "/chat/tle/eleves", "/chat/tle/" + UID, "/telephone", "/archives",
    "/devoir/999", "/quiz/999", "/classe/inconnu", "/classe/tle ~visio", "/archives ~archive", "/admin/cours ~archive", "/admin/fichiers ~inutilises", "/outils ~modifie"]
};
/* Pages préparées (« /page ~état », depuis le 10/12/2026 au soir) : la même page, dans un état que les données d'essai n'ont
   pas d'elles-mêmes (visio Teams affichée, cours archivé, fichiers inutilisés, boîte à outils en cours de modification, copie
   Word d'un élève pas encore créée, question de questionnaire avec une image). Le code est exécuté dans la page : il ne change que les données fictives, en mémoire, ou
   touche des boutons qui n'enregistrent rien. La page est rechargée ensuite : tout redevient comme avant. */
const redessiner = "window.dispatchEvent(new HashChangeEvent('hashchange'))";
const PREPARATIONS = {
  visio: "window.__ppTest.etat().classes.forEach(c => { c.teams_url = 'https://teams.microsoft.com/l/meetup-join/essai'; c.teams_visible = true; c.dossier_onedrive = 'https://exemple.sharepoint.com/dossier'; }); " + redessiner,
  archive: "window.__ppTest.etat().classes.filter(c => c.id === 'snt').forEach(c => { c.archive = true; }); " + redessiner,
  inutilises: "window.__PP_BOUCHON.DB.pp_fichiers_test = [1, 2, 3].map(n => ({ bucket: 'documents', chemin: 'tle/176500000000' + n + '-ancien-sujet-' + n + '.pdf', taille: 250000 * n, cree_le: '2026-09-0' + n + 'T08:00:00Z' })); window.__ppTest.etat().fich = null; " + redessiner,
  sanscopie: "window.__PP_BOUCHON.DB.copies = []; window.__ppTest.etat().copies = []; " + redessiner,
  image: "(() => { const E = window.__ppTest.etat(), q = E.quiz.find(q => String(q.id) === '1'); q.questions[0].img = 'tle/schema-essai.png'; E.urls = E.urls || {}; E.urls['tle/schema-essai.png'] = location.origin + '/icon-512.png'; })(); " + redessiner,
  modifie: "(async () => { const t = s => { const x = [...document.querySelectorAll(s)].find(y => y.getBoundingClientRect().width); if (x) x.click(); return !!x; }, w = () => new Promise(r => setTimeout(r, 500)); t('[data-act=\"outilsedit\"]'); await w(); t('[data-act=\"adadd\"][data-tpl=\"groupe\"]'); await w(); })()"
};
/* ce que chaque page préparée doit montrer : sinon la préparation n'a servi à rien, et c'est dit (constat) */
const PREPARATIONS_PREUVE = { visio: 'a[href^="https://teams.microsoft.com/"]', archive: '[data-act="supprclasse"], [data-act="menu"]', inutilises: '[data-act="purge"]', sanscopie: '[data-act="copieattente"]', image: "img.qpic", modifie: '[data-act="outilsfin"]' };
const H = p => "#" + p.split(" ~")[0];                                               /* l'adresse d'une page, préparée ou non */
/* pendant une correction : PP_AUDIT_PAGES='^/chat' ne rejoue que ces pages (audit partiel, dit à la fin) */
const FILTRE = process.env.PP_AUDIT_PAGES ? new RegExp(process.env.PP_AUDIT_PAGES) : null;
if (FILTRE) for (const k of Object.keys(PAGES)) PAGES[k] = PAGES[k].filter(p => FILTRE.test(p));
const G = {
  a: [{ nom: "iphone-se", role: "eleve", dev: "iPhone SE" }, { nom: "android-320", role: "eleve", dev: "Galaxy S5", vue: { width: 320, height: 640 } }, { nom: "iphone-se-long", role: "eleve", dev: "iPhone SE", long: 1 }, { nom: "visiteur-iphone13", role: "visiteur", dev: "iPhone 13" }],
  b: [{ nom: "iphone-13", role: "eleve", dev: "iPhone 13" }, { nom: "iphone-13-sombre", role: "eleve", dev: "iPhone 13", sombre: 1 }, { nom: "iphone-13-paysage", role: "eleve", dev: "iPhone 13 landscape" }, { nom: "android-320-long", role: "eleve", dev: "Galaxy S5", vue: { width: 320, height: 640 }, long: 1 }],
  c: [{ nom: "pixel-7", role: "eleve", dev: "Pixel 7" }, { nom: "pixel-7-sombre", role: "eleve", dev: "Pixel 7", sombre: 1 }, { nom: "galaxy-s9plus", role: "eleve", dev: "Galaxy S9+" }, { nom: "eleve-1280", role: "eleve", vue: { width: 1280, height: 860 } }, { nom: "eleve-1366-sombre", role: "eleve", vue: { width: 1366, height: 768 }, sombre: 1 }, { nom: "eleve-1280-long", role: "eleve", vue: { width: 1280, height: 860 }, long: 1 }],
  d: [{ nom: "prof-1280", role: "prof", vue: { width: 1280, height: 860 } }, { nom: "prof-1024", role: "prof", vue: { width: 1024, height: 768 } }, { nom: "prof-1280-sombre", role: "prof", vue: { width: 1280, height: 860 }, sombre: 1 }, { nom: "prof-1280-long", role: "prof", vue: { width: 1280, height: 860 }, long: 1 }, { nom: "prof-iphone13", role: "prof", dev: "iPhone 13" }, { nom: "visiteur-1280", role: "visiteur", vue: { width: 1280, height: 860 } }],
};
/* de même, PP_AUDIT_ECRANS='^prof-' ne rejoue que certains écrans (audit partiel, dit à la fin) */
const FILTRE_E = process.env.PP_AUDIT_ECRANS ? new RegExp(process.env.PP_AUDIT_ECRANS) : null;
if (FILTRE_E) for (const k of Object.keys(G)) G[k] = G[k].filter(e => FILTRE_E.test(e.nom));
/* « a » à « d » : un groupe d'écrans ; « @nom » : un seul écran (c'est ainsi que le contrôle entier lance chacun des siens) */
const groupe = process.argv[2] || "tout";
const ECRANS = groupe[0] === "@" ? Object.values(G).flat().filter(e => e.nom === groupe.slice(1)) : G[groupe] || [];
const OUT = path.join(__dirname, "captures", "audit", groupe.replace(/^@/, "")); if (groupe !== "tout") fs.mkdirSync(OUT, { recursive: true });

/* mesures faites dans la page ; zone = sélecteur de la partie ouverte (menu, fenêtre) ou null ;
   largeur = VRAIE largeur de l'écran, donnée par le test (audit du 09/12/2026, constat G). Sur un téléphone simulé, une page
   trop large agrandit d'elle-même la largeur que la page annonce (innerWidth, clientWidth) : mesurée contre cette largeur
   agrandie, elle paraissait tenir dans l'écran, et le défaut passait inaperçu. */
function mesurer({ tel, zone, largeur, bloc, seul }) {
  const R = [];
  const nomEl = x => { let s = x.tagName.toLowerCase(); if (x.id) s += "#" + x.id; const c = [...x.classList].slice(0, 2).join("."); if (c) s += "." + c; return s; };
  const chemin = x => { const p = x.parentElement; return (p ? nomEl(p) + " > " : "") + nomEl(x); };
  const vis = x => { const r = x.getBoundingClientRect(); if (!r.width || !r.height) return false; if (x.checkVisibility && !x.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })) return false;
    /* caché par un parent replié (overflow hidden) ? */
    for (let a = x.parentElement; a && a !== document.body; a = a.parentElement) { const sa = getComputedStyle(a); if (sa.overflow !== "visible" || sa.overflowY !== "visible") { const ra = a.getBoundingClientRect(); if (r.bottom <= ra.top + 1 || r.top >= ra.bottom - 1 || r.right <= ra.left + 1 || r.left >= ra.right - 1) return false; } }
    return true; };
  const racines = zone ? [...document.querySelectorAll(zone)].filter(vis) : [document.body];
  const W = Math.min(largeur || Infinity, document.documentElement.clientWidth);
  /* 0. page plus large que l'écran : elle se promène de gauche à droite sous le doigt. L'élément qui dépasse le plus est nommé. */
  if (!seul && (!zone || bloc) && document.documentElement.scrollWidth > W + 1) {
    let pire = null, max = W + 1;
    for (const x of document.body.querySelectorAll("*")) { if (!vis(x) || getComputedStyle(x).position === "fixed") continue;
      let a = x.parentElement, dedans = false; while (a && a !== document.body) { const o = getComputedStyle(a).overflowX; if (o === "auto" || o === "scroll" || o === "hidden") { dedans = true; break; } a = a.parentElement; }
      const d = x.getBoundingClientRect().right; if (!dedans && d >= max) { max = d; pire = x; } }
    R.push({ f: "page plus large que l'écran", el: pire ? chemin(pire) : "page", t: document.documentElement.scrollWidth + " px pour " + W });
  }
  /* 0 bis. carte encore transparente : l'apparition douce (39-effets.js) ne l'a pas affichée alors que la page vient d'être
     descendue en entier. Ce qu'elle contient ne serait pas mesuré plus bas (on ne mesure que ce qui se voit) : on le dit, au
     lieu de se taire. Une carte rangée dans un bloc replié n'est pas affichée du tout : elle ne compte pas. */
  if (!seul && (!zone || bloc)) { const tr = [...document.querySelectorAll(".rv:not(.vu)")].filter(x => !x.checkVisibility || x.checkVisibility());
    if (tr.length) R.push({ f: "carte restée transparente", el: chemin(tr[0]), t: tr.length + " carte(s) après avoir descendu toute la page" }); }
  const EXCL = "input,textarea,select,option,script,style,noscript,[contenteditable],svg,canvas,.sr-only,.visually-hidden";
  for (const root of seul ? [] : racines) {                                        /* seul = "contraste" : seule la mesure 9 est faite */
    /* 1. mots coupés en fin de ligne + texte rogné */
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      const p = n.parentElement; if (!p || p.closest(EXCL) || !vis(p)) continue;
      const t = n.nodeValue; const re = /[^\s\u00a0]+/g; let m;
      while ((m = re.exec(t))) {
        const w = m[0].replace(/[\u2060]/g, ""); if (w.length < 3 || /^https?:/.test(w)) continue;
        const rg = document.createRange(); rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length);
        const rs = [...rg.getClientRects()].filter(r => r.width > 0.5); if (rs.length < 2) continue;
        const tops = new Set(rs.map(r => Math.round(r.top / 4))); if (tops.size < 2) continue;
        /* Un « mot » de 30 lettres ou plus (très long nom de fichier, adresse sans « https ») qui est plus large que la ligne
           entière de son bloc ne peut pas tenir sur une ligne : il est coupé exprès, pour que la page ne devienne pas plus large
           que l'écran (constat G de l'audit du 09/12/2026). Ce n'est pas un défaut. Un mot ordinaire coupé reste signalé, même
           dans une colonne trop étroite pour lui (c'est alors la colonne qui est en cause) ; un long mot coupé alors qu'il
           tiendrait sur une ligne reste signalé aussi. */
        if (w.length >= 30) { let bloc = p; while (bloc && bloc !== document.body && /^(inline|contents)$/.test(getComputedStyle(bloc).display)) bloc = bloc.parentElement;
          const sb = bloc ? getComputedStyle(bloc) : null, place = bloc ? bloc.clientWidth - parseFloat(sb.paddingLeft) - parseFloat(sb.paddingRight) : Infinity;
          if (rs.reduce((a, r) => a + r.width, 0) > place - 1) continue; }
        /* Un mot composé passe à la ligne après son trait d'union (« compte- » à la fin d'une ligne, « rendu » au début de la
           suivante) : c'est la coupure ordinaire d'un texte, dans un livre comme dans tous les navigateurs, pas un mot coupé.
           On regarde donc, lettre par lettre, où le mot change de ligne : seule une coupure entre deux lettres est un défaut
           (contrôle complet du 10/12/2026 sur des textes longs : le nom de fichier « compte-rendu_TP_… » était signalé à tort
           sur ordinateur, là où il tient sur une ligne mais commence au milieu de la précédente). */
        let entreLettres = false, haut = null, der = -1;
        for (let i = 0; i < m[0].length && !entreLettres; i++) {
          const c = document.createRange(); c.setStart(n, m.index + i); c.setEnd(n, m.index + i + 1);
          const rc = [...c.getClientRects()].filter(r => r.width > 0.5).pop(); if (!rc) continue;   /* le dernier morceau : après une césure invisible, la lettre suivante en a deux */
          const h = Math.round(rc.top / 4);
          if (haut !== null && h !== haut && !/[-\u2010\u00ad\u2013\u2014]/.test(m[0].slice(der, i))) entreLettres = true;
          haut = h; der = i; }
        if (!entreLettres) continue;
        R.push({ f: "mot coupé", el: chemin(p), t: w.slice(0, 40) });
      }
    }
    for (const x of root.querySelectorAll("*")) {
      if (!vis(x)) continue;
      /* Un champ (texte, liste, case à cocher, curseur) n'a pas de texte à mesurer ici, mais il se touche du doigt : sa taille
         et sa place sont vérifiées (mesures 3 et 5). Jusqu'au 11/12/2026, la boucle écartait les champs avec le reste de EXCL,
         et la mesure 5, qui les nommait pourtant, ne les atteignait jamais. */
      const champ = x.matches("input:not([type=hidden]),select,textarea") && !x.closest(".sr-only,.visually-hidden,[contenteditable]");
      if (x.closest(EXCL) && !champ) continue;
      const s = getComputedStyle(x), r = x.getBoundingClientRect();
      const aTexte = !champ && [...x.childNodes].some(c => c.nodeType === 3 && c.nodeValue.trim().length > 1);
      /* 2. texte coupé par « … » ou caché */
      if (aTexte && (s.overflow !== "visible" || s.textOverflow === "ellipsis" || s.webkitLineClamp !== "none") && (x.scrollWidth > x.clientWidth + 2 || x.scrollHeight > x.clientHeight + 3) && !/textarea|pre/.test(x.tagName))
        R.push({ f: "texte rogné", el: chemin(x), t: x.textContent.trim().slice(0, 50) });
      /* 3. sort de l'écran à droite */
      if (r.right > W + 2 && s.position !== "fixed" && !x.closest(".tablewrap,.scrollx,.tw,table,pre,.gradebook,.qpuces,.tabs,.chips,.fchips,.carrousel,[style*='overflow']")) {
        let anc = x.parentElement, scroll = false; while (anc && anc !== document.body) { const o = getComputedStyle(anc).overflowX; if (o === "auto" || o === "scroll" || o === "hidden") { scroll = true; break; } anc = anc.parentElement; }
        if (!scroll) R.push({ f: "sort de l'écran", el: chemin(x), t: Math.round(r.right) + " px > " + W });
      }
      /* 4. petite police sur téléphone */
      if (tel && aTexte && parseFloat(s.fontSize) < 12) R.push({ f: "texte < 12 px", el: chemin(x), t: s.fontSize + " « " + x.textContent.trim().slice(0, 25) + " »" });
      /* 5. petite cible sur téléphone */
      if (tel && x.matches("a[href],button,select,input:not([type=hidden]),[role=button],summary,label.opt") && !(x.tagName === "A" && x.closest("p,li,.richtext,.reponse,small,.notecom,.retour") && !x.className)) {
        if (x.type === "checkbox" || x.type === "radio") { const l = x.closest("label"); if (l && Math.min(l.getBoundingClientRect().height, l.getBoundingClientRect().width) >= 44) continue; }
        if (Math.min(r.width, r.height) < 44 && s.position !== "absolute") R.push({ f: "cible < 44 px", el: chemin(x), t: Math.round(r.width) + "×" + Math.round(r.height) + " « " + (champ ? x.getAttribute("aria-label") || x.placeholder || x.name || x.id || x.type || "" : x.textContent.trim() || x.getAttribute("aria-label") || "").slice(0, 20) + " »" });
      }
    }
    /* 6. éléments cliquables qui se chevauchent.
       Seule la partie VISIBLE compte quand l'élément est dans une zone qui défile de haut en bas (une photo de la Discussion à
       moitié remontée sous le haut de la liste ne recouvre pas les onglets du dessus : rien ne se voit, rien ne se touche).
       Les zones qui défilent de gauche à droite (barre des onglets) ne sont pas rognées : un onglet glissé sous les icônes
       de droite reste signalé.
       De même, ce qui est passé SOUS la barre du haut restée collée en haut de l'écran ne compte pas (téléphone couché : la
       Discussion amène la page sur la boîte des messages, les onglets glissent sous la barre du haut). */
    const colles = [...document.querySelectorAll("body *")].filter(x => { const sx = getComputedStyle(x); if (sx.position !== "sticky" && sx.position !== "fixed") return false; const rx = x.getBoundingClientRect(); return rx.width > innerWidth * .6 && rx.height > 0 && rx.top <= 1 && rx.bottom < innerHeight / 2 && sx.visibility !== "hidden"; });
    const hautColle = Math.max(0, ...colles.map(x => x.getBoundingClientRect().bottom));
    /* Un lien écrit dans une phrase peut continuer à la ligne suivante : sa « boîte » va alors du début de la première ligne à
       la fin de la dernière et couvre tout le paragraphe, sans que rien ne se touche. Un élément en ligne (display inline)
       coupé en plusieurs morceaux est donc comparé morceau par morceau (audit du 09/12/2026, constat G : deux liens dans la
       même phrase, dont un très long, étaient signalés à tort). */
    /* De même de côté : dans une rangée qui glisse (les liens rapides du haut quand un panneau resserre la page, la barre
       d'outils du Coin Perso sur un téléphone couché), ce qui dépasse de la rangée n'est pas affiché : seule la partie
       visible d'un élément peut en toucher un autre (10/12/2026 : le troisième lien rapide, coupé au bord de sa rangée,
       était compté comme posé sur le bouton « Applications » qui la suit). */
    const rectsVus = x => { const r = x.getBoundingClientRect(); let t = r.top, b = r.bottom, g = -Infinity, d = Infinity;
      if (hautColle && !colles.some(c => c.contains(x))) t = Math.max(t, hautColle);
      for (let a = x.parentElement; a && a !== document.body; a = a.parentElement) { const sa = getComputedStyle(a);
        if (/auto|scroll|hidden/.test(sa.overflowY) && a.scrollHeight > a.clientHeight + 1) { const ra = a.getBoundingClientRect(); t = Math.max(t, ra.top); b = Math.min(b, ra.bottom); }
        if (/auto|scroll|hidden|clip/.test(sa.overflowX) && a.scrollWidth > a.clientWidth + 1) { const ra = a.getBoundingClientRect(); g = Math.max(g, ra.left); d = Math.min(d, ra.right); } }
      const m = getComputedStyle(x).display === "inline" ? [...x.getClientRects()].filter(q => q.width > 0.5 && q.height > 0.5) : [];
      return (m.length > 1 ? m : [r]).map(q => ({ left: Math.max(q.left, g), right: Math.min(q.right, d), top: Math.max(q.top, t), bottom: Math.min(q.bottom, b) })); };
    const dejaVus = new Map(), rv = x => { if (!dejaVus.has(x)) dejaVus.set(x, rectsVus(x)); return dejaVus.get(x); };
    const cl = [...root.querySelectorAll("a[href],button,select,input:not([type=hidden]),[role=button]")].filter(vis).filter(x => getComputedStyle(x).position !== "fixed" && !x.closest(".navbas,.apptuile,[aria-hidden=true]"));
    for (let i = 0; i < cl.length; i++) for (let j = i + 1; j < cl.length; j++) {
      const a = cl[i], b = cl[j]; if (a.contains(b) || b.contains(a)) continue;
      let ix = 0, iy = 0;                                                            /* le plus grand recouvrement entre un morceau de a et un morceau de b */
      for (const ra of rv(a)) for (const rb of rv(b)) { const x = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), y = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
        if (x > 4 && y > 4 && x * y > ix * iy) { ix = x; iy = y; } }
      if (ix > 4 && iy > 4) R.push({ f: "chevauchement", el: chemin(a) + " ⟷ " + chemin(b), t: Math.round(ix) + "×" + Math.round(iy) });
    }
    /* 7. textes suspects */
    const txt = root.innerText || "";
    const motifs = [[/\bundefined\b|\bnull\b|\bNaN\b|\[object|Invalid Date/, "valeur brute"], [/(^|[^\d])1 (élèves|devoirs|rendus|notes|travaux|questions|copies|messages|jours|cours suivis)\b/, "accord (1 + pluriel)"],
      [/\b([2-9]|\d\d+) (élève|devoir|rendu|note|question|copie|message|jour)\b(?!s)/, "accord (pluriel)"], [/\w \.\.\.|[^.]\.\.\.(?!\.)/, "« ... » au lieu de « … »"], [/[a-zà-ÿ][?!;:](?=\s|$)/i, "pas d'espace avant ? ! ; :"]];
    for (const [re, f] of motifs) { const m = txt.match(new RegExp(".{0,30}(" + re.source + ").{0,20}", re.flags)); if (m && !/https?:|\d:\d|\bex\. /.test(m[0])) R.push({ f, el: zone || "page", t: m[0].replace(/\s+/g, " ").trim() }); }
  }
  /* 8. images sans texte, boutons sans nom */
  for (const root of seul ? [] : racines) for (const x of root.querySelectorAll("img")) if (vis(x) && !x.hasAttribute("alt")) R.push({ f: "image sans alt", el: chemin(x), t: (x.getAttribute("src") || "").slice(0, 40) });
  /* 9. contraste mesuré par ce contrôle lui-même (depuis le 10/12/2026). L'outil axe ne juge pas tout : il laisse de côté, sans
     rien dire, un texte d'une seule lettre ou d'un seul chiffre (le « 5 » d'une pastille), un texte posé sur un dégradé, le
     texte tapé dans un champ et l'exemple écrit en gris dans un champ vide ; et ce contrôle ne garde que ses 3 premiers
     éléments par règle. Ici, la couleur du texte et celle du fond sont calculées comme le navigateur les peint (fonds
     empilés, transparences), et le rapport est comparé à la norme : 4,5, ou 3 pour un grand texte (24 px, ou 18,66 px en
     gras). Quand le fond ne se calcule pas avec certitude (photo, motif, autre élément posé entre le texte et son fond), le
     texte est laissé de côté plutôt que signalé à tort. */
  const lin = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
  const lum = c => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]);
  const lire = s => { let m = /^rgba?\(([^)]+)\)$/.exec(s); if (m) { const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
    m = /^color\(srgb ([^)]+)\)$/.exec(s); if (m) { const p = m[1].split(/[\s\/]+/).filter(Boolean).map(parseFloat); return [p[0] * 255, p[1] * 255, p[2] * 255, p.length > 3 ? p[3] : 1]; }
    return null; };
  const sur = (h, b) => [h[0] * h[3] + b[0] * (1 - h[3]), h[1] * h[3] + b[1] * (1 - h[3]), h[2] * h[3] + b[2] * (1 - h[3]), 1];   /* une couleur (avec sa transparence) posée sur un fond plein */
  const mel = (a, b, o) => [a[0] * o + b[0] * (1 - o), a[1] * o + b[1] * (1 - o), a[2] * o + b[2] * (1 - o), 1];
  const hex = c => "#" + c.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, "0")).join("");
  const rapport = (a, b) => { const la = lum(a), lb = lum(b); return (Math.max(la, lb) + .05) / (Math.min(la, lb) + .05); };
  const uniques = l => { const vu = new Set(); return l.filter(c => { const h = c.map(v => Math.round(v)).join(","); if (vu.has(h)) return false; vu.add(h); return true; }).slice(0, 16); };
  /* ce que chaque élément peint derrière un texte : couleur de fond, dégradé, transparence (lu une seule fois par élément) */
  const couches = new Map(), couche = x => { let c = couches.get(x); if (c) return c;
    const s = getComputedStyle(x); c = { bg: lire(s.backgroundColor), o: parseFloat(s.opacity), rect: x.getBoundingClientRect(), arrets: null, flou: false };
    if (s.backgroundImage !== "none") { const a = /url\(/.test(s.backgroundImage) ? [] : (s.backgroundImage.match(/rgba?\([^)]+\)|color\(srgb [^)]+\)/g) || []).map(lire).filter(Boolean);
      /* un voile très léger (quadrillage d'une bannière, reflet) ne change presque pas le fond : on l'ignore ; un vrai dégradé
         de couleurs pleines : on prendra la pire de ses couleurs ; tout le reste (photo, motif marqué) : on ne sait pas */
      if (a.length && a.every(k => k[3] <= .2)) c.arrets = null; else if (a.length && a.every(k => k[3] === 1)) c.arrets = a; else c.flou = true; }
    /* un fond dessiné par ::before ou ::after (posé en absolu, sur la moitié de l'élément au moins) : on ne sait pas */
    for (const ps of ["::before", "::after"]) { const q = getComputedStyle(x, ps); if (q.content === "none" || q.position !== "absolute") continue;
      const qb = lire(q.backgroundColor); if (q.backgroundImage === "none" && !(qb && qb[3] > 0)) continue;
      if (parseFloat(q.width) >= c.rect.width * .5 && parseFloat(q.height) >= c.rect.height * .5) c.flou = true; }
    couches.set(x, c); return c; };
  const peint = (el, rect, coulTexte) => {
    const pile = []; for (let a = el; a; a = a.parentElement) pile.push(a);
    const s0 = getComputedStyle(el), T = lire(coulTexte || s0.color); if (!T || T[3] === 0) return null;
    if (/text/.test(s0.webkitBackgroundClip || s0.backgroundClip || "")) return null;
    const dedans = r => r.left <= rect.left + 1 && r.right >= rect.right - 1 && r.top <= rect.top + 1 && r.bottom >= rect.bottom - 1;
    let porteur = pile.length - 1, degrade = false;                                /* porteur : l'élément dont le fond est juste derrière le texte */
    /* Bs : les couleurs possibles derrière l'élément (une seule, sauf sous un dégradé : une par couleur du dégradé) */
    const rendu = (k, Bs, su) => {
      const c = couche(pile[k]), dans = k === 0 || pile[k] === document.documentElement || pile[k] === document.body || dedans(c.rect);
      let Bk = Bs, suk = su;
      if (dans) { if (!c.bg) return { su: false };
        if (c.bg[3] > 0) { Bk = uniques(Bs.map(B => sur(c.bg, B))); if (c.bg[3] === 1) { suk = true; degrade = false; if (k < porteur) porteur = k; } }
        if (c.arrets) { Bk = c.arrets; suk = true; degrade = true; if (k < porteur) porteur = k; }
        if (c.flou) suk = false; }
      const de = k === 0 ? { paires: Bk.map(B => [sur(T, B), B]), su: suk } : rendu(k - 1, Bk, suk);
      if (!de.su || c.o >= 1) return de;
      return su && Bs.length === 1 ? { paires: de.paires.map(p => [mel(p[0], Bs[0], c.o), mel(p[1], Bs[0], c.o)]), su: true } : { su: false };
    };
    const res = rendu(pile.length - 1, [[255, 255, 255, 1]], true); if (!res.su) return null;
    let pire = null; for (const p of res.paires) { const r = rapport(p[0], p[1]); if (!pire || r < pire.r) pire = { r, txt: p[0], fond: p[1] }; }
    pire.degrade = degrade; if (pire.r >= 4.5) return pire;                         /* assez contrasté de toute façon : inutile de chercher plus loin */
    /* autre chose est-il peint entre le texte et son fond (image, voisin posé par-dessus) ? Alors on ne sait pas. */
    const cx = (rect.left + rect.right) / 2, cy = (rect.top + rect.bottom) / 2;
    for (const x of pile[porteur].querySelectorAll("*")) { if (pile.includes(x) || el.contains(x)) continue; const r = x.getBoundingClientRect(); if (!(r.left <= cx && r.right >= cx && r.top <= cy && r.bottom >= cy) || !vis(x)) continue;
      const c = couche(x); if (/^(IMG|VIDEO|CANVAS|IFRAME|svg)$/.test(x.tagName) || c.arrets || c.flou || (c.bg && c.bg[3] > 0)) return null; }
    return pire;
  };
  const inactif = x => x.closest(":disabled,[aria-disabled=true],[inert]");
  const juge = (f, el, rect, coul, s, t) => { const p = peint(el, rect, coul); if (!p) return; const taille = parseFloat(s.fontSize), seuil = taille >= 24 || (taille >= 18.66 && (parseInt(s.fontWeight, 10) || 400) >= 700) ? 3 : 4.5, r = Math.round(p.r * 100) / 100;
    if (r < seuil) R.push({ f: f + (p.degrade ? " (sur dégradé)" : ""), el: chemin(el), t: r + " pour " + seuil + " (" + hex(p.txt) + " sur " + hex(p.fond) + ") « " + t.trim().replace(/\s+/g, " ").slice(0, 30) + " »" }); };
  for (const root of racines) {
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), vus = new Set();
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      const p = n.parentElement; if (!p || vus.has(p) || !/[\p{L}\p{N}]/u.test(n.nodeValue) || p.closest(EXCL) || p.closest(".vh,.pp-sr") || inactif(p) || !vis(p)) continue;
      const bp = p.getBoundingClientRect(); if (bp.width <= 2 || bp.height <= 2) continue;   /* texte réservé aux lecteurs d'écran (boîte d'un pixel) */
      const rg = document.createRange(); rg.selectNodeContents(n); const rect = [...rg.getClientRects()].find(r => r.width > 1 && r.height > 1); if (!rect) continue;
      vus.add(p); juge("contraste mesuré", p, rect, null, getComputedStyle(p), n.nodeValue);
    }
    /* les champs : le texte tapé (ou choisi), et l'exemple écrit en gris dans un champ vide */
    for (const x of root.querySelectorAll("input,textarea,select")) {
      if (/^(hidden|checkbox|radio|range|color|file|button|submit|reset|image)$/.test(x.type) || inactif(x) || !vis(x)) continue;
      const s = getComputedStyle(x), rect = x.getBoundingClientRect();
      juge("contraste mesuré (champ)", x, rect, null, s, x.value || (x.selectedOptions && x.selectedOptions[0] ? x.selectedOptions[0].text : "") || "(champ vide)");
      if (x.placeholder && !x.value) juge("contraste mesuré (exemple en gris)", x, rect, getComputedStyle(x, "::placeholder").color, s, x.placeholder);
    }
    /* les textes écrits par la feuille de style elle-même (« ::before », « ::after ») : l'exemple en gris d'une zone de texte
       vide, la consigne au dos d'une carte de révision… Ils ne sont pas dans la page : ni l'outil axe ni les mesures plus haut
       ne les voient (10/12/2026, soir). Leur contraste est mesuré ici et, sur téléphone, leur taille. Une icône, une puce ou
       une flèche seule n'est pas un texte à lire : il faut deux lettres au moins. */
    for (const x of [root, ...root.querySelectorAll("*")]) {
      if (x.closest("script,style,svg,.vh,.pp-sr") || inactif(x) || !vis(x)) continue;
      for (const ps of ["::before", "::after"]) { const q = getComputedStyle(x, ps); let c = q.content;
        if (!c || c === "none" || c === "normal" || q.display === "none" || q.visibility === "hidden" || parseFloat(q.opacity) === 0) continue;
        c = c.replace(/attr\(([^)]+)\)/g, (_, a) => JSON.stringify(x.getAttribute(a.trim()) || ""));
        const t = (c.match(/"((?:[^"\\]|\\.)*)"/g) || []).map(k => k.slice(1, -1)).join("");
        if (!/\p{L}{2}/u.test(t)) continue;
        const o = parseFloat(q.opacity), T = lire(q.color);
        if (tel && !seul && parseFloat(q.fontSize) < 12) R.push({ f: "texte < 12 px (texte de la feuille de style)", el: chemin(x) + ps, t: q.fontSize + " « " + t.slice(0, 25) + " »" });
        if (T) juge("contraste mesuré (texte de la feuille de style)", x, x.getBoundingClientRect(), "rgba(" + T[0] + "," + T[1] + "," + T[2] + "," + T[3] * (o < 1 ? o : 1) + ")", q, t);
      }
    }
  }
  return R;
}

/* Descend toute la page, écran par écran, puis remonte : les cartes à apparition douce (classe rv) s'affichent comme pour un
   lecteur qui fait défiler. Ne fait rien s'il n'y a aucune carte transparente affichée. */
const descendre = page => page.evaluate(async () => {
  /* une carte rangée dans un bloc replié (« Découverte du jour » sur téléphone) n'est pas affichée du tout : elle ne compte pas */
  const reste = () => [...document.querySelectorAll(".rv:not(.vu)")].filter(x => !x.checkVisibility || x.checkVisibility()).length; if (!reste()) return;
  const image = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 25))));
  const pas = Math.max(200, innerHeight - 120);
  for (let y = pas, n = 0; n < 400 && reste(); y += pas, n++) { scrollTo(0, y); await image(); if (y > document.documentElement.scrollHeight) break; }
  for (let n = 0; n < 20 && reste(); n++) await image();                           /* tout en bas : on laisse le temps aux dernières cartes */
  scrollTo(0, 0); await new Promise(r => setTimeout(r, 450));                        /* le fondu dure 0,35 s */
});

/* Ce qu'un geste ouvre par-dessus la page (menus) : ouvert par ce contrôle. Les menus « ⋮ » d'une même famille (tous les
   devoirs d'un cours ont le même) ne sont ouverts qu'une fois par page ; 20 menus par page au plus. */
const OUVREURS = '[data-act="menu"],[data-act="dd"],[data-act="drawer"],[data-act="bell"],[data-act="apps"],[data-act="me"]';
/* ===== Les fenêtres qu'un bouton d'action ouvre (depuis le 10/12/2026, soir) =====
   Jusque-là, ce contrôle n'ouvrait que deux fenêtres (« Rejoindre un cours » et « Ce n'est pas moi »). Toutes les autres
   (confirmation avant de supprimer, saisie d'un thème, « Élèves connectés », « Raccourcis AZERTY », laboratoires, Coin Perso,
   recherche, accessibilité…) n'étaient mesurées par aucun test.
   FENETRES : chaque fenêtre du site et son nom. La fenêtre ordinaire (.modal) n'a pas de nom ici : sa sorte est lue dans
   l'état du site (« theme », « confirm:suppr »…). */
const FENETRES = { ".modal": null, "#azPanel": "azerty", "#sesPanel .sesboite": "élèves connectés", "#jourPanel .sesboite": "connectés aujourd'hui", "#actPanel .sesboite": "élèves actifs",
  "#prPanel .sesboite": "pour s'entraîner", "#labPanel .labboite": "labo", "#coinPerso": "coin perso", "#sidePanel": "panneau à côté", "#rechBox .rech": "recherche", "#a11yBox .a11y": "accessibilité",
  "#ppVisite .vbulle": "visite guidée", "#ppZoom": "image agrandie", "#ppSimu": "simulation plein écran" };
/* OUVRE : les boutons qui ne font qu'OUVRIR une fenêtre. Tant qu'on ne clique pas DANS la fenêtre, rien n'est écrit, envoyé ni
   supprimé. Ce contrôle ne touche que ces boutons-là (jamais un bouton qui agit tout de suite : publier, archiver, changer le
   code, se déconnecter…) ; la fenêtre est mesurée, puis refermée par la touche Échap (sinon par son bouton Fermer ou Annuler),
   sans rien y cliquer d'autre. */
const OUVRE = ["join", "pasmoi", "newclass", "showcode", "supprclasse", "editliens", "placercours", "copiercours", "purge", "ajouteleves", "renomeleve", "autrescours", "supprcompte", "retirertout",
  "retirer", "retirersel", "newtheme", "renomtheme", "supprtheme", "placertheme", "suppr", "reutiliser", "reutiliserdepuis", "edprog", "cible", "supprannonce", "nonrendu", "sanscopiex",
  "urgchoix", "urgecrire", "quitter", "rdvnew", "rdvsuppr", "installguide", "installer", "azerty", "enligne", "aujourdhui", "actifs", "prajout", "labouvrir", "coinperso", "recherche", "accessib", "simu", "visite",
  "outilsfin", "copieattente"];                 /* ces deux-là n'existent que dans une page préparée (« ~modifie », « ~sanscopie ») */
/* ouvreurs qui ne sont pas des boutons d'action : le lien d'une visio Teams (fenêtre « Rien ne s'ouvre ? », sauf sur Android où
   le site passe directement à l'application) et les images qui s'agrandissent quand on les touche */
const OUVRE_AUTRES = 'a[href^="https://teams.microsoft.com/"]:not([data-teamsweb]),.richtext img,img.qpic,img.cpphoto,.annbody img,.dvbody img';
/* Dans une fenêtre ouverte, les boutons qui ne font que montrer autre chose : les deux palettes de couleurs et la ligne du lien
   du Coin Perso (le panneau est mesuré de nouveau dans cet état), et « Joindre à mon devoir » d'une simulation en plein écran
   (une autre fenêtre remplace la simulation : elle est mesurée à son tour). */
const DANS = { "#coinPerso": ['[data-pal-open="hl"]', '[data-pal-open="fg"]', '[data-cmd="lien"]'], "#ppSimu": ['[data-simtel="joindre"]'] };
/* liens rapides de la barre du haut qui s'ouvrent dans le panneau à côté de la page (les autres ouvrent un autre onglet : jamais touchés) */
const OUVRE_LIENS = ["logo-numworks", "logo-pronote", "logo-magistere"];
/* fenêtres dont l'ouverture écrit quelque chose (« message lu ») : ouvertes une fois par écran, puis la page est rechargée et la
   mémoire du navigateur remise comme avant, pour que les pages suivantes soient mesurées avec leurs pastilles « non lu » */
const OUVRE_PUIS_RECHARGE = ["urgent"];
/* Ce qui est replié DANS la page, et que le lecteur ouvre d'un geste (depuis le 10/12/2026). Pendant un contrôle entier, chaque
   sorte doit avoir été ouverte et mesurée au moins une fois : sinon c'est un constat (« contenu replié jamais ouvert »), pour
   que ce contrôle ne cesse jamais de regarder quelque chose sans le dire. */
const REPLIES_ATTENDUS = ["details.decjour", "details.aussi", "details.aide", "details.crdet", "details.kpunites", "details.wordaide", "details.compbloc",
  "onglet ptab", "onglet todotab", "onglet phyong", "ligne travaux", "ligne suivi", "annonce", "fenêtre copie Word", "élève",
  "couleur de cours pc", "couleur de cours snt", "couleur de cours si", "couleur de cours tech", "couleur de cours pix"];

/* Les cinq couleurs de cours. Les données d'essai n'ont que deux cours, un bleu et un vert : le rouge, l'ocre et le bleu pétrole
   n'étaient regardés par aucun test. Cette fonction, exécutée dans la page, la repeint dans une couleur (variables --c et --bb
   que le site pose sur ses blocs) ; sans couleur, elle remet la page comme elle était. Elle rend le nombre de blocs repeints. */
/* ===== Chaque bouton d'action du site rangé dans une famille (niveau 3, partie B, 15/12/2026) =====
   Un bouton que ce contrôle ne connaît pas n'est regardé par personne : le site a 289 boutons d'action (data-act) et chacun
   doit être rangé ici. Un bouton nouveau, rangé nulle part, est un constat (« bouton d'action rangé nulle part ») : il faut
   dire ce qu'il fait, et donc comment ce contrôle le regarde (ou pourquoi il n'y touche pas).
   montre : ne fait que montrer autre chose DANS la page (verso d'une fiche, panneau d'un e-mail aux élèves, visionneuse
   d'un fichier, mode sélection de la Discussion…) ; rien n'est écrit. Ce contrôle le touche, mesure la page dans ce nouvel
   état (ou la fenêtre, s'il en ouvre une), puis recharge la page. Les autres familles ne sont jamais touchées seules :
   fenêtres et repliés le sont plus haut ; ferme sert à refermer ; les autres écrivent, envoient, téléchargent, demandent un
   fichier ou une autorisation, ou mènent à une autre page déjà dans la liste. */
const BOUTONS = {
  montre: "alertesouv week semw reduire toutreduire opencoms dvcomsouvrir pick pickall compose maileleve mailmissing voir vfile vgo annoter lienopen edlink anlink symb addq addopt addqo addgr dupq addlien addcat adadd outilsedit fcrev fcflip fcedit defivoir defirep defiautre faitautre fniv fouvre phyel physwap cbmod cbligne fmex chatselmode chatsel chatseltout chateff chatsuppr chatplus telrefaire vueeleve ecovoir retry selnav impanalyse editannonce voirstat recent",
  fenetres: OUVRE.concat(OUVRE_PUIS_RECHARGE).join(" ") + " menu dd drawer bell apps me",
  replies: "ptab todotab phyong toggle sel annoncer wordtel",
  ferme: "mclose mclose2 azfermer sesfermer jourfermer actfermer labfermer prfermer vclose closecompose ancancel anlinkcancel edlinkcancel chateffnon fcquitter quittervue edclose defiretour chatoralstop admreset",
  saisie: "anstxt note repchoix cibletous cibleun urgtous urgun",
  navigue: "pubconnect pubcours pubretour prreviser prouvrir logout reload recharger partoublier chatbas chatdevoir",
  ecrit: "toutlu notiflu savenom admsave admdefaut savesettings archiver comment cpsend dupliquer dvcom dvcomx ecrirefiche edsave epingler impgo inscr joindrevers mok moveclasse moveitem movetheme publier rendretout resetcode togglecode rmannot rmaudio sanscopie savenote submit unsubmit supprcom fcajout fcsuppr fcoui fcnon valider urgrep urglu urgsend urgsuppr rdvresa rdvannule rdvretire prbascule prretire restaurer sauvnow simajout simsuppr sesdeco sesdecotous chatenv chateffok chatsupprok favori theme pushplustard anpost edlinkadd anlinkadd anquandx remarque adrm admv rmcat rmgr rmlien rmopt rmq rmqimg rmqo cbsuppr cbvider fclr fmt ins fmins clavphy scanavant scanpdf scanrm scanrot admfichiers",
  fichier: "edupload anupload pickfile qimg impzip chatfich chatphoto",
  sortie: "dlfile openfile ouvrirrendu exporteleves exportnotes exportsuivi pronotecsv bilanpdf cbpng fmpng telsauv jtgarder agendatel backup copiertexte copycode copylien copierlien copymails pronotecopier fmlatex fmword phycopie azcopie telcopier",
  service: "mailauth odconnect odconf odmenage odmigrer odorphelins odranger odrendus notifon pushon pushoff chatoral vocal ecouter",
};
const MONTRE = BOUTONS.montre.split(" ");
/* les boutons d'action écrits dans le code du site (sources/build) */
function boutonsDuSite() { const acts = new Set(); for (const f of fs.readdirSync(path.join(REPO, "sources/build")).filter(f => f.endsWith(".js"))) for (const m of fs.readFileSync(path.join(REPO, "sources/build", f), "utf8").matchAll(/data-act=\\?"([a-zA-Z0-9_-]+)\\?"/g)) acts.add(m[1]); return acts; }

const COULEURS_COURS = ["pc", "snt", "si", "tech", "pix"];
function repeindre(k) {
  let n = 0;
  for (const x of document.querySelectorAll("[style*='--c:'],[style*='--bb:']")) {
    if (x.dataset.auditC === undefined) { x.dataset.auditC = x.style.getPropertyValue("--c").trim(); x.dataset.auditB = x.style.getPropertyValue("--bb").trim(); }
    const c = x.dataset.auditC, b = x.dataset.auditB;
    if (/^var\(--(pc|snt|si|tech|pix)\)$/.test(c)) { x.style.setProperty("--c", k ? "var(--" + k + ")" : c); n++; }
    if (/^var\(--b-(pc|snt|si|tech|pix)\)$/.test(b)) { x.style.setProperty("--bb", k ? "var(--b-" + k + ")" : b); n++; }
    if (!k) { delete x.dataset.auditC; delete x.dataset.auditB; }
  }
  return n;
}

async function auditGroupe() {
  const srv = await demarrer(0), base = "http://127.0.0.1:" + srv.address().port;
  const nav = await chromium.launch();
  const res = [];
  const ajoute = (e, p, etat, l) => l.forEach(x => res.push({ ecran: e.nom, page: p, etat, ...x }));
  for (const e of ECRANS) {
    if (!PAGES[e.role].length) continue;                                             /* audit partiel : aucune page de ce rôle */
    const dev = e.dev ? devices[e.dev] : {}, tel = !!(e.dev && dev.isMobile);
    const ctx = await nav.newContext({ ...dev, ...(e.vue ? { viewport: e.vue } : {}), locale: "fr-FR", serviceWorkers: "block", colorScheme: e.sombre ? "dark" : "light", bypassCSP: true });
    await ctx.addInitScript(([uid, role, long]) => { window.__PP_ROLE = role; if (long) window.__PP_LONG = 1; try { localStorage.setItem("pp_tel_" + uid + "_visite", "1"); localStorage.setItem("pp_tel_" + uid + "_installvu", "1"); } catch (_) {} }, [UID, e.role, !!e.long]);
    await ctx.route("**/*", r => { const u = new URL(r.request().url()); if (u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:") return r.continue(); return r.fulfill({ status: 200, contentType: /fonts\.googleapis/.test(u.hostname) ? "text/css" : "text/plain", body: "" }); });
    const page = await ctx.newPage(); let errs = [];
    const largeur = page.viewportSize().width;                                        /* la vraie largeur de l'écran simulé */
    page.on("pageerror", x => errs.push("JS " + x.message)); page.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errs.push("console " + m.text()); });
    page.on("dialog", d => d.dismiss().catch(() => {}));
    const onglets = []; ctx.on("page", pg => { if (pg !== page) { onglets.push(pg.url() || "?"); pg.close().catch(() => {}); } });   /* un nouvel onglet ouvert par un clic du contrôle : fermé et signalé */
    await page.goto(base + "/#/accueil", { waitUntil: "load" }); await page.waitForSelector("#app > :not(.loading)", { timeout: 15000 }); await page.waitForTimeout(800);
    const axe = async zone => { if (!AXE) return []; if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE }); return page.evaluate(async z => { const r = await axe.run(z ? { include: [z] } : document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa"], resultTypes: ["violations"] }); return r.violations.flatMap(v => v.nodes.slice(0, 3).map(n => ({ f: "axe " + v.id, el: n.target.join(" "), t: (n.any[0]?.message || n.all[0]?.message || "").slice(0, 110) }))); }, zone); };
    /* ----- ce qui est replié dans la page (10/12/2026) ----- */
    const cle = x => x.f + "|" + x.el + "|" + x.t;
    const note = (p, etat, sorte) => res.push({ ecran: e.nom, page: p, etat, f: "(ouvert)", el: sorte, t: "" });
    const photo = (p, lbl) => page.screenshot({ path: path.join(OUT, e.nom + p.replace(/[\/ ~]+/g, "_") + "__" + lbl.replace(/[^a-z0-9]+/gi, "-").slice(0, 30) + ".png") });
    /* mesure la page dans l'état où elle est (zone = null) ou une de ses parties, après l'avoir descendue ; « deja » = constats
       déjà faits sur la page de départ, qu'on ne répète pas. La page entière est mesurée remontée tout en haut, comme la page
       de départ : sinon ce qui est passé sous la barre du haut pendant le défilement « chevauche » ses boutons (faux constat) */
    const mesureEtat = async (p, etat, zone, deja) => {
      await descendre(page);
      if (!zone) { await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(150); }
      const l = (await page.evaluate(mesurer, { tel, zone, largeur, bloc: true })).concat(await axe(zone));
      ajoute(e, p, etat, deja ? l.filter(x => !deja.has(cle(x))) : l);
    };
    /* Blocs repliables (<details> fermés) de « racine » (la page, ou une partie ouverte) : « Découverte du jour » sur téléphone,
       « Publier aussi dans d'autres cours », aides, compétences, unités du clavier… Chaque bloc fermé est ouvert en touchant son
       titre, la page est descendue (cartes à apparition douce), le bloc est mesuré seul, puis refermé. */
    const blocs = async (p, racine, prefixe) => {
      const n = await page.evaluate(r => { const c = [...document.querySelectorAll(r)].find(y => y.getBoundingClientRect().width > 0); return c ? c.querySelectorAll("details").length : 0; }, racine);
      for (let i = 0; i < Math.min(n, 12); i++) {
        const b = await page.evaluate(([r, i]) => { const c = [...document.querySelectorAll(r)].find(y => y.getBoundingClientRect().width > 0), d = c && c.querySelectorAll("details")[i];
          if (!d || d.open || !d.getBoundingClientRect().width) return null; const t = d.querySelector(":scope > summary"); if (!t) return null;
          t.scrollIntoView({ block: "center" }); t.click(); return { lbl: "bloc:" + t.textContent.trim().replace(/\s+/g, " ").slice(0, 25), sorte: "details." + (d.classList[0] || "?") }; }, [racine, i]);
        if (!b) continue; await page.waitForTimeout(450);
        const etat = prefixe + b.lbl;
        const ouvert = await page.evaluate(([r, i]) => { document.querySelectorAll("[data-audit-bloc]").forEach(x => x.removeAttribute("data-audit-bloc"));
          const c = [...document.querySelectorAll(r)].find(y => y.getBoundingClientRect().width > 0), d = c && c.querySelectorAll("details")[i]; if (!d || !d.open) return false; d.setAttribute("data-audit-bloc", "1"); return true; }, [racine, i]);
        if (!ouvert) { res.push({ ecran: e.nom, page: p, etat, f: "bloc qui ne s'ouvre pas", el: b.sorte, t: b.lbl }); continue; }
        await mesureEtat(p, etat, "[data-audit-bloc]");
        if (await page.evaluate(() => !document.querySelector("[data-audit-bloc]"))) res.push({ ecran: e.nom, page: p, etat, f: "bloc redessiné pendant la mesure", el: b.sorte, t: b.lbl });
        else { note(p, etat, b.sorte); if (i < 3) { await page.evaluate(() => document.querySelector("[data-audit-bloc]").scrollIntoView({ block: "start" })); await page.waitForTimeout(120); await photo(p, b.lbl); } }
        /* on referme, et on remet la page comme elle était */
        await page.evaluate(([r, i]) => { const c = [...document.querySelectorAll(r)].find(y => y.getBoundingClientRect().width > 0), d = c && c.querySelectorAll("details")[i];
          if (d && d.open) { const t = d.querySelector(":scope > summary"); if (t) t.click(); }
          document.querySelectorAll("[data-audit-bloc]").forEach(x => x.removeAttribute("data-audit-bloc")); scrollTo(0, 0); }, [racine, i]);
        await page.waitForTimeout(250);
      }
    };
    /* Ouvre le i-ième élément visible de « sel » (menu, fenêtre, texte d'une annonce), mesure la partie ouverte et ses blocs
       repliables, puis referme tout. Renvoie false s'il n'y a rien à ouvrir. « sorte » : à noter comme contenu replié ouvert ;
       « attendue » : la partie que ce geste doit ouvrir. Sans elle, la partie mesurée est la première de la liste qui est
       affichée, sauf le menu de gauche s'il l'était déjà avant le geste : sur ordinateur il reste affiché en permanence, et il
       était mesuré À LA PLACE de ce que le geste venait d'ouvrir (cloche, applications, texte d'une annonce : trouvé le
       10/12/2026 en glissant un défaut exprès dans chaque contenu replié). */
    const ZONES = ['.modal', '.dd-menu', '.drawer:not([hidden])', '.bellmenu', '.appsmenu', '.ddme .dd-menu', '[role=dialog]', '[role=menu]', '.post.composer'];
    const zonesAffichees = () => page.evaluate(c => c.filter(s => [...document.querySelectorAll(s)].some(y => y.getBoundingClientRect().width > 0 && getComputedStyle(y).visibility !== "hidden")), ZONES);
    /* Mesure une partie ouverte (menu, fenêtre). Si elle défile (longue fenêtre sur un petit téléphone, menu de gauche), elle
       est mesurée de haut en bas, pas à pas, comme la lit quelqu'un qui la fait défiler : sans cela, ce qui est plus bas que
       son cadre n'était pas regardé (ce contrôle ne mesure que ce qui se voit). Puis l'accessibilité, et sa place dans l'écran. */
    const mesurePartie = async (p, etat, z, bloc, famHors) => {
      const pas = await page.evaluate(z => { document.querySelectorAll("[data-audit-def]").forEach(y => y.removeAttribute("data-audit-def"));
        const x = [...document.querySelectorAll(z)].find(y => y.getBoundingClientRect().width > 0); if (!x) return 0;
        const c = [x, ...x.querySelectorAll("*")].filter(y => /auto|scroll/.test(getComputedStyle(y).overflowY) && y.scrollHeight > y.clientHeight + 8 && y.clientHeight > 60).sort((a, b) => b.clientHeight - a.clientHeight)[0];
        if (!c) return 0; c.setAttribute("data-audit-def", "1"); c.scrollTop = 0; return Math.min(8, Math.ceil((c.scrollHeight - c.clientHeight) / Math.max(80, c.clientHeight - 60))); }, z);
      let l = await page.evaluate(mesurer, { tel, zone: z, largeur, bloc });
      for (let i = 0; i < pas; i++) { await page.evaluate(() => { const c = document.querySelector("[data-audit-def]"); if (c) c.scrollTop += Math.max(80, c.clientHeight - 60); }); await page.waitForTimeout(60);
        l = l.concat(await page.evaluate(mesurer, { tel, zone: z, largeur, bloc })); }
      if (pas) await page.evaluate(() => { const c = document.querySelector("[data-audit-def]"); if (c) { c.scrollTop = 0; c.removeAttribute("data-audit-def"); } });
      const vus = new Set(); ajoute(e, p, etat, l.filter(x => !vus.has(cle(x)) && vus.add(cle(x)))); ajoute(e, p, etat, await axe(z));
      /* la partie ouverte sort-elle de l'écran ? */
      const hors = await page.evaluate(([z, largeur]) => { const x = [...document.querySelectorAll(z)].find(y => y.getBoundingClientRect().width > 0); if (!x) return null; const r = x.getBoundingClientRect(); return r.left < -1 || r.right > Math.min(largeur, innerWidth) + 1 || r.top < -1 || (r.bottom > innerHeight + 1 && getComputedStyle(x).overflowY === "visible" && getComputedStyle(x).position !== "static") ? Math.round(r.left) + "," + Math.round(r.right) + "," + Math.round(r.top) + "," + Math.round(r.bottom) + " / " + innerWidth + "×" + innerHeight : null; }, [z, largeur]);
      if (hors) res.push({ ecran: e.nom, page: p, etat, f: famHors || "menu hors de l'écran", el: z, t: hors });
    };
    /* recharge la page (les données fictives reviennent à leur état de départ), puis refait la préparation de la page en cours */
    let prepaCourante = null;
    /* « attached » : sur le téléphone d'un élève, la page d'un questionnaire cache la barre du haut, premier élément de #app */
    const recharger = async () => { await page.reload({ waitUntil: "load" }); await page.waitForSelector("#app > :not(.loading)", { timeout: 15000, state: "attached" }); await page.waitForTimeout(800);
      if (prepaCourante) { await page.evaluate(PREPARATIONS[prepaCourante]); await page.waitForTimeout(1100); } };
    const remettre = async p => { if (await page.evaluate(h => location.hash !== h, H(p))) { await page.evaluate(h => { location.hash = h; }, H(p)); await page.waitForTimeout(700); } };
    /* ----- les fenêtres qu'un bouton ouvre (10/12/2026, soir) ----- */
    const faitesEcran = new Set(), photosFaites = new Set(); let faitesPage = new Set();   /* une fois par écran (barre du haut, menu de gauche) ou par page */
    const SEL_OUVRE = OUVRE.concat(OUVRE_PUIS_RECHARGE).map(a => '[data-act="' + a + '"]').concat(OUVRE_LIENS.map(c => 'a.qside[data-cle="' + c + '"]')).join(",") + "," + OUVRE_AUTRES;
    const fenOuvertes = () => page.evaluate(L => L.filter(s => [...document.querySelectorAll(s)].some(y => { const r = y.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(y).visibility !== "hidden"; })), Object.keys(FENETRES));
    /* les boutons d'ouverture affichés dans « racine » : un par acte et par variante (devoir, questionnaire ou documentation ; laboratoire) */
    /* « sauf » : ce qui est dans « racine » mais appartient à une autre partie (la barre du haut, le menu de gauche et la barre
       du bas sont dans #app). Un lien rapide n'ouvre le panneau à côté qu'au-dessus de 760 px de large : en dessous, le site le
       laisse ouvrir un nouvel onglet, et ce contrôle n'y touche pas. */
    const boutons = (racine, sauf) => page.evaluate(([sel, racine, sauf]) => { const vus = new Set(), out = [], simLocale = x => /^simulations\//.test(x.dataset.u || "") ? x.dataset.u.replace(/^.*\/|\.html$/g, "") : "";
      for (const x of document.querySelectorAll(sel)) { if (!x.closest(racine) || (sauf && x.closest(sauf)) || x.disabled || x.getAttribute("aria-disabled") === "true") continue; const r = x.getBoundingClientRect(); if (!r.width || !r.height) continue;
        const act = x.dataset.act || (x.tagName === "IMG" ? "image" : x.matches("a.qside") ? "lien" : "visio"), v = x.dataset.k || x.dataset.l || x.dataset.cle || simLocale(x), k = act + (v ? "|" + v : "");
        if ((act === "lien" && innerWidth <= 760) || (act === "visio" && /Android/i.test(navigator.userAgent)) || (act === "image" && (x.closest("a") || x.dataset.eco))) continue; if (vus.has(k)) continue; vus.add(k);
        out.push({ act, v, k, t: (x.getAttribute("aria-label") || x.textContent || x.getAttribute("title") || "").trim().replace(/\s+/g, " ").slice(0, 25) }); }
      return out; }, [SEL_OUVRE, racine, sauf || ""]);
    const toucher = (racine, b, sauf) => page.evaluate(([sel, racine, b, sauf]) => { const simLocale = x => /^simulations\//.test(x.dataset.u || "") ? x.dataset.u.replace(/^.*\/|\.html$/g, "") : ""; for (const x of document.querySelectorAll(sel)) { if (!x.closest(racine) || (sauf && x.closest(sauf)) || x.disabled) continue; const r = x.getBoundingClientRect(); if (!r.width || !r.height) continue;
        if ((x.dataset.act || (x.tagName === "IMG" ? "image" : x.matches("a.qside") ? "lien" : "visio")) !== b.act || (x.dataset.k || x.dataset.l || x.dataset.cle || simLocale(x)) !== b.v || (b.act === "image" && (x.closest("a") || x.dataset.eco))) continue; x.scrollIntoView({ block: "center" }); x.click(); return true; } return false; }, [SEL_OUVRE, racine, b, sauf || ""]);
    /* referme la fenêtre : touche Échap ; sinon son bouton Fermer, Annuler ou « Passer la visite », le seul clic fait dans une fenêtre */
    const fermer = async (p, etat) => {
      await page.keyboard.press("Escape"); await page.waitForTimeout(220);
      let r = await fenOuvertes();
      if (r.length) {
        if (await page.evaluate(s => { const x = [...document.querySelectorAll(s)].find(y => y.getBoundingClientRect().width > 0); return !!x && x.getAttribute("aria-modal") === "true"; }, r[0])) res.push({ ecran: e.nom, page: p, etat, f: "fenêtre que la touche Échap ne ferme pas", el: r[0], t: "" });
        await page.evaluate(L => { for (const s of L) for (const x of document.querySelectorAll(s)) { const b = x.querySelector('[data-act="mclose"],[data-act$="fermer"],[data-cp="fermer"],[data-sp="fermer"],[data-a11y="fermer"],[data-simtel="fermer"],[data-vis="passer"]'); if (b) b.click(); } }, r);
        await page.waitForTimeout(250); r = await fenOuvertes();
        if (r.length) { res.push({ ecran: e.nom, page: p, etat, f: "fenêtre qui ne se ferme pas", el: r[0], t: "" }); await recharger(); }
      }
      await remettre(p);
    };
    /* ouvre la fenêtre du bouton b (affiché dans « racine »), la mesure, puis la referme */
    /* le nom d'une fenêtre ouverte : celui du panneau, ou la sorte de la fenêtre ordinaire (lue dans l'état du site) */
    const nomFenetre = async (z, b) => FENETRES[z] ? FENETRES[z] + (b && (z === "#labPanel .labboite" || z === "#sidePanel") ? " " + (b.act === "simu" ? "simu" : b.v || b.act) : "")
      : page.evaluate(() => { try { const m = window.__ppTest.etat().modal; return m ? m.kind + (m.kind === "confirm" ? ":" + (m.action || "information") : "") : "?"; } catch (_) { return "?"; } });
    /* un bouton de la liste ne doit ouvrir qu'une fenêtre de la page : un nouvel onglet est une erreur de la liste */
    const ongletsOuverts = (p, etat, b) => { if (b.act === "copieattente") onglets.length = 0; if (onglets.length) { res.push({ ecran: e.nom, page: p, etat, f: "bouton du contrôle qui ouvre un nouvel onglet", el: b.k, t: onglets.join(" ").slice(0, 110) }); onglets.length = 0; } };
    /* mesure une fenêtre ouverte, sous le nom « nom » : son contenu de haut en bas, sa place dans l'écran, ses blocs repliables */
    const mesureFenetre = async (p, etat, z, nom) => {
      await mesurePartie(p, etat, z, false, "fenêtre hors de l'écran"); note(p, etat, "fenêtre " + nom);
      if (!photosFaites.has(nom)) { photosFaites.add(nom); await photo(p, "fenetre-" + nom); }
      await blocs(p, z, etat + " > ");
    };
    /* ===== L'intérieur des simulations du site (niveau 3, 11/12/2026) =====
       Une simulation du dossier simulations/ est une page à part, affichée dans un cadre : à côté de la page sur ordinateur,
       en plein écran sur téléphone. Ni les mesures ni l'outil axe n'entraient dans ce cadre. Elle y est maintenant mesurée
       comme une page, à la largeur réelle du cadre : au début de l'animation, à la fin (les nombres affichés sont alors les
       plus longs), puis dans ses deux autres langues (les règles d'écriture du français ne valent que pour le français).
       « cadre » : le cadre de la simulation, ou la page elle-même quand la simulation est ouverte seule (nouvel onglet). */
    const mesureSimu = async (cadre, sim, p, etat, lieu) => {
      const axeCadre = async () => { if (!AXE) return []; if (!(await cadre.evaluate(() => !!window.axe))) await cadre.addScriptTag({ content: AXE });
        return cadre.evaluate(async () => { const r = await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa"], resultTypes: ["violations"] }); return r.violations.flatMap(v => v.nodes.slice(0, 3).map(n => ({ f: "axe " + v.id, el: n.target.join(" "), t: (n.any[0]?.message || n.all[0]?.message || "").slice(0, 110) }))); }); };
      const vus = new Set();
      const mesure = async (lbl, francais) => {
        const e2 = etat + (lbl ? " > " + lbl : ""), lf = await cadre.evaluate(() => document.documentElement.clientWidth);
        let l = (await cadre.evaluate(mesurer, { tel, zone: null, largeur: lf })).concat(await axeCadre());
        if (!francais) l = l.filter(x => !/^(accord|pas d'espace|« \.\.\. »)/.test(x.f));
        ajoute(e, p, e2, l.filter(x => x.f === "valeur brute" || (!vus.has(cle(x)) && vus.add(cle(x)))).map(x => ({ ...x, el: "simulation " + sim + " : " + x.el })));
        if (!lbl && !photosFaites.has(sim + lieu)) { photosFaites.add(sim + lieu); await photo(p, "simulation-" + sim + "-" + lieu); } note(p, e2, "simulation " + sim + " (" + lieu + (lbl ? ", " + lbl : "") + ")");
      };
      await mesure("", true);
      if (await cadre.evaluate(() => { const t = document.getElementById("timeline"); if (!t) return false; t.value = t.max; t.dispatchEvent(new Event("input", { bubbles: true })); return true; })) { await page.waitForTimeout(350); await mesure("fin de l'animation", true); }
      for (const lg of ["en", "ar", "fr"]) { if (!(await cadre.evaluate(lg => { const b = document.querySelector('.langs button[data-lang="' + lg + '"]'); if (!b) return false; b.click(); return true; }, lg))) break;
        await page.waitForTimeout(300); if (lg !== "fr") await mesure("langue " + lg, false); }
    };
    const interieur = async (p, etat) => {
      const cadre = page.frames().find(f => f !== page.mainFrame() && /\/simulations\/[^?#]+\.html/.test(f.url())); if (!cadre) return;
      await cadre.waitForLoadState("load").catch(() => {}); await page.waitForTimeout(500);
      await mesureSimu(cadre, cadre.url().replace(/^.*\/simulations\/(?:[^\/]+\/)*/, "").replace(/\.html.*$/, ""), p, etat + " > intérieur", "dans son cadre");
    };
    const fenetre = async (p, racine, b, prefixe, deja, sauf) => {
      const recharge = OUVRE_PUIS_RECHARGE.includes(b.act), memoire = recharge ? await page.evaluate(() => JSON.stringify(Object.entries(localStorage))) : null;
      if (!(await toucher(racine, b, sauf))) return;
      let z = null; for (let n = 0; n < 14 && !z; n++) { await page.waitForTimeout(120); z = (await fenOuvertes())[0] || null; }   /* certaines attendent leurs données avant de s'afficher */
      let etat = prefixe + "fenêtre:" + b.k + " (" + b.t + ")";
      ongletsOuverts(p, etat, b);
      if (!z) { res.push({ ecran: e.nom, page: p, etat, f: "fenêtre qui ne s'ouvre pas", el: b.k, t: b.t }); await page.keyboard.press("Escape"); await remettre(p); return; }
      await page.waitForTimeout(400);                                                  /* le temps que son contenu arrive (liste des élèves connectés…) */
      const nom = await nomFenetre(z, b);
      etat = prefixe + "fenêtre:" + nom + " (" + b.t + ")";
      await mesureFenetre(p, etat, z, nom);
      if (z === "#ppSimu" || z === "#sidePanel") await interieur(p, etat);
      /* la visite guidée : une bulle par étape ; « Suivant » ne fait que passer à l'étape suivante */
      if (z === "#ppVisite .vbulle") for (let n = 2; n <= 12; n++) { await page.evaluate(() => { const s = document.querySelector('#ppVisite [data-vis="suivant"]'); if (s) s.click(); }); await page.waitForTimeout(200);
        if (!(await fenOuvertes()).includes(z)) break; await mesurePartie(p, etat + " > étape " + n, z, false, "fenêtre hors de l'écran"); note(p, etat + " > étape " + n, "fenêtre " + nom + " étape"); }
      /* dans la fenêtre : les boutons qui ne font que montrer autre chose (palettes, ligne du lien, « Joindre à mon devoir ») */
      for (const sel of DANS[z] || []) {
        if (!(await fenOuvertes()).includes(z)) { if (!(await toucher(racine, b, sauf))) break; await page.waitForTimeout(700); if (!(await fenOuvertes()).includes(z)) break; }
        const lbl = await page.evaluate(([z, sel]) => { const x = document.querySelector(z + " " + sel); if (!x || !x.getBoundingClientRect().width) return null; const l = (x.getAttribute("aria-label") || x.getAttribute("title") || x.textContent || "").trim().slice(0, 25); x.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })); x.click(); return l; }, [z, sel]);
        if (lbl === null) continue;
        await page.waitForTimeout(450);
        const apres = await fenOuvertes(), autre = apres.find(y => y !== z);
        if (autre) { const nom2 = await nomFenetre(autre, null); await mesureFenetre(p, etat + " > fenêtre:" + nom2 + " (" + lbl + ")", autre, nom2); await fermer(p, etat); }
        else if (apres.includes(z)) { const e2 = etat + " > " + lbl; await mesurePartie(p, e2, z, false, "fenêtre hors de l'écran"); note(p, e2, "fenêtre " + nom + " > " + sel.replace(/[^a-z-]+/gi, " ").trim()); await photo(p, "fenetre-" + nom + "-" + lbl); }
        else res.push({ ecran: e.nom, page: p, etat, f: "fenêtre qui ne s'ouvre pas", el: sel, t: lbl });
      }
      if (!(await fenOuvertes()).includes(z)) { await fermer(p, etat); ongletsOuverts(p, etat, b); return; }
      /* le Coin Perso et le panneau à côté resserrent la page quand elle garde assez de place (560 px, ajusterPanneaux dans
         20-coinperso.js) : elle est alors mesurée de nouveau, resserrée. Sinon le panneau se pose par-dessus (téléphone,
         téléphone couché, tablette tenue debout) : la page n'a pas changé, il n'y a rien à mesurer de plus. Une page resserrée
         à moins de 560 px est un constat : elle garderait la mise en page d'un grand écran dans une colonne étroite. */
      if (z === "#coinPerso" || z === "#sidePanel") {
        const serre = await page.evaluate(() => { const w = Math.round(document.body.getBoundingClientRect().width); return w < innerWidth - 100 ? w : 0; });
        if (serre && serre < 552) res.push({ ecran: e.nom, page: p, etat, f: "page trop serrée par un panneau", el: z, t: serre + " px pour la page, écran de " + (await page.evaluate(() => innerWidth)) + " px" });
        if (serre) await mesureEtat(p, etat + " > page resserrée", null, deja);
        /* la barre de navigation du bas reste entière sous le panneau (il s'arrête au-dessus d'elle) */
        const cache = await page.evaluate(z => { const nb = document.querySelector(".navbas"), x = document.querySelector(z); if (!nb || !x || getComputedStyle(nb).display === "none") return null;
          const a = nb.getBoundingClientRect(), b = x.getBoundingClientRect(); return b.bottom > a.top + 1 && b.left < a.right && b.right > a.left ? Math.round(b.bottom - a.top) + " px de la barre du bas sous le panneau" : null; }, z);
        if (cache) res.push({ ecran: e.nom, page: p, etat, f: "barre du bas cachée par un panneau", el: z, t: cache });
      }
      await fermer(p, etat); ongletsOuverts(p, etat, b);
      if (recharge) { await page.evaluate(m => { localStorage.clear(); for (const [k, v] of JSON.parse(m)) localStorage.setItem(k, v); }, memoire);
        await recharger(); await descendre(page); }
    };
    /* les boutons d'ouverture affichés dans « racine », un à un ; « faites » : ceux déjà ouverts (de la page ou de l'écran) */
    const fenetresDe = async (p, racine, faites, prefixe, deja, sauf) => { for (let n = 0; n < 30; n++) { const b = (await boutons(racine, sauf)).find(b => !faites.has(b.k)); if (!b) break; faites.add(b.k); await fenetre(p, racine, b, prefixe, deja, sauf); } };
    /* la page d'un cours, d'un devoir… est dans main.content ; l'éditeur, les paramètres d'un cours et la correction d'un travail
       remplissent toute la page : la « page » est donc tout #app, sauf la barre du haut, le menu de gauche et la barre du bas */
    const CADRE = ".topbar, .drawer, .navbas";
    const fenetresPage = (p, prefixe, deja) => fenetresDe(p, "#app", faitesPage, prefixe, deja, CADRE);
    /* Ouvre le i-ième élément visible de « sel » (menu, fenêtre, texte d'une annonce), mesure la partie ouverte et ses blocs
       repliables, puis referme tout. Renvoie false s'il n'y a rien à ouvrir. « sorte » : à noter comme contenu replié ouvert ;
       « attendue » : la partie que ce geste doit ouvrir. Sans elle, la partie mesurée est la première de la liste qui est
       affichée, sauf le menu de gauche s'il l'était déjà avant le geste : sur ordinateur il reste affiché en permanence, et il
       était mesuré À LA PLACE de ce que le geste venait d'ouvrir (cloche, applications, texte d'une annonce : trouvé le
       10/12/2026 en glissant un défaut exprès dans chaque contenu replié).
       Depuis le 10/12/2026 au soir : les boutons d'un menu qui ouvrent une fenêtre (« Supprimer », « Renommer »…) sont touchés
       un à un, la fenêtre est mesurée puis refermée, et le menu est rouvert pour le bouton suivant. */
    const partie = async (p, sel, i, avecPhoto, sorte, attendue, deja) => {
      const avant = await zonesAffichees();
      const ouvrir = () => page.evaluate(([sel, i]) => { const x = [...document.querySelectorAll(sel)].filter(x => x.getBoundingClientRect().width)[i]; if (!x) return null; const l = x.dataset.act + ":" + (x.dataset.m || x.getAttribute("aria-label") || x.textContent.trim()).slice(0, 25); x.click(); return { l, local: !x.closest(".topbar, .drawer, .navbas") }; }, [sel, i]);
      const o = await ouvrir(); if (!o) return false; const lbl = o.l; await page.waitForTimeout(450);
      const apres = await zonesAffichees();
      const z = attendue ? (apres.includes(attendue) ? attendue : null) : (apres.find(s => !(s === ZONES[2] && avant.includes(s))) || null);
      if (z === ".post.composer") await descendre(page);                              /* la page vient d'être redessinée : ses cartes sont de nouveau à faire apparaître */
      if (z) { await mesurePartie(p, "ouvert " + lbl, z, z === ".post.composer");
        if (avecPhoto) await photo(p, lbl);
        if (sorte) note(p, "ouvert " + lbl, sorte);
        await blocs(p, z, "ouvert " + lbl + " > ");
        if (!sorte && z !== ".modal") { const faites = o.local ? faitesPage : faitesEcran;
          for (let n = 0; n < 12; n++) { const b = (await boutons(z)).find(b => !faites.has(b.k)); if (!b) break; faites.add(b.k);
            await fenetre(p, z, b, "ouvert " + lbl + " > ", deja);
            if (!(await zonesAffichees()).includes(z)) { if (!(await ouvrir())) break; await page.waitForTimeout(350); if (!(await zonesAffichees()).includes(z)) break; } } }
      } else if (sorte) res.push({ ecran: e.nom, page: p, etat: "ouvert " + lbl, f: "partie qui ne s'ouvre pas", el: sorte, t: lbl });
      await page.keyboard.press("Escape"); await page.waitForTimeout(150);
      await page.evaluate(h => { if (location.hash !== h) location.hash = h; document.querySelectorAll('.modal [data-act=mclose], .post.composer [data-act="ancancel"]').forEach(b => b.click()); }, H(p));
      await page.mouse.click(2, 300).catch(() => {}); await page.waitForTimeout(250);
      if (await page.evaluate(h => location.hash !== h, H(p))) { await page.evaluate(h => { location.hash = h; }, H(p)); await page.waitForTimeout(700); }
      return true;
    };
    for (const p of PAGES[e.role]) {
      errs = []; faitesPage = new Set();
      await page.evaluate(h => { location.hash = h; }, H(p)); await page.waitForTimeout(900);
      const prepa = p.split(" ~")[1]; prepaCourante = prepa || null;
      if (prepa) { await page.evaluate(PREPARATIONS[prepa]); await page.waitForTimeout(1100);
        if (!(await page.evaluate(s => [...document.querySelectorAll(s)].some(x => x.getBoundingClientRect().width), PREPARATIONS_PREUVE[prepa]))) res.push({ ecran: e.nom, page: p, etat: "page", f: "page préparée qui ne montre pas ce qu'elle devait", el: prepa, t: PREPARATIONS_PREUVE[prepa] }); }
      /* Apparition douce (39-effets.js, 09/12/2026) : une carte placée plus bas que l'écran reste transparente tant que le
         lecteur n'est pas descendu jusqu'à elle, et ce contrôle ne mesure que ce qui se voit. Depuis ces animations, il ne
         regardait donc plus le bas des longues pages (accueil, flux d'un cours, liste des simulations : jusqu'à 9 mots sur 10).
         On descend maintenant toute la page, écran par écran, comme un lecteur, puis on remonte : tout est affiché, puis
         mesuré. Une carte encore transparente au moment de la mesure est un constat (« carte restée transparente », écrit par
         la mesure elle-même) : soit elle ne s'afficherait jamais, soit ce contrôle ne l'a pas regardée. Ce qui est replié dans
         la page (blocs, onglets, lignes à déplier) est ouvert et mesuré plus bas. */
      await descendre(page);
      /* une page qui s'ouvre avec une fenêtre déjà affichée (lien d'invitation : la fenêtre « Rejoindre un cours ») : la fenêtre
         est mesurée comme les autres, puis refermée, et la page est mesurée sans elle */
      { const z = (await fenOuvertes())[0]; if (z) { const nom = await nomFenetre(z, null), etat = "fenêtre:" + nom + " (à l'arrivée sur la page)"; await mesureFenetre(p, etat, z, nom); await fermer(p, etat); await descendre(page); } }
      const depart = (await page.evaluate(mesurer, { tel, zone: null, largeur })).concat(await axe(null)); ajoute(e, p, "page", depart);
      const deja = new Set(depart.map(cle));
      /* un bouton touché en fait apparaître d'autres (verso d'une fiche : « Je savais » ; défi répondu : « Revoir la question » ;
         mode sélection de la Discussion : « Tout choisir » ; visionneuse : fichier suivant) : ceux d'une sorte pas encore
         touchée sur cette page le sont à leur tour, cinq au plus, avant que la page soit rechargée. Aussi après un onglet ou le travail d'un élève ouverts (visionneuse d'un fichier rendu, annotation…). */
      const SEL_MM = MONTRE.map(a => '[data-act="' + a + '"]').join(","), faitsM = new Set();
      const suite = async (p, etat) => { for (let n = 0; n < 5; n++) {
        const b = await page.evaluate(([sm, faits]) => { for (const y of document.querySelectorAll(sm)) { if (!y.getBoundingClientRect().width || y.disabled || faits.includes(y.dataset.act)) continue; y.setAttribute("data-audit-m", "1");
          return { a: y.dataset.act, t: (y.getAttribute("aria-label") || y.textContent || "").trim().replace(/\s+/g, " ").slice(0, 25) }; } return null; }, [SEL_MM, [...faitsM]]);
        if (!b) return; faitsM.add(b.a);
        const e2 = etat + " > montré " + b.a + ":" + b.t;
        await page.evaluate(() => { const y = document.querySelector("[data-audit-m]"); if (y) { y.removeAttribute("data-audit-m"); y.scrollIntoView({ block: "center" }); y.click(); } }); await page.waitForTimeout(/^(defi|fc)/.test(b.a) ? 1700 : 700);
        const z = (await fenOuvertes())[0];
        if (z) { const nom = await nomFenetre(z, null); await mesureFenetre(p, e2, z, nom); res.push({ ecran: e.nom, page: p, etat: e2, f: "(montré)", el: "montré " + b.a, t: "" }); }
        else { await mesureEtat(p, e2, null, deja); note(p, e2, "montré " + b.a); } } };
      /* les cinq couleurs de cours : la page est repeinte dans chacune, et seul le contraste est mesuré de nouveau */
      for (const k of COULEURS_COURS) {
        if (!(await page.evaluate(repeindre, k))) break;                              /* aucun bloc à la couleur d'un cours dans cette page */
        const etat = "couleur de cours:" + k;
        ajoute(e, p, etat, (await page.evaluate(mesurer, { tel, zone: null, largeur, seul: "contraste" })).filter(x => !deja.has(cle(x)))); note(p, etat, "couleur de cours " + k);
      }
      await page.evaluate(repeindre, null);
      /* contenu caché sous la barre du bas : on descend tout en bas */
      const bas = await page.evaluate(() => { scrollTo(0, 1e6); const fix = [...document.querySelectorAll("body *")].filter(x => { const s = getComputedStyle(x); const r = x.getBoundingClientRect(); return s.position === "fixed" && r.width > innerWidth * .6 && r.bottom >= innerHeight - 2 && r.top > innerHeight / 2 && !x.hidden && s.display !== "none" && s.visibility !== "hidden"; }); const haut = Math.min(innerHeight, ...fix.map(x => x.getBoundingClientRect().top)); const der = [...document.querySelectorAll("#app a, #app button, #app p, #app h2, #app .foot, #app footer, #app img")].filter(x => x.getBoundingClientRect().height > 0 && !x.closest(".navbas,#ppRendre") && getComputedStyle(x).position !== "fixed").pop(); return der ? { b: Math.round(der.getBoundingClientRect().bottom), haut: Math.round(haut), el: der.tagName + "." + der.className, t: (der.textContent || "").trim().slice(0, 30) } : null; });
      if (bas && bas.b > bas.haut + 2) res.push({ ecran: e.nom, page: p, etat: "page", f: "caché sous la barre du bas", el: bas.el, t: bas.t + " (" + bas.b + " > " + bas.haut + ")" });
      await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(OUT, e.nom + p.replace(/[\/ ~]+/g, "_") + ".png") });
      /* menus et fenêtres de la page */
      const choix = await page.evaluate(s => { const vus = new Set(), out = [];
        [...document.querySelectorAll(s)].filter(x => x.getBoundingClientRect().width).forEach((x, i) => { let k = x.dataset.act; if (k === "menu") k += ":" + (x.dataset.m || "").replace(/^(.)[^@]*@.*$/, "$1@").replace(/\d+$/, "#");
          if (!vus.has(k)) { vus.add(k); out.push(i); } }); return out.slice(0, 20); }, OUVREURS);
      for (const [n, i] of choix.entries()) if (!(await partie(p, OUVREURS, i, n < 3, null, null, deja))) break;
      /* les boutons affichés qui ouvrent une fenêtre : ceux de la page (une fois par page), puis ceux de la barre du haut, du
         menu de gauche et de la barre du bas (une fois par écran : ils sont les mêmes partout) */
      await fenetresPage(p, "", deja);
      await fenetresDe(p, CADRE, faitesEcran, "", deja);

      /* ===== Ce qui est replié dans la page (depuis le 10/12/2026) =====
         Avant, ce contrôle ne mesurait que la page telle qu'elle s'ouvre, avec ses menus. Tout ce que le lecteur ouvre d'un geste
         DANS la page n'était mesuré par aucun test : blocs repliables, autres onglets, lignes à déplier, texte d'une annonce,
         fenêtre « Écrire dans ta copie » sur téléphone, travail d'un élève côté professeur. */
      /* 1. le texte d'une annonce et, sur téléphone, la fenêtre « Écrire dans ta copie » : une fois chacun, avec leurs blocs */
      for (const [sel, sorte, zone] of [['[data-act="annoncer"]', "annonce", ".post.composer"], ['[data-act="wordtel"]', "fenêtre copie Word", ".modal"]])
        if (await page.evaluate(s => [...document.querySelectorAll(s)].some(x => x.getBoundingClientRect().width), sel)) await partie(p, sel, 0, true, sorte, zone);
      /* 2. les blocs repliables de la page */
      await blocs(p, "#app", "ouvert ");
      /* 3. les onglets de la page (boutons : Instructions / Travaux des élèves, À faire / En retard / Terminés, fiches de
         physique ; les onglets d'un cours sont des liens vers d'autres pages, déjà dans la liste) : chaque onglet non choisi est
         ouvert, la page est mesurée dans cet état, puis l'onglet de départ est remis */
      const TAB = '#app [role="tab"][data-act]';
      const ong = await page.evaluate(s => [...document.querySelectorAll(s)].map((x, i) => ({ i, on: x.getAttribute("aria-selected") === "true", w: x.getBoundingClientRect().width, t: x.textContent.trim().replace(/\s+/g, " ").slice(0, 25), sorte: "onglet " + x.dataset.act })).filter(o => o.w), TAB);
      const clicOnglet = i => page.evaluate(([s, i]) => { const x = document.querySelectorAll(s)[i]; if (x) { x.scrollIntoView({ block: "center" }); x.click(); } }, [TAB, i]);
      for (const o of ong.filter(o => !o.on).slice(0, 10)) {
        const etat = "ouvert onglet:" + o.t;
        await clicOnglet(o.i); await page.waitForTimeout(600);
        if (!(await page.evaluate(([s, i]) => { const x = document.querySelectorAll(s)[i]; return !!x && x.getAttribute("aria-selected") === "true"; }, [TAB, o.i]))) { res.push({ ecran: e.nom, page: p, etat, f: "onglet qui ne s'ouvre pas", el: o.sorte, t: o.t }); continue; }
        await mesureEtat(p, etat, null, deja); note(p, etat, o.sorte);
        await blocs(p, "#app", etat + " > ");
        await suite(p, etat);
        await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(120); await photo(p, "onglet-" + o.t);
        await fenetresPage(p, etat + " > ", deja);
      }
      if (ong.some(o => !o.on) && ong.some(o => o.on)) { await clicOnglet(ong.find(o => o.on).i); await page.waitForTimeout(500); }
      /* 4. les lignes à déplier (liste des travaux d'un cours, suivi des élèves) : la première ligne fermée de chaque sorte */
      const LIG = '#app [data-act="toggle"][data-id]';
      const lig = await page.evaluate(s => { const vus = new Set();
        return [...document.querySelectorAll(s)].map(x => { const tr = x.matches("tr"); return { id: x.dataset.id, w: x.getBoundingClientRect().width,
          ferme: tr ? !(x.nextElementSibling && x.nextElementSibling.querySelector(".suividetail")) : x.getAttribute("aria-expanded") !== "true",
          sorte: tr ? "ligne suivi" : "ligne travaux " + x.dataset.id[0], k: tr ? "tr" : x.dataset.id[0] + ((x.querySelector(".ico") || {}).innerHTML || "").length,
          t: ((x.querySelector(".tt, td") || x).textContent || "").trim().replace(/\s+/g, " ").slice(0, 25) }; })
          .filter(o => o.w && o.ferme && !vus.has(o.k) && vus.add(o.k)).slice(0, 6); }, LIG);
      for (const o of lig) {
        const etat = "ouvert ligne:" + o.t;
        const clic = () => page.evaluate(([s, id]) => { const x = [...document.querySelectorAll(s)].find(y => y.dataset.id === id); if (x) { x.scrollIntoView({ block: "center" }); x.click(); } }, [LIG, o.id]);
        await clic(); await page.waitForTimeout(500);
        const ouvert = await page.evaluate(([s, id]) => { document.querySelectorAll("[data-audit-bloc]").forEach(x => x.removeAttribute("data-audit-bloc"));
          const x = [...document.querySelectorAll(s)].find(y => y.dataset.id === id); if (!x) return false;
          const z = x.matches("tr") ? (x.nextElementSibling && x.nextElementSibling.querySelector(".suividetail") ? x.nextElementSibling : null) : (x.getAttribute("aria-expanded") === "true" ? x.closest(".work") : null);
          if (!z) return false; z.setAttribute("data-audit-bloc", "1"); return true; }, [LIG, o.id]);
        if (!ouvert) { res.push({ ecran: e.nom, page: p, etat, f: "ligne qui ne se déplie pas", el: o.sorte, t: o.t }); continue; }
        await mesureEtat(p, etat, "[data-audit-bloc]"); note(p, etat, o.sorte);
        if (await page.evaluate(() => { const z = document.querySelector("[data-audit-bloc]"); if (z) z.scrollIntoView({ block: "start" }); return !!z; })) { await page.waitForTimeout(120); await photo(p, "ligne-" + o.t); }
        await page.evaluate(() => { document.querySelectorAll("[data-audit-bloc]").forEach(x => x.removeAttribute("data-audit-bloc")); });
        await clic(); await page.waitForTimeout(350);                                 /* on replie */
      }
      /* 5. page d'un devoir, côté professeur : le travail d'un élève (note, commentaire, compétences) n'apparaît qu'après avoir
         choisi l'élève dans la liste. Le premier élève de chaque état (rendu, pas rendu…) est ouvert, la page est mesurée, ses
         blocs repliables aussi ; changer de page puis revenir remet la liste sans élève choisi */
      const ELV = '#app [data-act="sel"][data-n]:not([data-n=""])';
      const elv = await page.evaluate(s => { const vus = new Set();
        return [...document.querySelectorAll(s)].map(x => ({ n: x.dataset.n, w: x.getBoundingClientRect().width, k: ((x.querySelector("small") || {}).textContent || "").trim().split(" · ")[0] || "?" }))
          .filter(o => o.w && !vus.has(o.k) && vus.add(o.k)).slice(0, 4); }, ELV);
      for (const o of elv) {
        const etat = "ouvert élève:" + o.k;
        await page.evaluate(([s, n]) => { const x = [...document.querySelectorAll(s)].find(y => y.dataset.n === n); if (x) { x.scrollIntoView({ block: "center" }); x.click(); } }, [ELV, o.n]); await page.waitForTimeout(600);
        if (!(await page.evaluate(n => { try { return window.__ppTest.etat().sel === n; } catch (_) { return false; } }, o.n))) res.push({ ecran: e.nom, page: p, etat, f: "travail d'élève qui ne s'ouvre pas", el: "élève", t: o.k });
        else { await mesureEtat(p, etat, null, deja); note(p, etat, "élève " + o.k);
          await blocs(p, "#app", etat + " > ");
          await suite(p, etat);
          await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(120); await photo(p, "eleve-" + o.k);
          await fenetresPage(p, etat + " > ", deja); }
        await page.evaluate(() => { location.hash = "#/accueil"; }); await page.waitForTimeout(400);
        await page.evaluate(h => { location.hash = h; }, H(p)); await page.waitForTimeout(800);
      }
      /* 6. ce qu'un bouton change DANS la page sans ouvrir de fenêtre (niveau 3, partie B, 15/12/2026) : verso d'une fiche de
         révision, panneau d'un e-mail aux élèves, visionneuse d'un fichier, mode sélection de la Discussion… Le premier bouton
         affiché de chaque sorte (liste MONTRE) est touché, la page est mesurée dans ce nouvel état (ou la fenêtre, s'il en
         ouvre une), puis la page est rechargée : les données fictives et l'affichage reviennent à leur état de départ. */
      const SEL_M = MONTRE.map(a => '#app [data-act="' + a + '"]').join(",");
      const mo = await page.evaluate(([s, sauf]) => { const vus = new Set(), out = [];
        for (const x of document.querySelectorAll(s)) { if (x.closest(sauf) || x.disabled || x.getAttribute("aria-disabled") === "true") continue; const r = x.getBoundingClientRect(); if (!r.width || !r.height) continue;
          if (vus.has(x.dataset.act)) continue; vus.add(x.dataset.act); out.push({ a: x.dataset.act, t: (x.getAttribute("aria-label") || x.textContent || x.getAttribute("title") || "").trim().replace(/\s+/g, " ").slice(0, 25) }); }
        return out.slice(0, 15); }, [SEL_M, CADRE]);
      for (const o of mo.filter(o => !faitsM.has(o.a))) {
        faitsM.add(o.a);
        const etat = "montré " + o.a + ":" + o.t;
        const ok = await page.evaluate(([s, a, sauf]) => { const x = [...document.querySelectorAll(s)].find(y => y.dataset.act === a && !y.closest(sauf) && !y.disabled && y.getBoundingClientRect().width); if (!x) return false; x.scrollIntoView({ block: "center" }); x.click(); return true; }, [SEL_M, o.a, CADRE]);
        if (!ok) continue;
        await page.waitForTimeout(/^(defi|fc)/.test(o.a) ? 1700 : 700);   /* la carte du défi et la fiche de révision se retournent en 0,7 s : mesurées en route, elles paraissent écrasées */
        const z = (await fenOuvertes())[0];
        if (z) { const nom = await nomFenetre(z, null); await mesureFenetre(p, etat, z, nom); res.push({ ecran: e.nom, page: p, etat, f: "(montré)", el: "montré " + o.a, t: "" }); }
        else { await mesureEtat(p, etat, null, deja); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(100); if (!photosFaites.has("montré " + o.a)) { photosFaites.add("montré " + o.a); await photo(p, "montre-" + o.a); }
          note(p, etat, "montré " + o.a); }
        await suite(p, etat);
        await recharger(); await remettre(p); await descendre(page);
      }
      /* 7. les boutons d'un menu « ⋮ » ou d'un menu du haut qui ne font que montrer autre chose (Écrire un e-mail à l'élève,
         Ouvrir le lien, Modifier l'annonce…) : chaque menu de la page est rouvert, le premier bouton de chaque sorte qu'il
         contient est touché, la page (ou la fenêtre ouverte) est mesurée, puis la page est rechargée. Les menus de la barre du
         haut et du menu de gauche ne sont regardés qu'une fois par écran (ils sont les mêmes partout). */
      for (const i of choix) {
        const dansCadre = await page.evaluate(([s, i, c]) => { const x = [...document.querySelectorAll(s)].filter(x => x.getBoundingClientRect().width)[i]; return !x || !!x.closest(c); }, [OUVREURS, i, CADRE]);
        const faits = dansCadre ? faitesEcran : faitsM, pref = dansCadre ? "montré " : "";
        for (let n = 0; n < 6; n++) {
          if (!(await page.evaluate(([s, i]) => { const x = [...document.querySelectorAll(s)].filter(x => x.getBoundingClientRect().width)[i]; if (!x) return false; x.click(); return true; }, [OUVREURS, i]))) break;
          await page.waitForTimeout(400);
          const b = await page.evaluate(([zones, sm, faits, pref]) => { for (const z of zones) for (const m of document.querySelectorAll(z)) { if (!m.getBoundingClientRect().width) continue;
            for (const y of m.querySelectorAll(sm)) { if (!y.getBoundingClientRect().width || y.disabled || faits.includes(pref + y.dataset.act)) continue; y.setAttribute("data-audit-m", "1");
              return { a: y.dataset.act, t: (y.getAttribute("aria-label") || y.textContent || "").trim().replace(/\s+/g, " ").slice(0, 25) }; } } return null; }, [ZONES, SEL_MM, [...faits], pref]);
          if (!b) { await page.keyboard.press("Escape"); await page.waitForTimeout(150); await remettre(p); break; }
          faits.add(pref + b.a);
          const etat = "menu > montré " + b.a + ":" + b.t;
          await page.evaluate(() => { const y = document.querySelector("[data-audit-m]"); if (y) { y.removeAttribute("data-audit-m"); y.click(); } }); await page.waitForTimeout(700);
          const z = (await fenOuvertes())[0];
          if (z) { const nom = await nomFenetre(z, null); await mesureFenetre(p, etat, z, nom); res.push({ ecran: e.nom, page: p, etat, f: "(montré)", el: "montré " + b.a, t: "" }); }
          else { await mesureEtat(p, etat, null, deja); note(p, etat, "montré " + b.a); }
          if (!dansCadre) await suite(p, etat);
          await recharger(); await remettre(p); await descendre(page);
        }
      }
      /* fenêtre « Pas de fichier Word » : l'élève choisit un fichier Word pour le rendre (une fois par écran ; rien n'est envoyé,
         le site écarte le fichier et explique pourquoi) */
      if (e.role === "eleve" && !faitesEcran.has("fichier Word") && await page.evaluate(() => !!document.querySelector("#fileIn"))) {
        faitesEcran.add("fichier Word");
        await page.setInputFiles("#fileIn", { name: "Compte rendu de TP.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: Buffer.from("essai") });
        let z = null; for (let n = 0; n < 12 && !z; n++) { await page.waitForTimeout(120); z = (await fenOuvertes())[0] || null; }
        if (!z) res.push({ ecran: e.nom, page: p, etat: "fenêtre:fichier Word choisi", f: "fenêtre qui ne s'ouvre pas", el: "fichier Word", t: "#fileIn" });
        else { await page.waitForTimeout(300); const nom = await nomFenetre(z, null), etat = "fenêtre:" + nom + " (fichier Word choisi)"; await mesureFenetre(p, etat, z, nom); await fermer(p, etat); }
      }
      /* les simulations du site ouvertes seules, en pleine page (lien « Ouvrir dans un nouvel onglet ») : sur un téléphone, le
         cadre du plein écran a déjà la largeur de l'écran ; ailleurs, la page entière est plus large que le panneau à côté */
      if (p === "/simulations" && !tel) {
        for (const sim of SIMS_LOCALES) { await page.goto(base + "/simulations/ch12/" + sim + ".html", { waitUntil: "load" }); await page.waitForTimeout(400);
          await mesureSimu(page.mainFrame(), sim, p, "simulation seule:" + sim, "en pleine page"); }
        await page.goto(base + "/#/simulations", { waitUntil: "load" }); await page.waitForSelector("#app > :not(.loading)", { timeout: 15000, state: "attached" }); await page.waitForTimeout(800);
      }
      errs.forEach(x => res.push({ ecran: e.nom, page: p, etat: "page", f: "erreur JS", el: "", t: x.slice(0, 160) }));
      /* après une page préparée, la page est rechargée : les données fictives redeviennent celles de départ */
      if (prepa) { prepaCourante = null; await recharger(); }
    }
    /* ===== Les cartes « du jour » de l'accueil (niveau 3, 11/12/2026) =====
       La simulation, le défi, l'anecdote et la constante « du jour » changent chaque jour : ce contrôle ne mesurait que ceux
       du jour où il tourne (un texte trop long pour un petit téléphone pouvait attendre son jour pendant des semaines). Ici,
       dans une page à part, chaque carte de chaque sorte est affichée à son tour (window.__ppTest.decouverte, posé par
       24-decouvertes.js pour les tests ; il rend le nombre de cartes de chaque sorte) et le bloc des cartes est mesuré. Le
       défi l'est dans ses trois états : la question, la carte retournée après une réponse, la question revue avec la bonne
       réponse en vert. Cette page demande « moins d'animations » : la carte se retourne alors d'un coup (sinon il faudrait
       attendre une seconde et demie par défi) ; la carte animée, elle, est mesurée avec l'accueil, plus haut. Seul le bloc
       des cartes est mesuré ici : le reste de l'accueil l'a déjà été. Pas sur les écrans « long » : ces cartes ne changent
       pas avec la longueur des noms. window.__PP_CARTES : pour la preuve par le piège (essai-piege.js). */
    if (PAGES[e.role].includes("/accueil") && !e.long) {
      const ctx2 = await nav.newContext({ ...dev, ...(e.vue ? { viewport: e.vue } : {}), locale: "fr-FR", serviceWorkers: "block", colorScheme: e.sombre ? "dark" : "light", reducedMotion: "reduce", bypassCSP: true });
      await ctx2.addInitScript(([uid, role]) => { window.__PP_ROLE = role; window.__PP_CARTES = 1; try { localStorage.setItem("pp_tel_" + uid + "_visite", "1"); localStorage.setItem("pp_tel_" + uid + "_installvu", "1"); } catch (_) {} }, [UID, e.role]);
      await ctx2.route("**/*", r => { const u = new URL(r.request().url()); if (u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:") return r.continue(); return r.fulfill({ status: 200, contentType: /fonts\.googleapis/.test(u.hostname) ? "text/css" : "text/plain", body: "" }); });
      const pg = await ctx2.newPage(), p = "/accueil", vus = new Set(), er2 = []; pg.on("pageerror", x => er2.push("JS " + x.message));
      const mes = async (etat, zone, sorte) => { const l = await pg.evaluate(mesurer, { tel, zone, largeur: pg.viewportSize().width });
        l.filter(x => x.f === "valeur brute" || (!vus.has(x.f + "|" + x.el + "|" + x.t) && vus.add(x.f + "|" + x.el + "|" + x.t))).forEach(x => res.push({ ecran: e.nom, page: p, etat, ...x }));
        res.push({ ecran: e.nom, page: p, etat, f: "(ouvert)", el: sorte, t: "" }); };
      const clic = s => pg.evaluate(s => { const b = [...document.querySelectorAll(s)].find(x => !x.disabled && x.getBoundingClientRect().width); if (!b) return false; b.click(); return true; }, s);
      await pg.goto(base + "/#/accueil", { waitUntil: "load" }); await pg.waitForSelector("#app > :not(.loading)", { timeout: 15000 }); await pg.waitForTimeout(800);
      /* le site dit combien il a de cartes de chaque sorte (et affichera la carte demandée) */
      const nb = await pg.evaluate(() => { const t = window.__ppTest; return t && t.decouverte ? t.decouverte(0) : null; });
      if (!nb) res.push({ ecran: e.nom, page: p, etat: "cartes du jour", f: "cartes du jour : le site ne sait plus les afficher une à une", el: "window.__ppTest.decouverte", t: "" });
      else Object.keys(nb).forEach(k => res.push({ ecran: e.nom, page: p, etat: "cartes du jour", f: "(cartes du site)", el: k, t: String(nb[k]) }));
      for (let j = 0, tours = nb ? Math.max(...Object.values(nb)) : 0; j < tours; j++) {
        await pg.evaluate(j => { window.__ppTest.decouverte(j); window.dispatchEvent(new HashChangeEvent("hashchange")); }, j); await pg.waitForTimeout(j ? 90 : 400);
        /* sur un téléphone, les cartes sont dans le bloc replié « Découverte du jour » : on l'ouvre (il reste ouvert ensuite) */
        if (await pg.evaluate(() => { const d = document.querySelector("details.decjour"); if (!d || d.open) return false; d.querySelector("summary").click(); return true; })) await pg.waitForTimeout(350);
        if (!(await pg.evaluate(() => { const z = document.querySelector(".decouvertes"); if (!z) return false; z.scrollIntoView({ block: "center" }); return true; }))) { res.push({ ecran: e.nom, page: p, etat: "cartes du jour", f: "cartes du jour introuvables", el: ".decouvertes", t: "" }); break; }
        for (let n = 0; n < 15 && await pg.evaluate(() => [...document.querySelectorAll(".decouvertes .rv:not(.vu)")].filter(x => !x.checkVisibility || x.checkVisibility()).length); n++) await pg.waitForTimeout(60);
        const etat = "cartes du jour:" + (j + 1);
        const qui = await pg.evaluate(() => { const t = s => ((document.querySelector(s) || {}).textContent || "").trim().replace(/\s+/g, " "); return [["simulations", t(".decsim h3")], ["defis", t("#decDefi .recto h3")], ["anecdotes", t("#decFait > p")], ["constantes", t(".decconst .muted")]]; });
        qui.forEach(([k, t]) => { if (j < nb[k]) res.push({ ecran: e.nom, page: p, etat, f: "(carte)", el: k, t }); });
        await mes(etat, ".decouvertes", "carte du jour");
        if (j < nb.defis && await clic('#decDefi [data-act="defirep"]')) { await pg.waitForTimeout(140);
          await mes(etat + " > défi répondu", "#decDefi", "carte du jour (défi répondu)");
          if (await clic('#decDefi [data-act="defiretour"]')) { await pg.waitForTimeout(90); await mes(etat + " > défi revu", "#decDefi", "carte du jour (défi revu)"); } }
      }
      er2.forEach(x => res.push({ ecran: e.nom, page: p, etat: "cartes du jour", f: "erreur JS", el: "", t: x.slice(0, 160) }));
      await ctx2.close();
    }
    await ctx.close();
  }
  await nav.close(); srv.close();
  process.stdout.write(JSON.stringify(res));
}
/* ===== Les fenêtres que le site sait ouvrir (depuis le 10/12/2026 au soir) =====
   Elles sont lues dans le code du site : « S.modal = { kind: "…" } » pour la fenêtre ordinaire (avec l'action pour une
   confirmation), plus les panneaux de FENETRES. Pendant un contrôle entier, chacune doit avoir été ouverte et mesurée au moins
   une fois, sur un écran au moins ; sinon c'est un constat (« fenêtre jamais ouverte »). Celles que ce contrôle ne sait pas
   ouvrir sont écrites ici, avec la raison : rien n'est laissé de côté sans le dire. Une nouvelle fenêtre ajoutée au site est
   donc signalée d'elle-même tant qu'aucune page ne l'ouvre. */
const FENETRES_NON_OUVERTES = {
  scan: "le bouton « Scanner mon travail papier » a été retiré du site (commit 4301710) ; le code de la fenêtre est resté",
  copieauth: "ne s'ouvre que si le navigateur bloque la fenêtre de connexion à OneDrive",
  "confirm:odorphelins": "demande une réponse de OneDrive (dossiers de cours supprimés) que les données d'essai n'ont pas"
};
const NB_DIALOGUES = 14;   /* nombre de « role=dialog » écrits dans sources/build : s'il change, une fenêtre a été ajoutée ou retirée, et FENETRES est à revoir */
function fenetresDuSite() {
  const dir = path.join(REPO, "sources", "build"), sortes = new Set(); let dialogues = 0;
  for (const f of fs.readdirSync(dir).filter(f => /\.js$/.test(f))) { const t = fs.readFileSync(path.join(dir, f), "utf8");
    dialogues += (t.match(/role="dialog"|"role", *"dialog"/g) || []).length;
    for (const m of t.matchAll(/S\.modal\s*=\s*\{\s*kind\s*:\s*"([a-z]+)"/g)) { let k = m[1];
      if (k === "confirm") { const a = /action\s*:\s*"([a-z]+)"/.exec(t.slice(m.index, m.index + 900)); k += ":" + (a ? a[1] : "information"); }
      sortes.add(k); } }
  const panneaux = Object.values(FENETRES).filter(Boolean).flatMap(n => n === "labo" ? ["labo dosage", "labo tir", "labo onde", "labo radio", "labo atome", "labo binaire"] : [n]);
  return { sortes: [...sortes].sort(), panneaux, dialogues };
}
/* faux positifs connus (vérifiés à l'œil le 12/11/2026) */
const FAUX_POSITIFS = [
  r => /vh|pp-sr|sr-only/.test(r.el) && r.f === "texte rogné",                       /* textes réservés aux lecteurs d'écran */
  r => /fformule/.test(r.el) && r.f === "texte rogné",                                /* formule : défilable sur ordinateur */
  r => /bellfoot/.test(r.el) && r.f === "chevauchement",                              /* pied de la cloche collé en bas pendant le défilement */
  r => /pointage\.html/.test(r.el) && r.f === "axe color-contrast",                   /* carte en train d'apparaître (animation) */
  r => r.f === "mot coupé" && /@/.test(r.t),
  r => r.f === "texte rogné" && /body > a|cder > a|smitem/.test(r.el),                /* titres très longs limités à 2 lignes (voulu) */
  r => r.f === "chevauchement" && /fcdocs/.test(r.el) && /×[0-9]$/.test(r.t),         /* liens des fiches de révision : < 10 px */
  r => r.f === "chevauchement" && /rtxt ⟷ .*dlbtn/.test(r.el),                        /* bouton Télécharger posé dans la carte (le texte lui laisse la place) */                                          /* adresses e-mail longues sur petit écran */
  r => r.f === "menu hors de l'écran" && /ouvert menu/.test(r.etat),                  /* menu en bas d'une longue page : on y arrive en faisant défiler */
  r => r.f === "chevauchement" && /tpgo|tpautres|telqui|etapecase/.test(r.el) && /^\d+×([0-9]|1[0-9])$/.test(r.t), /* zones de toucher élargies qui se touchent de < 20 px */
];
/* Mode sombre : le site a DEUX chemins vers les mêmes couleurs. « Automatique » (l'appareil est en sombre) passe par
   « @media (prefers-color-scheme:dark){:root:not([data-theme="light"]) X{…}} » ; « Sombre » choisi dans le menu passe par
   « :root[data-theme="dark"] X{…} ». Les écrans sombres de ce contrôle ne suivent que le premier. Chaque règle de l'un doit
   donc exister à l'identique dans l'autre : sinon un défaut corrigé pour un chemin reste dans l'autre (le 10/12/2026, 9 règles
   n'avaient pas leur jumelle : flèches des vecteurs noires sur fond sombre, logos des liens rapides…). Lecture d'app.css,
   sans navigateur ; rend la liste des règles sans jumelle. */
function jumellesSombres() {
  const css = fs.readFileSync(path.join(REPO, "app.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, ""), R = [];
  const regles = (txt, sombre) => { let i = 0;
    while (i < txt.length) { const acc = txt.indexOf("{", i); if (acc < 0) break; const tete = txt.slice(i, acc).trim();
      let n = 1, j = acc + 1; while (j < txt.length && n) { if (txt[j] === "{") n++; else if (txt[j] === "}") n--; j++; }
      const corps = txt.slice(acc + 1, j - 1);
      if (tete.startsWith("@media")) regles(corps, sombre || /prefers-color-scheme\s*:\s*dark/.test(tete));
      else if (!tete.startsWith("@")) R.push({ sel: tete, corps: corps.trim().replace(/\s+/g, " ").replace(/;$/, ""), sombre });
      i = j; } };
  regles(css, false);
  const A = new Set(), B = new Set(), CHOISI = /^(:root|html)\[data-theme="?dark"?\]\s*/, AUTO = /^(:root|html):not\(\[data-theme="?light"?\]\)\s*/;
  for (const r of R) for (const s of r.sel.split(/,(?![^(]*\))/)) { const x = s.replace(/\s+/g, " ").trim();
    if (!r.sombre && CHOISI.test(x)) A.add(x.replace(CHOISI, "") + " {" + r.corps + "}");
    else if (r.sombre && AUTO.test(x)) B.add(x.replace(AUTO, "") + " {" + r.corps + "}");
    else if (r.sombre) B.add("(règle écrite dans une media sombre sans « :root:not([data-theme=\"light\"]) ») " + x); }
  return [...A].filter(k => !B.has(k)).map(k => ({ el: k, t: "écrite pour « Sombre » choisi, absente pour « Automatique »" }))
    .concat([...B].filter(k => !A.has(k)).map(k => ({ el: k, t: "écrite pour « Automatique », absente pour « Sombre » choisi" })));
}
if (groupe !== "tout") auditGroupe().catch(e => { console.error(e); process.exit(1); });
else {
  const DEBUT = Date.now();
  const { execFile } = require("child_process");
  const un = g => new Promise(ok => execFile(process.execPath, [__filename, "@" + g], { maxBuffer: 1 << 28, env: process.env }, (e, out) => { try { ok(JSON.parse(out.slice(out.indexOf("[")))); } catch (_) { console.error("écran " + g + " : échec", e || ""); ok([{ f: "erreur de l'audit", el: g, t: String(e).slice(0, 200), ecran: g, page: "", etat: "" }]); } }));
  /* Un processus par écran, quatre à la fois (PP_AUDIT_PROCESSUS pour en changer), les plus longs d'abord : un écran du
     professeur (57 pages, beaucoup de fenêtres) prend presque deux fois le temps d'un écran d'élève, et rangés par groupes
     fixes ils faisaient attendre trois processeurs sur quatre pendant un quart d'heure (10/12/2026). */
  const poids = e => (e.role === "prof" ? 10 : e.role === "eleve" ? 6 : 1) + (e.long ? 1 : 0);
  const aFaire = Object.values(G).flat().filter(e => PAGES[e.role].length).sort((x, y) => poids(y) - poids(x)), NB_ECRANS = aFaire.length;
  const NB_PAGES = aFaire.reduce((n, e) => n + PAGES[e.role].length, 0), ls = [];
  const ouvrier = async () => { while (aFaire.length) ls.push(await un(aFaire.shift().nom)); };
  Promise.all(Array.from({ length: Math.max(1, Number(process.env.PP_AUDIT_PROCESSUS) || 4) }, ouvrier)).then(() => {
    const ouverts = ls.flat().filter(r => r.f === "(ouvert)");
    const res = ls.flat().filter(r => r.f[0] !== "(" && !FAUX_POSITIFS.some(f => f(r)));        /* « (ouvert) », « (carte) »… : des notes du contrôle, pas des constats */
    jumellesSombres().forEach(x => res.push({ f: "mode sombre : règle sans jumelle", el: x.el, t: x.t, ecran: "app.css", page: "", etat: "page" }));
    /* contrôle entier : chaque sorte de contenu replié doit avoir été ouverte au moins une fois */
    if (!FILTRE && !FILTRE_E) REPLIES_ATTENDUS.filter(k => !ouverts.some(r => r.el === k || r.el.startsWith(k + " "))).forEach(k => res.push({ f: "contenu replié jamais ouvert", el: k, t: "aucune page ne l'a montré", ecran: "", page: "", etat: "page" }));
    /* contrôle entier : chaque fenêtre que le site sait ouvrir doit avoir été ouverte au moins une fois (ou être dans la liste
       de celles que ce contrôle ne sait pas ouvrir, avec sa raison) */
    const FS = fenetresDuSite(), fenOuv = new Set(ouverts.filter(r => /^fenêtre /.test(r.el)).map(r => r.el.slice(8)));
    if (!FILTRE && !FILTRE_E) {
      FS.sortes.filter(k => !FENETRES_NON_OUVERTES[k] && !fenOuv.has(k) && !(k === "wordtel" && fenOuv.has("copie Word"))).forEach(k => res.push({ f: "fenêtre jamais ouverte", el: k, t: "aucune page de ce contrôle ne l'a ouverte", ecran: "", page: "", etat: "page" }));
      FS.panneaux.filter(k => ![...fenOuv].some(o => o === k || o.startsWith(k + " "))).forEach(k => res.push({ f: "fenêtre jamais ouverte", el: k, t: "aucune page de ce contrôle ne l'a ouverte", ecran: "", page: "", etat: "page" }));
      Object.keys(FENETRES_NON_OUVERTES).filter(k => fenOuv.has(k) || !FS.sortes.includes(k)).forEach(k => res.push({ f: "liste des fenêtres non ouvertes à revoir", el: k, t: fenOuv.has(k) ? "elle a été ouverte : la retirer de la liste" : "elle n'existe plus dans le site : la retirer de la liste", ecran: "", page: "", etat: "page" }));
    }
    /* niveau 3 : chaque simulation du site doit avoir été mesurée de l'intérieur, et chaque carte « du jour » affichée */
    const sims = ouverts.filter(r => /^simulation /.test(r.el)), cartes = ouverts.filter(r => /^carte du jour/.test(r.el));
    const cartesSite = {}, cartesVues = {}; ls.flat().forEach(r => { if (r.f === "(cartes du site)") cartesSite[r.el] = Math.max(cartesSite[r.el] || 0, Number(r.t)); else if (r.f === "(carte)" && r.t) (cartesVues[r.el] = cartesVues[r.el] || new Set()).add(r.t); });
    if (!FILTRE && !FILTRE_E) {
      SIMS_LOCALES.filter(s => !sims.some(r => r.el.startsWith("simulation " + s + " ("))).forEach(s => res.push({ f: "simulation jamais mesurée", el: s + ".html", t: "aucun écran ne l'a ouverte", ecran: "", page: "", etat: "page" }));
      if (!Object.keys(cartesSite).length) res.push({ f: "cartes du jour jamais mesurées", el: "accueil", t: "aucun écran ne les a affichées une à une", ecran: "", page: "", etat: "page" });
      Object.keys(cartesSite).filter(k => (cartesVues[k] || new Set()).size < cartesSite[k]).forEach(k => res.push({ f: "carte du jour jamais affichée", el: k, t: (cartesVues[k] || new Set()).size + " affichées sur " + cartesSite[k], ecran: "", page: "", etat: "page" }));
    }
    /* partie B : chaque bouton d'action du site doit être rangé dans une famille (toujours, même pendant un contrôle partiel) */
    const ACTS = boutonsDuSite(), RANGES = new Set(Object.values(BOUTONS).join(" ").split(/\s+/).filter(Boolean));
    [...ACTS].filter(a => !RANGES.has(a)).sort().forEach(a => res.push({ f: "bouton d'action rangé nulle part", el: a, t: "dire dans BOUTONS (audit-complet.js) ce qu'il fait", ecran: "", page: "", etat: "page" }));
    [...RANGES].filter(a => !ACTS.has(a)).sort().forEach(a => res.push({ f: "bouton rangé qui n'existe plus dans le site", el: a, t: "le retirer de BOUTONS (audit-complet.js)", ecran: "", page: "", etat: "page" }));
    if (FS.dialogues !== NB_DIALOGUES) res.push({ f: "fenêtres du site : le nombre a changé", el: FS.dialogues + " « role=dialog » dans sources/build, " + NB_DIALOGUES + " attendus", t: "revoir FENETRES et NB_DIALOGUES dans ce contrôle", ecran: "", page: "", etat: "page" });
    const fam = {};
    for (const r of res) { const k = r.f + " | " + r.el.replace(/\d+/g, "#").slice(0, 90) + " | " + (r.etat === "page" ? "page" : r.etat.split(":")[0]); (fam[k] = fam[k] || new Set()).add(r.ecran + " " + r.page + " " + r.t.slice(0, 50)); }
    const ks = Object.keys(fam).sort((a, b) => fam[b].size - fam[a].size);
    ks.forEach(k => console.log(fam[k].size + "  " + k + "\n      ex. " + [...fam[k]].slice(0, 2).join(" ; ")));
    const replies = ouverts.filter(r => !/^fenêtre (?!copie Word)/.test(r.el) && !/^(simulation |carte du jour|montré )/.test(r.el)), fen = ouverts.filter(r => /^fenêtre (?!copie Word)/.test(r.el));
    const sortes = {}; replies.forEach(r => { const k = r.el.replace(/^(élève|ligne travaux|couleur de cours) .*/, "$1"); sortes[k] = (sortes[k] || 0) + 1; });
    console.log("\nPages regardées : " + NB_PAGES + " (sur " + NB_ECRANS + " écrans).");
    console.log("Contenus repliés ouverts et mesurés : " + replies.length + (replies.length ? " (" + Object.keys(sortes).sort().map(k => k + " ×" + sortes[k]).join(", ") + ")" : ""));
    const sf = {}; fen.forEach(r => { const k = r.el.slice(8).replace(/ > .*/, "").replace(/ étape$/, ""); sf[k] = (sf[k] || 0) + 1; });
    console.log("Fenêtres ouvertes et mesurées : " + fen.length + " (" + Object.keys(sf).length + " sortes : " + Object.keys(sf).sort().map(k => k + " ×" + sf[k]).join(", ") + ")");
    const ss = {}; sims.forEach(r => { const k = r.el.slice(11).replace(/ \(.*/, ""); ss[k] = (ss[k] || 0) + 1; });
    console.log("Simulations mesurées de l'intérieur : " + sims.length + " mesures (" + Object.keys(ss).length + " simulations : " + Object.keys(ss).sort().map(k => k + " ×" + ss[k]).join(", ") + ")");
    console.log("Cartes du jour mesurées : " + cartes.length + " (" + Object.keys(cartesSite).sort().map(k => k + " : " + (cartesVues[k] || new Set()).size + " sur " + cartesSite[k]).join(", ") + ")");
    const montres = ls.flat().filter(r => (r.f === "(ouvert)" || r.f === "(montré)") && /^montré /.test(r.el)), sm = new Set(montres.map(r => r.el.slice(7)));
    console.log("Boutons qui changent la page, touchés et mesurés : " + montres.length + " (" + sm.size + " sortes sur " + MONTRE.length + " ; jamais affichés dans les pages de ce contrôle : " + (MONTRE.filter(a => !sm.has(a)).join(" ") || "aucun") + ")");
    console.log("Boutons d'action du site : " + ACTS.size + ", tous rangés dans une famille" + ([...ACTS].some(a => !RANGES.has(a)) ? " SAUF ceux signalés plus haut" : "") + ".");
    console.log("Fenêtres que ce contrôle ne sait pas ouvrir : " + Object.keys(FENETRES_NON_OUVERTES).map(k => k + " (" + FENETRES_NON_OUVERTES[k] + ")").join(" ; ") + ".");
    const partiel = FILTRE || FILTRE_E ? " (AUDIT PARTIEL : " + [FILTRE ? "pages « " + process.env.PP_AUDIT_PAGES + " »" : "", FILTRE_E ? "écrans « " + process.env.PP_AUDIT_ECRANS + " »" : ""].filter(Boolean).join(", ") + " seulement ; avant une mise en ligne, lancer l'audit entier)" : "";
    console.log("Durée : " + Math.round((Date.now() - DEBUT) / 60000) + " min.");
    console.log((ks.length ? "\nRésultat : " + ks.length + " sorte(s) de constat à regarder." : "\nRésultat : aucun constat.") + partiel);
    process.exit(ks.length ? 1 : 0);
  });
}
