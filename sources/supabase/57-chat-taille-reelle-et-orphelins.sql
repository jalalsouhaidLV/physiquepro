-- =====================================================================
-- PhysiquePro · ÉTAPE 57 : Discussion, taille réelle des fichiers et
-- ménage des fichiers sans message (audit complet du 09/12/2026, petit point 8)
--
-- Avant : la limite de 10 Mo par fichier pour les élèves était vérifiée
-- sur la taille ANNONCÉE par le site, pas sur le fichier réellement
-- déposé (le stockage accepte jusqu'à 50 Mo, la limite du professeur).
-- Et un fichier déposé sans qu'aucun message ne le cite (envoi refusé,
-- page fermée en cours d'envoi, ou élève qui contourne le site) restait
-- pour toujours dans le stockage.
--
-- Maintenant :
--  1. quand un élève envoie un message avec un fichier, la base lit la
--     VRAIE taille du fichier dans le stockage : plus de 10 Mo, ou
--     fichier absent, le message est refusé ;
--  2. une nouvelle fonction donne au ménage de nuit la liste des fichiers
--     de la Discussion qu'aucun message ne cite depuis plus d'un jour ;
--     la fonction serveur pp-chat (version 3) les retire.
-- Rien ne change pour le professeur (50 Mo). Aucune donnée n'est touchée
-- par ce script. À relancer ensuite : 29, 30 et 51-test-chat.
-- =====================================================================
begin;

-- 1. le contrôle avant l'envoi d'un message (script 51) lit maintenant la vraie taille du fichier
create or replace function public.pp_chat_avant_envoi()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_prof boolean := public.est_prof(); v_taille bigint; v_trouve boolean;
begin
  new.auteur  := auth.uid();
  new.de_prof := v_prof;
  new.cree_le := now();
  new.fichier_efface := false;
  if new.auteur is null then raise exception 'non connecté'; end if;
  if v_prof then
    new.auteur_nom := coalesce((select nom from public.profiles where id = new.auteur), '');
    if new.eleve is not null and not public.pp_chat_eleve_inscrit(new.classe_id, new.eleve) then
      raise exception 'cet élève n''est pas inscrit à ce cours';
    end if;
  else
    if not public.dans_classe(new.classe_id) then raise exception 'tu n''es pas inscrit à ce cours'; end if;
    if exists (select 1 from public.classes where id = new.classe_id and archive) then raise exception 'ce cours est archivé'; end if;
    if new.eleve is not null and new.eleve <> new.auteur then raise exception 'conversation privée seulement avec le professeur'; end if;
    if public.pp_chat_nuit() then raise exception 'La discussion est fermée de 21 h à 7 h.'; end if;
    if coalesce(new.fichier_taille, 0) > 10485760 then raise exception 'Fichier trop lourd (10 Mo au maximum).'; end if;
    if coalesce(new.oral_secondes, 0) > 125 then raise exception 'Message oral trop long (2 minutes au maximum).'; end if;
    if new.fichier_chemin is not null and split_part(new.fichier_chemin, '/', 3) <> new.auteur::text then raise exception 'fichier invalide'; end if;
    new.auteur_nom := coalesce((select nom from public.inscriptions where classe_id = new.classe_id and email = public.mon_email()),
                               (select nom from public.profiles where id = new.auteur), '');
  end if;
  -- le fichier doit être rangé dans le dossier de CETTE conversation
  if new.fichier_chemin is not null and split_part(new.fichier_chemin, '/', 1) || '/' || split_part(new.fichier_chemin, '/', 2)
       <> new.classe_id || '/' || coalesce(new.eleve::text, 'classe') then
    raise exception 'fichier rangé au mauvais endroit';
  end if;
  -- étape 57 : pour un élève, la vraie taille du fichier est lue dans le stockage (la taille annoncée par le site ne suffit pas)
  if not v_prof and new.fichier_chemin is not null then
    select true, nullif(o.metadata ->> 'size', '')::bigint into v_trouve, v_taille
      from storage.objects o where o.bucket_id = 'chat' and o.name = new.fichier_chemin;
    if v_trouve is not true then raise exception 'Fichier introuvable : envoie-le de nouveau.'; end if;
    if coalesce(v_taille, 0) > 10485760 then raise exception 'Fichier trop lourd (10 Mo au maximum).'; end if;
    if v_taille is not null then new.fichier_taille := v_taille; end if;
  end if;
  return new;
end $$;
revoke all on function public.pp_chat_avant_envoi() from public, anon, authenticated;

-- 2. fichiers de la Discussion qu'aucun message ne cite, déposés depuis plus d'un jour (pour le ménage de nuit)
create or replace function public.pp_chat_fichiers_sans_message(p_max int default 200)
returns setof text language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o
  where o.bucket_id = 'chat' and o.created_at < now() - interval '1 day'
    and not exists (select 1 from public.chat_messages m where m.fichier_chemin = o.name)
  order by o.created_at
  limit greatest(1, least(coalesce(p_max, 200), 1000))
$$;
revoke all on function public.pp_chat_fichiers_sans_message(int) from public, anon, authenticated;
grant execute on function public.pp_chat_fichiers_sans_message(int) to service_role;

commit;

-- Vérification : 1 ligne attendue, « oui » dans les trois colonnes
select
  case when (select prosrc from pg_proc where oid = 'public.pp_chat_avant_envoi()'::regprocedure) like '%vraie taille%' then 'oui' else 'NON' end as taille_reelle_verifiee,
  case when has_function_privilege('service_role', 'public.pp_chat_fichiers_sans_message(int)', 'execute') then 'oui' else 'NON' end as menage_possible,
  case when not has_function_privilege('authenticated', 'public.pp_chat_fichiers_sans_message(int)', 'execute')
        and not has_function_privilege('anon', 'public.pp_chat_fichiers_sans_message(int)', 'execute') then 'oui' else 'NON' end as liste_reservee_au_serveur;
