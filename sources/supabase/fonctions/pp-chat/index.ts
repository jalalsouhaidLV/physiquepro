// PhysiquePro · fonction Supabase « pp-chat » (étape 51, 09/12/2026)
// Appelée par la BASE elle-même (jamais par le site) :
//   - { id } : par le déclencheur pp_chat_signaler, juste après un nouveau message de la Discussion.
//     Message privé de l'élève → appareils du prof ; message privé du prof → appareils de cet élève ;
//     message du prof dans le chat de la classe → appareils des élèves inscrits au cours.
//     Les messages d'élèves dans le chat de la classe n'envoient rien (choix de Jalal : pastille seulement).
//     Tout est relu dans la base (rien n'est pris dans la demande sauf le numéro du message).
//   - { action: "menage" } : chaque nuit (tâche pg_cron « pp-chat-menage ») : retire les fichiers, photos
//     et messages oraux de plus de 60 jours (le message reste, marqué « fichier effacé »), et les messages de plus d'un an.
//     Version 3 (script 57) : retire aussi les fichiers déposés depuis plus d'un jour qu'aucun message ne cite.
// Sécurité : pas de jeton utilisateur (verify_jwt = false) ; l'appel doit porter l'en-tête x-pp-cle égal à la clé
// de pp_rappels_cle (script 39, lisible seulement par le rôle service et la base), comme pp-urgent et pp-rappels.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.117.2";

const rep = (corps: unknown, statut = 200) => new Response(JSON.stringify(corps), { status: statut, headers: { "Content-Type": "application/json" } });
const service = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const JOUR = 864e5;

async function notifier(id: number) {
  const { data: m } = await service.from("chat_messages")
    .select("id, classe_id, eleve, auteur, auteur_nom, de_prof, texte, fichier_nom, fichier_type, oral_secondes, cree_le").eq("id", id).maybeSingle();
  if (!m) return { erreur: "message inconnu" };
  if (Date.now() - new Date(m.cree_le).getTime() > 10 * 60 * 1000) return { erreur: "message trop ancien" };
  if (!m.eleve && !m.de_prof) return { envoyes: 0, raison: "message d'élève dans le chat de la classe" };

  let abos: any[] = [];
  if (m.eleve && !m.de_prof) {               // élève → prof
    const { data: profs } = await service.from("profiles").select("id").eq("role", "prof");
    const ids = (profs || []).map((p: any) => p.id);
    if (ids.length) abos = (await service.from("pp_push_abonnements").select("id, endpoint, p256dh, auth").in("user_id", ids)).data || [];
  } else if (m.eleve) {                      // prof → un élève
    abos = (await service.from("pp_push_abonnements").select("id, endpoint, p256dh, auth").eq("user_id", m.eleve)).data || [];
  } else {                                   // prof → toute la classe (élèves inscrits seulement, jamais le prof)
    const { data: ins } = await service.from("inscriptions").select("email").eq("classe_id", m.classe_id);
    const emails = (ins || []).map((i: any) => String(i.email).toLowerCase());
    for (let k = 0; k < emails.length; k += 200) {
      const { data } = await service.from("pp_push_abonnements").select("id, endpoint, p256dh, auth, user_id").in("email", emails.slice(k, k + 200));
      abos.push(...(data || []).filter((a: any) => a.user_id !== m.auteur));
    }
  }
  if (!abos.length) return { envoyes: 0, appareils: 0 };

  const { data: c } = await service.from("classes").select("nom").eq("id", m.classe_id).maybeSingle();
  const quoi = m.texte && m.texte.trim() ? String(m.texte).trim()
    : m.oral_secondes != null ? "🎤 Message oral" : /^image\//.test(m.fichier_type || "") ? "📷 Photo" : "📎 " + (m.fichier_nom || "Fichier");
  const titre = m.eleve
    ? (m.de_prof ? "💬 Message privé de ton professeur" : "💬 " + (m.auteur_nom || "Un élève") + " (privé)")
    : "💬 " + (c && c.nom ? c.nom : "Discussion de la classe");
  const url = "./#/chat/" + encodeURIComponent(m.classe_id) + (m.eleve ? "/" + (m.de_prof ? "prive" : m.eleve) : "");
  const message = JSON.stringify({
    titre: titre.slice(0, 120),
    texte: ((m.eleve && c && c.nom ? c.nom + " · " : m.eleve ? "" : (m.auteur_nom ? m.auteur_nom + " : " : "")) + quoi).slice(0, 300),
    /* une étiquette par message : chaque message sonne, même si la notification du précédent est encore affichée (09/12/2026) */
    url, tag: "chat-" + m.id,
  });

  const { data: k } = await service.from("pp_push_cles").select("publique, privee").eq("id", 1).single();
  webpush.setVapidDetails("mailto:physiquepro@lycee-verdun.edu.lb", k!.publique, k!.privee);
  let ok = 0; const perimes: number[] = [];
  await Promise.all(abos.map(async (a) => {
    try {
      await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, message, { TTL: 24 * 3600, urgency: "high" });
      ok++;
    } catch (e: any) {
      if (e && (e.statusCode === 404 || e.statusCode === 410)) perimes.push(a.id);
    }
  }));
  if (perimes.length) await service.from("pp_push_abonnements").delete().in("id", perimes);
  return { envoyes: ok, appareils: abos.length, perimes: perimes.length };
}

async function menage() {
  const limiteFichiers = new Date(Date.now() - 60 * JOUR).toISOString();
  let fichiers = 0;
  for (let tour = 0; tour < 20; tour++) {
    const { data: L } = await service.from("chat_messages").select("id, fichier_chemin")
      .not("fichier_chemin", "is", null).lt("cree_le", limiteFichiers).order("id").limit(100);
    if (!L || !L.length) break;
    const { error } = await service.storage.from("chat").remove(L.map((x: any) => x.fichier_chemin));
    if (error) return { erreur: "stockage : " + error.message, fichiers };
    await service.from("chat_messages").update({ fichier_chemin: null, fichier_efface: true }).in("id", L.map((x: any) => x.id));
    fichiers += L.length;
  }
  const limiteTextes = new Date(Date.now() - 365 * JOUR).toISOString();
  const { data: vieux } = await service.from("chat_messages").delete().lt("cree_le", limiteTextes).is("fichier_chemin", null).select("id");
  // version 3 (script 57) : fichiers qu'aucun message ne cite, déposés depuis plus d'un jour (envoi refusé ou interrompu,
  // ou élève qui contourne le site). La liste vient de la base (fonction pp_chat_fichiers_sans_message, réservée au rôle service).
  let sansMessage = 0;
  for (let tour = 0; tour < 10; tour++) {
    const { data: O, error: e1 } = await service.rpc("pp_chat_fichiers_sans_message", { p_max: 100 });
    if (e1) return { fichiers, messages: (vieux || []).length, sansMessage, erreur: "liste des fichiers sans message : " + e1.message };
    const chemins = (O || []).map((x: any) => typeof x === "string" ? x : x && x.pp_chat_fichiers_sans_message).filter(Boolean);
    if (!chemins.length) break;
    const { error } = await service.storage.from("chat").remove(chemins);
    if (error) return { fichiers, messages: (vieux || []).length, sansMessage, erreur: "stockage : " + error.message };
    sansMessage += chemins.length;
    if (chemins.length < 100) break;
  }
  return { fichiers, messages: (vieux || []).length, sansMessage };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return rep({ erreur: "méthode" }, 405);
  const { data: cle } = await service.from("pp_rappels_cle").select("cle").eq("id", 1).maybeSingle();
  if (!cle || !cle.cle || req.headers.get("x-pp-cle") !== cle.cle) return rep({ erreur: "non autorisé" }, 401);
  let corps: any = {};
  try { corps = await req.json(); } catch (_) { /* vide */ }
  if (corps.action === "menage") return rep(await menage());
  const id = Number(corps.id);
  if (!Number.isFinite(id) || id <= 0) return rep({ erreur: "message inconnu" }, 400);
  return rep(await notifier(id));
});
