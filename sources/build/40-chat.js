/* ---------- Discussion en direct dans chaque cours (étape 51, 09/12/2026) ----------
   Choix de Jalal : chat de la classe où le prof et les élèves inscrits écrivent (tout le monde lit tout) ;
   conversation privée seulement prof ↔ un élève (jamais entre deux élèves, la base le refuse) ;
   fermé aux élèves de 21 h à 7 h (heure de Beyrouth) ; texte, message oral (2 min), fichier, photo, lien ;
   10 Mo par fichier d'élève ; fichiers effacés après 60 jours, textes après 1 an (fonction pp-chat).
   Notifications push envoyées par le SERVEUR (pp-chat) : messages privés et messages du prof à la classe.
   Règle « une seule alerte » : la page ne sonne jamais, elle met seulement à jour les pastilles.
   Adresses : #/chat/<cours> (classe), #/chat/<cours>/prive (élève), #/chat/<cours>/eleves et #/chat/<cours>/<id élève> (prof). */
IC.chat = '<path d="M4 5h16v11H10l-4 4v-4H4z"/><path d="M8 9.5h8M8 12.5h5"/>';
IC.mic = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>';
IC.camera = '<path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>';
IC.clip = '<path d="M20 11.5l-8.2 8.2a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8"/>';
IC.lock = '<rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>';

const CHAT = { msgs: {}, wav: {}, vue: null, charge: {}, enCours: {}, nonlus: [], url: {}, canal: null, envoi: false, rec: null, aSuppr: null, plus: {}, sel: null, effConv: null, place: "" };
const CHAT_MAX_ELEVE = 10 * 1024 * 1024, CHAT_MAX_PROF = 50 * 1024 * 1024;
const chatOralMax = () => S.prof ? 300 : 120;
const cleConv = (cid, conv) => cid + "|" + (conv || "classe");

/* Discussion ouverte 24 h sur 24, 7 jours sur 7 (09/12/2026, demande de Jalal, script 53) :
   plus de fermeture de nuit pour les élèves. La base répond aussi toujours « non » (pp_chat_nuit). */
function chatNuit(){ return false; }
/* conversation demandée par l'adresse : « classe », l'id de l'élève (privé) ou « eleves » (liste, prof) */
function chatConv(r){
  if (!r.t || r.t === "classe") return "classe";
  if (r.t === "prive") return S.prof ? "classe" : S.user.id;
  if (r.t === "eleves") return S.prof ? "eleves" : S.user.id;
  return S.prof ? r.t : S.user.id;
}
/* Discussion sous la note d'un devoir (11/12/2026, demande de Jalal, script 60) : la page de correction (prof, sous la note) et le
   devoir de l'élève montrent la conversation PRIVÉE prof ↔ élève, limitée aux messages marqués de ce devoir (devoir_id). Ce sont
   les mêmes messages que dans l'onglet Discussion, où ils portent le nom du devoir. chatIci() dit quelle conversation est à
   l'écran : celle de l'adresse #/chat/…, ou celle de la boîte .chatboite[data-chatd] posée dans la page d'un devoir.
   k = clé de la boîte (brouillon, repère de lecture) ; les messages restent rangés par conversation (cleConv). */
function chatIci(){
  const r = route();
  if (r.v === "chat") { if (!r.a) return null; const conv = chatConv(r); return conv === "eleves" ? null : { cid: r.a, conv, did: null, k: cleConv(r.a, conv) }; }
  const b = document.querySelector(".chatboite[data-chatd]"); if (!b) return null;
  const did = Number(b.dataset.chatd); return { cid: b.dataset.chatc, conv: b.dataset.chatconv, did, k: cleConv(b.dataset.chatc, b.dataset.chatconv) + "|d" + did };
}
const nonLus = (cid, conv) => CHAT.nonlus.filter(x => x.classe_id === cid && (conv == null || x.conv === conv)).reduce((s, x) => s + Number(x.n || 0), 0);
const nonLusPrives = cid => CHAT.nonlus.filter(x => x.classe_id === cid && x.conv !== "classe").reduce((s, x) => s + Number(x.n || 0), 0);
const nonLusTous = () => CHAT.nonlus.filter(x => actives().some(c => c.id === x.classe_id)).reduce((s, x) => s + Number(x.n || 0), 0);
const pastilleChat = n => n ? `<span class="chatn" aria-label="${n} non lu${n > 1 ? "s" : ""}">${n > 99 ? "99+" : n}</span>` : "";

/* ---------- données ---------- */
async function chargerNonLus(){
  if (!S.user) return;
  try { const { data, error } = await lireFonction("pp_chat_non_lus", ["classe_id", "conv"]); if (!error && Array.isArray(data)) CHAT.nonlus = data; } catch (_) {}
  majPastillesChat();
}
async function chargerConv(cid, conv){
  const k = cleConv(cid, conv); if (CHAT.enCours[k]) return; CHAT.enCours[k] = true;
  try {
    /* les messages les plus récents d'abord ; au-delà de 1000 (« Voir les messages plus anciens »), la lecture continue par paquets */
    const { data, error } = await lireTable("chat_messages", "*", q => (conv === "classe" ? q.eq("classe_id", cid).is("eleve", null) : q.eq("classe_id", cid).eq("eleve", conv)).order("cree_le", { ascending: false }), { max: CHAT.plus[k] || 150, desc: true });
    if (error) throw error;
    CHAT.msgs[k] = (data || []).reverse(); CHAT.charge[k] = true;
    await urlsChat(CHAT.msgs[k]);
  } catch (e) { CHAT.msgs[k] = CHAT.msgs[k] || []; CHAT.charge[k] = true; CHAT.erreur = (e && e.message) || String(e); }
  finally { CHAT.enCours[k] = false; }
}
async function urlsChat(L){
  const p = L.map(m => m.fichier_chemin).filter(c => c && !CHAT.url[c]); if (!p.length) return;
  try { const { data } = await sb.storage.from("chat").createSignedUrls(p, 6 * 3600); (data || []).forEach(x => { if (x.signedUrl) CHAT.url[x.path] = x.signedUrl; }); } catch (_) {}
}
async function marquerVu(cid, conv){
  const avant = nonLus(cid, conv);
  CHAT.nonlus.forEach(x => { if (x.classe_id === cid && x.conv === conv) x.n = 0; });
  majPastillesChat();
  if (!avant && CHAT.vuFait === cleConv(cid, conv)) return; CHAT.vuFait = cleConv(cid, conv);
  try { await sb.from("chat_vus").upsert({ user_id: S.user.id, classe_id: cid, conv, vu_le: new Date().toISOString() }); } catch (_) {}
}

/* boîte d'un devoir : la conversation n'est marquée « lue » que si TOUS ses messages non lus parlent de ce devoir
   (un message sur un autre devoir garde sa pastille dans l'onglet Discussion) */
function vuDevoir(ctx){
  const ici = chatIci(); if (!ctx || !ici || ici.k !== ctx.k || document.visibilityState !== "visible") return;
  const n = nonLus(ctx.cid, ctx.conv); if (!n) return;
  const L = (CHAT.msgs[cleConv(ctx.cid, ctx.conv)] || []).filter(m => m.auteur !== S.user.id).slice(-n);
  if (L.length === n && L.every(m => m.devoir_id === ctx.did)) marquerVu(ctx.cid, ctx.conv);
}

/* ---------- en direct (Supabase Realtime : chacun ne reçoit que ce que les règles RLS lui laissent lire) ---------- */
function brancherDirect(){
  if (CHAT.canal || !S.user || !sb.channel) return;
  try {
    CHAT.canal = sb.channel("pp-chat-" + S.user.id)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages" }, p => recuDirect(p.new))
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "chat_messages" }, p => retireDirect(p.old))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "chat_messages" }, p => recuDirect(p.new, true))
      .subscribe(st => { if (st === "SUBSCRIBED" && CHAT.coupe) { CHAT.coupe = false; rafraichirChat(); } if (st === "CHANNEL_ERROR" || st === "TIMED_OUT" || st === "CLOSED") CHAT.coupe = true; });
  } catch (_) { CHAT.canal = null; }
}
/* retour sur l'onglet ou réseau revenu : on recharge ce qui a pu manquer */
function rafraichirChat(){ CHAT.charge = {}; chargerNonLus(); const ctx = chatIci(); if (ctx) chargerConv(ctx.cid, ctx.conv).then(() => majListeChat()); }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && S.user && CHAT.canal) rafraichirChat(); });
async function recuDirect(m, maj){
  if (!m || !m.classe_id) return;
  const conv = m.eleve || "classe", k = cleConv(m.classe_id, conv);
  if (CHAT.msgs[k]) { const L = CHAT.msgs[k], i = L.findIndex(x => x.id === m.id); if (i >= 0) L[i] = m; else if (!maj) L.push(m); await urlsChat([m]); }
  if (maj) { majListeChat(); return; }
  const r = route(), ctx = chatIci(), ici = !!ctx && ctx.cid === m.classe_id && ctx.conv === conv && (ctx.did == null || ctx.did === m.devoir_id) && document.visibilityState === "visible";
  if (m.auteur !== S.user.id) {
    if (ici && ctx.did == null) marquerVu(m.classe_id, conv);
    else { const x = CHAT.nonlus.find(y => y.classe_id === m.classe_id && y.conv === conv); if (x) x.n = Number(x.n || 0) + 1; else CHAT.nonlus.push({ classe_id: m.classe_id, conv, n: 1, dernier: m.cree_le });
      if (ici) vuDevoir(ctx); }
  }
  if (r.v === "chat" && r.a === m.classe_id && chatConv(r) === "eleves") { render(); return; }
  if (ici) majListeChat(m.auteur === S.user.id ? true : "autre");
  majPastillesChat();
}
function retireDirect(o){
  if (!o || o.id == null) return;
  Object.values(CHAT.msgs).forEach(L => { const i = L.findIndex(x => x.id === o.id); if (i >= 0) L.splice(i, 1); });
  majListeChat();
}
/* pastilles : mises à jour sans redessiner la page (on ne coupe pas l'élève qui écrit) */
function majPastillesChat(){
  document.querySelectorAll("[data-chatbadge]").forEach(el => {
    const [cid, conv] = el.dataset.chatbadge.split("|"), n = cid === "*" ? nonLusTous() : conv === "prives" ? nonLusPrives(cid) : conv ? nonLus(cid, conv) : nonLus(cid);
    const b = el.querySelector(".chatn"); if (!n) { if (b) b.remove(); } else if (b) b.textContent = n > 99 ? "99+" : n; else el.insertAdjacentHTML("beforeend", pastilleChat(n));
  });
  if (typeof ResizeObserver !== "function") montrerOngletActif();   /* très ancien navigateur : pas de veille des tailles (voir montrerOngletActif) */
}
/* Défilement de la liste (10/12/2026, demande de Jalal) : un élève remonté lire les anciens messages n'est plus ramené en bas.
   - un message qui arrive ne fait descendre la liste que si on était déjà en bas (ou si c'est son propre message) ; sinon un
     bouton « ↓ Nouveaux messages » apparaît au-dessus de la zone pour écrire ;
   - un message qui arrive est AJOUTÉ à la fin, sans redessiner les autres : ce qu'on lit ne bouge pas, et un message oral en
     cours d'écoute n'est pas coupé ;
   - quand il faut tout redessiner (message effacé, retour sur l'onglet, page redessinée), on remet à la même place à l'écran
     le premier message qu'on voyait (« repère ») ;
   - une photo qui finit d'arriver au-dessus fait grandir la liste : on remet le repère en place (Safari sur iPhone ne le fait
     pas tout seul, Chrome sur Android si). */
const chatDistBas = box => box.scrollHeight - box.scrollTop - box.clientHeight;
function vueChat(box){
  const h = box.getBoundingClientRect().top, v = { bas: box.scrollHeight - box.scrollTop };
  for (const el of box.querySelectorAll(".chatmsg[data-id]")) { const r = el.getBoundingClientRect(); if (r.bottom > h + 1) { v.id = el.dataset.id; v.d = r.top - h; break; } }
  return v;
}
function remettreVue(box, v){
  if (!v) return;
  const el = v.id && box.querySelector(`.chatmsg[data-id="${v.id}"]`);
  if (el) box.scrollTop += el.getBoundingClientRect().top - box.getBoundingClientRect().top - v.d; else box.scrollTop = box.scrollHeight - v.bas;
}
function majListeChat(enBas){
  const box = document.getElementById("chatListe"); if (!box) return;
  const ctx = chatIci(); if (!ctx) return;
  const k = ctx.k, html = listeChat(ctx.cid, ctx.conv, ctx.did), meme = box.dataset.k === k, ancien = meme ? box._html || "" : "";
  const bas = enBas === true || chatDistBas(box) < 120;
  if (meme && ancien === html) { if (bas) box.scrollTop = box.scrollHeight; return; }
  const v = bas ? null : (CHAT.vue && CHAT.vue.k === k ? CHAT.vue : vueChat(box));
  const ajout = ancien && html.length > ancien.length && html.startsWith(ancien) && /^\s*<div class="chat(msg|jour)/.test(html.slice(ancien.length));
  if (ajout) box.insertAdjacentHTML("beforeend", html.slice(ancien.length)); else box.innerHTML = html;
  box._html = html; box.dataset.k = k;
  if (bas) { box.scrollTop = box.scrollHeight; cacherNouveaux(); }
  else { remettreVue(box, v); if (ajout && enBas === "autre") montrerNouveaux(box); }
  collerEnBas(box); preparerOraux(box);
}
function montrerNouveaux(box){
  const b = box.closest(".chatboite"); if (!b) return;
  let x = b.querySelector(".chatnouv"); if (!x) { b.insertAdjacentHTML("beforeend", `<button class="btn chatnouv" data-act="chatbas" aria-label="Descendre aux nouveaux messages">↓ Nouveaux messages</button>`); x = b.querySelector(".chatnouv"); }
  const s = b.querySelector(".chatsaisie, .chatferme"); x.style.bottom = ((s ? s.offsetHeight : 0) + 10) + "px";
}
function cacherNouveaux(){ document.querySelectorAll(".chatnouv").forEach(x => x.remove()); }
/* on retient où en est la lecture (à chaque geste, une fois par image affichée) */
function collerEnBas(box){
  if (!box.dataset.suivi) {
    box.dataset.suivi = "1";
    box.addEventListener("scroll", () => {
      const haut = chatDistBas(box) > 120; box.dataset.haut = haut ? "1" : ""; if (!haut) cacherNouveaux();
      if (!box._raf) box._raf = requestAnimationFrame(() => { box._raf = 0; CHAT.vue = Object.assign(vueChat(box), { k: box.dataset.k, haut: box.dataset.haut === "1" }); });
    }, { passive: true });
  }
  box.querySelectorAll("img").forEach(im => { if (!im.complete && !im._suivi) { im._suivi = 1; im.addEventListener("load", () => { if (!box.dataset.haut) box.scrollTop = box.scrollHeight; else if (CHAT.vue && CHAT.vue.k === box.dataset.k) remettreVue(box, CHAT.vue); }, { once: true }); } });
}

/* ---------- affichage ---------- */
const chatTaille = o => o >= 1048576 ? (o / 1048576).toFixed(1).replace(".", ",") + " Mo" : Math.max(1, Math.round(o / 1024)) + " ko";
const dureeTxt = s => Math.floor(s / 60) + ":" + String(Math.round(s % 60)).padStart(2, "0");
function contenuFichier(m){
  if (m.fichier_efface) return `<p class="chatefface">${icon("clip")} Fichier retiré automatiquement après 60 jours</p>`;
  if (!m.fichier_chemin) return "";
  const u = CHAT.url[m.fichier_chemin];
  if (m.oral_secondes != null) {
    const leg = `<small class="muted">${icon("mic")} Message oral · ${dureeTxt(m.oral_secondes)}</small>`, ch = m.fichier_chemin, w = CHAT.wav[ch];
    if (!u) return `<p class="muted">${icon("mic")} Message oral…</p>`;
    if (w === "x") return `<p class="muted chatoralko">${icon("mic")} Ce message oral ne s'écoute pas sur cet appareil. <a href="${esc(u)}" target="_blank" rel="noopener">Ouvrir le fichier</a></p>${leg}`;
    if (!w && !oralLisible(m.fichier_type)) return `<p class="muted chatoralprep" data-chemin="${esc(ch)}">${icon("mic")} Préparation du message oral…</p>${leg}`;
    return `<audio class="chataudio" controls preload="metadata" data-chemin="${esc(ch)}" src="${esc(w || u)}"></audio>${leg}`;
  }
  if (/^image\//.test(m.fichier_type || "")) return u ? `<a class="chatimg" href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="${esc(m.fichier_nom || "Photo")}" loading="lazy"></a>` : `<p class="muted">${icon("camera")} Photo…</p>`;
  return `<a class="chatfichier" ${u ? `href="${esc(u)}" target="_blank" rel="noopener" download="${esc(m.fichier_nom || "fichier")}"` : ""}>${icon("file")}<span><b>${esc(m.fichier_nom || "Fichier")}</b><small class="muted">${m.fichier_taille != null ? chatTaille(m.fichier_taille) : ""}</small></span></a>`;
}
/* étiquette « à propos du devoir … » d'un message écrit sous la note d'un devoir (onglet Discussion seulement) */
function tagDevoir(m){
  if (m.devoir_id == null) return "";
  const d = (S.devoirs || []).find(x => x.id === m.devoir_id), titre = d ? d.titre : "un devoir";
  const em = S.prof ? (S.profils || {})[m.eleve] : "";
  return d ? `<a href="#/devoir/${d.id}" class="chatdevtag" data-act="chatdevoir" data-d="${d.id}" data-e="${esc(em || "")}">${icon("devoir")} ${esc(titre)}</a>` : `<span class="chatdevtag">${icon("devoir")} ${esc(titre)}</span>`;
}
function bulle(m, prec, dansDevoir){
  const moiAuteur = m.auteur === S.user.id, d = D(m.cree_le), jour = !prec || !sameDay(D(prec.cree_le), d);
  const suite = prec && !jour && prec.auteur === m.auteur && d - D(prec.cree_le) < 5 * 60e3;
  const nom = m.de_prof ? (S.prof && moiAuteur ? "Toi" : nomProfCourt() + " · professeur") : moiAuteur ? "Toi" : (m.auteur_nom || "Élève");
  const supp = S.prof ? (CHAT.aSuppr === m.id
      ? `<span class="chatsupp"><button class="btn danger sm" data-act="chatsupprok" data-id="${m.id}">Effacer pour tous</button><button class="btn ghost sm" data-act="chatsuppr" data-id="">Annuler</button></span>`
      : `<button class="ib sm chattrash" data-act="chatsuppr" data-id="${m.id}" title="Effacer ce message" aria-label="Effacer ce message">${icon("trash")}</button>`) : "";
  return (jour ? `<div class="chatjour"><span>${sameDay(d, now()) ? "Aujourd'hui" : fmtD(d).replace(/^./, x => x.toUpperCase())}</span></div>` : "")
    + `<div class="chatmsg${moiAuteur ? " moi" : ""}${m.de_prof ? " prof" : ""}${suite ? " suite" : ""}" data-id="${m.id}">
      ${suite ? "" : `<small class="chatqui">${esc(nom)}</small>`}
      <div class="chatbulle">${dansDevoir ? "" : tagDevoir(m)}${m.texte ? `<p>${linkify(m.texte)}</p>` : ""}${contenuFichier(m)}<small class="chatheure">${fmtT(d)}</small></div>${supp}</div>`;
}
function listeChat(cid, conv, did){
  const k = cleConv(cid, conv), tous = CHAT.msgs[k] || [], L = did == null ? tous : tous.filter(m => m.devoir_id === did);
  if (!CHAT.charge[k]) return `<div class="chatvide">Chargement des messages…</div>`;
  if (!L.length && did != null) return (tous.length >= (CHAT.plus[k] || 150) ? `<div class="chatjour"><button class="btn ghost sm" data-act="chatplus">Voir les messages plus anciens</button></div>` : "")
    + `<div class="chatvide">${icon("chat")}<b>Aucun message sur ce devoir.</b><span>${S.prof ? "Écris ici à cet élève : seuls toi et lui verrez ces messages." : "Une question sur ce devoir ? Écris-la ici : seul ton professeur la lira."}</span></div>`;
  if (!L.length) return `<div class="chatvide">${icon("chat")}<b>Aucun message pour l'instant.</b><span>${conv === "classe" ? "Ce que tu écris ici, toute la classe et ton professeur le lisent." : S.prof ? "Seuls toi et cet élève voyez cette conversation." : "Seuls toi et ton professeur voyez cette conversation."}</span></div>`;
  return (tous.length >= (CHAT.plus[k] || 150) ? `<div class="chatjour"><button class="btn ghost sm" data-act="chatplus">Voir les messages plus anciens</button></div>` : "")
    + L.map((m, i) => bulle(m, L[i - 1], did != null)).join("");
}
function saisieChat(cid, conv, c){
  if (!S.prof && c && c.archive) return `<div class="chatferme">${icon("archive")} Ce cours est archivé : tu peux relire les messages.</div>`;
  if (!S.prof && chatNuit()) return `<div class="chatferme">${icon("lock")} La discussion est fermée de 21 h à 7 h. Tu peux relire les messages ; tu pourras écrire à partir de 7 h.</div>`;
  const rec = CHAT.rec;
  if (rec) return `<div class="chatsaisie chatrec" role="group" aria-label="Enregistrement d'un message oral"><span class="chatpoint" aria-hidden="true"></span><b id="chatRecT">${dureeTxt(rec.s || 0)}</b><span class="muted">/ ${dureeTxt(chatOralMax())}</span>
      <span style="flex:1"></span><button class="btn ghost" data-act="chatoralstop" data-annuler="1">Annuler</button><button class="btn" data-act="chatoralstop">${icon("send")} Envoyer</button></div>`;
  return `<div class="chatsaisie">
    <input type="file" id="chatFile" hidden><input type="file" id="chatPhoto" accept="image/*" capture="environment" hidden>
    <button class="ib" data-act="chatfich" title="Joindre un fichier" aria-label="Joindre un fichier">${icon("clip")}</button>
    <button class="ib" data-act="chatphoto" title="Prendre ou joindre une photo" aria-label="Prendre ou joindre une photo">${icon("camera")}</button>
    <textarea id="chatTxt" rows="1" maxlength="4000" placeholder="${innerWidth < 350 ? "Écris…" : "Écris ici…"}" aria-label="Ton message"></textarea>
    <button class="ib chatmic" data-act="chatoral" title="Message oral (${chatOralMax() / 60} min au maximum)" aria-label="Enregistrer un message oral">${icon("mic")}</button>
    <button class="btn chatenv" data-act="chatenv" aria-label="Envoyer" ${CHAT.envoi ? "disabled" : ""}>${icon("send")}<span class="tl"> Envoyer</span></button></div>
    ${CHAT.envoiTxt ? `<p class="muted chatprog">${esc(CHAT.envoiTxt)}</p>` : ""}`;
}
function ongletsChat(c, conv){
  const cid = c.id, prive = conv !== "classe";
  const b2 = S.prof ? `<a role="tab" aria-selected="${prive}" href="#/chat/${esc(cid)}/eleves" data-chatbadge="${esc(cid)}|prives">${icon("lock")} <span class="tl">Messages privés</span><span class="tc">Privé</span>${pastilleChat(nonLusPrives(cid))}</a>`
    : `<a role="tab" aria-selected="${prive}" href="#/chat/${esc(cid)}/prive" data-chatbadge="${esc(cid)}|${esc(S.user.id)}">${icon("lock")} <span class="tl">Privé avec ${esc(nomProfCourt())}</span><span class="tc">Privé</span>${pastilleChat(nonLus(cid, S.user.id))}</a>`;
  return `<div class="chatonglets" role="tablist"><a role="tab" aria-selected="${!prive}" href="#/chat/${esc(cid)}" data-chatbadge="${esc(cid)}|classe">${icon("people")} <span class="tl">Toute la classe</span><span class="tc">Classe</span>${pastilleChat(nonLus(cid, "classe"))}</a>${b2}</div>`;
}
/* prof : liste des élèves inscrits qui ont un compte (le prof n'y est jamais) */
function listeElevesChat(c){
  const ins = inscritsDe(c.id), dern = {};
  CHAT.nonlus.forEach(x => { if (x.classe_id === c.id && x.conv !== "classe") dern[x.conv] = x; });
  const L = ins.map(e => ({ e, uid: uidEleve(e.email) })).filter(x => x.uid && (S.comptes || []).some(p => p.id === x.uid && p.role !== "prof"));
  L.sort((a, b) => String((dern[b.uid] || {}).dernier || "").localeCompare(String((dern[a.uid] || {}).dernier || "")) || String(a.e.nom).localeCompare(String(b.e.nom), "fr"));
  const sans = ins.length - L.length;
  const sel = CHAT.sel && CHAT.sel.cid === c.id ? CHAT.sel : null, nSel = sel ? sel.uids.size : 0;
  const barre = !L.length ? "" : !sel
    ? `<div class="chatselbar"><button class="btn ghost sm" data-act="chatselmode" data-c="${esc(c.id)}">${icon("trash")} Effacer des conversations</button></div>`
    : `<div class="chatselbar on"><b>${nSel ? nSel + " conversation" + (nSel > 1 ? "s" : "") + " choisie" + (nSel > 1 ? "s" : "") : "Touche les élèves dont tu veux effacer la conversation"}</b>
        <button class="btn ghost sm" data-act="chatseltout">${nSel === L.length ? "Tout enlever" : "Tout choisir"}</button>
        ${CHAT.effConv === "liste" && nSel
          ? `<span class="chatsupp"><span>Effacer pour toi et pour ${nSel > 1 ? "ces élèves" : "cet élève"} ? On ne peut pas revenir en arrière.</span><button class="btn danger sm" data-act="chateffok">Oui, effacer</button><button class="btn ghost sm" data-act="chateffnon">Non</button></span>`
          : `<button class="btn danger sm" data-act="chateff" ${nSel ? "" : "disabled"}>${icon("trash")} Effacer${nSel ? " (" + nSel + ")" : ""}</button>`}
        <button class="btn ghost sm" data-act="chatselmode">Terminé</button></div>`;
  return `${barre}<div class="chateleves">${L.map(({ e, uid }) => { const d = dern[uid];
      if (sel) { const on = sel.uids.has(uid); return `<button type="button" class="chateleve chatcoche${on ? " on" : ""}" data-act="chatsel" data-uid="${esc(uid)}" aria-pressed="${on}"><span class="chatcase" aria-hidden="true">${on ? "✓" : ""}</span>${avatarP(e.nom, "sm")}<span><b>${esc(e.nom)}</b><small class="muted">${d && d.dernier ? "Dernier message : " + fmtQuand(D(d.dernier)) : "Aucun message"}</small></span></button>`; }
      return `<a class="chateleve" href="#/chat/${esc(c.id)}/${esc(uid)}" data-chatbadge="${esc(c.id)}|${esc(uid)}">${avatarP(e.nom, "sm")}<span><b>${esc(e.nom)}</b><small class="muted">${d && d.dernier ? "Dernier message : " + fmtQuand(D(d.dernier)) : "Aucun message"}</small></span>${pastilleChat(d ? Number(d.n || 0) : 0)}</a>`; }).join("")
    || `<div class="chatvide"><b>Aucun élève avec un compte dans ce cours.</b></div>`}
    ${sans > 0 ? `<p class="muted" style="font-size:.85rem;margin:8px 4px">${sans} élève${sans > 1 ? "s ne se sont" : " ne s'est"} jamais connecté${sans > 1 ? "s" : ""} : la conversation privée sera possible après sa première connexion.</p>` : ""}</div>`;
}
/* page */
VUES_PRO.chat = function(r){
  if (!r.a) return vChatAccueil();
  const c = cls(r.a);
  if (!c) return `<div class="page"><div class="emptystate"><b>Cours introuvable.</b><a class="btn ghost" href="#/">Accueil</a></div></div>`;
  const conv = chatConv(r);
  let corps;
  if (conv === "eleves") corps = listeElevesChat(c);
  else {
    const k = cleConv(c.id, conv);
    if (!CHAT.charge[k]) chargerConv(c.id, conv).then(() => { if (route().v === "chat") { majListeChat(true); marquerVu(c.id, conv); } });
    else setTimeout(() => marquerVu(c.id, conv), 0);
    let titre = "";
    if (conv !== "classe" && S.prof) { const em = (S.profils || {})[conv], e = inscritsDe(c.id).find(x => x.email === em);
      titre = `<div class="chatavec"><a class="linkbtn" href="#/chat/${esc(c.id)}/eleves">${icon("left")} Élèves</a><b>${esc(e ? e.nom : nomDepuisEmail(em))}</b><small class="muted chatexpl">Conversation privée : seuls toi et cet élève la voyez.</small>${(CHAT.effConv === conv
        ? `<span class="chatsupp chateffun"><span>Tout effacer<span class="tl">, pour toi et pour l'élève</span> ?</span><button class="btn danger sm" data-act="chateffok" data-uid="${esc(conv)}">Oui, effacer</button><button class="btn ghost sm" data-act="chateffnon">Non</button></span>`
        : `<button class="btn ghost sm chateffun" data-act="chateff" data-uid="${esc(conv)}">${icon("trash")} Effacer<span class="tl"> la conversation</span></button>`)}</div>`; }
    else if (conv !== "classe") titre = `<div class="chatavec chatavis"><small class="muted">${icon("lock")} Conversation privée : seuls toi et ${esc(nomProfCourt())} la voyez.</small></div>`;
    else if (S.prof) { const nb = (CHAT.msgs[k] || []).length;
      /* bouton « Effacer tout » (15/12/2026, demande de Jalal) ; sur téléphone couché la ligne reste cachée (place des messages) */
      titre = `<div class="chatavec chatavis"><small class="muted chatexpl">${icon("people")} Tous les élèves inscrits lisent ce chat.</small>${(CHAT.effConv === "classe"
        ? `<span class="chatsupp chateffun"><span>Tout effacer<span class="tl">, pour toi et pour toute la classe</span> ?</span><button class="btn danger sm" data-act="chateffok" data-uid="classe">Oui, tout effacer</button><button class="btn ghost sm" data-act="chateffnon">Non</button></span>`
        : nb ? `<button class="btn ghost sm chateffun" data-act="chateff" data-uid="classe">${icon("trash")} Effacer tout</button>` : "")}</div>`; }
    else titre = `<div class="chatavec chatavis"><small class="muted">${icon("people")} Toute la classe et ${esc(nomProfCourt())} lisent ce chat. Reste poli et bienveillant.</small></div>`;
    corps = `<div class="chatboite">${titre}<div class="chatliste" id="chatListe" tabindex="0" role="log" aria-label="${conv === "classe" ? "Messages de toute la classe" : "Messages privés"}" aria-live="polite">${listeChat(c.id, conv)}</div>${saisieChat(c.id, conv, c)}</div>`;
  }
  return `<div class="page chatpage">${classTabs(c, "chat")}${ongletsChat(c, conv)}${corps}</div>`;
};
/* #/chat : tous les cours, avec les messages non lus */
function vChatAccueil(){
  return `<div class="page"><div class="homehead"><h1 style="font-size:1.6rem">${icon("chat")} Discussions</h1></div>
    <div class="chateleves">${actives().map(c => { const n = nonLus(c.id);
      return `<a class="chateleve" href="#/chat/${esc(c.id)}" data-chatbadge="${esc(c.id)}|" style="--c:var(${C(c.couleur).c})"><span class="chatcarre"></span><span><b>${esc(c.nom)}</b></span>${pastilleChat(n)}</a>`; }).join("") || `<div class="chatvide"><b>Aucun cours.</b></div>`}</div></div>`;
}

/* ---------- envoi ---------- */
async function envoyerChat({ texte = "", fichier = null, oral = null, ctx = chatIci() } = {}){
  if (!ctx || CHAT.envoi) return; const cid = ctx.cid, conv = ctx.conv;
  if (!S.prof && chatNuit()) { toast("La discussion est fermée de 21 h à 7 h."); render(); return; }
  texte = String(texte || "").trim(); if (!texte && !fichier) return;
  const max = S.prof ? CHAT_MAX_PROF : CHAT_MAX_ELEVE;
  if (fichier && fichier.size > max) { toast("« " + fichier.name + " » dépasse " + (max / 1048576) + " Mo. Mets-le dans ton OneDrive et envoie le lien."); return; }
  CHAT.envoi = true; CHAT.envoiTxt = fichier ? "Envoi de « " + fichier.name + " »…" : ""; majSaisie();
  let chemin = null;
  try {
    if (fichier) {
      const sur = String(fichier.name || "fichier").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w.-]+/g, "_").slice(-80) || "fichier";
      chemin = `${cid}/${conv}/${S.user.id}/${Date.now()}-${sur}`;
      const { error } = await sb.storage.from("chat").upload(chemin, fichier, { contentType: fichier.type || "application/octet-stream", upsert: false });
      if (error) throw error;
    }
    const ligne = { classe_id: cid, eleve: conv === "classe" ? null : conv, auteur: S.user.id, texte,
      fichier_chemin: chemin, fichier_nom: fichier ? String(fichier.name).slice(0, 200) : null, fichier_type: fichier ? (fichier.type || "").slice(0, 120) || null : null,
      fichier_taille: fichier ? fichier.size : null, oral_secondes: oral };
    if (ctx.did != null) ligne.devoir_id = ctx.did;   /* message écrit sous la note d'un devoir (script 60) */
    const { data, error } = await sb.from("chat_messages").insert(ligne).select().single();
    if (error) throw error;
    const k = cleConv(cid, conv); CHAT.msgs[k] = CHAT.msgs[k] || [];
    if (!CHAT.msgs[k].some(x => x.id === data.id)) CHAT.msgs[k].push(data);
    if (chemin && fichier) { try { CHAT.url[chemin] = URL.createObjectURL(fichier); } catch (_) {} }
    const t = document.getElementById("chatTxt"); if (t && texte) { t.value = ""; t.style.height = ""; }
    try { sessionStorage.removeItem("pp_chat_brouillon_" + ctx.k); } catch (_) {}
  } catch (e) {
    if (chemin) { try { await sb.storage.from("chat").remove([chemin]); } catch (_) {} }
    const m = String((e && e.message) || e || "");
    toast(/fermée/i.test(m) ? "La discussion est fermée de 21 h à 7 h." : /devoir_id/i.test(m) ? "Envoi impossible pour l'instant : la discussion des devoirs n'est pas encore installée." : /row-level|policy|inscrit/i.test(m) ? "Envoi refusé : tu n'es pas inscrit à ce cours." : /Failed to fetch|NetworkError|network/i.test(m) ? "Le réseau a coupé : ton message n'est pas parti. Réessaie." : "Envoi impossible : " + m);
  } finally { CHAT.envoi = false; CHAT.envoiTxt = ""; majSaisie(); majListeChat(true); }
}
function majSaisie(){
  const ctx = chatIci(); if (!ctx) return;
  const box = document.querySelector(".chatboite"); if (!box) return;
  const t = document.getElementById("chatTxt"), val = t ? t.value : "", foc = document.activeElement === t;
  box.querySelectorAll(".chatsaisie, .chatferme, .chatprog").forEach(x => x.remove());
  box.insertAdjacentHTML("beforeend", saisieChat(ctx.cid, ctx.conv, cls(ctx.cid)));
  const t2 = document.getElementById("chatTxt"); if (t2) { t2.value = val; if (foc) t2.focus(); }
  brancherSaisie();
}
/* grande photo de téléphone : réduite avant l'envoi (moins d'attente et moins de place) */
async function reduirePhoto(f){
  if (!/^image\/(jpeg|png|webp|heic|heif)/i.test(f.type) || f.size < 2.5 * 1048576) return f;
  try {
    const bmp = await createImageBitmap(f), k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const cv = document.createElement("canvas"); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
    cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
    const b = await new Promise(res => cv.toBlob(res, "image/jpeg", 0.85));
    return b && b.size < f.size ? new File([b], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : f;
  } catch (_) { return f; }
}
function brancherSaisie(){
  const t = document.getElementById("chatTxt");
  if (t && !t.dataset.branche) {
    t.dataset.branche = "1";
    const ctx = chatIci(); if (!ctx) return; const k = ctx.k;
    try { const b = sessionStorage.getItem("pp_chat_brouillon_" + k); if (b && !t.value) t.value = b; } catch (_) {}
    const ajuste = () => { t.style.height = ""; t.style.height = Math.min(t.scrollHeight, 160) + "px"; }; ajuste();
    t.addEventListener("input", () => { ajuste(); try { sessionStorage.setItem("pp_chat_brouillon_" + k, t.value); } catch (_) {} });
    /* ordinateur : Entrée envoie, Maj+Entrée va à la ligne ; téléphone : Entrée va à la ligne (bouton Envoyer) */
    t.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.isComposing && !matchMedia("(pointer: coarse)").matches) { e.preventDefault(); envoyerChat({ texte: t.value }); } });
  }
  for (const id of ["chatFile", "chatPhoto"]) { const f = document.getElementById(id); if (f && !f.onchange) f.onchange = async () => { const x = f.files[0]; f.value = ""; if (!x) return; const ctx = chatIci();
    envoyerChat({ ctx,  texte: ((document.getElementById("chatTxt") || {}).value || ""), fichier: /^image\//.test(x.type) ? await reduirePhoto(x) : x }); }; }
}
APRES_RENDU.push(() => {
  if (!S.user) return;
  if (!CHAT.demarre) { CHAT.demarre = true; brancherDirect(); chargerNonLus(); }
  const r = route(), ctx = chatIci();
  if (!(r.v === "chat" && r.a)) CHAT.place = "";
  /* oral en cours d'enregistrement et autre conversation à l'écran (prof passé à l'élève suivant) : l'enregistrement est annulé */
  if (CHAT.rec && CHAT.rec.ctx && (!ctx || CHAT.rec.ctx.k !== ctx.k)) finOral(true);
  if (r.v === "chat" && r.a) ajusterHauteurChat();   /* aussi sur la liste des élèves (pas de boîte) : la place retenue est oubliée */
  if (ctx) { brancherSaisie(); const box = document.getElementById("chatListe"); if (box && !box.dataset.bas) {
    box.dataset.bas = "1"; const k = ctx.k; box.dataset.k = k; box._html = box.innerHTML === "" ? "" : listeChat(ctx.cid, ctx.conv, ctx.did);
    /* page redessinée pendant qu'on lisait plus haut : on reste au même endroit ; sinon on arrive en bas, sur le dernier message */
    if (CHAT.vue && CHAT.vue.k === k && CHAT.vue.haut) { box.dataset.haut = "1"; remettreVue(box, CHAT.vue); } else box.scrollTop = box.scrollHeight;
    collerEnBas(box); preparerOraux(box); } }
  majPastillesChat();
});

/* la boîte de discussion occupe l'écran restant (au-dessus de la barre du bas sur téléphone) : la zone de saisie reste visible.
   Audit du 09/12/2026 (point 14) :
   - la hauteur se calcule avec la place de la boîte DANS LA PAGE (son haut à l'écran + le défilement). Avant, le défilement était
     compté à l'envers : page glissée de 75 px, puis barre d'adresse du téléphone qui se replie (« resize »), et la boîte grandissait
     de 150 px : la zone pour écrire passait sous la barre du bas, et de plus en plus à chaque fois ;
   - écran très bas (téléphone tourné : pas la place pour 240 px entre la barre du haut et celle du bas) : la boîte prend toute
     cette place et la page est amenée dessus, une seule fois par conversation ouverte. Les messages et la zone pour écrire se
     voient tout de suite, sans faire glisser la page. Le clavier ne change rien ici (innerHeight ne bouge pas quand il s'ouvre).
   Point 4 du même audit (10/12/2026, deux lignes d'onglets sur téléphone) : la règle vaut maintenant pour TOUT écran où la boîte
   n'a pas 240 px sous les onglets (petit téléphone tenu droit, grand téléphone couché). Avant, entre « très bas » et « assez
   haut », la boîte gardait 240 px et sa zone pour écrire passait sous la barre du bas (jusqu'à 157 px sur un écran de 844 × 390).
   La page descend juste ce qu'il faut, jusqu'au premier repère qui laisse 240 px à la boîte : la ligne « Discussion » des onglets
   (la première ligne passe sous la barre du haut), puis les boutons Classe / Privé, puis la boîte elle-même (écran très bas).
   Le repère est choisi une fois par conversation ouverte ET par largeur d'écran, puis gardé :
   - la barre d'adresse du téléphone se replie ou revient (la hauteur change, pas la largeur) : la boîte s'allonge ou raccourcit,
     la page ne bouge pas toute seule, la zone pour écrire reste juste au-dessus de la barre du bas ;
   - le téléphone est tourné (la largeur change) : nouveau choix, et la page est amenée au nouveau repère ;
   - écran agrandi avec deux doigts : on ne déplace rien.
   Après un changement de taille, le calcul est refait un quart de seconde plus tard : certains téléphones annoncent la rotation
   avant d'avoir fini de remettre la page en place.
   Les places se lisent dans la mise en page (offsetTop), pas à l'écran (getBoundingClientRect) : une page qui vient de s'ouvrir
   glisse de 6 px pendant 0,3 s (animation « pageIn »), et un calcul fait pendant ce glissement voyait la boîte plus bas
   qu'elle n'est : elle restait trop courte de 2 à 4 px. */
const placeDansLaPage = e => { let y = 0; for (let x = e; x; x = x.offsetParent) y += x.offsetTop + (x === e ? 0 : x.clientTop); return y; };
function ajusterHauteurChat(){
  const b = document.querySelector(".chatboite"); if (!b) { CHAT.place = ""; return; }   /* liste des élèves : pas de boîte, tout sera replacé au retour */
  const nav = [...document.querySelectorAll("nav")].find(n => { const st = getComputedStyle(n); return st.position === "fixed" && n.getBoundingClientRect().top > innerHeight / 2 && n.offsetHeight > 0; });
  const bas = nav ? innerHeight - nav.getBoundingClientRect().top : 0, haut = placeDansLaPage(b);
  /* bas de la barre du haut une fois collée en haut de l'écran (elle a une petite marge tant que la page n'a pas défilé) */
  const barre = document.querySelector(".topbar"), stb = barre ? getComputedStyle(barre) : null, sousBarre = stb && /sticky|fixed/.test(stb.position) ? Math.round((parseFloat(stb.top) || 0) + barre.offsetHeight) : 0;
  const libre = innerHeight - sousBarre - bas - 12;
  /* place pour la boîte sous les onglets, page tout en haut (hauteur de l'écran : le clavier ne compte pas) */
  const reste = innerHeight - haut - bas - 10;
  if (reste < 240) {
    const zoom = !!window.visualViewport && Math.abs(visualViewport.scale - 1) > .01;
    const nouveau = !(CHAT.place === location.hash && (CHAT.placeL === innerWidth || zoom));
    if (nouveau) {
      const y = placeDansLaPage, reperes = [];
      const tabs = document.querySelector(".chatpage .tabsbar .tabs"), t0 = tabs && tabs.querySelector("a"), tc = tabs && tabs.querySelector("a[data-chatbadge]");
      if (t0 && tc && y(tc) > y(t0) + 4) reperes.push(Math.round(y(tc) - sousBarre));               /* la ligne « Discussion » juste sous la barre du haut */
      const so = document.querySelector(".chatpage .chatonglets"); if (so) reperes.push(Math.round(y(so) - sousBarre - 6));   /* les boutons Classe / Privé */
      const fin = Math.max(0, Math.round(haut - sousBarre - 6));                                    /* la boîte elle-même */
      const d = reperes.find(s => s > 0 && s < fin && reste + s >= 240);
      CHAT.place = location.hash; CHAT.placeL = innerWidth; CHAT.placeFin = d == null; CHAT.placeY = d == null ? fin : d;
    }
    /* hauteur pour la place choisie : le bas de la boîte arrive juste au-dessus de la barre du bas */
    b.style.minHeight = "140px";
    b.style.height = Math.max(140, Math.round(CHAT.placeFin ? libre : reste + CHAT.placeY)) + "px";
    /* la page n'est amenée à sa place qu'APRÈS : la nouvelle hauteur de la boîte fait la longueur de la page, donc jusqu'où elle peut descendre */
    if (nouveau) scrollTo(0, CHAT.placeY);
    return;
  }
  if (CHAT.place && CHAT.place === location.hash) { CHAT.place = ""; scrollTo(0, 0); }   /* téléphone redressé : la page revient en haut */
  b.style.minHeight = "";
  b.style.height = Math.max(240, Math.round((window.visualViewport ? visualViewport.height : innerHeight) - haut - bas - 10)) + "px";
}
let _chatTaille = 0;
const tailleChangee = () => { if (route().v !== "chat") return; ajusterHauteurChat(); clearTimeout(_chatTaille); _chatTaille = setTimeout(() => { if (route().v === "chat") ajusterHauteurChat(); }, 250); };
window.addEventListener("resize", tailleChangee);
if (window.visualViewport) visualViewport.addEventListener("resize", tailleChangee);

/* ---------- message oral ---------- */
/* Lecture sur iPhone (10/12/2026, signalé par Jalal) : Chrome et Firefox enregistrent en WebM/Ogg, que Safari sur iPhone (et
   tout navigateur d'iPhone, qui est un Safari) n'arrive pas à lire. Désormais :
   - l'iPhone et Safari enregistrent en MP4 (AAC), lu partout ;
   - les autres navigateurs transforment leur enregistrement en WAV (son simple, lu par tous les appareils) avant l'envoi :
     22 050 mesures par seconde, une voie, soit 2,6 Mo par minute (2 min d'élève = 5,3 Mo, sous les 10 Mo permis) ;
   - un ancien message WebM/Ogg ouvert sur un iPhone est transformé en WAV dans le téléphone au moment de l'afficher ; si même
     cela échoue, un lien « Ouvrir le fichier » remplace le lecteur. */
const CHAT_WAV_HZ = 22050;
const appleWebKit = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) || /^((?!chrome|chromium|crios|fxios|android|edg).)*safari/i.test(navigator.userAgent);
function oralLisible(type){
  type = String(type || "").split(";")[0].toLowerCase(); if (!/webm|ogg/.test(type)) return true;
  if (appleWebKit()) return false;
  try { return document.createElement("audio").canPlayType(type) !== ""; } catch (_) { return true; }
}
async function versWav(blob){
  const AC = window.AudioContext || window.webkitAudioContext, OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!AC || !OAC) throw new Error("audio");
  const ab = await new Response(blob).arrayBuffer(), ac = new AC(); let buf;
  try { buf = await new Promise((ok, ko) => { const p = ac.decodeAudioData(ab, ok, ko); if (p && p.then) p.then(ok, ko); }); }
  finally { try { ac.close(); } catch (_) {} }
  const n = Math.max(1, Math.ceil(buf.duration * CHAT_WAV_HZ)), off = new OAC(1, n, CHAT_WAV_HZ), src = off.createBufferSource();
  src.buffer = buf; src.connect(off.destination); src.start(0);
  const res = await new Promise((ok, ko) => { off.oncomplete = e => ok(e.renderedBuffer); const p = off.startRendering(); if (p && p.then) p.then(ok, ko); });
  const d = res.getChannelData(0), v = new DataView(new ArrayBuffer(44 + d.length * 2)), txt = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  txt(0, "RIFF"); v.setUint32(4, 36 + d.length * 2, true); txt(8, "WAVE"); txt(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, CHAT_WAV_HZ, true); v.setUint32(28, CHAT_WAV_HZ * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); txt(36, "data"); v.setUint32(40, d.length * 2, true);
  for (let i = 0; i < d.length; i++) { const x = Math.max(-1, Math.min(1, d[i])); v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true); }
  return new Blob([v], { type: "audio/wav" });
}
/* ancien message oral illisible ici : on le transforme une fois (gardé pour la visite) puis on met le lecteur à sa place */
const _oralEnCours = {};
async function convertirOral(ch){
  if (!ch || CHAT.wav[ch] || _oralEnCours[ch] || !CHAT.url[ch]) return; _oralEnCours[ch] = true;
  try { const rep = await fetch(CHAT.url[ch]); if (!rep.ok) throw new Error(rep.status); CHAT.wav[ch] = URL.createObjectURL(await versWav(await rep.blob())); }
  catch (_) { CHAT.wav[ch] = "x"; }
  finally { _oralEnCours[ch] = false; }
  const box = document.getElementById("chatListe"); if (box) majListeChat();
}
function preparerOraux(box){ box.querySelectorAll(".chatoralprep[data-chemin]").forEach(p => convertirOral(p.dataset.chemin)); }
/* le lecteur annonce une erreur (format refusé) : même transformation */
document.addEventListener("error", e => { const a = e.target; if (a && a.matches && a.matches("audio.chataudio[data-chemin]") && !CHAT.wav[a.dataset.chemin] && !/^blob:/.test(a.src)) convertirOral(a.dataset.chemin); }, true);
async function debutOral(){
  if (!navigator.mediaDevices || !window.MediaRecorder) { toast("Ce navigateur ne permet pas d'enregistrer un message oral."); return; }
  let flux; try { flux = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch (_) { toast("Micro refusé : autorise le micro pour ce site dans les réglages du navigateur."); return; }
  const type = (appleWebKit() ? ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"] : ["audio/webm;codecs=opus", "audio/webm", "audio/ogg", "audio/mp4"]).find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || "";
  const mr = new MediaRecorder(flux, type ? { mimeType: type } : undefined), morceaux = [];
  const rec = CHAT.rec = { mr, flux, morceaux, debut: Date.now(), s: 0, annule: false, ctx: chatIci() };
  mr.ondataavailable = e => { if (e.data && e.data.size) morceaux.push(e.data); };
  mr.onstop = () => {
    flux.getTracks().forEach(t => t.stop()); clearInterval(rec.t); CHAT.rec = null;
    const s = Math.max(1, Math.round((Date.now() - rec.debut) / 1000));
    if (rec.annule || !morceaux.length) { majSaisie(); return; }
    const mime = (mr.mimeType || type || "audio/webm").split(";")[0], nom = "message-oral-" + new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-");
    const brut = new Blob(morceaux, { type: mime }), oral = Math.min(s, chatOralMax());
    if (/mp4|aac|mpeg/.test(mime)) { majSaisie(); envoyerChat({ fichier: new File([brut], nom + ".m4a", { type: "audio/mp4" }), oral, ctx: rec.ctx }); return; }
    /* WebM / Ogg : transformé en WAV pour qu'un iPhone puisse l'écouter ; si la transformation échoue, le fichier part tel quel */
    CHAT.envoiTxt = "Préparation du message oral…"; majSaisie();
    versWav(brut).then(w => new File([w], nom + ".wav", { type: "audio/wav" }), () => new File([brut], nom + "." + (/ogg/.test(mime) ? "ogg" : "webm"), { type: mime }))
      .then(f => { CHAT.envoiTxt = ""; envoyerChat({ fichier: f, oral, ctx: rec.ctx }); });
  };
  mr.start(1000);
  rec.t = setInterval(() => { rec.s = Math.round((Date.now() - rec.debut) / 1000); const el = document.getElementById("chatRecT"); if (el) el.textContent = dureeTxt(rec.s); if (rec.s >= chatOralMax()) { toast("Durée maximale atteinte : le message part."); finOral(false); } }, 500);
  majSaisie();
}
function finOral(annuler){ const rec = CHAT.rec; if (!rec) return; rec.annule = !!annuler; try { rec.mr.stop(); } catch (_) { CHAT.rec = null; majSaisie(); } }
window.addEventListener("hashchange", () => { CHAT.vue = null; if (CHAT.rec) finOral(true); CHAT.aSuppr = null; CHAT.effConv = null; if (CHAT.sel && !/\/eleves$/.test(location.hash)) CHAT.sel = null; });

/* ---------- actions ---------- */
ACTIONS_PLUS.chatbas = (a, e) => { e.preventDefault(); const b = document.getElementById("chatListe"); cacherNouveaux(); if (b) b.scrollTo({ top: b.scrollHeight, behavior: moinsAnim() ? "auto" : "smooth" }); };
ACTIONS_PLUS.chatenv = (a, e) => { e.preventDefault(); envoyerChat({ texte: (document.getElementById("chatTxt") || {}).value || "" }); };
/* étiquette d'un message dans l'onglet Discussion : ouvre le devoir (prof : directement sur la copie de cet élève) */
ACTIONS_PLUS.chatdevoir = (a, e) => { e.preventDefault(); if (S.prof && a.dataset.e) { S.sel = a.dataset.e; S.ptab = "travaux"; } go("/devoir/" + a.dataset.d); };
ACTIONS_PLUS.chatfich = (a, e) => { e.preventDefault(); const f = document.getElementById("chatFile"); if (f) f.click(); };
ACTIONS_PLUS.chatphoto = (a, e) => { e.preventDefault(); const f = document.getElementById("chatPhoto"); if (f) f.click(); };
ACTIONS_PLUS.chatoral = (a, e) => { e.preventDefault(); if (!CHAT.rec) debutOral(); };
ACTIONS_PLUS.chatoralstop = (a, e) => { e.preventDefault(); finOral(a.dataset.annuler === "1"); };
ACTIONS_PLUS.chatplus = (a, e) => { e.preventDefault(); const ctx = chatIci(); if (!ctx) return; const k = cleConv(ctx.cid, ctx.conv); CHAT.plus[k] = (CHAT.plus[k] || 150) + 300; CHAT.charge[k] = false; chargerConv(ctx.cid, ctx.conv).then(() => majListeChat()); };
ACTIONS_PLUS.chatsuppr = (a, e) => { e.preventDefault(); if (!S.prof) return; CHAT.aSuppr = a.dataset.id ? Number(a.dataset.id) : null; majListeChat(); };
ACTIONS_PLUS.chatsupprok = async (a, e) => {
  e.preventDefault(); if (!S.prof) return; const id = Number(a.dataset.id); CHAT.aSuppr = null;
  const m = Object.values(CHAT.msgs).flat().find(x => x.id === id);
  const { error } = await sb.from("chat_messages").delete().eq("id", id);
  if (error) { toast("Effacement impossible : " + error.message); majListeChat(); return; }
  if (m && m.fichier_chemin) { try { await sb.storage.from("chat").remove([m.fichier_chemin]); } catch (_) {} }
  retireDirect({ id }); toast("Message effacé pour tout le monde");
};

/* ---------- prof : effacer des conversations privées entières (09/12/2026, demande de Jalal) ----------
   Une conversation (bouton dans son en-tête) ou plusieurs (« Effacer des conversations » dans la liste des élèves).
   Effacé pour tout le monde : messages et fichiers. La règle chat_prof (script 51) le permet déjà au prof seul. */
async function effacerConvs(cid, uids){
  uids = [...new Set(uids)].filter(Boolean); if (!S.prof || !cid || !uids.length) return 0;
  /* « classe » = le chat de toute la classe (eleve vide) : bouton « Effacer tout » du prof (15/12/2026, demande de Jalal) */
  if (uids.includes("classe")) uids = ["classe"];
  const filtre = q => uids[0] === "classe" ? q.eq("classe_id", cid).is("eleve", null) : q.eq("classe_id", cid).in("eleve", uids);
  const { data, error: e1 } = await lireTable("chat_messages", "id,fichier_chemin", filtre);
  if (e1) throw e1;
  const fich = (data || []).map(m => m.fichier_chemin).filter(Boolean);
  const { error } = await filtre(sb.from("chat_messages").delete());
  if (error) throw error;
  for (let i = 0; i < fich.length; i += 100) { try { await sb.storage.from("chat").remove(fich.slice(i, i + 100)); } catch (_) {} }
  uids.forEach(u => { const k = cleConv(cid, u); CHAT.msgs[k] = []; CHAT.charge[k] = true; });
  CHAT.nonlus = CHAT.nonlus.filter(x => !(x.classe_id === cid && uids.includes(x.conv)));
  return (data || []).length;
}
ACTIONS_PLUS.chatselmode = (a, e) => { e.preventDefault(); if (!S.prof) return; CHAT.sel = CHAT.sel ? null : { cid: a.dataset.c, uids: new Set() }; CHAT.effConv = null; render(); };
ACTIONS_PLUS.chatsel = (a, e) => { e.preventDefault(); if (!CHAT.sel) return; const u = a.dataset.uid; CHAT.sel.uids.has(u) ? CHAT.sel.uids.delete(u) : CHAT.sel.uids.add(u); CHAT.effConv = null; render(); };
ACTIONS_PLUS.chatseltout = (a, e) => { e.preventDefault(); if (!CHAT.sel) return; const tous = [...document.querySelectorAll("[data-act=chatsel]")].map(b => b.dataset.uid);
  CHAT.sel.uids = CHAT.sel.uids.size === tous.length ? new Set() : new Set(tous); CHAT.effConv = null; render(); };
ACTIONS_PLUS.chateff = (a, e) => { e.preventDefault(); if (!S.prof) return; CHAT.effConv = a.dataset.uid || "liste"; render(); };
ACTIONS_PLUS.chateffnon = (a, e) => { e.preventDefault(); CHAT.effConv = null; render(); };
ACTIONS_PLUS.chateffok = async (a, e) => {
  e.preventDefault(); if (!S.prof) return; const r = route(), cid = r.a;
  const uids = a.dataset.uid ? [a.dataset.uid] : CHAT.sel ? [...CHAT.sel.uids] : [];
  a.disabled = true; a.textContent = "Effacement…";
  try { await effacerConvs(cid, uids); CHAT.effConv = null; CHAT.sel = null;
    toast(a.dataset.uid === "classe" ? "Discussion de la classe effacée pour tout le monde" : uids.length > 1 ? uids.length + " conversations effacées pour tout le monde" : "Conversation effacée pour tout le monde");
    if (a.dataset.uid === "classe") { delete CHAT.plus[cleConv(cid, "classe")]; render(); } else if (a.dataset.uid) go("/chat/" + cid + "/eleves"); else render(); }
  catch (err) { CHAT.effConv = null; render(); toast("Effacement impossible : " + ((err && err.message) || err)); }
};

/* barre d'onglets qui défile de gauche à droite (téléphone) : l'onglet ouvert est toujours visible, même s'il est loin à droite
   (09/12/2026). Depuis le 10/12/2026 (audit, point 4), la barre d'un COURS ne défile plus (un onglet qui ne tient pas passe à la
   ligne, et « Discussion » a sa ligne à lui sur téléphone) : ce qui suit ne sert plus que de filet, là où une barre défile encore.
   La barre peut encore s'élargir APRÈS l'affichage (pastille des messages non lus qui arrive, police qui finit de se charger,
   téléphone qu'on tourne) : l'onglet ouvert est remis en vue chaque fois qu'un onglet ou la barre change de TAILLE,
   pas seulement à l'affichage. Sans cela, l'onglet « Discussion » du prof restait parfois coupé de 23 px (la pastille).
   Rien n'est fait quand les tailles ne changent pas : la barre ne revient donc pas toute seule pendant qu'on la fait défiler
   (un message qui arrive change le chiffre d'une pastille, rarement sa largeur). */
function montrerOngletActif(){
  const sc = document.querySelector(".tabsbar .tabs"), t = sc && sc.querySelector('a[aria-selected="true"]'); if (!t) return;
  const z = sc.getBoundingClientRect(), b = t.getBoundingClientRect();
  if (b.left < z.left - .5 || b.right > z.right + .5) sc.scrollLeft += (b.left + b.width / 2) - (z.left + z.width / 2);
}
const veilleOnglets = typeof ResizeObserver === "function" ? new ResizeObserver(() => montrerOngletActif()) : null;
APRES_RENDU.push(() => {
  montrerOngletActif();
  if (!veilleOnglets) return;
  veilleOnglets.disconnect();
  const sc = document.querySelector(".tabsbar .tabs"); if (sc) { veilleOnglets.observe(sc); sc.querySelectorAll("a").forEach(a => veilleOnglets.observe(a)); }
});

/* ---------- boîte de discussion sous la note d'un devoir (11/12/2026, script 60) ----------
   Prof : page de correction et visionneuse, sous le cadre de la note, avec l'élève choisi. Élève : dans son devoir, sous « Ton travail ».
   Une seule boîte à la fois dans la page (identifiant chatListe). */
function blocChatDevoir(d, email){
  const c = d && cls(d.classe_id); if (!c || !S.user) return "";
  const conv = S.prof ? uidEleve(email) : S.user.id;
  const tete = `<header><h2 style="font-size:1rem">${icon("chat")} Discussion privée${S.prof ? "" : " avec " + esc(nomProfCourt())}</h2></header>
    <small class="muted chatdevexpl">${icon("lock")} ${S.prof ? "Seuls toi et cet élève voyez ces messages." : "Seuls toi et ton professeur voyez ces messages."} Ils sont aussi dans l'onglet Discussion du cours.</small>`;
  if (!conv) return `<div class="yourwork chatdev">${tete}<p class="muted" style="margin:0">Cet élève ne s'est encore jamais connecté : la discussion sera possible après sa première connexion.</p></div>`;
  const k = cleConv(c.id, conv), ctx = { cid: c.id, conv, did: d.id, k: k + "|d" + d.id };
  if (!CHAT.charge[k]) chargerConv(c.id, conv).then(() => { const ici = chatIci(); if (ici && ici.k === ctx.k) { majListeChat(true); vuDevoir(ctx); } });
  else setTimeout(() => vuDevoir(ctx), 0);
  return `<div class="yourwork chatdev">${tete}<div class="chatboite chatdevoir" data-chatc="${esc(c.id)}" data-chatconv="${esc(conv)}" data-chatd="${d.id}">
    <div class="chatliste" id="chatListe" tabindex="0" role="log" aria-label="Messages privés sur ce devoir" aria-live="polite">${listeChat(c.id, conv, d.id)}</div>${saisieChat(c.id, conv, c)}</div></div>`;
}
