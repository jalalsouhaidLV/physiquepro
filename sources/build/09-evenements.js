/* ---------- rendu ---------- */
let renderId = 0;
const chargement = (r) => topbar(r) + `<div class="shell">${drawer(r)}<main class="content">${squelette()}</main></div>`;
async function render(){
  if (S.public) { renderPublic(); return; }
  const id = ++renderId, r = route();
  try {
    if (r.v === "editer") {
      if (!S.prof) { go("/"); return; }
      await initEditeur(r); if (id !== renderId) return;
      const foc = document.activeElement && document.activeElement.id;
      if (S.ed.type === "questionnaire") await urlsSignees(S.ed.questions.map(q => q.img).filter(Boolean)); if (id !== renderId) return;
      app.innerHTML = vEditer();
      const qf = document.getElementById("qimgFile"); if (qf) qf.onchange = () => { const f = qf.files[0]; qf.value = ""; if (f) imageQuestion(f); };
      const fi = document.getElementById("edFile"); if (fi) fi.onchange = () => { uploadFichiers([...fi.files], "ed"); fi.value = ""; };
      apresRendu(foc); return;
    }
    if (S.viewer && S.prof) {
      await preparerViewer(); if (id !== renderId) return;
      if (S.viewer) { const foc = document.activeElement && document.activeElement.id; app.innerHTML = vViewer(); apresRendu(foc); return; }
    }
    if (r.v === "classe" && r.t === "parametres") {
      const c = cls(r.a); if (!S.prof || !c) { go("/"); return; }
      const foc = document.activeElement && document.activeElement.id;
      app.innerHTML = vParametres(c); apresRendu(foc); return;
    }
    let content;
    if (r.v === "classe") {
      if (!S.cache[r.a]) app.innerHTML = chargement(r);
      const data = cls(r.a) ? await chargerClasse(r.a) : null; if (id !== renderId) return;
      content = enVueEleve(() => vClasse(r, data && (S.cache[r.a] || data)), r);
    } else if (r.v === "devoir") {
      const d = S.devoirs.find(x => String(x.id) === r.a);
      if (d) { if (!S.cache[d.classe_id]) app.innerHTML = chargement(r); await chargerClasse(d.classe_id); const em = S.prof ? S.sel : moi(); if (em) await chargerCP(d.id, em); await chargerComsDevoir(d.id); }
      if (id !== renderId) return;
      content = enVueEleve(() => vDevoir(r), r);
      if (d && S.prof && odActif() && !(S.syncFait || {})[d.id + ":" + rendusDe(d).length]) { (S.syncFait = S.syncFait || {})[d.id + ":" + rendusDe(d).length] = 1; syncRendus(d, true).then(n => { if (n) toast(n + " travail" + (n > 1 ? "x copiés" : " copié") + " dans OneDrive"); }).catch(() => {}); }
    } else if (r.v === "quiz") {
      const q = S.quiz.find(x => String(x.id) === r.a);
      if (q && S.prof) { await chargerClasse(q.classe_id); await chargerResultatsQuiz(q); }
      if (q) await urlsSignees((q.questions || []).map(x => x.img).filter(Boolean));
      if (id !== renderId) return;
      content = enVueEleve(() => vQuiz(r), r);
    } else if (r.v === "rendezvous") {
      if (!S.rdv) { app.innerHTML = chargement(r); await chargerRdv(); if (id !== renderId) return; }
      content = vRendezVous();
    } else if (r.v === "urgences") {
      if (!S.prof) { go("/"); return; }
      content = vUrgences();
    } else if (r.v === "suivi") {
      if (!S.prof) { go("/"); return; }
      content = vSuivi();
    } else if (r.v === "admin") {
      if (!S.prof && r.a !== "profil") { go("/admin/profil"); return; }
      if (admTab(r) === "fichiers" && !S.fich) { app.innerHTML = chargement(r); await chargerFichiers(); if (id !== renderId) return; }
      content = vAdmin(r);
    } else if (r.v === "rejoindre") {
      const code = r.a || "";
      if (S.prof) { go("/"); toast("Lien d'invitation : l'élève qui l'ouvre rejoint le cours (code " + code + ")."); return; }
      const deja = S.classes.find(c => c.code && c.code.toLowerCase() === code.toLowerCase());
      if (deja) { go("/classe/" + deja.id); return; }
      if (S.joinVu !== code) { S.joinVu = code; S.modal = {kind:"join", code}; }
      content = vAccueil();
    } else {
      if (!S.prof && r.v === "accueil" && !actives().length && !S.joinAuto && !S.modal) { S.joinAuto = true; S.modal = {kind:"join"}; }
      content = ({agenda:vAgenda, todo:vTodo, outils:vOutils, archives:vArchives, ...VUES_PRO})[r.v]?.(r) ?? vAccueil();
    }
    const foc = document.activeElement && document.activeElement.id, posListe = memoListeEleves();
    app.innerHTML = topbar(r) + `<div class="shell">${drawer(r)}<main class="content">${content}</main></div>` + navMobile(r) + (S.modal ? vModal() : "");
    remettreListeEleves(posListe);
    { const c0 = r.a && typeof cls === "function" ? cls(r.a) : null, T = { agenda: "Agenda", todo: S.prof ? "À corriger" : "À faire", suivi: "Suivi des élèves", urgences: "Messagerie d'urgence", rendezvous: "Rendez-vous", admin: "Paramètres", outils: "Boîte à outils", archives: "Cours archivés", chat: "Discussion" };
      Object.assign(T, { semaine: "Ma semaine", revisions: "Révisions", simulations: "Simulations", physique: "Outils scientifiques", programmes: "Publications programmées", telephone: "Mon téléphone", partage: "Partager", mesnotes: "Mes notes", donnees: "Tes données" }); const dv0 = r.v === "devoir" ? (S.devoirs || []).find(d => String(d.id) === String(r.a)) : r.v === "quiz" ? (S.quiz || []).find(q => String(q.id) === String(r.a)) : null, cd0 = dv0 ? cls(dv0.classe_id) : null;
      document.title = (dv0 ? dv0.titre + (cd0 ? " · " + cd0.nom : "") + " · " : r.v === "classe" && c0 ? c0.nom + " · " : T[r.v] ? T[r.v] + " · " : "") + "PhysiquePro";  titreAvecCompteur(); }
    { const pg = app.querySelector("main.content > .page"); if (pg && r.v === "accueil" && !dansVueEleve(r) && !pg.querySelector(":scope > .headband")) pg.insertAdjacentHTML("afterbegin", pageHead()); }
    if (r.v === "admin" && typeof sommaireParametres === "function") sommaireParametres();
    const fi = document.getElementById("fileIn"); if (fi) fi.onchange = () => { S.files.push(...sansWord([...fi.files]).filter(f => { if (f.size > 50e6) { toast("« " + f.name + " » dépasse 50 Mo : mets-le dans ton OneDrive et ajoute le lien."); return false; } return true; })); fi.value = ""; render(); };
    const iz = document.getElementById("impZip"); if (iz) iz.onchange = () => { const f = [...iz.files]; iz.value = ""; if (f.length) importerZip(f).catch(er => { S.imp.busy = false; toast("Zip : " + (er.message || er)); render(); }); };
    const af = document.getElementById("anFile"); if (af) af.onchange = () => { uploadFichiers([...af.files], "annonce"); af.value = ""; };
    apresRendu(foc);
  } catch (e) {
    app.innerHTML = topbar(r) + `<div class="shell">${drawer(r)}<main class="content"><div class="page"><div class="emptystate"><b>Impossible de charger cette page.</b><span>${esc(e.message || e)}</span><button class="btn ghost" data-act="reload">Réessayer</button></div></div></main></div>`;
  }
}
/* page de correction : la liste des élèves (à gauche) garde sa place quand on choisit un élève, et l'élève choisi reste visible */
function memoListeEleves(){ const l = document.querySelector(".sw .list"); return l ? { h: l.scrollTop, url: location.hash } : null; }
function remettreListeEleves(p){
  const l = document.querySelector(".sw .list"); if (!l) return;
  if (p && p.url === location.hash) l.scrollTop = p.h;
  const b = l.querySelector('button.st[data-n][aria-current="true"]:not([data-n=""])'); if (!b || l.scrollHeight <= l.clientHeight + 1) return;
  const lr = l.getBoundingClientRect(), br = b.getBoundingClientRect(), outils = l.querySelector(".swtools"), haut = outils && getComputedStyle(outils).position === "sticky" ? outils.offsetHeight : 0;
  if (br.top < lr.top + haut) l.scrollTop -= lr.top + haut - br.top + 8; else if (br.bottom > lr.bottom) l.scrollTop += br.bottom - lr.bottom + 8;
}
function apresRendu(foc){
  apresRenduPlus();
  if (S.modal && S.modal.kind !== "scan" && S.modal.kind !== "liens" && S.modal.kind !== "cible" && S.modal.kind !== "reutiliser") { const f = document.querySelector(".modal input:not([type=checkbox]), .modal textarea"); if (f) f.focus(); return; }
  if (foc && document.getElementById(foc) && !["edHtml", "anHtml"].includes(foc)) { const el = document.getElementById(foc); el.focus(); if (el.setSelectionRange && el.type === "text") { const n = el.value.length; el.setSelectionRange(n, n); } }
}
const fermerMenus = () => { S.dd = false; S.me = false; S.menu = null; S.bell = false; S.apps = false; };

/* ---------- clics ---------- */
document.addEventListener("click", async e => {
  const a = e.target.closest("[data-act]");
  if (!a) {
    const nl = e.target.closest(".belllist a[data-nk]"); if (nl) marquerNotifsLues([nl.dataset.nk]);
    if ((S.dd || S.me || S.menu || S.bell || S.apps) && !e.target.closest(".dd")) { fermerMenus(); render(); }
    return;
  }
  const act = a.dataset.act, r = route();
  if (bloqueVueEleve(act, e)) return;
  if (ACTIONS_PLUS[act] && !(["INPUT"].includes(a.tagName))) { await ACTIONS_PLUS[act](a, e, r); return; }
  if (["INPUT"].includes(a.tagName) && ["pick", "pickall", "cibletous", "cibleun", "bonne", "ans", "inscr", "bonnecase", "anscase", "repchoix", "urgtous", "urgun"].includes(act)) { /* traité par « change » */ if (act !== "pick" && act !== "pickall") return; }
  switch (act) {
    case "pubconnect": e.preventDefault(); connecter(); return;
    case "pubcours": e.preventDefault(); connecter("#/classe/" + encodeURIComponent(a.dataset.c)); return;
    case "pubretour": e.preventDefault(); try { localStorage.removeItem("pp_next"); } catch (_) {} if (location.hash && location.hash !== "#/") location.hash = "/"; else renderPublic(); return;
    case "drawer": e.preventDefault(); S.drawer = !S.drawer; render(); return;
    case "bell": { const o = !S.bell; fermerMenus(); S.bell = o; render(); if (o) chargerNotifs(); return; }
    case "toutlu": { const { data, error } = await sb.rpc("pp_vu"); if (error) { toast("Action impossible : " + error.message); return; } S.profil.vu_le = data || now().toISOString();
      const ech = (S.notifs || []).filter(x => x.k === "echeances").map(cleNotifLue); await marquerNotifsLues(ech, false); await chargerNotifs(); return; }
    case "notiflu": e.preventDefault(); e.stopPropagation(); await marquerNotifsLues([a.dataset.nk]); return;
    case "savenom": { const n = ((document.getElementById("pfNom") || {}).value || "").trim(); if (!n) { toast("Le nom ne peut pas être vide."); return; }
      const data = { ...reglagesData(), prof: { nom: n, titre: R().prof.titre } };
      const { error } = await sb.from("reglages").upsert({ id: 1, data, modifie_le: now().toISOString() }); if (error) { toast("Enregistrement impossible : " + error.message); return; }
      appliquerReglages(data); S.nom = n; S.adm = null; toast("Nom modifié"); render(); return; }
    case "apps": { e.preventDefault(); const o = !S.apps; fermerMenus(); S.apps = o; render(); return; }
    case "favori": { e.preventDefault(); e.stopPropagation(); basculerFavori(a.dataset.nom); render(); return; }
    case "dd": S.dd = !S.dd; S.me = false; S.menu = null; render(); return;
    case "me": S.me = !S.me; S.dd = false; S.menu = null; render(); return;
    case "logout": e.preventDefault(); S.sortie = true; try { const k = "pp_sess_" + (S.user && S.user.id), id = sessionStorage.getItem(k);
      /* efface la présence de cet onglet ET des anciens onglets / lancements de l'application sur ce même appareil */
      const { error } = await sb.rpc("pp_fin_appareil", { p_session: id || null, p_appareil: nomAppareil() });
      if (error && id) await sb.rpc("pp_fin_session", { p_session: id });
      sessionStorage.removeItem(k); } catch (_) {} await sb.auth.signOut({ scope: "local" }); location.replace(ICI); return;
    case "menu": e.preventDefault(); S.menu = S.menu === a.dataset.m ? null : a.dataset.m; S.dd = false; S.me = false; render(); return;
    case "reload": S.cache = {}; await chargerTout().catch(() => {}); render(); return;
    case "toggle": S.open = S.open === a.dataset.id ? null : a.dataset.id; render(); return;
    case "recent": S.recent = !S.recent; try { localStorage.setItem("pp_recent", S.recent ? "1" : "0"); } catch (_) {} render(); return;
    case "todotab": S.todoTab = a.dataset.t; render(); return;
    case "week": S.week = a.dataset.w === "0" ? 0 : S.week + Number(a.dataset.w); render(); return;
    case "toutreduire": { const c = cls(r.a), data = S.cache[r.a]; if (S.reduits.size) S.reduits = new Set(); else { S.reduits = new Set(data.themes.map(t => String(t.id))); S.reduits.add("none"); } render(); return; }
    case "reduire": { const k = a.dataset.id; S.reduits.has(k) ? S.reduits.delete(k) : S.reduits.add(k); render(); return; }

    /* cours */
    case "join": e.preventDefault(); fermerMenus(); S.modal = {kind:"join"}; render(); return;
    case "newclass": e.preventDefault(); fermerMenus(); S.modal = {kind:"newclass"}; render(); return;
    case "showcode": e.preventDefault(); S.menu = null; S.modal = {kind:"code", code:a.dataset.code}; render(); return;
    case "copycode": { e.preventDefault(); S.menu = null; const code = a.dataset.code; try { navigator.clipboard.writeText(code).then(() => toast("Code copié : " + code), () => toast("Code : " + code)); } catch (_) { toast("Code : " + code); } render(); return; }
    case "resetcode": { e.preventDefault(); S.menu = null; const al = "abcdefghjkmnpqrstuvwxyz23456789", code = [...Array(7)].map(() => al[Math.floor(Math.random() * al.length)]).join("");
      const { error } = await sb.from("classes").update({ code, code_actif: true }).eq("id", a.dataset.c); if (error) { toast("Impossible de changer le code : " + error.message); return; }
      if (S.settings) S.settings.code_actif = true; await rafraichir(); render(); toast("Nouveau code : " + code); return; }
    case "togglecode": { e.preventDefault(); S.menu = null; const on = a.dataset.on === "1"; const { error } = await sb.from("classes").update({ code_actif: on }).eq("id", a.dataset.c); if (error) { toast("Action impossible : " + error.message); return; }
      await rafraichir(); render(); toast(on ? "Code activé" : "Code désactivé : plus personne ne peut rejoindre avec ce code"); return; }
    case "archiver": { e.preventDefault(); S.menu = null; const on = a.dataset.on === "1"; const { error } = await sb.from("classes").update({ archive: on }).eq("id", a.dataset.c); if (error) { toast("Action impossible : " + error.message); return; }
      S.settings = null; await rafraichir(); toast(on ? "Cours archivé" : "Cours restauré"); if (a.dataset.stay) render(); else go(on ? "/archives" : "/classe/" + a.dataset.c); return; }
    case "supprclasse": { e.preventDefault(); S.menu = null; const c = cls(a.dataset.c); S.modal = {kind:"supprclasse", id:c.id, nom:c.nom}; render(); return; }
    case "editliens": { const c = cls(a.dataset.c); S.modal = {kind:"liens", classe:c.id, liens:(c.liens || []).map(l => ({...l}))}; if (!S.modal.liens.length) S.modal.liens.push({nom:"", url:""}); render(); return; }
    case "addlien": S.modal.liens.push({nom:"", url:""}); render(); return;
    case "rmlien": S.modal.liens.splice(Number(a.dataset.i), 1); render(); return;
    case "savesettings": enregistrerParametres(); return;
    case "addcat": S.settings.categories.push({ nom: "", coef: 1 }); render(); return;
    case "rmcat": S.settings.categories.splice(Number(a.dataset.i), 1); render(); return;
    case "copylien": { e.preventDefault(); S.menu = null; const lien = ICI + "#/rejoindre/" + encodeURIComponent(a.dataset.code);
      try { navigator.clipboard.writeText(lien).then(() => toast("Lien d'invitation copié"), () => toast(lien)); } catch (_) { toast(lien); } render(); return; }
    case "copierlien": { e.preventDefault(); S.menu = null; const lien = ICI + a.dataset.l; render(); copierTexteLien(lien); return; }
    case "deplacer": e.preventDefault(); S.menu = null; deplacerA(a.dataset.c, Number(a.dataset.pos)); return;
    case "placercours": { e.preventDefault(); S.menu = null; const c = cls(a.dataset.c); S.modal = {kind:"placercours", id:c.id, nom:c.nom}; render(); return; }
    case "copiercours": { e.preventDefault(); S.menu = null; const c = cls(a.dataset.c); S.modal = {kind:"copiercours", id:c.id, nom:c.nom}; render(); return; }
    case "moveclasse": { const act2 = actives(), i = act2.findIndex(c => c.id === a.dataset.c), j = i + Number(a.dataset.dir); if (i < 0 || j < 0 || j >= act2.length) return;
      [act2[i], act2[j]] = [act2[j], act2[i]];
      const res = await Promise.all(act2.map((c, n) => sb.from("classes").update({ ordre: n + 1 }).eq("id", c.id)));
      if (res.some(x => x.error)) toast("Déplacement impossible."); await rafraichir(); render(); return; }

    /* paramètres du site */
    case "adadd": { const list = getPath(S.adm, a.dataset.path), tpl = a.dataset.tpl;
      list.push(tpl === "lien" ? { nom: "", url: "", icone: "links", couleur: "#116482", principal: false } : tpl === "groupe" ? { matiere: "", couleur: "pc", liens: [["", "", ""]] } : ["", "", ""]);
      S.adm.modif = true; render(); return; }
    case "adrm": getPath(S.adm, a.dataset.path).splice(Number(a.dataset.i), 1); S.adm.modif = true; render(); return;
    case "admv": { const list = getPath(S.adm, a.dataset.path), i = Number(a.dataset.i), j = i + Number(a.dataset.dir); if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; S.adm.modif = true; render(); return; }
    case "admsave": admEnregistrer(); return;
    case "outilsedit": S.adm = null; S.outilsEdit = true; render(); return;
    case "outilsfin": if (S.adm && S.adm.modif && !confirmerPerte()) return; S.outilsEdit = false; S.adm = null; render(); return;
    case "admreset": S.adm = null; render(); return;
    case "admdefaut": S.adm = { prof: { nom: CFG.prof.nom, titre: CFG.prof.titre }, liensUtiles: clone(CFG.liensUtiles), outils: clone(CFG.outils), remarques: R().remarques.join("\n"), busy: false, err: "", modif: true }; render(); return;
    case "admfichiers": S.fich = null; render(); return;
    case "purge": S.modal = {kind:"confirm", action:"purge", ok:"Supprimer", titre:"Supprimer les fichiers inutilisés ?", texte:"Ces fichiers ne sont reliés à aucun devoir, questionnaire, documentation, annonce, travail rendu ou correction, ni à un élément de la corbeille. Leur suppression est définitive."}; render(); return;
    case "backup": S.backupBusy = true; render(); try { const r = await sauvegarder(); toast(r.erreurs.length ? "Sauvegarde incomplète : " + r.erreurs.join(", ") : r.od ? "Sauvegarde téléchargée et copiée dans OneDrive" : "Sauvegarde téléchargée"); } catch (err) { toast("Sauvegarde impossible : " + (err.message || err)); } S.backupBusy = false; render(); return;
    case "exportnotes": try { await exporterNotes(a.dataset.c); } catch (err) { toast("Export impossible : " + (err.message || err)); } return;
    case "exporteleves": exporterEleves(); return;
    case "ajouteleves": { e.preventDefault(); S.menu = null; const cid = a.dataset.c || (r.v === "classe" ? r.a : "") || (S.admF && cls(S.admF) ? S.admF : (actives()[0] || {}).id); S.modal = {kind:"ajouteleves", classe:cid, fixe:!!a.dataset.c, texte:""}; render(); return; }
    case "renomeleve": e.preventDefault(); S.menu = null; S.modal = {kind:"renomeleve", email:a.dataset.e, nom:a.dataset.n}; render(); return;
    case "autrescours": e.preventDefault(); S.menu = null; S.modal = {kind:"autrescours", from:a.dataset.c, emails:a.dataset.e ? [a.dataset.e] : [...S.pick]}; render(); return;
    case "supprcompte": e.preventDefault(); S.menu = null; S.modal = {kind:"confirm", action:"supprcompte", email:a.dataset.e, nom:a.dataset.n, ok:"Supprimer", titre:"Supprimer " + a.dataset.n + " ?", texte:"L'élève disparaît de la liste et de tous les cours. Ses travaux rendus, ses notes et ses commentaires privés sont supprimés définitivement. S'il se reconnecte un jour, il repartira d'un compte vide et devra rejoindre un cours avec le code."}; render(); return;
    case "retirertout": e.preventDefault(); S.menu = null; S.modal = {kind:"confirm", action:"retirertout", email:a.dataset.e, nom:a.dataset.n, ok:"Retirer", titre:"Retirer " + a.dataset.n + " de tous les cours ?", texte:"L'élève n'aura plus accès à aucun cours. Ses travaux rendus et ses notes sont conservés."}; render(); return;

    /* personnes et e-mails */
    case "compose": e.preventDefault(); S.menu = null; S.compose = true; render(); return;
    case "maileleve": e.preventDefault(); S.menu = null; S.pick = new Set([a.dataset.e]); S.compose = true; render(); return;
    case "closecompose": S.compose = false; S.cSub = ""; S.cBody = ""; render(); return;
    case "copymails": { const txt = [...S.pick].join("; "); try { navigator.clipboard.writeText(txt).then(() => toast("Adresses copiées"), () => toast(txt)); } catch (_) { toast(txt); } return; }
    case "retirer": e.preventDefault(); S.menu = null; S.modal = {kind:"confirm", action:"retirer", emails:[a.dataset.e], classe:a.dataset.c, ok:"Retirer", titre:"Retirer " + a.dataset.n + " du cours ?", texte:"L'élève n'aura plus accès à ce cours. Ses travaux déjà rendus sont conservés. Il pourra revenir avec le code du cours."}; render(); return;
    case "retirersel": e.preventDefault(); S.menu = null; S.modal = {kind:"confirm", action:"retirer", emails:[...S.pick], classe:a.dataset.c, ok:"Retirer", titre:"Retirer " + S.pick.size + " élève" + (S.pick.size > 1 ? "s" : "") + " du cours ?", texte:"Ils n'auront plus accès à ce cours. Leurs travaux déjà rendus sont conservés."}; render(); return;
    case "pick": { const m = a.dataset.e; S.pick.has(m) ? S.pick.delete(m) : S.pick.add(m); if (!S.pick.size) S.compose = false; render(); return; }
    case "pickall": { const el = (S.cache[a.dataset.c] || {eleves:[]}).eleves, all = el.every(x => S.pick.has(x.email)); S.pick = all ? new Set() : new Set(el.map(x => x.email)); if (!S.pick.size) S.compose = false; render(); return; }

    /* thèmes et éléments */
    case "newtheme": e.preventDefault(); S.menu = null; S.modal = {kind:"theme", classe:a.dataset.c}; render(); return;
    case "renomtheme": e.preventDefault(); S.menu = null; S.modal = {kind:"theme", id:a.dataset.id, titre:a.dataset.titre, classe:r.a}; render(); return;
    case "supprtheme": e.preventDefault(); S.menu = null; S.modal = {kind:"confirm", action:"supprtheme", id:a.dataset.id, classe:a.dataset.c, titre:"Supprimer le thème « " + a.dataset.titre + " » ?", texte:"Les éléments de ce thème ne sont pas supprimés : ils passent dans « Aucun thème »."}; render(); return;
    case "movetheme": { e.preventDefault(); S.menu = null; const th = (await chargerClasse(a.dataset.c)).themes.slice(), i = th.findIndex(t => String(t.id) === a.dataset.id);
      if (i < 0) return render();
      const j = a.dataset.to != null ? Math.min(Number(a.dataset.to), th.length - 1) : i + Number(a.dataset.dir);
      return placerTheme(a.dataset.c, a.dataset.id, j); }
    case "copieoffice": e.preventDefault(); copieOffice(a); return;
    case "joindrecopie": e.preventDefault(); joindreCopie(a.dataset.id, a.dataset.nom); return;
    case "moveitem": { e.preventDefault(); S.menu = null; const sec = a.closest("section.theme"), wks = [...sec.querySelectorAll(".work[data-wk]")].map(x => x.dataset.wk), i = wks.indexOf(a.dataset.wk);
      if (i < 0) return render();
      wks.splice(i, 1); const t = a.dataset.to, j = t === "first" ? 0 : t === "last" ? wks.length : Math.max(0, Math.min(wks.length, i + Number(t)));
      wks.splice(j, 0, a.dataset.wk); return ordonnerItems(r.a, sec.dataset.tid, wks); }
    case "placertheme": { e.preventDefault(); S.menu = null; await chargerClasse(a.dataset.c); S.modal = {kind:"placertheme", id:a.dataset.id, titre:a.dataset.titre, classe:a.dataset.c}; render(); return; }
    case "suppr": e.preventDefault(); S.menu = null; S.modal = {kind:"confirm", action:"suppr", k:a.dataset.k, id:a.dataset.id, classe:r.a, titre:"Supprimer « " + a.dataset.titre + " » ?", texte:a.dataset.k === "devoir" ? "Cet élément part dans la corbeille avec les travaux rendus, les notes et les fichiers : tu peux le restaurer pendant 30 jours (menu de ton prénom, « Corbeille et sauvegardes »). Ses messages privés et ses commentaires, eux, sont supprimés pour de bon." : a.dataset.k === "quiz" ? "Le questionnaire part dans la corbeille avec les réponses des élèves : tu peux le restaurer pendant 30 jours (menu de ton prénom, « Corbeille et sauvegardes »)." : "La documentation part dans la corbeille avec ses fichiers : tu peux la restaurer pendant 30 jours (menu de ton prénom, « Corbeille et sauvegardes »)."}; render(); return;
    case "publier": { e.preventDefault(); S.menu = null; const table = a.dataset.k === "devoir" ? "devoirs" : a.dataset.k === "support" ? "supports" : "quiz";
      const { error } = await sb.from(table).update({ brouillon: false, publie_le: now().toISOString() }).eq("id", a.dataset.id); if (error) { toast("Publication impossible : " + error.message); return; }
      await rafraichir(r.a); await synchroPartages(true); await rafraichir(r.a); render(); toast("Publié"); return; }
    case "reutiliser": e.preventDefault(); S.menu = null; S.modal = {kind:"reutiliser", k:a.dataset.k, id:a.dataset.id, classe:r.a}; render(); return;
    case "reutiliserdepuis": e.preventDefault(); S.menu = null; S.modal = {kind:"reutiliser", k:"depuis", classe:a.dataset.c}; render(); return;
    case "copieattente": e.preventDefault(); S.modal = null; return copieAttente(a);
    case "wordtel": e.preventDefault(); S.modal = { kind: "wordtel", id: a.dataset.copie, devoir: a.dataset.devoir }; render(); return;
    case "mclose": if (S.modal && S.modal.busy) return; S.modal = null; render(); return;
    case "mok": modalOk(); return;
    case "openfile": { e.preventDefault(); const w = window.open("about:blank", "_blank");
      const { data, error } = await sb.storage.from(a.dataset.bucket || "documents").createSignedUrl(a.dataset.path, 3600);
      if (error || !data) { if (w) w.close(); toast("Fichier introuvable ou accès refusé."); return; }
      const cible = lienOffice(a.dataset.path, data.signedUrl);
      if (w) w.location = cible; else location.href = cible; return; }
    /* carte d'un fichier rendu (page de correction) : le fichier s'ouvre dans un nouvel onglet du navigateur (choix de Jalal
       du 11/12/2026). L'onglet est ouvert tout de suite, dans le geste du clic, sinon le navigateur le bloque ; l'adresse
       signée arrive ensuite. Un fichier rangé dans OneDrive a un lien direct (04-devoirs.js) et ne passe pas par ici. */
    case "ouvrirrendu": { e.preventDefault();
      const d = S.devoirs.find(x => x.id === Number(a.dataset.d)), rd = d && renduDe(d, a.dataset.e), f = rd && (rd.fichiers || [])[Number(a.dataset.i) || 0];
      if (!f || !fichierRenduSur(rd, f)) { toast("Fichier introuvable."); return; }
      if (f.od) { window.open(f.od.web, "_blank", "noopener"); return; }
      const w = window.open("", "_blank"); if (w) { try { w.opener = null; } catch (_) {} attente(w, "Ouverture du fichier…"); }
      const { data, error } = await sb.storage.from("rendus").createSignedUrl(f.chemin, 3600);
      if (error || !data) { if (w) w.close(); toast("Fichier introuvable ou accès refusé."); return; }
      const cible = lienOffice(f.nom, data.signedUrl);
      if (w) w.location.href = cible; else location.href = cible; return; }
    case "dlfile": { e.preventDefault(); const nom = a.dataset.nom || a.dataset.path.split("/").pop().replace(/^\d+-/, "");
      const { data, error } = await sb.storage.from(a.dataset.bucket || "documents").createSignedUrl(a.dataset.path, 600, { download: nom });
      if (error || !data) { toast("Téléchargement impossible."); return; }
      const l = document.createElement("a"); l.href = data.signedUrl; l.download = nom; document.body.appendChild(l); l.click(); l.remove(); return; }

    /* éditeur */
    case "fmt": { e.preventDefault(); const ed = document.getElementById(S.ed ? "edHtml" : "anHtml") || document.getElementById("anHtml"); if (!ed) return; ed.focus(); document.execCommand(a.dataset.cmd, false, null); if (ed.id === "edHtml") S.ed.html = ed.innerHTML; else S.annonce.html = ed.innerHTML; return; }
    case "edlink": S.ed.linkMode = a.dataset.mode; render(); setTimeout(() => { const u = document.getElementById("edLinkUrl"); if (u) u.focus(); }, 0); return;
    case "edlinkcancel": S.ed.linkMode = null; render(); return;
    case "edlinkadd": { const u = document.getElementById("edLinkUrl").value.trim(), l = document.getElementById("edLinkLabel").value.trim();
      if (!/^https?:\/\//.test(u)) { toast("Colle une adresse qui commence par https://"); return; }
      const t = typeDeLien(u, S.ed.linkMode), res = { type: t, label: l || (t === "Lien" ? u.replace(/^https?:\/\/(www\.)?/, "").split("/")[0] : t), url: u };
      if (!l && ytId(u)) { res.type = "YouTube"; res.label = "Chargement…"; }
      S.ed.ressources.push(res); S.ed.linkMode = null; render();
      if (!l && ytId(u)) { const titre = await titreYoutube(u); res.label = titre || "Vidéo YouTube"; if (S.ed) render(); } return; }
    case "edupload": document.getElementById("edFile").click(); return;
    case "rmres": { const x = S.ed.ressources.splice(Number(a.dataset.i), 1)[0];
      if (x && x.path) { if (S.ed.uploaded.includes(x.path)) { sb.storage.from("documents").remove([x.path]); S.ed.uploaded = S.ed.uploaded.filter(p => p !== x.path); } else S.ed.toDelete.push(x.path); }
      render(); return; }
    case "edprog": e.preventDefault(); S.menu = null; S.modal = {kind:"prog"}; render(); return;
    case "edsave": e.preventDefault(); enregistrer(a.dataset.mode); return;
    case "edclose": { const ed = S.ed; if (ed && ed.uploaded.length) sb.storage.from("documents").remove(ed.uploaded); const c = ed ? ed.classe_id : null; S.ed = null; S.modal = null; if (c) go("/classe/" + c + "/travaux"); else history.back(); return; }
    case "cible": S.modal = {kind:"cible", sel: S.ed.eleves ? S.ed.eleves.slice() : null}; render(); return;
    case "addq": S.ed.questions.push({ q: "", t: "choix", o: ["", ""], a: null, acc: "", img: null, num: { v: "", tol: "5" } }); render(); setTimeout(() => { const t = document.querySelectorAll(".qtext"); if (t.length) t[t.length - 1].focus(); }, 0); return;
    case "rmq": S.ed.questions.splice(Number(a.dataset.qi), 1); render(); return;
    case "dupq": { const q = S.ed.questions[Number(a.dataset.qi)]; S.ed.questions.splice(Number(a.dataset.qi) + 1, 0, { q: q.q, t: q.t || "choix", o: q.o.slice(), a: Array.isArray(q.a) ? q.a.slice() : q.a, acc: q.acc || "", img: q.img || null, num: { ...(q.num || { v: "", tol: "5" }) } }); render(); return; }
    case "addqo": S.ed.qoptions.push(""); render(); return;
    case "addgr": S.ed.grille.push({ c: "", p: 2 }); render(); return;
    case "rmgr": S.ed.grille.splice(Number(a.dataset.i), 1); render(); return;
    case "rmqo": S.ed.qoptions.splice(Number(a.dataset.i), 1); render(); return;
    case "addopt": S.ed.questions[Number(a.dataset.qi)].o.push(""); render(); return;
    case "rmopt": { const q = S.ed.questions[Number(a.dataset.qi)], j = Number(a.dataset.oi); q.o.splice(j, 1);
      if (Array.isArray(q.a)) q.a = q.a.filter(x => x !== j).map(x => x > j ? x - 1 : x); else if (q.a === j) q.a = null; else if (q.a > j) q.a--; render(); return; }

    /* flux */
    case "annoncer": S.annonce = { classe: a.dataset.c, html: "", ressources: [], uploaded: [], linkMode: null, busy: false }; render(); setTimeout(() => { const x = document.getElementById("anHtml"); if (x) x.focus(); }, 0); return;
    case "ancancel": if (S.annonce && S.annonce.uploaded.length) sb.storage.from("documents").remove(S.annonce.uploaded); S.annonce = null; render(); return;
    case "anpost": publierAnnonce(); return;
    case "anlink": S.annonce.html = (document.getElementById("anHtml") || {}).innerHTML || S.annonce.html; S.annonce.linkMode = "lien"; render(); return;
    case "anlinkcancel": S.annonce.linkMode = null; render(); return;
    case "anlinkadd": { const u = document.getElementById("anLinkUrl").value.trim(), l = document.getElementById("anLinkLabel").value.trim();
      if (!/^https?:\/\//.test(u)) { toast("Colle une adresse qui commence par https://"); return; }
      const t = typeDeLien(u), res = { type: t, label: l || (t === "Lien" ? u.replace(/^https?:\/\/(www\.)?/, "").split("/")[0] : t), url: u };
      if (!l && ytId(u)) { res.type = "YouTube"; res.label = "Chargement…"; }
      S.annonce.ressources.push(res); S.annonce.linkMode = null; render();
      if (!l && ytId(u)) { const titre = await titreYoutube(u); res.label = titre || "Vidéo YouTube"; if (S.annonce) render(); } return; }
    case "anupload": S.annonce.html = (document.getElementById("anHtml") || {}).innerHTML || S.annonce.html; document.getElementById("anFile").click(); return;
    case "anrm": { const A2 = S.annonce, x = A2.ressources.splice(Number(a.dataset.i), 1)[0];
      if (x && x.path) { if (A2.uploaded.includes(x.path) || !A2.id) sb.storage.from("documents").remove([x.path]); else (A2.toDelete = A2.toDelete || []).push(x.path); } render(); return; }
    case "comment": { const inp = document.getElementById("cm-" + a.dataset.id), t = inp.value.trim(); if (!t) return;
      a.disabled = true; const { error } = await sb.from("commentaires").insert({ annonce_id: Number(a.dataset.id), auteur_nom: S.nom, texte: t });
      if (error) { a.disabled = false; toast("Commentaire impossible : " + error.message); return; }
      delete S.cache[a.dataset.c]; S.open = "an" + a.dataset.id; render(); return; }
    case "supprcom": { const { error } = await sb.from("commentaires").delete().eq("id", a.dataset.id); if (error) { toast("Suppression impossible : " + error.message); return; } delete S.cache[a.dataset.c]; render(); return; }
    case "supprannonce": e.preventDefault(); S.menu = null; S.modal = {kind:"confirm", action:"supprannonce", id:a.dataset.id, classe:a.dataset.c, titre:"Supprimer cette annonce ?", texte:"L'annonce et ses commentaires seront supprimés."}; render(); return;
    case "editannonce": { e.preventDefault(); S.menu = null; const an = ((S.cache[a.dataset.c] || {}).annonces || []).find(x => String(x.id) === a.dataset.id); if (!an) return;
      const fut = an.publie_le && D(an.publie_le) > now() ? D(an.publie_le) : null;
      S.annonce = { classe: a.dataset.c, id: an.id, html: an.texte || "", ressources: clone(an.ressources || []), uploaded: [], toDelete: [], linkMode: null, busy: false, publieAvant: an.publie_le, quandD: fut ? ymd(fut) : "", quandH: fut ? String(fut.getHours()).padStart(2, "0") + ":" + String(fut.getMinutes()).padStart(2, "0") : "08:00" }; render(); window.scrollTo(0, 0); setTimeout(() => { const x = document.getElementById("anHtml"); if (x) x.focus(); }, 0); return; }
    case "copiertexte": { e.preventDefault(); S.menu = null; const an = ((S.cache[a.dataset.c] || {}).annonces || []).find(x => String(x.id) === a.dataset.id); const t = an ? (new DOMParser().parseFromString(an.texte || "", "text/html").body.textContent || "") : "";
      try { navigator.clipboard.writeText(t).then(() => toast("Texte copié"), () => toast("Copie impossible")); } catch (_) { toast("Copie impossible"); } render(); return; }
    case "opencoms": S.open = "an" + a.dataset.id; render(); return;
    case "anquandx": e.preventDefault(); S.annonce.html = (document.getElementById("anHtml") || {}).innerHTML || S.annonce.html; S.annonce.quandD = ""; render(); return;
    case "epingler": { e.preventDefault(); S.menu = null; const on = a.dataset.on === "1";
      const { error } = await sb.from("annonces").update({ epingle: on }).eq("id", a.dataset.id);
      if (error) { toast("Impossible : " + error.message); render(); return; }
      delete S.cache[a.dataset.c]; render(); toast(on ? "Annonce épinglée en haut du flux" : "Annonce désépinglée"); return; }

    /* devoirs : élève */
    case "pickfile": e.preventDefault(); S.menu = null; document.getElementById("fileIn").click(); render(); return;
    case "lienopen": e.preventDefault(); S.menu = null; S.lienOpen = true; render(); setTimeout(() => { const l = document.getElementById("lien"); if (l) l.focus(); }, 0); return;
    case "rmfile": S.files.splice(Number(a.dataset.i), 1); render(); return;
    case "rmgarde": { const r = route(); if (r.v === "devoir") retirerGarde(Number(r.a), Number(a.dataset.i)); render(); return; }
    case "submit": rendreDevoir(S.devoirs.find(x => String(x.id) === a.dataset.id)); return;
    case "sanscopie": { const d = S.devoirs.find(x => String(x.id) === a.dataset.d), email = a.dataset.e, uid = uidEleve(email); if (!d) return;
      if (renduDe(d, email)) { render(); return; }
      if (!uid) { toast("Cet élève ne s'est encore jamais connecté au site : il faut qu'il se connecte une fois pour pouvoir être noté."); return; }
      a.disabled = true;
      const { data, error } = await sb.from("rendus").insert({ devoir_id: d.id, auteur: uid, auteur_email: email, sans_copie: true }).select().single();
      a.disabled = false;
      if (error) { toast("Fiche impossible : " + error.message); return; }
      S.rendus.push(data); render(); toast("Tu peux maintenant noter cet élève sans copie.");
      if (a.dataset.focus) { const i = document.querySelector(`input.gin[data-rendu="${data.id}"]`); if (i) i.focus(); }
      return; }
    case "nonrendu": { const rd = S.rendus.find(x => String(x.id) === a.dataset.id); if (!rd || rd.sans_copie) return;
      S.modal = { kind: "confirm", action: "nonrendu", id: rd.id, ok: "Marquer non rendu", titre: "Marquer « " + (a.dataset.nom || "cet élève") + " » comme non rendu ?", texte: "L'élève devra rendre à nouveau (par exemple en PDF). Les fichiers de ce rendu, sa note et le commentaire seront effacés. Sa copie Word OneDrive est gardée." }; render(); return; }
    case "sanscopiex": { const rd = S.rendus.find(x => String(x.id) === a.dataset.id); if (!rd || !rd.sans_copie) return;
      S.modal = { kind: "confirm", action: "sanscopiex", id: rd.id, ok: "Retirer", titre: "Retirer cette fiche sans copie ?", texte: "La note et le commentaire de cet élève pour ce devoir seront effacés (ils restent récupérables dans la corbeille)." }; render(); return; }
    case "unsubmit": { const rd = S.rendus.find(x => String(x.id) === a.dataset.id);
      /* .select("id") : la base dit quelles lignes elle a vraiment retirées. Un refus silencieux (règle de sécurité : note déjà publiée, dépôt fermé)
         ne doit jamais passer pour une annulation réussie : avant, les fichiers du travail étaient alors retirés du stockage alors que le travail restait rendu.
         Le script 54 (audit du 09/12/2026, point 3) fait aussi refuser la base, avec un message, dès que le professeur a commencé à corriger :
         ce message est alors montré tel quel à l'élève. Le site marche de la même façon avant et après ce script. */
      const { data: retires, error } = await sb.from("rendus").delete().eq("id", a.dataset.id).select("id");
      if (error) { const clair = /commencé à corriger|n'accepte plus/i.test(error.message || "");
        if (/commencé à corriger/i.test(error.message || "")) (S.nonAnnulable = S.nonAnnulable || {})[a.dataset.id] = true;
        if (!estErreurReseau(error)) { await rafraichir(); render(); }
        toast(clair ? error.message : "Annulation impossible : " + (estErreurReseau(error) ? "le réseau a coupé. Réessaie dans un instant." : error.message)); return; }
      if (!retires || !retires.length) { await rafraichir(); render();
        toast(S.rendus.some(x => String(x.id) === a.dataset.id) ? "Annulation impossible : ton professeur a déjà noté ce travail, ou le dépôt est fermé." : "Cet envoi était déjà annulé."); return; }
      if (rd && rd.reponse) S.reponse = rd.reponse;
      /* demande de Jalal du 11/12/2026 : les fichiers de l'envoi annulé ne sont plus effacés. Ils restent dans le stockage et sont
         remis dans « Ton travail » (chargerGardes, 04-devoirs.js, liste lue dans la base : script 59) ; un fichier ne disparaît que
         si l'élève le retire lui-même. */
      const did = rd ? rd.devoir_id : null, nf = ((rd && rd.fichiers) || []).filter(x => x && !x.refuse).length;
      if (did != null) oublierGardes(did);
      await rafraichir();
      if (did != null) { if (S.gardes) delete S.gardes[did]; await chargerGardes(S.devoirs.find(x => x.id === did), ((rd && rd.fichiers) || []).filter(x => x && !x.refuse)); }
      render(); toast(nf ? "Envoi annulé : " + (nf > 1 ? "tes fichiers sont gardés" : "ton fichier est gardé") + ". Ajoute ou retire ce que tu veux, puis rends à nouveau." : "Envoi annulé : tu peux modifier ton travail et le rendre à nouveau."); return; }
    case "cpsend": { const inp = document.getElementById("cpIn"), t = inp.value.trim(); if (!t) return;
      const { error } = await sb.from("commentaires_prives").insert({ devoir_id: Number(a.dataset.d), eleve_email: a.dataset.e, auteur_nom: S.nom, texte: t });
      if (error) { toast("Commentaire impossible : " + error.message); return; }
      await chargerCP(Number(a.dataset.d), a.dataset.e, true); render(); return; }

    /* devoirs : professeur */
    case "ptab": S.ptab = a.dataset.t; render(); return;
    case "coinperso": e.preventDefault(); if (window.innerWidth < 1100) { S.drawer = false; render(); } await ouvrirCoinPerso(); return;
    case "urgchoix": e.preventDefault(); fermerMenus(); if (window.innerWidth < 1100) S.drawer = false; S.modal = {kind:"urgchoix"}; render(); return;
    case "urgent": e.preventDefault(); fermerMenus(); if (window.innerWidth < 1100) S.drawer = false; S.modal = {kind:"urgent", classe:a.dataset.c}; marquerReponsesVues(); marquerMessagesProfLus(a.dataset.c); render(); chargerUrgents().then(() => { if (S.modal && S.modal.kind === "urgent") { const t = (document.getElementById("mUrg") || {}).value; S.modal.texte = t; render(); } }); return;
    case "rdvnew": case "rdvresa": case "rdvannule": case "rdvretire": case "rdvsuppr": e.preventDefault(); a.disabled = true; await actionRdv(act, a); return;
    case "alertesouv": S.alertesOuv = !S.alertesOuv; render(); return;
    case "vocal": e.preventDefault(); await basculerVocal(a); return;
    case "rmannot": case "rmaudio": e.preventDefault(); await retirerDeCorrection(Number(a.dataset.id), act === "rmannot" ? "annotations" : "audio", Number(a.dataset.i)); return;
    case "annoter": { e.preventDefault(); const rd = S.rendus.find(x => String(x.id) === a.dataset.id); if (!rd) return;
      if (!S.viewer || S.viewer.did !== rd.devoir_id) { const fi = Math.max(0, (rd.fichiers || []).findIndex(peutAnnoter)); S.viewer = { did: rd.devoir_id, email: S.sel || rd.auteur_email, fi }; await render(); }
      await ouvrirAnnotation(); return; }
    case "notifon": e.preventDefault(); await demanderNotifs(); return;
    case "pushon": e.preventDefault(); await activerPush(); return;
    case "pushoff": e.preventDefault(); await desactiverPush(); return;
    case "mailauth": e.preventDefault(); await autoriserMail(); return;
    case "urgecrire": e.preventDefault(); fermerMenus(); S.modal = { kind: "urgprof", classe: a.dataset.c || (route().v === "classe" ? route().a : null), eleve: a.dataset.e || null }; render(); return;
    case "urgrep": case "urglu": case "urgsend": case "urgsuppr": e.preventDefault(); await actionUrgence(act, a); return;
    case "odorphelins": { e.preventDefault(); toast("Recherche des dossiers de cours supprimés…");
      try { const l = await dossiersOrphelins(); if (!l.length) { toast("Aucun dossier de cours supprimé dans OneDrive ✓"); return; }
        S.modal = {kind:"confirm", action:"odorphelins", ids:l.map(x => x.id), ok:"Mettre à la corbeille", titre:"Supprimer " + l.length + " dossier" + (l.length > 1 ? "s" : "") + " de cours supprimé" + (l.length > 1 ? "s" : "") + " ?", texte:"Dossiers trouvés dans OneDrive sans cours correspondant : " + l.map(x => "« " + x.name + " »").join(", ") + ". Ils partent avec tout leur contenu dans la corbeille de ton OneDrive (récupérables pendant 93 jours)."}; render();
      } catch (er) { toast("OneDrive : " + (er.message || er)); } return; }
    case "odmenage": { e.preventDefault(); const occupe = "Copies élèves en cours de préparation, réessaie dans une minute."; if (copiesEnCours) { toast(occupe); return; }
      toast("Ménage des anciennes versions…"); S.menageCopiesN = 0; S.menageOrigN = 0;
      /* le ménage supprime : il part d'abord de listes relues à l'instant (devoirs, documentations, copies),
         et il dit franchement quand il n'a pas pu aller au bout (audit du 09/12/2026, point 1) */
      try { await jetonGraph(true); await rafraichir();
        if (S.copiesKo) throw new Error("la liste des copies n'a pas pu être relue. Rien n'a été rangé, réessaie dans un instant.");
        if (await genererCopies(true, true, true) === false) { toast(occupe); return; }
        const a = S.menageCopiesN || 0, b = S.menageOrigN || 0;
        const bilan = a || b ? [a ? a + " ancienne" + (a > 1 ? "s copies" : " copie") : "", b ? b + " ancienne" + (b > 1 ? "s versions" : " version") + " de documents" : ""].filter(Boolean).join(" et ") + " à la corbeille OneDrive ✓" : "";
        toast(S.menageKo ? (bilan ? bilan + " " : "") + "Ménage incomplet : " + S.menageKo + ". Rien d'autre n'a été supprimé, réessaie dans un instant." : bilan || "Rien à ranger : une copie par élève et par fichier ✓");
        render(); } catch (er) { toast("OneDrive : " + (er.message || er)); } return; }
    case "odranger": e.preventDefault(); toast("Rangement des dossiers OneDrive…"); await rangerDossiersClasses(); return;
    case "odconf": e.preventDefault(); toast("Vérification de la confidentialité OneDrive…"); await synchroPartages(false, true); await rafraichir(); render(); return;
    case "voirstat": { e.preventDefault(); S.swFiltre = a.dataset.f === "anoter" ? "anoter" : a.dataset.f; S.ptab = "travaux"; S.sel = null; fermerMenus();
      if (r.v === "devoir" && r.a === a.dataset.d) render(); else go("/devoir/" + a.dataset.d); return; }
    case "quitter": e.preventDefault(); S.menu = null; { const c = cls(a.dataset.c); S.modal = {kind:"confirm", action:"quitter", classe:a.dataset.c, ok:"Quitter", titre:"Quitter « " + (c ? c.nom : "ce cours") + " » ?", texte:"Tu ne verras plus ce cours ni ses travaux. Tes travaux déjà rendus restent chez ton professeur. Pour revenir plus tard, il te faudra le code du cours."}; } render(); return;
    case "sel": S.sel = a.dataset.n || null; S.compose = false; render(); return;
    case "symb": S.symb = !S.symb; render(); return;
    case "impanalyse": S.imp.texte = (document.getElementById("impTexte") || {}).value || ""; analyserImport(); render(); return;
    case "impgo": if (!S.imp.busy) lancerImport(); return;
    case "impzip": document.getElementById("impZip").click(); return;
    case "odconnect": await connecterOneDrive(); render(); return;
    case "odmigrer": { if (!S.odOk && !(await connecterOneDrive())) { render(); return; } S.odBusy = true; S.odN = 0; render();
      try { const r2 = await migrerVersOneDrive(n => { S.odN = n; const b = document.querySelector('[data-act="odmigrer"]'); if (b) b.textContent = "Copie en cours… " + n; }); toast(r2.n + " document" + (r2.n > 1 ? "s rangés" : " rangé") + " dans OneDrive" + (r2.err ? " · " + r2.err + " erreur(s)" : "")); }
      catch (er) { toast("Rangement impossible : " + (er.message || er)); }
      S.odBusy = false; S.cache = {}; await rafraichir(); render(); return; }
    case "odrendus": { const d = S.devoirs.find(x => String(x.id) === a.dataset.d); a.disabled = true; toast("Copie des travaux dans OneDrive…");
      try { const n = await syncRendus(d, false); toast(n ? n + " fichier" + (n > 1 ? "s copiés" : " copié") + " dans OneDrive" : "Tout est déjà dans OneDrive"); } catch (er) { toast("OneDrive : " + (er.message || er)); } a.disabled = false; return; }
    case "voir": e.preventDefault(); S.viewer = { did: Number(a.dataset.d), email: a.dataset.e, fi: Number(a.dataset.i) || 0 }; render(); return;
    case "vclose": S.viewer = null; render(); return;
    case "vgo": if (a.dataset.e) { S.viewer.email = a.dataset.e; S.viewer.fi = 0; S.sel = a.dataset.e; render(); } return;
    case "vfile": S.viewer.fi = Number(a.dataset.i); render(); return;
    case "exportsuivi": exporterSuivi(a.dataset.c); return;
    case "dupliquer": { e.preventDefault(); S.menu = null; const k = a.dataset.k, id = a.dataset.id;
      const rec = k === "devoir" ? S.devoirs.find(x => String(x.id) === id) : k === "quiz" ? S.quiz.find(x => String(x.id) === id) : ((S.cache[r.a] || {}).supports || []).find(x => String(x.id) === id);
      if (!rec) return; const res = await reutiliser(k, id, rec.classe_id, rec.theme_id ?? null, { titre: "Copie de " + rec.titre });
      if (res.error) { toast("Duplication impossible : " + res.error.message); return; }
      await rafraichir(rec.classe_id); render(); toast("Copie créée en brouillon"); return; }
    case "ins": { const el = document.activeElement; if (el && (el.isContentEditable || el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && !["checkbox", "radio", "number", "color", "file"].includes(el.type)))) document.execCommand("insertText", false, a.dataset.s); else toast("Clique d'abord dans un champ de texte."); return; }
    case "qimg": S.qimgFor = Number(a.dataset.qi); document.getElementById("qimgFile").click(); return;
    case "rmqimg": { const q = S.ed.questions[Number(a.dataset.qi)]; if (q.img && S.ed.uploaded.includes(q.img)) { sb.storage.from("documents").remove([q.img]); S.ed.uploaded = S.ed.uploaded.filter(p => p !== q.img); } q.img = null; render(); return; }
    case "remarque": { const t = document.getElementById("noteCom"); if (t) { t.value = (t.value.trim() ? t.value.trim() + " " : "") + a.dataset.t; majApercuCom(); t.focus(); } return; }
    case "savenote": { const v = (document.getElementById("note") || {}).value, d = S.devoirs.find(x => x.id === (S.rendus.find(y => String(y.id) === a.dataset.id) || {}).devoir_id);
      const dejaRendu = !!(correctionDe(S.rendus.find(y => String(y.id) === a.dataset.id)) || {}).publiee;
      const n = v === "" || v == null ? null : Number(String(v).replace(",", ".")), pub = a.dataset.pub === "1";
      if (n != null && (isNaN(n) || n < 0 || (d && d.points != null && n > d.points))) { const x = document.getElementById("noteErr"); x.hidden = false; x.textContent = "La note doit être comprise entre 0 et " + d.points + "."; return; }
      const com = ((document.getElementById("noteCom") || {}).value || "").trim();
      const grille = d && d.grille && d.grille.length ? d.grille.map((g, i) => { const x = (document.getElementById("gr-" + i) || {}).value; return x === "" || x == null ? null : Number(String(x).replace(",", ".")); }) : null;
      if (grille && grille.some((x, i) => x != null && (isNaN(x) || x < 0 || x > d.grille[i].p))) { const x = document.getElementById("noteErr"); x.hidden = false; x.textContent = "Une note de critère dépasse son maximum."; return; }
      const { error } = await sb.from("corrections").upsert({ rendu_id: Number(a.dataset.id), note: n, commentaire: com, grille, competences: lireCompetences(), publiee: pub, modifie_le: now().toISOString() });
      if (error) { toast("Enregistrement impossible : " + error.message); return; }
      const suiv = a.dataset.next === "1" ? eleveVoisin(1) : null; await rafraichir(); if (suiv) S.sel = suiv; render(); if (pub && !dejaRendu) prevenirEleves([Number(a.dataset.id)]); toast(pub ? "Travail rendu à l'élève" + (suiv ? " · élève suivant" : "") : "Brouillon enregistré"); return; }
    case "rendretout": { e.preventDefault(); S.menu = null; const d = S.devoirs.find(x => String(x.id) === a.dataset.d);
      const ids = rendusDe(d).filter(rd => { const c = correctionDe(rd); return c && c.note != null && !c.publiee; }).map(rd => rd.id);
      if (!ids.length) { toast("Aucune note en brouillon à rendre pour ce devoir."); render(); return; }
      const { error } = await sb.from("corrections").update({ publiee: true, modifie_le: now().toISOString() }).in("rendu_id", ids);
      if (error) { toast("Action impossible : " + error.message); return; }
      await rafraichir(); render(); prevenirEleves(ids); toast(ids.length + " note" + (ids.length > 1 ? "s rendues" : " rendue")); return; }
    case "mailmissing": { const d = S.devoirs.find(x => String(x.id) === a.dataset.d), el = elevesDuDevoir(d, (S.cache[d.classe_id] || {eleves:[]}).eleves);
      S.pick = new Set(el.filter(x => !renduDe(d, x.email)).map(x => x.email)); S.compose = true; S.cSub = "Rappel : " + d.titre;
      S.cBody = "Bonjour,\n\nJe n'ai pas encore reçu ton travail « " + d.titre + " ». " + (d.date_limite ? (ouvert(d) ? "La date limite est le " + fmtD(D(d.date_limite)) + " à " + fmtT(D(d.date_limite)) + "." : "La date limite est passée, viens me voir.") : "") + "\n\n" + R().prof.nom; render(); return; }

    /* questionnaires : élève */
    case "valider": envoyerQuiz(Number(a.dataset.q)); return;
    case "retry": delete S.quizRep[a.dataset.q]; delete S.quizRes[a.dataset.q]; render(); return;
  }
});

/* ---------- saisie ---------- */
document.addEventListener("mousedown", e => { if (e.target.closest && e.target.closest("[data-keepfocus]")) e.preventDefault(); });
document.addEventListener("input", e => {
  const t = e.target;
  if (t.id === "noteCom") { majApercuCom(); return; }
  if (t.id === "edHtml" && S.ed) { S.ed.html = t.innerHTML; return; }
  if (t.id === "anHtml" && S.annonce) { S.annonce.html = t.innerHTML; return; }
  if (S.ed && t.dataset.qi != null && t.dataset.qk === "q") { S.ed.questions[Number(t.dataset.qi)].q = t.value; return; }
  if (S.ed && t.classList.contains("otext")) { S.ed.questions[Number(t.dataset.qi)].o[Number(t.dataset.oi)] = t.value; return; }
  if (S.ed && t.dataset.f && t.tagName !== "SELECT") { S.ed[t.dataset.f] = t.value; return; }
  if (S.modal && S.modal.kind === "liens" && t.dataset.li != null) { S.modal.liens[Number(t.dataset.li)][t.dataset.k] = t.value; return; }
  if (S.settings && t.dataset.s && t.tagName !== "SELECT" && t.type !== "checkbox") { S.settings[t.dataset.s] = t.value; if (["nom", "section", "symbole"].includes(t.dataset.s)) { const p = document.querySelector(".preview"); if (p) { p.querySelector("h1").textContent = S.settings.nom || "Nom du cours"; p.querySelector("span:not(.sym)").textContent = S.settings.section; const sy = p.querySelector(".sym"); if (sy) sy.textContent = S.settings.symbole; } } return; }
  if (t.id === "cSub" || t.id === "cBody") { S[t.id] = t.value; const l = document.getElementById("olk"); if (l) l.href = outlookLink([...S.pick], S.cSub, S.cBody); return; }
  if (t.id === "lien") { S.lien = t.value; return; }
  if (t.id === "repQ") { S.reponse = t.value; return; }
  if (t.id === "impTexte" && S.imp) { S.imp.texte = t.value; return; }
  if (S.settings && t.dataset.cat != null) { S.settings.categories[Number(t.dataset.cat)][t.dataset.k] = t.value; return; }
  if (t.dataset.gr != null) { const ins = [...document.querySelectorAll("[data-gr]")], vals = ins.map(x => Number(String(x.value).replace(",", "."))).filter(x => !isNaN(x) && String(x) !== ""); const n = document.getElementById("note"); if (n) n.value = ins.some(x => x.value !== "") ? String(Math.round(ins.reduce((a, x) => a + (Number(String(x.value).replace(",", ".")) || 0), 0) * 100) / 100).replace(".", ",") : ""; return; }
  if (t.dataset.act === "anstxt") { const id = t.dataset.q; S.quizRep[id] = S.quizRep[id] || {}; S.quizRep[id][Number(t.dataset.i)] = t.value; return; }
  if (S.ed && t.dataset.gr2 != null) { S.ed.grille[Number(t.dataset.gr2)][t.dataset.k] = t.value; if (t.dataset.k === "p") { const tot = document.querySelector(".edcard .muted b"); } return; }
  if (S.ed && t.dataset.qo != null) { S.ed.qoptions[Number(t.dataset.qo)] = t.value; return; }
  if (S.ed && t.dataset.qnum != null) { const q = S.ed.questions[Number(t.dataset.qnum)]; q.num = q.num || { v: "", tol: "5" }; q.num[t.dataset.k] = t.value; return; }
  if (S.ed && t.dataset.qacc != null) { S.ed.questions[Number(t.dataset.qacc)].acc = t.value; return; }
  if (S.adm && t.dataset.ad && t.type !== "checkbox" && t.tagName !== "SELECT" && t.type !== "color") { setPath(S.adm, t.dataset.ad, t.value); if (!S.adm.modif) { S.adm.modif = true; const b = document.querySelector(".savebar"); if (b) { b.classList.add("on"); b.firstElementChild.textContent = "Modifications non enregistrées"; const sv = b.querySelector('[data-act="admsave"]'); if (sv) sv.disabled = false; } } return; }
  if (t.dataset.adq) { S.admQ = t.value; render(); return; }
  if (t.id === "mListe" && S.modal && S.modal.kind === "ajouteleves") { S.modal.texte = t.value; const ap = document.getElementById("mApercu"); if (ap) ap.innerHTML = apercuListe(S.modal); return; }
});
document.addEventListener("change", async e => {
  const t = e.target, r = route();
  if (t.dataset.act === "ans") { const id = t.dataset.q; S.quizRep[id] = S.quizRep[id] || {}; S.quizRep[id][Number(t.dataset.i)] = Number(t.dataset.j); return; }
  if (t.dataset.act === "bonne") { S.ed.questions[Number(t.dataset.qi)].a = Number(t.dataset.oi); render(); return; }
  if (t.dataset.act === "cibletous") { const el = (S.cache[S.ed.classe_id] || {eleves:[]}).eleves; S.modal.sel = t.checked ? null : []; render(); return; }
  if (t.dataset.act === "cibleun") { const el = (S.cache[S.ed.classe_id] || {eleves:[]}).eleves; let s = S.modal.sel == null ? el.map(x => x.email) : S.modal.sel.slice(); s = t.checked ? [...new Set([...s, t.dataset.e])] : s.filter(x => x !== t.dataset.e); S.modal.sel = s.length === el.length ? null : s; render(); return; }
  if (t.dataset.act === "note") {
    const n = t.value.trim() === "" ? null : Number(t.value.replace(",", ".")), max = Number(t.dataset.max);
    if (n != null && (isNaN(n) || n < 0 || n > max)) { toast("La note doit être comprise entre 0 et " + max + "."); t.classList.add("bad"); return; }
    t.classList.remove("bad");
    const old = S.corrections.find(c => c.rendu_id === Number(t.dataset.rendu));
    const { error } = await sb.from("corrections").upsert({ rendu_id: Number(t.dataset.rendu), note: n, publiee: old ? old.publiee : false, modifie_le: now().toISOString() });
    if (error) { toast("Note non enregistrée : " + error.message); return; }
    if (old) old.note = n; else S.corrections.push({ rendu_id: Number(t.dataset.rendu), note: n, publiee: false });
    const s = t.parentElement.querySelector(".s"); if (s) { const pub = old && old.publiee; s.textContent = n == null ? "Rendu" : pub ? "" : "Brouillon"; }
    toast(old && old.publiee ? "Note modifiée (déjà rendue à l'élève)" : "Note enregistrée en brouillon"); return;
  }
  if (t.id === "partenaire") { S.partenaire = t.value; return; }
  if (t.dataset.act === "repchoix") { S.reponse = t.value; return; }
  if (t.dataset.act === "anscase") { const id = t.dataset.q, i = Number(t.dataset.i), j = Number(t.dataset.j); S.quizRep[id] = S.quizRep[id] || {}; const cur = new Set(S.quizRep[id][i] || []); t.checked ? cur.add(j) : cur.delete(j); S.quizRep[id][i] = [...cur]; return; }
  if (t.dataset.act === "bonnecase") { const q = S.ed.questions[Number(t.dataset.qi)], j = Number(t.dataset.oi), cur = new Set(Array.isArray(q.a) ? q.a : []); t.checked ? cur.add(j) : cur.delete(j); q.a = [...cur]; render(); return; }
  if (S.ed && t.dataset.qt != null) { const q = S.ed.questions[Number(t.dataset.qt)]; q.t = t.value; q.num = q.num || { v: "", tol: "5" }; q.a = t.value === "cases" ? (q.a != null && !Array.isArray(q.a) ? [q.a] : Array.isArray(q.a) ? q.a : []) : t.value === "choix" ? (Array.isArray(q.a) ? (q.a[0] ?? null) : q.a) : null; if (q.o.length < 2) q.o = ["", ""]; render(); return; }
  if (t.id === "edVoir" && S.ed) { S.ed.qvoir = t.checked; return; }
  if (t.id === "edRetard" && S.ed) { S.ed.retard = t.checked; return; }
  if (t.id === "edMelanger" && S.ed) { S.ed.melanger = t.checked; return; }
  if (S.ed && t.dataset.gr2 != null && t.dataset.k === "p") { render(); return; }
  if (t.id === "edModif" && S.ed) { S.ed.qmodif = t.checked; return; }
  if (t.dataset.act === "inscr") { const on = t.checked, cid = t.dataset.c, email = t.dataset.e; t.disabled = true;
    const { error } = on ? await sb.from("inscriptions").upsert({ classe_id: cid, email, nom: t.dataset.n }, { onConflict: "classe_id,email", ignoreDuplicates: true }) : await sb.from("inscriptions").delete().eq("classe_id", cid).eq("email", email);
    if (error) { toast("Action impossible : " + error.message); t.checked = !on; t.disabled = false; return; }
    await rafraichir(); toast((on ? "Inscrit en " : "Retiré de ") + cls(cid).nom); render(); if (on) setTimeout(() => genererCopies(true), 1500); return; }
  if (S.adm && t.dataset.ad) { setPath(S.adm, t.dataset.ad, t.type === "checkbox" ? t.checked : t.value); S.adm.modif = true; render(); return; }
  if (t.dataset.pref) { const p = { ...prefs() }; p[t.dataset.pref] = t.checked; await sauverPrefs(p); render(); return; }
  if (t.dataset.prefc) { const p = { ...prefs() }, off = new Set(p.cours_off || []); t.checked ? off.delete(t.dataset.prefc) : off.add(t.dataset.prefc); p.cours_off = [...off]; await sauverPrefs(p); return; }
  if (t.classList && t.classList.contains("edAussi") && S.ed) { const v = t.value; S.ed.aussi = t.checked ? [...new Set([...S.ed.aussi, v])] : S.ed.aussi.filter(x => x !== v); return; }
  if (t.classList && t.classList.contains("anQuand") && S.annonce) { S.annonce.html = (document.getElementById("anHtml") || {}).innerHTML || S.annonce.html; S.annonce[t.id === "anDate" ? "quandD" : "quandH"] = t.value; render(); return; }
  if (t.classList && t.classList.contains("anAussi") && S.annonce) { const v = t.value, l = S.annonce.aussi || []; S.annonce.aussi = t.checked ? [...new Set([...l, v])] : l.filter(x => x !== v); return; }
  if (t.dataset.impmap != null) { S.imp.map[t.dataset.impmap] = t.value; return; }
  if (t.id === "impBrouillons") { S.imp.brouillons = t.checked; return; }
  if ((t.dataset.act === "urgtous" || t.dataset.act === "urgun") && S.modal) { cocherUrg(t); return; }
  if (t.dataset.urgc && S.modal) { S.modal.texte = (document.getElementById("upTexte") || {}).value || ""; S.modal.classe = t.value; S.modal.eleve = null; render(); return; }
  if (t.dataset.urgf) { S.urgF = t.value; render(); return; }
  if (t.dataset.swf) { S.swFiltre = t.value; render(); return; }
  if (t.dataset.swt) { S.swTri = t.value; try { localStorage.setItem("pp_tri", t.value); } catch (_) {} render(); return; }
  if (t.dataset.accepte) { const d = S.devoirs.find(x => String(x.id) === t.dataset.accepte), on = t.checked; if (!d) return; t.disabled = true;
    const { error } = await sb.from("devoirs").update({ accepte: on }).eq("id", d.id);
    if (error) { toast("Modification impossible : " + error.message); t.checked = !on; t.disabled = false; return; }
    d.accepte = on; toast(on ? "Les élèves peuvent de nouveau rendre ce devoir" : "Devoirs non acceptés : la remise est verrouillée"); render(); return; }
  if (t.dataset.suivi) { S.suiviC = t.value; S.open = null; render(); return; }
  if (t.dataset.agenda != null) { go(t.value ? "/agenda/" + t.value : "/agenda"); return; }
  if (t.dataset.themeChoice) { appliquerTheme(t.value); toast("Apparence modifiée"); return; }
  if (t.dataset.adf) { S.admF = t.value; render(); return; }
  if (t.dataset.mclasse && S.modal) { S.modal.classe = t.value; const ap = document.getElementById("mApercu"); if (ap) ap.innerHTML = apercuListe(S.modal); return; }
  if (t.id === "edMontrer" && S.ed) { S.ed.montrer = t.checked; return; }
  if (t.dataset.f === "filtre") { S.filtreTheme = t.value; render(); return; }
  if (S.settings && t.dataset.s) { const k = t.dataset.s; S.settings[k] = t.type === "checkbox" ? t.checked : ["code_actif", "flux_devoirs"].includes(k) ? t.value === "1" : t.value; if (k === "couleur" || k === "illustration") render(); return; }
  if (!S.ed || !t.dataset.f || t.tagName !== "SELECT") return;
  const f = t.dataset.f, v = t.value;
  if (f === "theme_id" && v === "__new") { t.value = S.ed.theme_id; S.modal = {kind:"theme", classe:S.ed.classe_id, fromEditor:true}; render(); return; }
  if (f === "hasDate") { S.ed.hasDate = v === "1"; render(); return; }
  if (f === "classe_id") { S.ed.classe_id = v; S.ed.theme_id = ""; S.ed.eleves = null; await chargerClasse(v); render(); return; }
  S.ed[f] = v; if (f === "mode" || f === "qformat") render();
});
document.addEventListener("keydown", e => {
  if (e.key === "Enter" && S.modal && e.target.closest && e.target.closest(".modal") && e.target.tagName === "INPUT" && e.target.type !== "checkbox") { e.preventDefault(); modalOk(); return; }
  if (e.key === "Enter" && e.target.id && e.target.id.startsWith("cm-")) { e.preventDefault(); const b = e.target.parentElement.querySelector('[data-act="comment"]'); if (b) b.click(); return; }
  if (e.key === "Enter" && e.target.id === "cpIn") { e.preventDefault(); const b = e.target.parentElement.querySelector('[data-act="cpsend"]'); if (b) b.click(); return; }
  if (e.key === "Enter" && e.target.dataset && e.target.dataset.act === "note") { e.target.blur(); return; }
  if (S.viewer && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName || "") && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { const b = document.querySelectorAll('[data-act="vgo"]')[e.key === "ArrowLeft" ? 0 : 1]; if (b && !b.disabled) b.click(); return; }
  if (e.key === "Escape" && document.getElementById("coinPerso") && e.target.closest && e.target.closest("#coinPerso")) { fermerCoinPerso(); return; }
  if (e.key === "Escape" && S.viewer && !S.modal) { S.viewer = null; render(); return; }
  if (e.key === "Escape" && DG.on) { finDrag(true); return; }
  if (e.key === "Escape" && DT.on) { dtFin(true); return; }
  if (e.key === "Escape") { if (S.modal && !S.modal.busy) { S.modal = null; render(); return; } if (S.dd || S.me || S.menu) { fermerMenus(); render(); return; } if (S.drawer && window.innerWidth < 1100) { S.drawer = false; render(); } }
});
window.addEventListener("hashchange", () => {
  const r = route();
  if (r.v !== "editer") S.ed = null;
  S.lienSuivi = null;
  if (!(r.v === "classe" && r.t === "parametres")) S.settings = null;
  if (r.v !== "admin") S.adm = null;
  S.outilsEdit = false;
  S.viewer = null;
  if (r.v === "rendezvous") S.rdv = null;
  if (r.v !== "devoir") { S.swFiltre = ""; S.reponse = ""; S.sel = null; S.ptab = "travaux"; S.files = []; S.lien = ""; S.lienOpen = false; S.partenaire = ""; }
  fermerMenus(); S.modal = null; S.open = null; S.compose = false; S.pick = new Set(); S.cSub = ""; S.cBody = ""; S.annonce = null; S.filtreTheme = "";
  if (window.innerWidth < 1100) S.drawer = false; window.scrollTo(0, 0); render();
});
let lastW = window.innerWidth;
window.addEventListener("resize", () => { const w = window.innerWidth; if ((lastW >= 1100) !== (w >= 1100)) { S.drawer = w >= 1100; if (S.profil) render(); } lastW = w; });

/* ---------- démarrage ---------- */
(async function start(){
  const p = new URLSearchParams(location.search + "&" + location.hash.replace(/^#/, ""));
  const errDesc = p.get("error_description");
  if (errDesc) { history.replaceState(null, "", ICI); vLogin(messageErreur(errDesc)); return; }
  const { data: { session } } = await sb.auth.getSession();
  if (location.search) history.replaceState(null, "", ICI + location.hash);
  const rj = route();
  if (rj.v === "rejoindre" && rj.a) { try { localStorage.setItem("pp_join", rj.a); } catch (_) {} }
  if (!session) {
    S.public = true; await chargerPublic();
    if (rj.v === "rejoindre") { vLogin("Connecte-toi avec ton compte Microsoft 365 du lycée : tu rejoindras ensuite le cours automatiquement.", true); return; }
    renderPublic(); return;
  }
  let pj = null, suite = null;
  try { pj = localStorage.getItem("pp_join"); localStorage.removeItem("pp_join"); suite = localStorage.getItem("pp_next"); localStorage.removeItem("pp_next"); localStorage.removeItem("pp_fresh"); } catch (_) {}
  if (pj && route().v !== "rejoindre") history.replaceState(null, "", ICI + "#/rejoindre/" + encodeURIComponent(pj));
  else if (suite && /^#\/[\w%\-\/.]*$/.test(suite) && route().v === "accueil") history.replaceState(null, "", ICI + suite);
  S.user = session.user;
  const { data: profil, error } = await sb.from("profiles").select("*").eq("id", S.user.id).maybeSingle();
  if ((error && estErreurReseau(error)) || (!profil && !enLigne())) { if (await demarrerHorsLigne(session)) return; }
  if (error || !profil) { vLogin("Ton profil n'a pas pu être chargé. Déconnecte-toi puis reconnecte-toi."); await sb.auth.signOut({ scope: "local" }); return; }
  S.profil = profil; S.prof = profil.role === "prof";
  if (S.prof) S.nom = R().prof.nom;
  else {
    const { data: ins } = await sb.from("inscriptions").select("nom").eq("email", profil.email).limit(1);
    S.nom = (ins && ins[0] && ins[0].nom) || (profil.nom && !profil.nom.includes("@") ? profil.nom : nomDepuisEmail(profil.email));
  }
  try { await chargerTout(); } catch (e) { if ((estErreurReseau(e) || !enLigne()) && await demarrerHorsLigne(session)) return; app.innerHTML = `<div class="loading"><div class="notice">Impossible de charger tes données : ${esc(e.message)}</div></div>`; return; }
  if (S.prof) S.nom = R().prof.nom;
  try { S.recent = localStorage.getItem("pp_recent") !== "0"; S.swTri = localStorage.getItem("pp_tri") || "statut"; } catch (_) {}
  /* juste après la connexion, l'élève arrive toujours sur l'accueil (choix de Jalal, 11/11/2026) ;
     seul un lien direct vers un cours (carte de cours, lien partagé, code d'invitation) ouvre ce cours */
  render();
  chargerNotifs().catch(() => {});
  demarrerPresence();
  if (S.prof) setTimeout(async () => { await synchroPartages(true); await transfererRendus(true); await genererCopies(true); }, 4000);
  if (S.prof) setInterval(async () => { if (document.visibilityState === "visible") await transfererRendus(true); }, 600000);
  /* copies Word des élèves ajoutés après coup : vérifié toutes les 2 min, même si l'onglet du prof est en arrière-plan (30/11/2026) */
  if (S.prof) setInterval(() => genererCopies(true), 120000);
  setInterval(() => { if (document.visibilityState === "visible") chargerNotifs().catch(() => {}); }, 180000);
  setInterval(() => { chargerUrgents(); }, 45000);
  sb.auth.onAuthStateChange(ev => { if (ev === "SIGNED_OUT") location.replace(ICI); });
})();
})();
