/* ==========================================================================
   Effets d'animation (09/12/2026, choix de Jalal après une vidéo « 10 animations »)
   1. Cartes de cours qui s'inclinent légèrement en 3D sous la souris
   2. Halo lumineux qui suit la souris dans les cartes (cours, annonces, travaux)
      → 1 et 2 : ordinateur seulement (souris), rien sur téléphone/tablette
   3. Apparition douce des blocs plus bas dans la page, au fil du défilement
   4. Défilement doux quand le site emmène l'élève ailleurs dans la page
   5. Bouton « Retour en haut » sur les longues pages
   Refusés par Jalal (ne pas reproposer) : bouton aimanté, curseur personnalisé.
   Tout est coupé si l'appareil (ou le réglage « calme ») demande moins d'animations.
   CSS : app.css, bloc « fx- ».
   ========================================================================== */
const doux = () => moinsAnim() ? "auto" : "smooth";

/* ---------- 1 + 2 : cartes 3D et halo (souris seulement) ---------- */
const FX = { el: null, ev: null, raf: 0 };
const FX_CIBLES = ".ccard, .post, .work";
function fxSourisActive(){
  return !!(window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches) && !moinsAnim();
}
function fxQuitter(){
  if (!FX.el) return;
  FX.el.classList.remove("fx-on"); FX.el.style.removeProperty("--rx"); FX.el.style.removeProperty("--ry");
  FX.el = null;
}
function fxBouger(){
  FX.raf = 0; const e = FX.ev; if (!e) return;
  if (!fxSourisActive()) { document.documentElement.classList.remove("fx-souris"); fxQuitter(); return; }
  document.documentElement.classList.add("fx-souris");
  const c = e.target && e.target.closest ? e.target.closest(FX_CIBLES) : null;
  if (c !== FX.el) { fxQuitter(); if (c) { FX.el = c; c.classList.add("fx-on"); } }
  if (!c) return;
  const r = c.getBoundingClientRect(); if (!r.width || !r.height) return;
  const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  c.style.setProperty("--mx", Math.round(x * r.width) + "px"); c.style.setProperty("--my", Math.round(y * r.height) + "px");
  if (c.classList.contains("ccard")) {
    /* inclinaison très légère : 4 degrés au plus */
    c.style.setProperty("--rx", ((0.5 - y) * 4).toFixed(2) + "deg"); c.style.setProperty("--ry", ((x - 0.5) * 4).toFixed(2) + "deg");
  }
}
if (typeof document !== "undefined") {
  document.addEventListener("pointermove", e => { if (e.pointerType && e.pointerType !== "mouse") return; FX.ev = e; if (!FX.raf) FX.raf = requestAnimationFrame(fxBouger); }, { passive: true });
  document.addEventListener("pointerleave", fxQuitter);
  document.addEventListener("pointerdown", e => { if (e.pointerType && e.pointerType !== "mouse") fxQuitter(); }, { passive: true });
}

/* ---------- 3 : apparition douce au défilement ---------- */
const RV_CIBLES = ".ccard, .post, .work, .decarte, .simcarte, .labcarte, .theme, .homepanel";
let RV_OBS = null;
function rvPreparer(){
  if (moinsAnim() || typeof IntersectionObserver !== "function") return;
  const main = app.querySelector("main.content"); if (!main) return;
  if (!RV_OBS) RV_OBS = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add("vu"); RV_OBS.unobserve(x.target); } }), { rootMargin: "0px 0px -40px 0px" });
  const h = window.innerHeight || 800;
  main.querySelectorAll(RV_CIBLES).forEach(el => {
    if (el.dataset.rv) return; el.dataset.rv = 1;
    if (el.parentElement && el.parentElement.closest(RV_CIBLES)) return; // pas deux fondus l'un dans l'autre
    if (el.getBoundingClientRect().top < h) return; // déjà à l'écran : on n'y touche pas
    el.classList.add("rv"); RV_OBS.observe(el);
  });
}

/* ---------- 5 : bouton « Retour en haut » ---------- */
let HAUT = null;
function hautBouton(){
  if (HAUT || typeof document === "undefined" || !document.body) return HAUT;
  HAUT = document.createElement("button");
  HAUT.type = "button"; HAUT.id = "ppHaut"; HAUT.className = "pp-haut"; HAUT.hidden = true;
  HAUT.setAttribute("aria-label", "Revenir en haut de la page"); HAUT.title = "Revenir en haut";
  HAUT.innerHTML = icon("up");
  HAUT.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: doux() });
    const m = document.querySelector("main.content"); if (m) { m.setAttribute("tabindex", "-1"); m.focus({ preventScroll: true }); }
  });
  document.body.appendChild(HAUT);
  return HAUT;
}
function hautPlacer(){
  const b = hautBouton(); if (!b) return;
  const h = window.innerHeight || 800;
  const fenetre = document.querySelector(".modal, .viewer, #ppZoom, #azPanel:not([hidden]), .scrim, #ppVisite");
  const voir = !fenetre && window.scrollY > h * 1.5;
  if (b.hidden === voir) b.hidden = !voir;
  if (!voir) return;
  /* au-dessus des barres collées en bas (barre du téléphone, bouton Rendre, hors ligne) */
  let bas = 16;
  document.querySelectorAll(".navbas, #ppRendre, #ppHorsLigne").forEach(x => {
    const r = x.getBoundingClientRect(); if (!r.height || getComputedStyle(x).display === "none" || r.top >= h) return;
    bas = Math.max(bas, Math.round(h - r.top) + 12);
  });
  b.style.bottom = bas + "px";
}
let HAUT_RAF = 0;
const hautPlus = () => { if (!HAUT_RAF) HAUT_RAF = requestAnimationFrame(() => { HAUT_RAF = 0; hautPlacer(); }); };
if (typeof window !== "undefined") {
  window.addEventListener("scroll", hautPlus, { passive: true });
  window.addEventListener("resize", hautPlus, { passive: true });
}

/* ---------- Plan des titres (contrôle design du 09/12/2026) ----------
   Les lecteurs d'écran lisent les titres comme un sommaire : on ne saute
   jamais un niveau (h1 puis h3). Rien ne change à l'écran : seul le niveau
   annoncé (aria-level) est corrigé. */
function titresEnOrdre(){
  const main = app.querySelector("main.content"); if (!main) return;
  let prec = 0;
  main.querySelectorAll("h1, h2, h3, h4, h5, h6").forEach(h => {
    if (h.closest("[hidden], [aria-hidden='true']")) return;
    const n = Number(h.tagName[1]);
    if (prec && n > prec + 1) { h.setAttribute("aria-level", String(prec + 1)); prec = prec + 1; }
    else { if (h.getAttribute("aria-level")) h.removeAttribute("aria-level"); prec = n; }
  });
}

/* après chaque affichage de la page */
new MutationObserver(() => requestAnimationFrame(() => { rvPreparer(); hautPlacer(); titresEnOrdre(); if (FX.el && !FX.el.isConnected) FX.el = null; })).observe(app, { childList: true });
