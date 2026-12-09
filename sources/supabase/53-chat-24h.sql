-- PhysiquePro · étape 53 (09/12/2026) : Discussion ouverte 24 h sur 24, 7 jours sur 7
-- Demande de Jalal (09/12/2026, 22 h 13 à Beyrouth) : « ouvrir le chat dans tous les cours pendant 24 h, du lundi au dimanche ».
-- Le script 51 fermait l'écriture aux élèves de 21 h à 7 h (heure de Beyrouth) par la fonction pp_chat_nuit(),
-- utilisée par le déclencheur pp_chat_avant_envoi et par la règle chat_envoi. Elle répond maintenant toujours « non » :
-- les élèves inscrits peuvent écrire à toute heure ; rien d'autre ne change (inscription, privé prof ↔ élève seulement,
-- tailles, droits). Pour refermer la nuit un jour : relancer le bloc pp_chat_nuit du script 51.
-- Numéro 53 : le 52 est réservé par un autre travail du 09/12/2026.

create or replace function public.pp_chat_nuit() returns boolean
language sql stable set search_path = '' as $$
  select false
$$;
revoke all on function public.pp_chat_nuit() from public, anon;
grant execute on function public.pp_chat_nuit() to authenticated;

-- contrôle (à 22 h comme à 14 h) : doit répondre false
select public.pp_chat_nuit() as fermee_la_nuit;
