"use strict";
/* =====================================================================
   PhysiquePro · AUDIT COMPLET (audit final du 12/11/2026)
   ---------------------------------------------------------------------
   Passe TOUT le site au crible, famille de défauts par famille, au lieu
   de regarder quelques pages : 540 pages sur 20 écrans (prof ordinateur
   et téléphone, élève ordinateur, iPhone SE/13/paysage, Pixel 7, Galaxy,
   Android 320 px, mode sombre, et données à TEXTES TRÈS LONGS), avec
   chaque menu et chaque fenêtre ouverts.
   Familles : mot coupé en fin de ligne, texte rogné, page plus large que
   l'écran, élément qui sort de
   l'écran, texte < 12 px et cible < 44 px sur téléphone, boutons qui se
   chevauchent, menu hors de l'écran, accords (1 élèves…), « ... »,
   espace avant ? ! ; :, image sans alt, accessibilité axe-core (si
   installé : npm i axe-core dans sources/tests), erreurs JavaScript.
   Lancer depuis la racine du dépôt, seul (il occupe les 4 processeurs) :
     node sources/tests/audit-complet.js          (les 4 groupes en parallèle)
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
   Faux positifs connus déjà écartés (voir FAUX_POSITIFS plus bas).
   ===================================================================== */
const path = require("path"), fs = require("fs");
const REPO = path.join(__dirname, "..", "..");
const { demarrer } = require(REPO + "/sources/tests/serveur");
const { chromium, devices } = require("playwright");
let AXE = null; try { AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8"); } catch (_) { console.log("(axe-core absent : contrôle d'accessibilité sauté — npm i axe-core dans sources/tests)"); }
const UID = "00000000-0000-4000-8000-000000000002";
const PAGES = {
  visiteur: ["/accueil", "/outils", "/simulations", "/physique", "/donnees"],
  eleve: ["/accueil", "/classe/tle", "/classe/tle/flux", "/classe/tle/travaux", "/classe/tle/personnes", "/classe/tle/notes", "/classe/snt",
    "/devoir/1", "/devoir/2", "/devoir/3", "/quiz/1", "/quiz/2", "/todo", "/agenda", "/semaine", "/revisions", "/outils", "/simulations", "/physique",
    "/rendezvous", "/admin/profil", "/donnees", "/chat", "/chat/tle", "/chat/tle/prive"],
  prof: ["/accueil", "/classe/tle", "/classe/tle/flux", "/classe/tle/travaux", "/classe/tle/personnes", "/classe/tle/notes", "/classe/tle/corriger",
    "/classe/tle/parametres", "/classe/snt", "/devoir/1", "/devoir/2", "/devoir/3", "/quiz/1", "/todo", "/agenda", "/semaine", "/revisions", "/programmes",
    "/corbeille", "/suivi", "/urgences", "/rendezvous", "/outils", "/simulations", "/physique",
    "/admin/profil", "/admin/site", "/admin/cours", "/admin/eleves", "/admin/fichiers", "/admin/import", "/admin/sauvegarde", "/donnees",
    "/editer/devoir/new/tle", "/editer/questionnaire/new/tle", "/editer/question/new/tle", "/editer/documentation/new/tle",
    "/chat", "/chat/tle", "/chat/tle/eleves", "/chat/tle/" + UID]
};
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
const groupe = process.argv[2] || "tout";
const OUT = path.join(__dirname, "captures", "audit", groupe); if (groupe !== "tout") fs.mkdirSync(OUT, { recursive: true });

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
          if (haut !== null && h !== haut && !/[-\u2010\u00ad]/.test(m[0].slice(der, i))) entreLettres = true;
          haut = h; der = i; }
        if (!entreLettres) continue;
        R.push({ f: "mot coupé", el: chemin(p), t: w.slice(0, 40) });
      }
    }
    for (const x of root.querySelectorAll("*")) {
      if (!vis(x) || x.closest(EXCL)) continue;
      const s = getComputedStyle(x), r = x.getBoundingClientRect();
      const aTexte = [...x.childNodes].some(c => c.nodeType === 3 && c.nodeValue.trim().length > 1);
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
      if (tel && x.matches("a[href],button,select,input:not([type=hidden]),[role=button],summary,label.opt") && !(x.tagName === "A" && x.closest("p,li,.richtext,.reponse,small,.notecom") && !x.className)) {
        if (x.type === "checkbox" || x.type === "radio") { const l = x.closest("label"); if (l && Math.min(l.getBoundingClientRect().height, l.getBoundingClientRect().width) >= 44) continue; }
        if (Math.min(r.width, r.height) < 44 && s.position !== "absolute") R.push({ f: "cible < 44 px", el: chemin(x), t: Math.round(r.width) + "×" + Math.round(r.height) + " « " + (x.textContent.trim() || x.getAttribute("aria-label") || "").slice(0, 20) + " »" });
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
    const rectsVus = x => { const r = x.getBoundingClientRect(); let t = r.top, b = r.bottom;
      if (hautColle && !colles.some(c => c.contains(x))) t = Math.max(t, hautColle);
      for (let a = x.parentElement; a && a !== document.body; a = a.parentElement) { const sa = getComputedStyle(a);
        if (/auto|scroll|hidden/.test(sa.overflowY) && a.scrollHeight > a.clientHeight + 1) { const ra = a.getBoundingClientRect(); t = Math.max(t, ra.top); b = Math.min(b, ra.bottom); } }
      const m = getComputedStyle(x).display === "inline" ? [...x.getClientRects()].filter(q => q.width > 0.5 && q.height > 0.5) : [];
      return (m.length > 1 ? m : [r]).map(q => ({ left: q.left, right: q.right, top: Math.max(q.top, t), bottom: Math.min(q.bottom, b) })); };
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

/* Ce qu'un geste ouvre par-dessus la page (menus, fenêtres) : ouvert par ce contrôle, 8 par page au plus. */
const OUVREURS = '[data-act="menu"],[data-act="dd"],[data-act="drawer"],[data-act="bell"],[data-act="apps"],[data-act="me"],[data-act="join"],[data-act="pasmoi"]';
/* Ce qui est replié DANS la page, et que le lecteur ouvre d'un geste (depuis le 10/12/2026). Pendant un contrôle entier, chaque
   sorte doit avoir été ouverte et mesurée au moins une fois : sinon c'est un constat (« contenu replié jamais ouvert »), pour
   que ce contrôle ne cesse jamais de regarder quelque chose sans le dire. */
const REPLIES_ATTENDUS = ["details.decjour", "details.aussi", "details.aide", "details.crdet", "details.kpunites", "details.wordaide", "details.compbloc",
  "onglet ptab", "onglet todotab", "onglet phyong", "ligne travaux", "ligne suivi", "annonce", "fenêtre copie Word", "élève",
  "couleur de cours pc", "couleur de cours snt", "couleur de cours si", "couleur de cours tech", "couleur de cours pix"];

/* Les cinq couleurs de cours. Les données d'essai n'ont que deux cours, un bleu et un vert : le rouge, l'ocre et le bleu pétrole
   n'étaient regardés par aucun test. Cette fonction, exécutée dans la page, la repeint dans une couleur (variables --c et --bb
   que le site pose sur ses blocs) ; sans couleur, elle remet la page comme elle était. Elle rend le nombre de blocs repeints. */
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
  for (const e of G[groupe]) {
    if (!PAGES[e.role].length) continue;                                             /* audit partiel : aucune page de ce rôle */
    const dev = e.dev ? devices[e.dev] : {}, tel = !!(e.dev && dev.isMobile);
    const ctx = await nav.newContext({ ...dev, ...(e.vue ? { viewport: e.vue } : {}), locale: "fr-FR", serviceWorkers: "block", colorScheme: e.sombre ? "dark" : "light", bypassCSP: true });
    await ctx.addInitScript(([uid, role, long]) => { window.__PP_ROLE = role; if (long) window.__PP_LONG = 1; try { localStorage.setItem("pp_tel_" + uid + "_visite", "1"); localStorage.setItem("pp_tel_" + uid + "_installvu", "1"); } catch (_) {} }, [UID, e.role, !!e.long]);
    await ctx.route("**/*", r => { const u = new URL(r.request().url()); if (u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:") return r.continue(); return r.fulfill({ status: 200, contentType: /fonts\.googleapis/.test(u.hostname) ? "text/css" : "text/plain", body: "" }); });
    const page = await ctx.newPage(); let errs = [];
    const largeur = page.viewportSize().width;                                        /* la vraie largeur de l'écran simulé */
    page.on("pageerror", x => errs.push("JS " + x.message)); page.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errs.push("console " + m.text()); });
    page.on("dialog", d => d.dismiss().catch(() => {}));
    await page.goto(base + "/#/accueil", { waitUntil: "load" }); await page.waitForSelector("#app > :not(.loading)", { timeout: 15000 }); await page.waitForTimeout(800);
    const axe = async zone => { if (!AXE) return []; if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE }); return page.evaluate(async z => { const r = await axe.run(z ? { include: [z] } : document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa"], resultTypes: ["violations"] }); return r.violations.flatMap(v => v.nodes.slice(0, 3).map(n => ({ f: "axe " + v.id, el: n.target.join(" "), t: (n.any[0]?.message || n.all[0]?.message || "").slice(0, 110) }))); }, zone); };
    /* ----- ce qui est replié dans la page (10/12/2026) ----- */
    const cle = x => x.f + "|" + x.el + "|" + x.t;
    const note = (p, etat, sorte) => res.push({ ecran: e.nom, page: p, etat, f: "(ouvert)", el: sorte, t: "" });
    const photo = (p, lbl) => page.screenshot({ path: path.join(OUT, e.nom + p.replace(/\//g, "_") + "__" + lbl.replace(/[^a-z0-9]+/gi, "-").slice(0, 30) + ".png") });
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
    const partie = async (p, sel, i, avecPhoto, sorte, attendue) => {
      const avant = await zonesAffichees();
      const lbl = await page.evaluate(([sel, i]) => { const x = [...document.querySelectorAll(sel)].filter(x => x.getBoundingClientRect().width)[i]; if (!x) return null; const l = x.dataset.act + ":" + (x.dataset.m || x.getAttribute("aria-label") || x.textContent.trim()).slice(0, 25); x.click(); return l; }, [sel, i]);
      if (!lbl) return false; await page.waitForTimeout(450);
      const apres = await zonesAffichees();
      const z = attendue ? (apres.includes(attendue) ? attendue : null) : (apres.find(s => !(s === ZONES[2] && avant.includes(s))) || null);
      if (z === ".post.composer") await descendre(page);                              /* la page vient d'être redessinée : ses cartes sont de nouveau à faire apparaître */
      if (z) { ajoute(e, p, "ouvert " + lbl, await page.evaluate(mesurer, { tel, zone: z, largeur, bloc: z === ".post.composer" })); ajoute(e, p, "ouvert " + lbl, await axe(z));
        /* la partie ouverte sort-elle de l'écran ? */
        const hors = await page.evaluate(([z, largeur]) => { const x = [...document.querySelectorAll(z)].find(y => y.getBoundingClientRect().width > 0); const r = x.getBoundingClientRect(); return r.left < -1 || r.right > Math.min(largeur, innerWidth) + 1 || (r.bottom > innerHeight + 1 && getComputedStyle(x).overflowY === "visible" && getComputedStyle(x).position !== "static") ? Math.round(r.left) + "," + Math.round(r.right) + "," + Math.round(r.bottom) + " / " + innerWidth + "×" + innerHeight : null; }, [z, largeur]);
        if (hors) res.push({ ecran: e.nom, page: p, etat: "ouvert " + lbl, f: "menu hors de l'écran", el: z, t: hors });
        if (avecPhoto) await photo(p, lbl);
        if (sorte) note(p, "ouvert " + lbl, sorte);
        await blocs(p, z, "ouvert " + lbl + " > ");
      } else if (sorte) res.push({ ecran: e.nom, page: p, etat: "ouvert " + lbl, f: "partie qui ne s'ouvre pas", el: sorte, t: lbl });
      await page.keyboard.press("Escape"); await page.waitForTimeout(150);
      await page.evaluate(h => { if (location.hash !== h) location.hash = h; document.querySelectorAll('.modal [data-act=mclose], .post.composer [data-act="ancancel"]').forEach(b => b.click()); }, "#" + p);
      await page.mouse.click(2, 300).catch(() => {}); await page.waitForTimeout(250);
      if (await page.evaluate(h => location.hash !== h, "#" + p)) { await page.evaluate(h => { location.hash = h; }, "#" + p); await page.waitForTimeout(700); }
      return true;
    };
    for (const p of PAGES[e.role]) {
      errs = [];
      await page.evaluate(h => { location.hash = h; }, "#" + p); await page.waitForTimeout(900);
      /* Apparition douce (39-effets.js, 09/12/2026) : une carte placée plus bas que l'écran reste transparente tant que le
         lecteur n'est pas descendu jusqu'à elle, et ce contrôle ne mesure que ce qui se voit. Depuis ces animations, il ne
         regardait donc plus le bas des longues pages (accueil, flux d'un cours, liste des simulations : jusqu'à 9 mots sur 10).
         On descend maintenant toute la page, écran par écran, comme un lecteur, puis on remonte : tout est affiché, puis
         mesuré. Une carte encore transparente au moment de la mesure est un constat (« carte restée transparente », écrit par
         la mesure elle-même) : soit elle ne s'afficherait jamais, soit ce contrôle ne l'a pas regardée. Ce qui est replié dans
         la page (blocs, onglets, lignes à déplier) est ouvert et mesuré plus bas. */
      await descendre(page);
      const depart = (await page.evaluate(mesurer, { tel, zone: null, largeur })).concat(await axe(null)); ajoute(e, p, "page", depart);
      const deja = new Set(depart.map(cle));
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
      await page.screenshot({ path: path.join(OUT, e.nom + p.replace(/\//g, "_") + ".png") });
      /* menus et fenêtres de la page */
      const nb = await page.evaluate(s => [...document.querySelectorAll(s)].filter(x => x.getBoundingClientRect().width).length, OUVREURS);
      for (let i = 0; i < Math.min(nb, 8); i++) if (!(await partie(p, OUVREURS, i, i < 3))) break;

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
        await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(120); await photo(p, "onglet-" + o.t);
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
          await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(120); await photo(p, "eleve-" + o.k); }
        await page.evaluate(() => { location.hash = "#/accueil"; }); await page.waitForTimeout(400);
        await page.evaluate(h => { location.hash = h; }, "#" + p); await page.waitForTimeout(800);
      }
      errs.forEach(x => res.push({ ecran: e.nom, page: p, etat: "page", f: "erreur JS", el: "", t: x.slice(0, 160) }));
    }
    await ctx.close();
  }
  await nav.close(); srv.close();
  process.stdout.write(JSON.stringify(res));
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
  const un = g => new Promise(ok => execFile(process.execPath, [__filename, g], { maxBuffer: 1 << 28, env: process.env }, (e, out) => { try { ok(JSON.parse(out.slice(out.indexOf("[")))); } catch (_) { console.error("groupe " + g + " : échec", e || ""); ok([{ f: "erreur de l'audit", el: g, t: String(e).slice(0, 200), ecran: "", page: "", etat: "" }]); } }));
  Promise.all(Object.keys(G).map(un)).then(ls => {
    const ouverts = ls.flat().filter(r => r.f === "(ouvert)");
    const res = ls.flat().filter(r => r.f !== "(ouvert)" && !FAUX_POSITIFS.some(f => f(r)));
    jumellesSombres().forEach(x => res.push({ f: "mode sombre : règle sans jumelle", el: x.el, t: x.t, ecran: "app.css", page: "", etat: "page" }));
    /* contrôle entier : chaque sorte de contenu replié doit avoir été ouverte au moins une fois */
    if (!FILTRE && !FILTRE_E) REPLIES_ATTENDUS.filter(k => !ouverts.some(r => r.el === k || r.el.startsWith(k + " "))).forEach(k => res.push({ f: "contenu replié jamais ouvert", el: k, t: "aucune page ne l'a montré", ecran: "", page: "", etat: "page" }));
    const fam = {};
    for (const r of res) { const k = r.f + " | " + r.el.replace(/\d+/g, "#").slice(0, 90) + " | " + (r.etat === "page" ? "page" : r.etat.split(":")[0]); (fam[k] = fam[k] || new Set()).add(r.ecran + " " + r.page + " " + r.t.slice(0, 50)); }
    const ks = Object.keys(fam).sort((a, b) => fam[b].size - fam[a].size);
    ks.forEach(k => console.log(fam[k].size + "  " + k + "\n      ex. " + [...fam[k]].slice(0, 2).join(" ; ")));
    const sortes = {}; ouverts.forEach(r => { const k = r.el.replace(/^(élève|ligne travaux|couleur de cours) .*/, "$1"); sortes[k] = (sortes[k] || 0) + 1; });
    console.log("\nContenus repliés ouverts et mesurés : " + ouverts.length + (ouverts.length ? " (" + Object.keys(sortes).sort().map(k => k + " ×" + sortes[k]).join(", ") + ")" : ""));
    const partiel = FILTRE || FILTRE_E ? " (AUDIT PARTIEL : " + [FILTRE ? "pages « " + process.env.PP_AUDIT_PAGES + " »" : "", FILTRE_E ? "écrans « " + process.env.PP_AUDIT_ECRANS + " »" : ""].filter(Boolean).join(", ") + " seulement ; avant une mise en ligne, lancer l'audit entier)" : "";
    console.log("Durée : " + Math.round((Date.now() - DEBUT) / 60000) + " min.");
    console.log((ks.length ? "\nRésultat : " + ks.length + " sorte(s) de constat à regarder." : "\nRésultat : aucun constat.") + partiel);
    process.exit(ks.length ? 1 : 0);
  });
}
