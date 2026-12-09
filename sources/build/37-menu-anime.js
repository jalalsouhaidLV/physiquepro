/* ==========================================================================
   Menu de gauche : icônes animées (01/12/2026, demande de Jalal)
   Chaque icône bouge selon ce qu'elle propose (cartes qui se retournent,
   électrons qui tournent, règle qui mesure, touches qui s'enfoncent…).
   Une petite vague passe dans le menu à l'ouverture puis toutes les 14 s ;
   au survol (ordinateur) l'icône rejoue son geste. Animations en CSS
   (app.css, « ia- »), coupées si l'appareil demande moins d'animations.
   Les icônes du reste du site (IC) ne changent pas.
   ========================================================================== */
const IA = {
  home: '<path class="ia-saut" d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/><circle class="ia-jour" cx="8.5" cy="14.8" r="1.3" fill="currentColor" stroke="none"/>',
  week: '<rect class="ia-col" x="3.9" y="5.9" width="5.1" height="12.2" fill="currentColor" stroke="none"/><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M9 5v14M15 5v14"/>',
  note: '<path d="M5 3h14v12l-6 6H5z"/><path d="M13 21v-6h6"/><path pathLength="1" class="ia-trait" d="M8 7.5h8"/><path pathLength="1" class="ia-trait" style="--k:.25s" d="M8 11h5"/>',
  todo: '<path d="M9 6h11M9 12h11M9 18h11"/><path pathLength="1" class="ia-coche" d="M4 6l1 1 2-2"/><path pathLength="1" class="ia-coche" style="--k:.25s" d="M4 12l1 1 2-2"/><path pathLength="1" class="ia-coche" style="--k:.5s" d="M4 18l1 1 2-2"/>',
  urgent: '<g class="ia-alerte"><path d="M12 3l9.5 16.5h-19z"/><path class="ia-clign" d="M12 10v4.5M12 17.2v.1"/></g>',
  rdv: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/><path pathLength="1" class="ia-coche" d="M9.5 15l2 2 3.5-4"/>',
  mail: '<rect x="3" y="6" width="18" height="13" rx="2"/><path class="ia-lettre" d="M7 9V4h10v5"/><path class="ia-rabat" d="M3.5 7l8.5 6.5L20.5 7"/>',
  archive: '<rect class="ia-couv" x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9M10 13h4"/>',
  links: '<path class="ia-mail1" d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1"/><path class="ia-mail2" d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
  cards: '<path class="ia-dos" d="M8 3h11a2 2 0 0 1 2 2v13"/><g class="ia-carte"><rect x="3" y="6" width="13" height="15" rx="2"/><path class="ia-recto" d="M7 11.5h5M7 15h3"/></g>',
  atom: '<circle class="ia-noyau" cx="12" cy="12" r="1.6"/><g class="ia-orbites"><ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/><circle cx="22" cy="12" r="1.25" fill="currentColor" stroke="none"/><circle cx="7" cy="20.66" r="1.25" fill="currentColor" stroke="none"/><circle cx="7" cy="3.34" r="1.25" fill="currentColor" stroke="none"/></g>',
  ruler: '<path d="M3 17 17 3l4 4L7 21z"/><path pathLength="1" class="ia-grad" d="M7 13l2 2"/><path pathLength="1" class="ia-grad" style="--k:.2s" d="M10 10l2 2"/><path pathLength="1" class="ia-grad" style="--k:.4s" d="M13 7l2 2"/><circle class="ia-curseur" cx="8" cy="18" r="1.2" fill="currentColor" stroke="none"/>',
  tools: '<g class="ia-cle"><path d="M14 6a4 4 0 0 0 5 5l-8 8a2 2 0 0 1-3-3z"/><path d="M5 5l4 4"/></g>',
  clavier: '<rect x="2" y="6" width="20" height="12" rx="2"/><path class="ia-touche" d="M6 10h.01"/><path class="ia-touche" style="--k:.45s" d="M10 10h.01"/><path class="ia-touche" style="--k:.15s" d="M14 10h.01"/><path class="ia-touche" style="--k:.6s" d="M18 10h.01"/><path class="ia-touche" style="--k:.3s" d="M6 14h.01"/><path class="ia-touche" style="--k:.75s" d="M18 14h.01"/><path class="ia-touche" style="--k:.9s" d="M9 14h6"/>',
  gear: '<g class="ia-rouage"><circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7 7 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z"/></g>',
  phone: '<g class="ia-vibre"><rect x="7" y="2.5" width="10" height="19" rx="2.2"/><path d="M11 18.5h2"/></g>',
  flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/><path d="M7.5 15h9"/><circle class="ia-bulle" cx="11" cy="17.5" r=".9" fill="currentColor" stroke="none"/><circle class="ia-bulle" style="--k:.4s" cx="13.6" cy="18" r=".7" fill="currentColor" stroke="none"/>',
  chat: '<path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-9l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/><g class="ia-bulle"><path d="M8 11h.01"/><path d="M12 11h.01"/><path d="M16 11h.01"/></g>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><g class="ia-salut"><circle cx="17" cy="9" r="2.5"/><path d="M16 14c2.8 0 5 2.2 5 5"/></g>'
};
/* n = rang de l'icône dans le menu : décale la vague d'une icône à l'autre */
function iconMenu(k, n){
  if (!IA[k]) return icon(k);
  return `<svg class="i ia ia-${k}" viewBox="0 0 24 24" aria-hidden="true" style="--d:${((n || 0) * 0.14).toFixed(2)}s">${IA[k]}</svg>`;
}
