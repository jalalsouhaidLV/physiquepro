-- =====================================================================
-- PhysiquePro · ÉTAPE 55 : un fichier rendu ne peut plus être échangé
-- après l'envoi (audit complet du 09/12/2026, point 5)
--
-- Avant : tant que le devoir était ouvert, un élève habile pouvait, avec
-- des commandes techniques et son propre compte, retirer un fichier déjà
-- rendu de son dossier puis en déposer un autre à la même adresse. La
-- date de remise ne bougeait pas. Il pouvait aussi déclarer dans son
-- travail un fichier qui n'était pas dans son dossier, et retirer de son
-- dossier ce que le professeur y avait déposé pour lui (copie annotée,
-- commentaire vocal, photo d'une réponse).
--
-- Maintenant :
--  1. un fichier cité dans un travail rendu, ou joint à un message privé
--     déjà envoyé, ne peut plus être retiré ni redéposé par l'élève (pour
--     un travail, il doit d'abord annuler son envoi, ce que le site fait
--     déjà dans cet ordre) ;
--  2. un élève ne retire de son dossier que les fichiers qu'il a déposés
--     lui-même : ceux du professeur restent ;
--  3. un élève ne peut déclarer dans son travail que des fichiers rangés
--     dans SON dossier, pour CE devoir.
-- Le professeur n'est jamais bloqué, l'administrateur de la base non plus
-- (éditeur SQL, restauration). L'envoi normal, l'annulation, les photos
-- des commentaires privés et le rangement dans OneDrive ne changent pas.
-- Aucune donnée n'est touchée ; les travaux déjà rendus ne sont pas
-- revérifiés ici (le site met de côté, depuis le 10/12/2026, tout fichier
-- cité hors du dossier de son auteur). À relancer ensuite : 29 et 30.
-- Ce script peut être relancé sans risque.
-- =====================================================================
begin;

-- vrai si ce fichier du stockage « rendus » a été remis au professeur : cité dans un travail rendu,
-- ou joint à un message privé. Ne répond que pour le professeur, pour le dossier de celui qui demande,
-- ou pour l'administrateur de la base (aucun compte connecté) : un élève n'apprend rien sur le dossier d'un autre.
create or replace function public.fichier_rendu(chemin text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when split_part(chemin, '/', 1) !~ '^[0-9]{1,18}$' then false
    when not (public.est_prof() or (select auth.uid()) is null or split_part(chemin, '/', 2) = (select auth.uid())::text) then false
    else exists (select 1 from public.rendus r
                 where r.devoir_id = split_part(chemin, '/', 1)::bigint
                   and r.fichiers @> jsonb_build_array(jsonb_build_object('chemin', chemin)))
      or exists (select 1 from public.commentaires_prives c
                 where c.devoir_id = split_part(chemin, '/', 1)::bigint
                   and c.photo ->> 'chemin' = chemin)
  end
$$;
revoke all on function public.fichier_rendu(text) from public, anon;
grant execute on function public.fichier_rendu(text) to authenticated;

-- 1 et 2. stockage : l'élève ne retire que ce qu'il a déposé lui-même (owner_id), et jamais un fichier déjà remis ;
--         il ne redépose pas non plus un fichier déjà remis
alter policy "rendus : suppression" on storage.objects
  using (bucket_id = 'rendus' and (
    public.est_prof()
    or ((storage.foldername(name))[2] = auth.uid()::text
        and owner_id = auth.uid()::text
        and (storage.foldername(name))[1] ~ '^[0-9]+$'
        and public.devoir_ouvert(((storage.foldername(name))[1])::bigint)
        and not public.fichier_rendu(name))));

alter policy "rendus : depot eleve" on storage.objects
  with check (bucket_id = 'rendus'
    and (storage.foldername(name))[2] = auth.uid()::text
    and (storage.foldername(name))[1] ~ '^[0-9]+$'
    and public.devoir_ouvert(((storage.foldername(name))[1])::bigint)
    and public.dans_classe(public.classe_du_devoir(((storage.foldername(name))[1])::bigint))
    and not public.fichier_rendu(name));

-- 3. travaux rendus : la liste des fichiers envoyée par un élève est vérifiée à l'arrivée
--    (chaque fichier : dans le dossier « devoir / élève », un nom simple, sans « / » ni « \ », pas seulement des points)
create or replace function public.pp_rendu_fichiers() returns trigger
language plpgsql security definer set search_path = '' as $$
declare f jsonb;
begin
  -- jamais bloqués : le professeur, et l'administrateur de la base (aucun compte connecté : éditeur SQL, restauration)
  if public.est_prof() or (select auth.uid()) is null then return new; end if;
  if jsonb_typeof(new.fichiers) is distinct from 'array' or jsonb_array_length(new.fichiers) > 100
     or length(new.fichiers::text) > 60000 then
    raise exception 'Liste de fichiers refusée.';
  end if;
  for f in select e from jsonb_array_elements(new.fichiers) as t(e) loop
    if jsonb_typeof(f) is distinct from 'object'
       or jsonb_typeof(f -> 'chemin') is distinct from 'string'
       or length(f ->> 'chemin') > 300
       or ((f ->> 'chemin') ~ ('^' || new.devoir_id::text || '/' || new.auteur::text || '/[^/\\]+$')) is not true
       or (f ->> 'chemin') ~* '/(\.|%2e)+$'
       or (f ? 'nom' and jsonb_typeof(f -> 'nom') is distinct from 'string')
       or f ? 'od' then
      raise exception 'Fichier refusé : il doit être déposé dans ton propre dossier, pour ce devoir.';
    end if;
  end loop;
  return new;
end $$;
revoke all on function public.pp_rendu_fichiers() from public, anon, authenticated;

create or replace trigger pp_rendu_fichiers before insert on public.rendus
  for each row execute function public.pp_rendu_fichiers();

commit;

-- Vérification : 1 ligne attendue, « oui » dans les neuf colonnes.
-- Les trois dernières sont des informations sur ce qui existe déjà (elles ne lisent que des nombres) :
-- si l'une ne dit pas « oui », rien n'est cassé, mais il faut le signaler (le nombre est entre parenthèses).
--   anciens_travaux_a_leur_place : aucun travail déjà rendu ne cite un fichier hors du dossier de son auteur ;
--   fichiers_avec_deposant       : chaque fichier du stockage « rendus » porte le numéro de celui qui l'a déposé ;
--   onedrive_un_seul_site        : les fichiers rangés dans OneDrive sont tous à la même adresse de site (celle du professeur).
select
  case when (select qual from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'rendus : suppression') like '%fichier_rendu%' then 'oui' else 'NON' end as retrait_protege,
  case when (select qual from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'rendus : suppression') like '%owner_id%' then 'oui' else 'NON' end as retrait_reserve_au_deposant,
  case when (select with_check from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'rendus : depot eleve') like '%fichier_rendu%' then 'oui' else 'NON' end as depot_protege,
  case when (select prosrc from pg_proc where oid = 'public.fichier_rendu(text)'::regprocedure) like '%commentaires_prives%' then 'oui' else 'NON' end as photos_des_messages_protegees,
  case when exists (select 1 from pg_trigger t where t.tgrelid = 'public.rendus'::regclass and t.tgname = 'pp_rendu_fichiers' and not t.tgisinternal) then 'oui' else 'NON' end as liste_verifiee,
  case when not has_function_privilege('anon', 'public.fichier_rendu(text)', 'execute') then 'oui' else 'NON' end as ferme_aux_visiteurs,
  (select case when count(*) = 0 then 'oui' else 'A REGARDER (' || count(*) || ')' end
     from public.rendus r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.fichiers) = 'array' then r.fichiers else '[]'::jsonb end) as t(f)
    where jsonb_typeof(f) = 'object' and f ? 'chemin'
      and ((f ->> 'chemin') ~ ('^' || r.devoir_id::text || '/' || r.auteur::text || '/[^/\\]+$')) is not true) as anciens_travaux_a_leur_place,
  (select case when count(*) = 0 then 'oui' else 'A REGARDER (' || count(*) || ')' end
     from storage.objects o where o.bucket_id = 'rendus' and o.owner_id is null) as fichiers_avec_deposant,
  (select case when count(distinct lower(substring(f -> 'od' ->> 'web' from '^https?://([^/?#]+)'))) <= 1 then 'oui'
               else 'A REGARDER (' || count(distinct lower(substring(f -> 'od' ->> 'web' from '^https?://([^/?#]+)'))) || ' sites)' end
     from public.rendus r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.fichiers) = 'array' then r.fichiers else '[]'::jsonb end) as t(f)
    where jsonb_typeof(f) = 'object' and jsonb_typeof(f -> 'od') = 'object') as onedrive_un_seul_site;
