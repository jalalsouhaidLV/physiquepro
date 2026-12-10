"use strict";
/* =====================================================================
   PhysiquePro · AUDIT COMPLET (audit final du 12/11/2026)
   ---------------------------------------------------------------------
   Passe TOUT le site au crible, famille de défauts par famille, au lieu
   de regarder quelques pages : ~630 pages sur 20 écrans (prof ordinateur
   et téléphone, élève ordinateur, iPhone SE/13/paysage, Pixel 7, Galaxy,
   Android 320 px, mode sombre, et données à TEXTES TRÈS LONGS), avec
   chaque menu et chaque fenêtre ouverts.
   Familles : mot coupé en fin de ligne, texte rogné, page plus large que
   l'écran, élément qui sort de
   l'écran, texte < 12 px et cible < 44 px sur téléphone, boutons qui se
   chevauchent, menu hors de l'écran, accords (1 élèves…), « ... »,
   espace avant ? ! ; :, image sans alt, accessibilité axe-core (si
   installé : npm i axe-core dans sources/tests), erreurs JavaScript.
   Lancer depuis la racine du dépôt (≈ 25 min) :
     node sources/tests/audit-complet.js          (les 4 groupes en parallèle)
   Résultat : liste des constats par famille ; code de sortie 1 s'il en reste.
   Depuis l'audit du 09/12/2026 : les pages de la Discussion (/chat…) sont dans la
   liste. Pendant une correction, on peut ne rejouer que certaines pages :
     PP_AUDIT_PAGES='^/chat' node sources/tests/audit-complet.js
   (expression régulière sur l'adresse de la page ; la dernière ligne dit alors
   « audit partiel » : avant une mise en ligne, c'est l'audit entier qui compte).
   Depuis le 10/12/2026 : chaque page est descendue en entier avant d'être
   mesurée. Les cartes qui apparaissent en douceur (39-effets.js) restent
   transparentes tant qu'on n'est pas descendu jusqu'à elles, et ce contrôle
   ne mesure que ce qui se voit : sans cela, le bas des longues pages
   (accueil, flux d'un cours, simulations) n'était plus regardé. Une carte
   encore transparente après la descente est signalée (« carte restée
   transparente »). Un mot composé qui passe à la ligne après son trait
   d'union n'est pas un « mot coupé ».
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
const groupe = process.argv[2] || "tout";
const OUT = path.join(__dirname, "captures", "audit", groupe); if (groupe !== "tout") fs.mkdirSync(OUT, { recursive: true });

/* mesures faites dans la page ; zone = sélecteur de la partie ouverte (menu, fenêtre) ou null ;
   largeur = VRAIE largeur de l'écran, donnée par le test (audit du 09/12/2026, constat G). Sur un téléphone simulé, une page
   trop large agrandit d'elle-même la largeur que la page annonce (innerWidth, clientWidth) : mesurée contre cette largeur
   agrandie, elle paraissait tenir dans l'écran, et le défaut passait inaperçu. */
function mesurer({ tel, zone, largeur }) {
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
  if (!zone && document.documentElement.scrollWidth > W + 1) {
    let pire = null, max = W + 1;
    for (const x of document.body.querySelectorAll("*")) { if (!vis(x) || getComputedStyle(x).position === "fixed") continue;
      let a = x.parentElement, dedans = false; while (a && a !== document.body) { const o = getComputedStyle(a).overflowX; if (o === "auto" || o === "scroll" || o === "hidden") { dedans = true; break; } a = a.parentElement; }
      const d = x.getBoundingClientRect().right; if (!dedans && d >= max) { max = d; pire = x; } }
    R.push({ f: "page plus large que l'écran", el: pire ? chemin(pire) : "page", t: document.documentElement.scrollWidth + " px pour " + W });
  }
  /* 0 bis. carte encore transparente : l'apparition douce (39-effets.js) ne l'a pas affichée alors que la page vient d'être
     descendue en entier. Ce qu'elle contient ne serait pas mesuré plus bas (on ne mesure que ce qui se voit) : on le dit, au
     lieu de se taire. Une carte rangée dans un bloc replié n'est pas affichée du tout : elle ne compte pas. */
  if (!zone) { const tr = [...document.querySelectorAll(".rv:not(.vu)")].filter(x => !x.checkVisibility || x.checkVisibility());
    if (tr.length) R.push({ f: "carte restée transparente", el: chemin(tr[0]), t: tr.length + " carte(s) après avoir descendu toute la page" }); }
  const EXCL = "input,textarea,select,option,script,style,noscript,[contenteditable],svg,canvas,.sr-only,.visually-hidden";
  for (const root of racines) {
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
  for (const root of racines) for (const x of root.querySelectorAll("img")) if (vis(x) && !x.hasAttribute("alt")) R.push({ f: "image sans alt", el: chemin(x), t: (x.getAttribute("src") || "").slice(0, 40) });
  return R;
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
    for (const p of PAGES[e.role]) {
      errs = [];
      await page.evaluate(h => { location.hash = h; }, "#" + p); await page.waitForTimeout(900);
      /* Apparition douce (39-effets.js, 09/12/2026) : une carte placée plus bas que l'écran reste transparente tant que le
         lecteur n'est pas descendu jusqu'à elle, et ce contrôle ne mesure que ce qui se voit. Depuis ces animations, il ne
         regardait donc plus le bas des longues pages (accueil, flux d'un cours, liste des simulations : jusqu'à 9 mots sur 10).
         On descend maintenant toute la page, écran par écran, comme un lecteur, puis on remonte : tout est affiché, puis
         mesuré. Une carte encore transparente au moment de la mesure est un constat (« carte restée transparente », écrit par
         la mesure elle-même) : soit elle ne s'afficherait jamais, soit ce contrôle ne l'a pas regardée. Ce qui se trouve dans
         un bloc replié (<details> fermé) n'est pas affiché : ce contrôle ne l'ouvre pas et ne le mesure pas. */
      await page.evaluate(async () => {
        /* une carte rangée dans un bloc replié (« Découverte du jour » sur téléphone) n'est pas affichée du tout : elle ne compte pas */
        const reste = () => [...document.querySelectorAll(".rv:not(.vu)")].filter(x => !x.checkVisibility || x.checkVisibility()).length; if (!reste()) return;
        const image = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 25))));
        const pas = Math.max(200, innerHeight - 120);
        for (let y = pas, n = 0; n < 400 && reste(); y += pas, n++) { scrollTo(0, y); await image(); if (y > document.documentElement.scrollHeight) break; }
        for (let n = 0; n < 20 && reste(); n++) await image();                     /* tout en bas : on laisse le temps aux dernières cartes */
        scrollTo(0, 0); await new Promise(r => setTimeout(r, 450));                  /* le fondu dure 0,35 s */
      });
      ajoute(e, p, "page", await page.evaluate(mesurer, { tel, zone: null, largeur }));
      ajoute(e, p, "page", await axe(null));
      /* contenu caché sous la barre du bas : on descend tout en bas */
      const bas = await page.evaluate(() => { scrollTo(0, 1e6); const fix = [...document.querySelectorAll("body *")].filter(x => { const s = getComputedStyle(x); const r = x.getBoundingClientRect(); return s.position === "fixed" && r.width > innerWidth * .6 && r.bottom >= innerHeight - 2 && r.top > innerHeight / 2 && !x.hidden && s.display !== "none" && s.visibility !== "hidden"; }); const haut = Math.min(innerHeight, ...fix.map(x => x.getBoundingClientRect().top)); const der = [...document.querySelectorAll("#app a, #app button, #app p, #app h2, #app .foot, #app footer, #app img")].filter(x => x.getBoundingClientRect().height > 0 && !x.closest(".navbas,#ppRendre") && getComputedStyle(x).position !== "fixed").pop(); return der ? { b: Math.round(der.getBoundingClientRect().bottom), haut: Math.round(haut), el: der.tagName + "." + der.className, t: (der.textContent || "").trim().slice(0, 30) } : null; });
      if (bas && bas.b > bas.haut + 2) res.push({ ecran: e.nom, page: p, etat: "page", f: "caché sous la barre du bas", el: bas.el, t: bas.t + " (" + bas.b + " > " + bas.haut + ")" });
      await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(OUT, e.nom + p.replace(/\//g, "_") + ".png") });
      /* menus et fenêtres de la page */
      const nb = await page.evaluate(() => [...document.querySelectorAll('[data-act="menu"],[data-act="dd"],[data-act="drawer"],[data-act="bell"],[data-act="apps"],[data-act="me"],[data-act="join"],[data-act="pasmoi"]')].filter(x => x.getBoundingClientRect().width).length);
      for (let i = 0; i < Math.min(nb, 8); i++) {
        const lbl = await page.evaluate(i => { const x = [...document.querySelectorAll('[data-act="menu"],[data-act="dd"],[data-act="drawer"],[data-act="bell"],[data-act="apps"],[data-act="me"],[data-act="join"],[data-act="pasmoi"]')].filter(x => x.getBoundingClientRect().width)[i]; if (!x) return null; const l = x.dataset.act + ":" + (x.dataset.m || x.getAttribute("aria-label") || x.textContent.trim()).slice(0, 25); x.click(); return l; }, i);
        if (!lbl) break; await page.waitForTimeout(450);
        const z = await page.evaluate(() => { const c = ['.modal', '.dd-menu', '.drawer:not([hidden])', '.bellmenu', '.appsmenu', '.ddme .dd-menu', '[role=dialog]', '[role=menu]']; for (const s of c) { const x = [...document.querySelectorAll(s)].find(y => y.getBoundingClientRect().width > 0 && getComputedStyle(y).visibility !== "hidden"); if (x) return s; } return null; });
        if (z) { ajoute(e, p, "ouvert " + lbl, await page.evaluate(mesurer, { tel, zone: z, largeur })); ajoute(e, p, "ouvert " + lbl, await axe(z));
          /* la partie ouverte sort-elle de l'écran ? */
          const hors = await page.evaluate(([z, largeur]) => { const x = [...document.querySelectorAll(z)].find(y => y.getBoundingClientRect().width > 0); const r = x.getBoundingClientRect(); return r.left < -1 || r.right > Math.min(largeur, innerWidth) + 1 || (r.bottom > innerHeight + 1 && getComputedStyle(x).overflowY === "visible" && getComputedStyle(x).position !== "static") ? Math.round(r.left) + "," + Math.round(r.right) + "," + Math.round(r.bottom) + " / " + innerWidth + "×" + innerHeight : null; }, [z, largeur]);
          if (hors) res.push({ ecran: e.nom, page: p, etat: "ouvert " + lbl, f: "menu hors de l'écran", el: z, t: hors });
          if (i < 3) await page.screenshot({ path: path.join(OUT, e.nom + p.replace(/\//g, "_") + "__" + lbl.replace(/[^a-z0-9]+/gi, "-").slice(0, 30) + ".png") });
        }
        await page.keyboard.press("Escape"); await page.waitForTimeout(150);
        await page.evaluate(h => { if (location.hash !== h) location.hash = h; document.querySelectorAll(".modal [data-act=mclose]").forEach(b => b.click()); }, "#" + p);
        await page.mouse.click(2, 300).catch(() => {}); await page.waitForTimeout(250);
        if (await page.evaluate(h => location.hash !== h, "#" + p)) { await page.evaluate(h => { location.hash = h; }, "#" + p); await page.waitForTimeout(700); }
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
if (groupe !== "tout") auditGroupe().catch(e => { console.error(e); process.exit(1); });
else {
  const { execFile } = require("child_process");
  const un = g => new Promise(ok => execFile(process.execPath, [__filename, g], { maxBuffer: 1 << 28, env: process.env }, (e, out) => { try { ok(JSON.parse(out.slice(out.indexOf("[")))); } catch (_) { console.error("groupe " + g + " : échec", e || ""); ok([{ f: "erreur de l'audit", el: g, t: String(e).slice(0, 200), ecran: "", page: "", etat: "" }]); } }));
  Promise.all(Object.keys(G).map(un)).then(ls => {
    const res = ls.flat().filter(r => !FAUX_POSITIFS.some(f => f(r)));
    const fam = {};
    for (const r of res) { const k = r.f + " | " + r.el.replace(/\d+/g, "#").slice(0, 90) + " | " + (r.etat === "page" ? "page" : r.etat.split(":")[0]); (fam[k] = fam[k] || new Set()).add(r.ecran + " " + r.page + " " + r.t.slice(0, 50)); }
    const ks = Object.keys(fam).sort((a, b) => fam[b].size - fam[a].size);
    ks.forEach(k => console.log(fam[k].size + "  " + k + "\n      ex. " + [...fam[k]].slice(0, 2).join(" ; ")));
    const partiel = FILTRE ? " (AUDIT PARTIEL : pages « " + process.env.PP_AUDIT_PAGES + " » seulement ; avant une mise en ligne, lancer l'audit entier)" : "";
    console.log((ks.length ? "\nRésultat : " + ks.length + " sorte(s) de constat à regarder." : "\nRésultat : aucun constat.") + partiel);
    process.exit(ks.length ? 1 : 0);
  });
}
