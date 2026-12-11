/* =====================================================================
   PhysiquePro · faux client Supabase pour les tests (bouchon)
   ---------------------------------------------------------------------
   Remplace window.supabase (la bibliothèque supabase-js) pendant les
   tests : aucune requête ne part vers Supabase. Toutes les données sont
   FICTIVES et gardées en mémoire dans la page (elles disparaissent au
   rechargement). Aucune clé, aucun mot de passe, aucune vraie donnée.

   Rôle simulé, au choix :
     - adresse ?role=eleve | ?role=prof | ?role=visiteur
     - ou window.__PP_ROLE défini avant le chargement (script de test)
   Par défaut : élève.

   Pour le débogage : window.__PP_APPELS (toutes les requêtes simulées)
   et window.__PP_INCONNUS (tables, fonctions ou méthodes non prévues).

   Comme le vrai Supabase (réglage « Max rows »), le bouchon ne renvoie JAMAIS
   plus de 1000 lignes par demande, sans prévenir (audit du 09/12/2026, point 1) :
     - window.__PP_MAX_LIGNES = n          change cette limite pour un test ;
     - select(…, { count: "exact" })       renvoie aussi le total, comme le vrai ;
     - window.__PP_PANNE_TABLES = { copies: 2 }   les 2 prochaines lectures de « copies » échouent ;
     - window.__PP_ENTRE_PAQUETS = (table, debut, DB) => { … }   appelé avant chaque lecture
       (pour ajouter ou effacer une ligne entre deux paquets) ;
     - window.__PP_AVANT_INSERTION = (table, ligne, DB) => { … }   appelé juste avant chaque écriture
       (une autre page du prof écrit la même ligne au même instant) ;
     - window.__PP_REPONSE_PERDUE = { copies: 2 }   les 2 prochaines écritures dans « copies » sont faites,
       mais la réponse se perd (coupure de réseau) ;
     - window.__PP_REFUS_RETRAIT = { rendus: "regle" }   la base refuse de retirer les lignes de « rendus » comme le fait
       une règle de sécurité (aucune erreur, 0 ligne retirée) ; { rendus: "un message" } : refus avec ce message
       d'erreur, comme le fait un verrou de la base (script 54) ;
     - window.__PP_RPC_ABSENTES = ["pp_fichiers_annules"]   ces fonctions manquent dans la base (script pas encore posé) ;
     - window.__PP_CORBEILLE = true   une ligne retirée part dans la corbeille comme dans la vraie base (script 21), avec
       ce qui part avec elle : les travaux rendus et les notes d'un devoir, les réponses d'un questionnaire, les
       commentaires d'une annonce (même lot) ; les messages privés et les commentaires d'un devoir sont retirés pour
       de bon ; quand un thème est retiré, ses éléments restent, sans thème (« on delete set null »). Sans cette
       option, un retrait n'enlève que la ligne demandée (comportement d'avant, gardé pour les autres tests). Dans
       tous les cas, pp_restaurer remet les lignes d'un lot comme la vraie fonction : dans l'ordre parents puis
       enfants, sans doublon, en renvoyant le nombre de lignes vraiment remises. Depuis le script 58 (10/12/2026),
       une ligne dont le parent n'existe plus (cours, thème, devoir, annonce…) RESTE dans la corbeille : seules les
       lignes remises, ou déjà présentes, sont marquées « restaurées ».
   ===================================================================== */
(function () {
  "use strict";

  /* ---------- rôle simulé ---------- */
  let role = window.__PP_ROLE;
  try { const q = new URLSearchParams(location.search).get("role"); if (q) role = q; } catch (_) {}
  if (!["eleve", "prof", "visiteur"].includes(role)) role = "eleve";

  /* ---------- dates relatives (les tests ne vieillissent pas) ---------- */
  const T0 = Date.now(), J = 864e5;
  const jour = n => new Date(T0 + n * J).toISOString();

  /* ---------- comptes fictifs ---------- */
  const PROF = { id: "00000000-0000-4000-8000-000000000001", email: "prof.test@lycee-verdun.edu.lb", nom: "Professeur Test", role: "prof" };
  const ELEVE = { id: "00000000-0000-4000-8000-000000000002", email: "lv.eleve.test@lycee-verdun.edu.lb", nom: "Élève Test", role: "eleve" };
  const ELEVE2 = { id: "00000000-0000-4000-8000-000000000003", email: "lv.binome.test@lycee-verdun.edu.lb", nom: "Binôme Test", role: "eleve" };
  const MOI = role === "prof" ? PROF : role === "eleve" ? ELEVE : null;

  const profil = p => ({ id: p.id, email: p.email, nom: p.nom, role: p.role, cree_le: jour(-40), prefs: {}, vu_le: jour(-2), derniere_visite: jour(0), visites: 12 });

  /* ---------- données fictives (forme des tables de sources/supabase/) ---------- */
  const classe = (id, nom, couleur, ordre, matiere) => ({
    id, nom, section: "Test", couleur, symbole: "", ordre, dossier_onedrive: null, code: "test" + ordre, code_actif: true,
    liens: [], description: "Cours fictif pour les tests.", niveau: "", matiere, salle: "B12", archive: false,
    flux_mode: "prof", flux_devoirs: true, teams_url: null, teams_visible: false, moyenne_visible: true, illustration: null, categories: []
  });
  const DB = {
    profiles: [profil(PROF), profil(ELEVE), profil(ELEVE2)],
    classes: [classe("tle", "Tle spé PC (test)", "pc", 1, "Physique-Chimie"), classe("snt", "SNT (test)", "snt", 2, "SNT")],
    inscriptions: [
      { classe_id: "tle", email: ELEVE.email, nom: ELEVE.nom }, { classe_id: "tle", email: ELEVE2.email, nom: ELEVE2.nom },
      { classe_id: "snt", email: ELEVE.email, nom: ELEVE.nom }
    ],
    themes: [
      { id: 1, classe_id: "tle", titre: "Chapitre 1 · Ondes mécaniques", ordre: 1 },
      { id: 2, classe_id: "tle", titre: "Chapitre 2 · Dosages", ordre: 2 },
      { id: 3, classe_id: "snt", titre: "Internet", ordre: 1 }
    ],
    supports: [
      { id: 1, classe_id: "tle", theme_id: 1, titre: "Cours : ondes progressives", description: "Lire le cours avant la séance.", ressources: [{ type: "lien", url: "https://example.org/cours", titre: "Cours en ligne" }], publie_le: jour(-5), brouillon: false, eleves: null, position: 1 },
      { id: 2, classe_id: "snt", theme_id: 3, titre: "Fiche : adresses IP", description: "", ressources: [], publie_le: jour(-3), brouillon: false, eleves: null, position: 1 },
      { id: 3, classe_id: "tle", theme_id: 2, titre: "ZZ support brouillon", description: "", ressources: [], publie_le: jour(-4), brouillon: true, eleves: null, position: 2 }
    ],
    devoirs: [
      { id: 1, classe_id: "tle", theme_id: 1, titre: "Exercices sur les ondes", consigne: "<p>Faire les exercices 3 et 4.</p><ol><li>Lire l'énoncé</li><li>Faire le schéma</li><li>Rédiger la réponse</li></ol>", ressources: [{ type: "DOCX", label: "Fiche ondes.docx", url: "https://exemple.sharepoint.com/:w:/g/fiche", od: { id: "OD-FICHE", web: "https://exemple.sharepoint.com/fiche.docx" } }, { type: "Fichier", label: "Schéma à compléter.png", path: "tle/schema.png" }], date_limite: jour(3), mode: "individuel", formats: "", points: 20, publie_le: jour(-2), brouillon: false, eleves: null, type: "devoir", question: null, categorie: "", grille: null, retard_ok: true, position: 2, accepte: true },
      { id: 2, classe_id: "tle", theme_id: 2, titre: "Compte rendu de TP", consigne: "Rendre le compte rendu du dosage.", ressources: [], date_limite: jour(-1), mode: "binome", formats: "", points: 20, publie_le: jour(-8), brouillon: false, eleves: null, type: "devoir", question: null, categorie: "", grille: null, retard_ok: false, position: 1, accepte: true },
      { id: 3, classe_id: "snt", theme_id: 3, titre: "Question : qu'est-ce qu'un routeur ?", consigne: "Réponds en deux phrases.", ressources: [], date_limite: jour(6), mode: "individuel", formats: "", points: null, publie_le: jour(-1), brouillon: false, eleves: null, type: "question", question: { type: "courte" }, categorie: "", grille: null, retard_ok: true, position: 1, accepte: true },
      { id: 4, classe_id: "tle", theme_id: 2, titre: "TP noté sans copie", consigne: "TP en groupe.", ressources: [], date_limite: jour(-2), mode: "individuel", formats: "", points: 20, publie_le: jour(-9), brouillon: false, eleves: null, type: "devoir", question: null, categorie: "", grille: null, retard_ok: false, position: 1, accepte: true },
    ],
    rendus: [
      { id: 1, devoir_id: 2, auteur: ELEVE.id, auteur_email: ELEVE.email, binome_email: ELEVE2.email, fichiers: [], lien: "https://example.org/compte-rendu", rendu_le: jour(-2), reponse: null },
      { id: 2, devoir_id: 4, auteur: ELEVE.id, auteur_email: ELEVE.email, binome_email: null, fichiers: [], lien: null, rendu_le: jour(-1), reponse: null, sans_copie: true }
    ],
    corrections: [
      { rendu_id: 1, note: 15.5, commentaire: "Bon travail, attention aux unités.", publiee: true, modifie_le: jour(-1), grille: null, competences: null, annotations: null, audio: null },
      { rendu_id: 2, note: 13, commentaire: "Copie corrigée : https://drive.google.com/file/d/ZZtest/view. Bon TP.", publiee: true, modifie_le: jour(-1), grille: null, competences: null, annotations: null, audio: null }
    ],
    quiz: [
      { id: 1, classe_id: "tle", theme_id: 1, titre: "Questionnaire : ondes", mode: "note", consigne: "", points: 4, date_limite: jour(5), publie_le: jour(-1), brouillon: false, eleves: null, montrer_correction: true, categorie: "", melanger: false, position: 3,
        questions: [{ q: "Une onde mécanique transporte-t-elle de la matière ?", t: "choix", o: ["Oui", "Non"] }, { q: "Unité de la célérité ?", t: "choix", o: ["m/s", "Hz", "s"] }] },
      { id: 2, classe_id: "tle", theme_id: 1, titre: "Entraînement : célérité", mode: "entrainement", consigne: "", points: 3, date_limite: jour(1), publie_le: jour(-1), brouillon: false, eleves: null, montrer_correction: true, categorie: "", melanger: false, position: 4,
        questions: [{ q: "Calcule la célérité (en m/s) : d = 3,0 m en t = 2,0×10^-3 s.", t: "num", o: [] }, { q: "Une onde transporte de l'énergie.", t: "choix", o: ["Vrai", "Faux"] }, { q: "Grandeurs à mesurer ?", t: "cases", o: ["Distance", "Durée", "Masse"] }] }
    ],
    quiz_solutions: [{ quiz_id: 1, bonnes: [1, 0] }, { quiz_id: 2, bonnes: [{ v: "1500", tol: "5" }, 0, [0, 1]] }],
    resultats_quiz: [],
    annonces: [{ id: 1, classe_id: "tle", auteur: PROF.id, auteur_nom: PROF.nom, texte: "Bienvenue dans le cours (annonce de test).", ressources: [], cree_le: jour(-4), publie_le: jour(-4), epingle: true },
      { id: 2, classe_id: "tle", auteur: PROF.id, auteur_nom: PROF.nom, texte: "Annonce programmée (test).", ressources: [], cree_le: jour(-1), publie_le: jour(2), epingle: false }],
    commentaires: [{ id: 1, annonce_id: 1, auteur: ELEVE.id, auteur_nom: ELEVE.nom, texte: "Merci !", cree_le: jour(-1) }],
    commentaires_prives: [],
    commentaires_devoirs: [{ id: 1, devoir_id: 1, auteur: ELEVE.id, auteur_nom: ELEVE.nom, texte: "Faut-il rendre les deux exercices ? (commentaire de test)", cree_le: jour(-0.5) }],
    reglages: [{ id: 1, data: {}, modifie_le: jour(-10) }],
    copies: [{ id: 1, classe_id: "tle", objet: "devoir", objet_id: 1, source: "OD-FICHE", eleve_email: ELEVE.email, nom: "Fiche ondes.docx", od_id: "OD-COPIE", web: "https://exemple.sharepoint.com/_layouts/15/Doc.aspx?sourcedoc=x", fichier: "https://exemple.sharepoint.com/personal/prof/Documents/Copies/Eleve%20Test%20-%20Fiche%20ondes.docx", cree_le: jour(-2) }],
    messages_urgents: [{ id: 1, classe_id: "tle", eleve: ELEVE.id, eleve_email: ELEVE.email, eleve_nom: ELEVE.nom, texte: "Message urgent de test.", cree_le: jour(-0.1), lu: false, reponse: null, repondu_le: null, de_prof: false }],
    pp_push_urgents: [{ message_id: 1, termine: true, essais: 1, envoyes: 2, appareils: 2, envoye_le: jour(-0.1) }],
    demandes_materiel: [],
    rdv_series: [{ id: 1, classe_id: "tle", titre: "Rendez-vous de test", lieu: "Salle B12", consigne: "", cree_le: jour(-3) }],
    rdv_creneaux: [{ id: 1, serie_id: 1, debut: jour(2), fin: new Date(T0 + 2 * J + 15 * 6e4).toISOString(), capacite: 1 }],
    rdv_reservations: [],
    notes_perso: [],
    /* corbeille du site (prof seulement), trois cas (audit du 09/12/2026, constat C) :
       lot 501 : un devoir supprimé avec un travail rendu et sa note ; ses fichiers ne sont pas dans le stockage simulé
                 (pp_fichiers_test vide par défaut), comme pour un devoir supprimé avant le 10/12/2026 ;
       lot 502 : un envoi annulé par l'élève, dont le fichier a été effacé tout de suite ;
       lot 503 : ce qui reste d'un cours supprimé (ne peut plus être restauré) ;
       lots 504 et 505 : une documentation supprimée, puis son thème : la documentation ne peut revenir qu'après son thème. */
    corbeille: [
      { id: 1, lot: 501, table_nom: "devoirs", ligne: { id: 90, classe_id: "tle", theme_id: 2, titre: "Devoir supprimé (test)", consigne: "Ancien devoir.", ressources: [{ type: "Fichier", label: "sujet.pdf", path: "tle/1700000000100-sujet.pdf" }], date_limite: jour(-10), mode: "individuel", formats: "", points: 20, publie_le: jour(-20), brouillon: false, eleves: null, type: "devoir", question: null, categorie: "", grille: null, retard_ok: false, position: 9, accepte: true }, supprime_le: jour(-2), restaure_le: null },
      { id: 2, lot: 501, table_nom: "rendus", ligne: { id: 900, devoir_id: 90, auteur: ELEVE.id, auteur_email: ELEVE.email, binome_email: null, fichiers: [{ chemin: "90/" + ELEVE.id + "/1700000000101-copie.pdf", nom: "copie.pdf", taille: 1000 }], lien: null, rendu_le: jour(-11), reponse: null }, supprime_le: jour(-2), restaure_le: null },
      { id: 3, lot: 501, table_nom: "corrections", ligne: { rendu_id: 900, note: 14, commentaire: "Bien.", publiee: true, modifie_le: jour(-9), grille: null, competences: null, annotations: null, audio: null }, supprime_le: jour(-2), restaure_le: null },
      { id: 4, lot: 502, table_nom: "rendus", ligne: { id: 901, devoir_id: 1, auteur: ELEVE2.id, auteur_email: ELEVE2.email, binome_email: null, fichiers: [{ chemin: "1/" + ELEVE2.id + "/1700000000102-brouillon.pdf", nom: "brouillon.pdf", taille: 1000 }], lien: null, rendu_le: jour(-1.5), reponse: null }, supprime_le: jour(-1), restaure_le: null },
      { id: 5, lot: 503, table_nom: "devoirs", ligne: { id: 91, classe_id: "cours-supprime", theme_id: null, titre: "Devoir d'un cours supprimé (test)", consigne: "", ressources: [], date_limite: jour(-30), points: 20, publie_le: jour(-40), brouillon: false, eleves: null, type: "devoir" }, supprime_le: jour(-5), restaure_le: null },
      { id: 6, lot: 504, table_nom: "supports", ligne: { id: 92, classe_id: "tle", theme_id: 77, titre: "Documentation d'un thème supprimé (test)", description: "", ressources: [], publie_le: jour(-20), brouillon: false, eleves: null, position: 5 }, supprime_le: jour(-4), restaure_le: null },
      { id: 7, lot: 505, table_nom: "themes", ligne: { id: 77, classe_id: "tle", titre: "Chapitre supprimé (test)", ordre: 9 }, supprime_le: jour(-3), restaure_le: null }
    ],
    sauvegardes: [{ id: 1, cree_le: jour(-3), taille: 184320 }],
    chat_messages: [
      { id: 1, classe_id: "tle", eleve: null, auteur: PROF.id, auteur_nom: PROF.nom, de_prof: true, texte: "Bonjour à tous : le TP de jeudi a lieu en salle B12 (message de test).", fichier_chemin: null, fichier_nom: null, fichier_type: null, fichier_taille: null, oral_secondes: null, fichier_efface: false, cree_le: jour(-0.2) },
      { id: 2, classe_id: "tle", eleve: null, auteur: ELEVE2.id, auteur_nom: ELEVE2.nom, de_prof: false, texte: "Merci monsieur ! https://example.org/tp", fichier_chemin: null, fichier_nom: null, fichier_type: null, fichier_taille: null, oral_secondes: null, fichier_efface: false, cree_le: jour(-0.1) },
      { id: 3, classe_id: "tle", eleve: null, auteur: ELEVE2.id, auteur_nom: ELEVE2.nom, de_prof: false, texte: "", fichier_chemin: "tle/classe/" + ELEVE2.id + "/1-schema.png", fichier_nom: "schema.png", fichier_type: "image/png", fichier_taille: 120000, oral_secondes: null, fichier_efface: false, cree_le: jour(-0.09) },
      { id: 4, classe_id: "tle", eleve: ELEVE.id, auteur: ELEVE.id, auteur_nom: ELEVE.nom, de_prof: false, texte: "Bonjour, je serai absent demain (privé, test).", fichier_chemin: null, fichier_nom: null, fichier_type: null, fichier_taille: null, oral_secondes: null, fichier_efface: false, cree_le: jour(-0.05) },
      { id: 5, classe_id: "tle", eleve: ELEVE.id, auteur: PROF.id, auteur_nom: PROF.nom, de_prof: true, texte: "", fichier_chemin: "tle/" + ELEVE.id + "/" + PROF.id + "/2-oral.webm", fichier_nom: "message-oral.webm", fichier_type: "audio/webm", fichier_taille: 30000, oral_secondes: 14, fichier_efface: false, cree_le: jour(-0.04) },
      { id: 6, classe_id: "tle", eleve: ELEVE.id, auteur: PROF.id, auteur_nom: PROF.nom, de_prof: true, texte: "", fichier_chemin: null, fichier_nom: "ancien.pdf", fichier_type: "application/pdf", fichier_taille: 30000, oral_secondes: null, fichier_efface: true, cree_le: jour(-70) },
      { id: 7, classe_id: "tle", eleve: ELEVE2.id, auteur: ELEVE2.id, auteur_nom: ELEVE2.nom, de_prof: false, texte: "Message privé de l'autre élève (test).", fichier_chemin: "tle/" + ELEVE2.id + "/" + ELEVE2.id + "/3-copie.pdf", fichier_nom: "copie.pdf", fichier_type: "application/pdf", fichier_taille: 250000, oral_secondes: null, fichier_efface: false, cree_le: jour(-0.03) }
    ],
    chat_vus: [],
    flashcards: [{ id: 1, classe_id: "tle", theme_id: 1, recto: "Célérité", verso: "Vitesse de propagation de l'onde", ordre: 1, cree_le: jour(-3) }]
  };
  /* option des tests « textes longs » (window.__PP_LONG) : titres, noms et cours très longs, pour vérifier que rien ne déborde */
  if (window.__PP_LONG) {
    const L1 = " : détermination de la constante d'acidité d'un couple acide-base par titrage pH-métrique";
    DB.devoirs.forEach(d => { d.titre += L1; }); DB.quiz.forEach(q => { q.titre += " sur les ondes mécaniques progressives périodiques"; });
    DB.supports.forEach(s => { s.titre += " (version complète avec exercices corrigés)"; });
    DB.themes.forEach(t => { t.titre += " et applications expérimentales en laboratoire"; });
    DB.classes.forEach(c => { c.nom = "Terminale spécialité " + c.nom + " groupe 2"; });
    const NOMS = { [ELEVE.email]: "Marie-Christine ABOU-KHALIL EL-HAJJ", [ELEVE2.email]: "Jean-Baptiste FRANCO-LIBANAIS" };
    DB.profiles.forEach(p => { if (NOMS[p.email]) p.nom = NOMS[p.email]; }); DB.inscriptions.forEach(i => { if (NOMS[i.email]) i.nom = NOMS[i.email]; });
    DB.annonces.forEach(a => { a.texte += " Pensez à apporter votre calculatrice, votre blouse et le polycopié distribué la semaine dernière."; });
    DB.corbeille.forEach(l => { if (l.ligne.titre) l.ligne.titre += L1; });
    /* un très long lien et un très long nom de fichier, écrits d'un seul bloc (audit du 09/12/2026, constat G) : ils ne
       doivent élargir aucune page. Adresse fictive. Ajoutés à la fin des textes libres ; un champ vide reste vide, sauf la
       consigne d'un questionnaire et la consigne d'un rendez-vous, qui doivent être essayées aussi. */
    const LIEN = " https://exemple-my.sharepoint.com/:w:/g/personal/prof_exemple_edu_lb/EXaMpLeDeLienTresLongQuiNeSeCoupePas0123456789?e=AbCdEf", FICHIER = " compte-rendu_TP_titrage_pH-metrique_version_finale_corrigee_par_le_binome.docx";
    const plus = (t, ch, meme_vide) => (DB[t] || []).forEach(x => ch.forEach(c => { if (meme_vide ? x[c] == null || typeof x[c] === "string" : typeof x[c] === "string" && x[c]) x[c] = (x[c] || "") + LIEN + FICHIER; }));
    plus("corrections", ["commentaire"]); plus("annonces", ["texte"]); plus("commentaires", ["texte"]); plus("commentaires_devoirs", ["texte"]); plus("commentaires_prives", ["texte"]);
    plus("messages_urgents", ["texte", "reponse"]); plus("chat_messages", ["texte"]); plus("supports", ["description"]); plus("classes", ["description"]); plus("flashcards", ["recto", "verso"]);
    plus("quiz", ["consigne"], true); plus("rdv_series", ["consigne", "lieu"], true);
    DB.devoirs.forEach(d => { d.consigne = (d.consigne || "") + "<p>Voir " + LIEN.trim() + " et" + FICHIER + "</p>"; });
  }
  /* un élève ne voit que ses données (comme les règles RLS) */
  if (role === "eleve") {
    DB.profiles = DB.profiles.filter(p => p.id === ELEVE.id);
    DB.messages_urgents = DB.messages_urgents.filter(m => m.eleve === ELEVE.id);
    DB.chat_messages = DB.chat_messages.filter(m => m.eleve == null || m.eleve === ELEVE.id);
    DB.annonces = DB.annonces.filter(a => new Date(a.publie_le) <= new Date());
    DB.quiz_solutions = []; DB.corbeille = []; DB.sauvegardes = []; DB.demandes_materiel = [];
  }

  /* ---------- fonctions SQL simulées (RPC) ---------- */
  const RPC = {
    pp_chat_non_lus: () => { const g = {}; DB.chat_messages.forEach(m => { const k = m.classe_id + "|" + (m.eleve || "classe"); const v = (DB.chat_vus.find(x => x.classe_id === m.classe_id && x.conv === (m.eleve || "classe")) || {}).vu_le || "";
      g[k] = g[k] || { classe_id: m.classe_id, conv: m.eleve || "classe", n: 0, dernier: m.cree_le }; if (m.auteur !== (MOI && MOI.id) && m.cree_le > v) g[k].n++; if (m.cree_le > g[k].dernier) g[k].dernier = m.cree_le; }); return Object.values(g); },
    pp_chat_nuit: () => false,
    pp_accueil_public: () => ({ classes: DB.classes.map(c => ({ id: c.id, nom: c.nom, section: c.section, couleur: c.couleur, symbole: c.symbole, ordre: c.ordre, description: c.description, illustration: c.illustration })), reglages: {} }),
    pp_presence: () => false,
    pp_presence2: () => ({ kick: false }),
    pp_visite: () => null,
    pp_statut_prof: () => ({ actif: true }),
    pp_stats_visites: () => ({ comptes: 2, visites: 17, aujourdhui: 1, enligne: 1, actifs: 1, noms: [ELEVE.nom] }),
    pp_eleves_actifs: () => [{ email: ELEVE.email, nom: ELEVE.nom, classes: "Tle spé PC (test)", appareils: "Android · Chrome, Windows · Chrome", actif_le: jour(0) }],
    pp_sessions: () => [{ id: "00000000-0000-4000-8000-0000000000aa", user_id: ELEVE.id, email: ELEVE.email, nom: ELEVE.nom, role: "eleve", classes: "Tle spé PC (test)", appareil: "Windows · Chrome", debut: jour(-0.05), vu_le: jour(0), visible: true, en_ligne: true, deconnecter: false, actif_le: jour(0) },
      { id: "00000000-0000-4000-8000-0000000000a1", user_id: ELEVE.id, email: ELEVE.email, nom: ELEVE.nom, role: "eleve", classes: "Tle spé PC (test)", appareil: "iPhone · Safari (application)", debut: jour(-0.1), vu_le: jour(-0.05), visible: false, en_ligne: false, deconnecter: false, actif_le: jour(-0.05) },
      { id: "00000000-0000-4000-8000-0000000000a2", email: "eleve.parti@lycee-verdun.edu.lb", nom: "Élève Parti", role: "eleve", classes: "Tle spé PC (test)", appareil: "Android · Chrome", debut: jour(-0.2), vu_le: jour(-0.1), visible: false, en_ligne: false, deconnecter: true, actif_le: jour(-0.1) },
      { id: "00000000-0000-4000-8000-0000000000ab", email: "eleve.ordi@lycee-verdun.edu.lb", nom: "Élève Ordinateur", role: "eleve", classes: "Tle spé PC (test)", appareil: "Windows · Chrome", debut: jour(-0.1), vu_le: jour(-0.02), visible: false, en_ligne: false, statut: "inactif", deconnecter: false, actif_le: jour(-0.02) },
      { id: "00000000-0000-4000-8000-0000000000ac", email: "eleve.tel@lycee-verdun.edu.lb", nom: "Élève Téléphone", role: "eleve", classes: "Tle spé PC (test)", appareil: "Android · Chrome (application)", debut: jour(-0.1), vu_le: jour(-0.02), visible: false, en_ligne: false, statut: "inactif", deconnecter: false, actif_le: jour(-0.02) },
      { id: "00000000-0000-4000-8000-0000000000ad", email: "eleve.deco@lycee-verdun.edu.lb", nom: "Élève Déconnecté par le prof", role: "eleve", classes: "Tle spé PC (test)", appareil: "iPhone · Safari (application)", debut: jour(-0.3), vu_le: jour(-0.2), visible: false, en_ligne: false, statut: "attente", deconnecter: true, actif_le: jour(-0.2) }],
    pp_places: () => DB.rdv_creneaux.map(c => ({ creneau_id: c.id, pris: DB.rdv_reservations.filter(r => r.creneau_id === c.id).length })),
    pp_fichiers: () => DB.pp_fichiers_test || [],
    pp_prefs: a => { const p = DB.profiles.find(x => MOI && x.id === MOI.id); if (p) p.prefs = (a && a.p) || {}; return null; },
    pp_vu: () => { const t = new Date().toISOString(); const p = DB.profiles.find(x => MOI && x.id === MOI.id); if (p) p.vu_le = t; return t; },
    pp_urgent_lu: () => null,
    pp_push_abonner: () => null,
    pp_push_desabonner: () => null,
    pp_reserver: () => null,
    pp_annuler_rdv: () => null,
    pp_deconnecter: () => null,
    pp_fin_session: () => null,
    pp_fin_appareil: () => null,
    pp_eleves_deconnectes: () => [{ email: "eleve.absent@lycee-verdun.edu.lb", nom: "Élève Absent", classes: "Tle spé PC (test)", derniere_visite: jour(-2) }],
    pp_quitter_cours: () => null,
    /* comme la vraie fonction (scripts 21, 28 et 58) : parents puis enfants, pas de doublon, et la réponse compte les lignes
       vraiment remises. Une ligne dont le parent n'existe plus (cours, thème, devoir, travail rendu, annonce, questionnaire,
       compte de l'élève pour un travail rendu ou un résultat de questionnaire) est refusée par la base : depuis le script 58
       elle RESTE dans la corbeille (avant, tout le lot était marqué restauré et elle était perdue). Une ligne remise, ou
       déjà présente, quitte la corbeille. Une annonce ou un commentaire reviennent même sans le compte de leur auteur :
       ils retrouvent leur auteur d'origine, ou n'en ont plus si son compte a été supprimé (vérifié sur la maquette de la
       base et sur la vraie base le 10/12/2026). */
    pp_restaurer: a => { let n = 0; const lot = a && a.p_lot;
      ["themes", "supports", "devoirs", "quiz", "quiz_solutions", "annonces", "commentaires", "rendus", "corrections", "resultats_quiz", "flashcards"].forEach(t =>
        DB.corbeille.filter(l => l.lot === lot && l.table_nom === t && !l.restaure_le).sort((x, y) => x.id - y.id).forEach(l => {
          const g = l.ligne, T = DB[t] = DB[t] || [], a_ = (table, id) => (DB[table] || []).some(x => egal(x.id, id));
          const parent = t === "rendus" ? a_("devoirs", g.devoir_id) && a_("profiles", g.auteur) : t === "corrections" ? a_("rendus", g.rendu_id) : t === "commentaires" ? a_("annonces", g.annonce_id)
            : t === "quiz_solutions" ? a_("quiz", g.quiz_id) : t === "resultats_quiz" ? a_("quiz", g.quiz_id) && a_("profiles", g.eleve) : (g.classe_id == null || a_("classes", g.classe_id)) && (g.theme_id == null || a_("themes", g.theme_id));
          const deja = t === "corrections" ? T.some(x => egal(x.rendu_id, g.rendu_id)) : t === "quiz_solutions" ? T.some(x => egal(x.quiz_id, g.quiz_id))
            : t === "resultats_quiz" ? T.some(x => egal(x.quiz_id, g.quiz_id) && egal(x.eleve, g.eleve)) : t === "rendus" ? T.some(x => egal(x.id, g.id) || (egal(x.devoir_id, g.devoir_id) && egal(x.auteur, g.auteur))) : T.some(x => egal(x.id, g.id));
          if (parent && !deja) { const c = copie(g); if ((t === "annonces" || t === "commentaires") && g.auteur != null && !a_("profiles", g.auteur)) c.auteur = null; T.push(c); n++; }
          if (parent || deja) l.restaure_le = new Date().toISOString(); }));
      return n; },
    /* comme la vraie fonction (script 59, 11/12/2026) : les fichiers du dernier envoi que l'élève connecté a lui-même annulé pour
       ce devoir, s'il n'a pas rendu depuis ; un fichier du stockage seulement s'il est dans son dossier et n'a pas été retiré du
       stockage ; un fichier OneDrive seulement avec une adresse Microsoft. Les envois annulés sont notés dans DB.__annules
       (avec ou sans window.__PP_CORBEILLE), et un test peut y écrire les siens. */
    pp_fichiers_annules: a => { const did = a && a.p_devoir, uid = MOI && MOI.id; if (!uid) return [];
      if ((DB.rendus || []).some(r => egal(r.devoir_id, did) && r.auteur === uid)) return [];
      const L = (DB.__annules || []).filter(x => x.par === uid && egal(x.ligne.devoir_id, did) && x.ligne.auteur === uid);
      if (!L.length) return [];
      const dossier = did + "/" + uid + "/";
      return (Array.isArray(L[L.length - 1].ligne.fichiers) ? L[L.length - 1].ligne.fichiers : []).filter(f => f && typeof f === "object" && (
        (typeof f.chemin === "string" && !f.od && f.chemin.startsWith(dossier) && !/[\/\\]/.test(f.chemin.slice(dossier.length)) && !RETIRES_STOCKAGE.has(f.chemin))
        || (f.chemin == null && f.od && typeof f.od.id === "string" && typeof f.od.web === "string" && /^https:\/\/([a-z0-9-]+\.)*(sharepoint\.com|onedrive\.live\.com|1drv\.ms)(\/|$)/i.test(f.od.web))))
        .map(f => f.od ? { nom: f.nom, taille: f.taille, od: { id: f.od.id, web: f.od.web } } : { chemin: f.chemin, nom: f.nom, taille: f.taille }); },
    pp_sauvegarde: () => ({}),
    pp_supprimer_compte: () => null,
    rejoindre_classe: () => "tle",
    soumettre_quiz: () => ({ score: 2, sur: 4 })
  };

  /* ---------- outils ---------- */
  const RETIRES_STOCKAGE = new Set();
  const APPELS = window.__PP_APPELS = [];
  const INCONNUS = window.__PP_INCONNUS = [];
  const inconnu = x => { if (!INCONNUS.includes(x)) INCONNUS.push(x); };
  const copie = v => v === undefined ? v : JSON.parse(JSON.stringify(v));
  /* limite « Max rows » du vrai serveur : 1000 lignes par demande, coupées sans erreur */
  const maxLignes = () => (typeof window.__PP_MAX_LIGNES === "number" ? window.__PP_MAX_LIGNES : 1000);
  /* contraintes d'unicité utiles aux tests (la vraie base en a d'autres) */
  const UNIQUES = { copies: ["objet", "objet_id", "source", "eleve_email"] };
  /* tri, total, paquet demandé puis limite du serveur : commun aux tables et aux fonctions qui renvoient une liste */
  function decouper(L, q) {
    for (const s of q.tri.slice().reverse()) L.sort((a, b) => {
      const x = a[s.c], y = b[s.c];
      if (x == null && y == null) return 0;
      if (x == null) return s.nf === undefined ? (s.asc ? 1 : -1) : s.nf ? -1 : 1;
      if (y == null) return s.nf === undefined ? (s.asc ? -1 : 1) : s.nf ? 1 : -1;
      return (x < y ? -1 : x > y ? 1 : 0) * (s.asc ? 1 : -1);
    });
    const total = L.length, compte = !!(q.opts && q.opts.count);
    /* comme PostgREST : avec le total demandé, un paquet qui commence après la fin est refusé (416, PGRST103) */
    if (compte && q.debut > total) return { erreur: ko("Requested range not satisfiable", "PGRST103") };
    if (q.debut) L = L.slice(q.debut);
    if (q.lim != null) L = L.slice(0, q.lim);
    L = L.slice(0, maxLignes());
    return { L, total, compte };
  }
  const ok = data => ({ data: copie(data), error: null, count: null, status: 200, statusText: "OK" });
  const ko = (message, code) => ({ data: null, error: { message, code: code || "BOUCHON", details: "", hint: "" }, count: null, status: 400, statusText: "Bad Request" });
  const idsSuivants = {};
  const nouvelId = t => { if (!idsSuivants[t]) idsSuivants[t] = Math.max(0, ...(DB[t] || []).map(r => typeof r.id === "number" ? r.id : 0)) + 1; return idsSuivants[t]++; };
  const egal = (a, b) => String(a) === String(b);
  const contient = (a, b) => {
    if (a == null) return false;
    if (Array.isArray(b)) return Array.isArray(a) && b.every(x => a.some(y => JSON.stringify(y) === JSON.stringify(x)));
    if (typeof b === "object") return Object.keys(b).every(k => JSON.stringify(a[k]) === JSON.stringify(b[k]));
    return String(a).includes(String(b));
  };
  const valeurFiltre = v => { if (v === "null") return null; if (v === "true") return true; if (v === "false") return false; return v; };
  const OPS = {
    eq: (a, b) => egal(a, b), neq: (a, b) => !egal(a, b),
    gt: (a, b) => a != null && a > b, gte: (a, b) => a != null && a >= b, lt: (a, b) => a != null && a < b, lte: (a, b) => a != null && a <= b,
    in: (a, b) => (Array.isArray(b) ? b : String(b).replace(/^\(|\)$/g, "").split(",")).some(x => egal(a, x)),
    is: (a, b) => (b === null ? a == null : a === b),
    like: (a, b) => a != null && new RegExp("^" + String(b).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*") + "$").test(a),
    ilike: (a, b) => a != null && new RegExp("^" + String(b).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*") + "$", "i").test(a),
    contains: contient, cs: contient
  };

  /* ---------- tables liées dans select("…, annonces(classe_id, auteur)") ---------- */
  function lier(table, ligne, select) {
    const re = /(\w+)\s*(?:!\w+)?\s*\(([^()]*)\)/g; let m;
    while ((m = re.exec(select || ""))) {
      const autre = m[1]; if (!DB[autre]) { inconnu("lien " + table + " → " + autre); continue; }
      const cle = autre.replace(/s$/, "") + "_id";
      if (cle in ligne) ligne[autre] = copie(DB[autre].find(r => egal(r.id, ligne[cle])) || null);
      else { const inverse = table.replace(/s$/, "") + "_id"; ligne[autre] = copie(DB[autre].filter(r => egal(r[inverse], ligne.id))); }
    }
    return ligne;
  }

  /* ---------- option window.__PP_CORBEILLE : un retrait se passe comme dans la vraie base ----------
     Les lignes retirées d'une table suivie partent dans la corbeille (script 21), avec ce que la base retire en même temps
     (clés étrangères « on delete cascade »), sous le même numéro de lot. Les tables non suivies sont retirées pour de bon. */
  const SUIVIES = ["themes", "supports", "devoirs", "quiz", "quiz_solutions", "annonces", "commentaires", "rendus", "corrections", "resultats_quiz", "flashcards"];
  const ENFANTS = { devoirs: [["rendus", "devoir_id"], ["commentaires_prives", "devoir_id"], ["commentaires_devoirs", "devoir_id"]], rendus: [["corrections", "rendu_id"]],
    quiz: [["quiz_solutions", "quiz_id"], ["resultats_quiz", "quiz_id"]], annonces: [["commentaires", "annonce_id"]] };
  let lotSuivant = 9000;
  function versCorbeille(table, lignes, lot) {
    lot = lot || ++lotSuivant;
    for (const r of lignes) {
      if (SUIVIES.includes(table)) DB.corbeille.push({ id: Math.max(0, ...DB.corbeille.map(x => x.id)) + 1, lot, table_nom: table, ligne: copie(r), supprime_le: new Date().toISOString(), restaure_le: null, supprime_par: MOI ? MOI.id : null });
      if (table === "themes") ["supports", "devoirs", "quiz", "flashcards"].forEach(t => (DB[t] || []).forEach(x => { if (egal(x.theme_id, r.id)) x.theme_id = null; }));
      for (const [enfant, cle] of ENFANTS[table] || []) {
        const E = (DB[enfant] || []).filter(x => egal(x[cle], r.id));
        if (E.length) { DB[enfant] = DB[enfant].filter(x => !E.includes(x)); versCorbeille(enfant, E, lot); }
      }
    }
  }

  /* ---------- requêtes sur les tables : from("…") ---------- */
  class Requete {
    constructor(table) { this.t = table; this.op = "select"; this.f = []; this.tri = []; this.lim = null; this.debut = 0; this.un = null; this.cols = "*"; this.opts = {}; this.charge = null; this.conflit = null; this.renvoyer = false; }
    select(cols, opts) { if (this.op === "select") { this.cols = cols || "*"; this.opts = opts || {}; } else this.renvoyer = true; return this; }
    insert(v) { this.op = "insert"; this.charge = v; return this; }
    upsert(v, o) { this.op = "upsert"; this.charge = v; this.conflit = o && o.onConflict; return this; }
    update(v) { this.op = "update"; this.charge = v; return this; }
    delete() { this.op = "delete"; return this; }
    filtre(c, op, v) { this.f.push(r => OPS[op](r[c], v)); return this; }
    eq(c, v) { return this.filtre(c, "eq", v); } neq(c, v) { return this.filtre(c, "neq", v); }
    gt(c, v) { return this.filtre(c, "gt", v); } gte(c, v) { return this.filtre(c, "gte", v); }
    lt(c, v) { return this.filtre(c, "lt", v); } lte(c, v) { return this.filtre(c, "lte", v); }
    in(c, v) { return this.filtre(c, "in", v); } is(c, v) { return this.filtre(c, "is", v); }
    like(c, v) { return this.filtre(c, "like", v); } ilike(c, v) { return this.filtre(c, "ilike", v); }
    contains(c, v) { return this.filtre(c, "contains", v); }
    match(o) { Object.keys(o || {}).forEach(k => this.eq(k, o[k])); return this; }
    filter(c, op, v) { if (OPS[op]) return this.filtre(c, op, valeurFiltre(v)); inconnu("filter " + op); return this; }
    not(c, op, v) { if (OPS[op]) { const val = valeurFiltre(v); this.f.push(r => !OPS[op](r[c], val)); } else inconnu("not " + op); return this; }
    or() { inconnu("or (ignoré)"); return this; }
    order(c, o) { this.tri.push({ c, asc: !o || o.ascending !== false, nf: o && o.nullsFirst }); return this; }
    limit(n) { this.lim = n; return this; }
    range(a, b) { this.debut = a; this.lim = b - a + 1; return this; }
    single() { this.un = "single"; return this; }
    maybeSingle() { this.un = "maybe"; return this; }
    returns() { return this; } abortSignal() { return this; } throwOnError() { return this; }
    lignes() { return (DB[this.t] || []).filter(r => this.f.every(f => f(r))); }
    executer() {
      APPELS.push(this.op === "select" ? { table: this.t, op: this.op, debut: this.debut, lim: this.lim, tri: this.tri.map(s => s.c).join(",") } : { table: this.t, op: this.op });
      if (!DB[this.t]) { inconnu("table " + this.t); DB[this.t] = []; }
      let res;
      if (this.op === "select") {
        const pannes = window.__PP_PANNE_TABLES;
        if (pannes && pannes[this.t] > 0) { pannes[this.t]--; return { data: null, error: { name: "TypeError", message: "TypeError: Failed to fetch" }, count: null, status: 0, statusText: "" }; }
        if (typeof window.__PP_ENTRE_PAQUETS === "function") window.__PP_ENTRE_PAQUETS(this.t, this.debut, DB);
        const d = decouper(this.lignes().slice(), this);
        if (d.erreur) return d.erreur;
        const L = d.L.map(r => lier(this.t, copie(r), this.cols));
        res = ok(this.opts.head ? null : L); if (d.compte) res.count = d.total;
      } else if (this.op === "insert" || this.op === "upsert") {
        const v = (Array.isArray(this.charge) ? this.charge : [this.charge]).map(copie), sortie = [];
        /* tests : ce qui se passe « ailleurs » juste avant que la ligne arrive dans la base (autre appareil du prof) */
        if (typeof window.__PP_AVANT_INSERTION === "function") v.forEach(r => window.__PP_AVANT_INSERTION(this.t, r, DB));
        for (const r of v) {
          const u = this.op === "insert" && UNIQUES[this.t];
          if (u && DB[this.t].some(x => u.every(k => egal(x[k], r[k])))) return ko('duplicate key value violates unique constraint "' + this.t + "_" + u.join("_") + '_key"', "23505");
          const cles = this.conflit ? this.conflit.split(",").map(s => s.trim()) : ("id" in r ? ["id"] : null);
          const existe = this.op === "upsert" && cles && DB[this.t].find(x => cles.every(k => egal(x[k], r[k])));
          if (existe) { Object.assign(existe, r); sortie.push(existe); continue; }
          const n = Object.assign({}, r);
          if (!("id" in n) && DB[this.t].some(x => typeof x.id === "number")) n.id = nouvelId(this.t);
          if (!("cree_le" in n) && DB[this.t].some(x => "cree_le" in x)) n.cree_le = new Date().toISOString();
          /* dates remplies par défaut dans la vraie base (default now()) */
          for (const k of ["rendu_le", "fait_le", "modifie_le"]) if (!(k in n) && DB[this.t].some(x => k in x)) n[k] = new Date().toISOString();
          DB[this.t].push(n); sortie.push(n);
        }
        res = ok(this.renvoyer ? sortie : null);
        /* tests : la ligne est bien écrite dans la base, mais la réponse se perd en route (coupure de réseau) */
        const perdues = window.__PP_REPONSE_PERDUE;
        if (perdues && perdues[this.t] > 0) { perdues[this.t]--; return { data: null, error: { name: "TypeError", message: "TypeError: Failed to fetch" }, count: null, status: 0, statusText: "" }; }
      } else if (this.op === "update") {
        const L = this.lignes(); L.forEach(r => Object.assign(r, copie(this.charge)));
        res = ok(this.renvoyer ? L : null);
      } else if (this.op === "delete") {
        const refus = window.__PP_REFUS_RETRAIT && window.__PP_REFUS_RETRAIT[this.t];
        if (refus && refus !== "regle") return ko(refus, "P0001");
        const L = refus ? [] : this.lignes(); DB[this.t] = DB[this.t].filter(r => !L.includes(r));
        if (window.__PP_CORBEILLE && L.length) versCorbeille(this.t, L);
        if (this.t === "rendus" && MOI) L.forEach(r => (DB.__annules = DB.__annules || []).push({ par: MOI.id, ligne: copie(r) }));
        res = ok(this.renvoyer ? L : null);
      }
      if (this.un) {
        const L = Array.isArray(res.data) ? res.data : [];
        if (L.length > 1 || (this.un === "single" && L.length === 0)) return ko("JSON object requested, multiple (or no) rows returned", "PGRST116");
        res.data = L[0] || null;
      }
      return res;
    }
    /* hors connexion (navigateur « offline ») : même réponse que supabase-js quand le réseau manque */
    then(ok, ko) { return new Promise(r => setTimeout(r, 5)).then(() => navigator.onLine === false ? { data: null, error: { name: "TypeError", message: "TypeError: Failed to fetch" } } : this.executer()).then(ok, ko); }
    catch(ko) { return this.then(undefined, ko); }
    finally(f) { return this.then(v => { f(); return v; }, e => { f(); throw e; }); }
  }

  /* ---------- fonctions de la base : rpc("…") ; une liste renvoyée se trie et se lit par paquets comme une table ---------- */
  class RequeteFn {
    constructor(nom, args, opts) { this.nom = nom; this.args = args || {}; this.opts = opts || {}; this.tri = []; this.lim = null; this.debut = 0; }
    order(c, o) { this.tri.push({ c, asc: !o || o.ascending !== false, nf: o && o.nullsFirst }); return this; }
    limit(n) { this.lim = n; return this; }
    range(a, b) { this.debut = a; this.lim = b - a + 1; return this; }
    select() { return this; } returns() { return this; } abortSignal() { return this; } throwOnError() { return this; }
    executer() {
      APPELS.push({ rpc: this.nom, debut: this.debut, lim: this.lim });
      const f = (window.__PP_RPC_ABSENTES || []).includes(this.nom) ? null : RPC[this.nom];
      if (!f && (window.__PP_RPC_ABSENTES || []).includes(this.nom)) return ko("Could not find the function public." + this.nom + " in the schema cache", "PGRST202");
      if (!f) { inconnu("rpc " + this.nom); return ko("function " + this.nom + " inconnue du bouchon de test"); }
      const v = f(this.args);
      if (!Array.isArray(v)) return ok(v);
      const d = decouper(v.slice(), this);
      if (d.erreur) return d.erreur;
      const res = ok(d.L); if (d.compte) res.count = d.total;
      return res;
    }
    then(ok, ko) { return new Promise(r => setTimeout(r, 5)).then(() => this.executer()).then(ok, ko); }
    catch(ko) { return this.then(undefined, ko); }
    finally(f) { return this.then(v => { f(); return v; }, e => { f(); throw e; }); }
  }

  /* ---------- stockage (buckets « documents » et « rendus ») ---------- */
  const FICHIER_TEST = "data:text/plain;charset=utf-8," + encodeURIComponent("Fichier fictif (test PhysiquePro)");
  const urlFictive = p => /\.(png|jpe?g)$/i.test(p || "") ? location.origin + "/icon-512.png" : /fiche-test\.pdf$/i.test(p || "") ? location.origin + "/sources/tests/fiche-test.pdf" : /\.webm$/i.test(p || "") ? location.origin + "/sources/tests/oral-test.webm" : FICHIER_TEST;
  const stockage = bucket => {
    const a = (op, data) => { APPELS.push({ bucket, op }); return Promise.resolve(ok(data)); };
    return {
      /* window.__PP_PANNE = n : les n prochains envois échouent comme une coupure de réseau (test de l'envoi fiable) */
      upload: (chemin, f) => { if (window.__PP_PANNE > 0) { window.__PP_PANNE--; APPELS.push({ bucket, op: "upload-panne" }); return Promise.resolve({ data: null, error: { name: "TypeError", message: "Failed to fetch" } }); }
        APPELS.push({ bucket, op: "upload", chemin, taille: f && f.size, type: f && f.type }); return Promise.resolve(ok({ path: chemin, fullPath: bucket + "/" + chemin })); },
      remove: (L) => { APPELS.push({ bucket, op: "remove", chemins: (L || []).slice() }); if (bucket === "rendus") (L || []).forEach(c => RETIRES_STOCKAGE.add(c)); return Promise.resolve(ok((L || []).map(name => ({ name })))); },
      list: () => a("list", []),
      copy: (de, vers) => a("copy", { path: vers }),
      move: (de, vers) => a("move", { path: vers }),
      download: () => a("download", new Blob(["Fichier fictif"], { type: "text/plain" })),
      /* une image fictive (vraie image du site) pour les fichiers .png/.jpg : sert à l'annotation par l'élève ;
         un vrai PDF de 2 pages (sources/tests/fiche-test.pdf) pour un fichier nommé « …fiche-test.pdf » : sert à test-bibliotheques.js */
      /* « chemins » : les fichiers demandés, pour vérifier qu'un fichier mis de côté n'est jamais ouvert (test-fichiers-rendus.js) */
      createSignedUrls: (L) => { APPELS.push({ bucket, op: "createSignedUrls", chemins: (L || []).slice() }); return Promise.resolve(ok((L || []).map(p => ({ path: p, signedUrl: urlFictive(p) })))); },
      createSignedUrl: (p) => { APPELS.push({ bucket, op: "createSignedUrl", chemins: [p] }); return Promise.resolve(ok({ signedUrl: urlFictive(p) })); },
      getPublicUrl: () => ({ data: { publicUrl: FICHIER_TEST } })
    };
  };

  /* ---------- connexion simulée ---------- */
  let session = MOI ? { access_token: "jeton-factice", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(T0 / 1000) + 3600, refresh_token: "factice",
    user: { id: MOI.id, email: MOI.email, aud: "authenticated", role: "authenticated", app_metadata: { provider: "azure" }, user_metadata: { full_name: MOI.nom } } } : null;
  const ecouteurs = [];
  const auth = {
    getSession: async () => ok({ session }),
    getUser: async () => ok({ user: session ? session.user : null }),
    refreshSession: async () => ok({ session, user: session && session.user }),
    onAuthStateChange: cb => { ecouteurs.push(cb); return { data: { subscription: { unsubscribe() { const i = ecouteurs.indexOf(cb); if (i >= 0) ecouteurs.splice(i, 1); } } } }; },
    signInWithOAuth: async () => { APPELS.push({ auth: "signInWithOAuth" }); return ok({ provider: "azure", url: null }); },
    signOut: async () => { APPELS.push({ auth: "signOut" }); session = null; ecouteurs.slice().forEach(cb => { try { cb("SIGNED_OUT", null); } catch (_) {} }); return { error: null }; }
  };

  /* direct (« realtime ») : le site s'abonne avec .on("postgres_changes", { event, table }, fonction) ; un test fait arriver
     une ligne comme le ferait Supabase avec window.__PP_BOUCHON.direct("INSERT", "chat_messages", ligne) */
  const DIRECT = [];
  const direct = (evenement, table, ligne) => DIRECT.filter(d => d.type === "postgres_changes" && d.filtre.table === table && (d.filtre.event === evenement || d.filtre.event === "*"))
    .map(d => d.fn(evenement === "DELETE" ? { eventType: evenement, old: ligne } : { eventType: evenement, new: ligne })).length;
  window.supabase = {
    createClient: () => ({
      auth,
      from: t => new Requete(t),
      rpc: (nom, args, opts) => new RequeteFn(nom, args, opts),
      functions: { invoke: async (nom, o) => { APPELS.push({ fonction: nom }); const b = (o && o.body) || {}; return ok(b.action === "cle" ? { cle: "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U" } : { envoyes: 0, eleves: 0, appareils: 0 }); } },
      storage: { from: stockage },
      channel: () => { APPELS.push({ canal: "realtime" }); const c = { on: (type, filtre, fn) => { if (typeof fn === "function") DIRECT.push({ type, filtre: filtre || {}, fn }); return c; }, subscribe: () => c, unsubscribe: () => Promise.resolve("ok") }; return c; },
      removeChannel: () => Promise.resolve("ok")
    })
  };
  /* un test peut ajouter ses propres données fictives avant le démarrage du site :
     window.__PP_DONNEES = DB => { … } posé par addInitScript (voir test-bibliotheques.js) */
  if (typeof window.__PP_DONNEES === "function") window.__PP_DONNEES(DB);
  window.__PP_BOUCHON = { role, DB, direct };
})();
