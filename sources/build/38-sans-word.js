/* ==========================================================================
   Pas de fichier Word dans les travaux rendus (règle de Jalal, 01/12/2026)
   Un élève peut rendre tout format (PDF, photo, vidéo, son, STL…) sauf Word
   (.doc, .docx, .docm, .dot, .dotx, .dotm). Le fichier est écarté dès qu'il
   arrive (choix d'un fichier, travail retrouvé sur le téléphone, partage
   Android) et une dernière vérification a lieu au moment de « Rendre ».
   La copie Word modifiable (OneDrive, « Copies élèves ») n'est pas touchée :
   elle n'est jamais envoyée comme rendu, le prof la voit dans son OneDrive.
   ========================================================================== */
function estWord(f){
  if (!f) return false;
  return /\.(docx?|docm|dotx?|dotm)$/i.test(String(f.name || "").trim())
    || /msword|wordprocessingml|ms-word/i.test(String(f.type || ""));
}
/* garde les fichiers acceptés ; s'il y avait un Word, explique pourquoi il n'a pas été ajouté */
function sansWord(liste, expliquer = true){
  const L = [...(liste || [])], w = L.filter(estWord);
  if (w.length && expliquer) { S.modal = { kind: "pasword", noms: w.map(f => f.name || "fichier") }; setTimeout(() => render(), 0); }
  return L.filter(f => !estWord(f));
}
VUES_MODAL.pasword = m => ({ foot: false, body: `<h2>${icon("devoir")} Pas de fichier Word</h2>
  <p style="margin:0">${m.copie ? "Ta copie Word ne peut pas être rendue telle quelle : ton professeur n'accepte pas les fichiers Word." : `${(m.noms || []).map(n => `« <b>${esc(n)}</b> »`).join(", ")} ${(m.noms || []).length > 1 ? "n'ont pas été ajoutés" : "n'a pas été ajouté"} : ton professeur n'accepte pas les fichiers Word.`}</p>
  <p style="margin:0"><b>Enregistre ton travail en PDF</b>, puis dépose le PDF.</p>
  <ul class="paswordaide">
    <li><b>Sur ordinateur (Word)</b> : Fichier → Enregistrer sous → choisis <b>PDF</b>.</li>
    <li><b>Sur téléphone (appli Word)</b> : touche les trois points <b>⋯</b> → Exporter (ou Partager) → <b>PDF</b>.</li>
    <li><b>Word en ligne</b> : Fichier → Exporter → Télécharger au format <b>PDF</b>.</li>
  </ul>
  <p class="muted" style="margin:0;font-size:.85rem">Photos, PDF, vidéos, sons et autres fichiers sont acceptés.</p>
  <div style="display:flex;justify-content:flex-end"><button class="btn" data-act="mclose">J'ai compris</button></div>` });
