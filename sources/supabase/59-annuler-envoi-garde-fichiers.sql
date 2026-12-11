-- =====================================================================
-- PhysiquePro · ÉTAPE 59 : « Annuler l'envoi » garde les fichiers déjà
-- déposés (demande de Jalal du 11/12/2026)
--
-- Avant : un élève rend son devoir avec un PDF, puis clique « Annuler
-- l'envoi » pour ajouter ou changer un fichier : son premier PDF
-- disparaissait. Le site l'effaçait du stockage ; et s'il était déjà
-- rangé dans le OneDrive du professeur, l'élève ne pouvait plus le
-- citer dans son nouvel envoi (la base refuse, depuis le script 55, tout
-- fichier OneDrive écrit par un élève).
--
-- Maintenant : après « Annuler l'envoi », le site remet sous les yeux de
-- l'élève les fichiers de l'envoi annulé ; ils repartent avec le nouvel
-- envoi, sauf ceux que l'élève retire lui-même.
--  1. La corbeille note QUI a retiré chaque ligne (colonne supprime_par) :
--     on distingue ainsi l'élève qui annule son envoi du professeur qui
--     « marque comme non rendu » (dans ce cas, rien n'est remis).
--  2. pp_fichiers_annules(devoir) : les fichiers du dernier envoi que
--     l'élève connecté a lui-même annulé pour ce devoir (moins de 30
--     jours, pas d'envoi en cours). Un fichier du stockage n'est remis
--     que s'il y est encore, et seulement s'il est dans le dossier de
--     l'élève ; un fichier OneDrive, seulement avec une adresse Microsoft.
--     Un élève ne voit jamais rien d'un autre élève.
--  3. Le contrôle des fichiers d'un envoi (script 55) accepte un fichier
--     OneDrive écrit par un élève SEULEMENT s'il figure, à l'identique,
--     dans un envoi que ce même élève a lui-même annulé pour ce devoir.
--     Tout autre fichier OneDrive reste refusé.
-- Aucune donnée n'est touchée. Le professeur et l'administrateur de la
-- base ne sont jamais bloqués. À relancer ensuite : 29 et 30.
-- Ce script peut être relancé sans risque.
-- =====================================================================
begin;

-- 1. qui a retiré la ligne (rempli tout seul ; vide pour les lignes d'avant ce script et pour l'administrateur de la base)
alter table public.corbeille add column if not exists supprime_par uuid default auth.uid();
create index if not exists corbeille_rendus_par on public.corbeille (supprime_par) where table_nom = 'rendus';

-- 2. fichiers de l'envoi annulé par l'élève connecté
create or replace function public.pp_fichiers_annules(p_devoir bigint) returns jsonb
language sql stable security definer set search_path = '' as $$
  with moi as (select (select auth.uid()) as uid),
  dernier as (
    select c.ligne from public.corbeille c, moi
     where moi.uid is not null
       and c.table_nom = 'rendus' and c.restaure_le is null
       and c.supprime_par = moi.uid
       and c.supprime_le > now() - interval '30 days'
       and c.ligne ->> 'devoir_id' = p_devoir::text
       and c.ligne ->> 'auteur' = moi.uid::text
     order by c.id desc limit 1)
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
           'chemin', case when jsonb_typeof(f -> 'chemin') = 'string' then f -> 'chemin' end,
           'nom', case when jsonb_typeof(f -> 'nom') = 'string' then to_jsonb(left(f ->> 'nom', 200)) end,
           'taille', case when jsonb_typeof(f -> 'taille') = 'number' then f -> 'taille' end,
           'od', case when jsonb_typeof(f -> 'od') = 'object' then jsonb_build_object('id', f -> 'od' -> 'id', 'web', f -> 'od' -> 'web') end))
         order by t.n), '[]'::jsonb)
    from dernier d, moi
    cross join lateral jsonb_array_elements(case when jsonb_typeof(d.ligne -> 'fichiers') = 'array' then d.ligne -> 'fichiers' else '[]'::jsonb end)
      with ordinality as t(f, n)
   where not exists (select 1 from public.rendus r where r.devoir_id = p_devoir and r.auteur = moi.uid)
     and jsonb_typeof(f) = 'object'
     and (
       (jsonb_typeof(f -> 'chemin') = 'string' and not f ? 'od'
        and ((f ->> 'chemin') ~ ('^' || p_devoir::text || '/' || moi.uid::text || '/[^/\\]+$')) is true
        and (f ->> 'chemin') !~* '/(\.|%2e)+$'
        and exists (select 1 from storage.objects o where o.bucket_id = 'rendus' and o.name = f ->> 'chemin'))
       or
       (not f ? 'chemin' and jsonb_typeof(f -> 'od') = 'object'
        and jsonb_typeof(f -> 'od' -> 'id') = 'string' and length(f -> 'od' ->> 'id') between 1 and 300
        and jsonb_typeof(f -> 'od' -> 'web') = 'string' and length(f -> 'od' ->> 'web') <= 2000
        and (f -> 'od' ->> 'web') ~* '^https://([a-z0-9-]+\.)*(sharepoint\.com|onedrive\.live\.com|1drv\.ms)(/|$)'))
$$;
revoke all on function public.pp_fichiers_annules(bigint) from public, anon;
grant execute on function public.pp_fichiers_annules(bigint) to authenticated;

-- 3. contrôle des fichiers d'un envoi (script 55), avec l'exception des fichiers OneDrive d'un envoi annulé par l'élève lui-même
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
       or (f ? 'nom' and jsonb_typeof(f -> 'nom') is distinct from 'string') then
      raise exception 'Fichier refusé : il doit être déposé dans ton propre dossier, pour ce devoir.';
    end if;
    if f ? 'od' then
      -- fichier déjà rangé dans OneDrive : seulement s'il vient d'un envoi que cet élève a lui-même annulé, pour ce devoir
      if f ? 'chemin'
         or jsonb_typeof(f -> 'od') is distinct from 'object'
         or jsonb_typeof(f -> 'od' -> 'id') is distinct from 'string'
         or jsonb_typeof(f -> 'od' -> 'web') is distinct from 'string'
         or new.auteur is distinct from (select auth.uid())
         or not exists (select 1 from public.corbeille c
                         where c.table_nom = 'rendus' and c.restaure_le is null
                           and c.supprime_par = (select auth.uid())
                           and c.ligne ->> 'devoir_id' = new.devoir_id::text
                           and c.ligne ->> 'auteur' = new.auteur::text
                           and jsonb_typeof(c.ligne -> 'fichiers') = 'array'
                           and c.ligne -> 'fichiers' @> jsonb_build_array(jsonb_build_object('od', f -> 'od'))) then
        raise exception 'Fichier refusé : il doit être déposé dans ton propre dossier, pour ce devoir.';
      end if;
    elsif jsonb_typeof(f -> 'chemin') is distinct from 'string'
       or length(f ->> 'chemin') > 300
       or ((f ->> 'chemin') ~ ('^' || new.devoir_id::text || '/' || new.auteur::text || '/[^/\\]+$')) is not true
       or (f ->> 'chemin') ~* '/(\.|%2e)+$' then
      raise exception 'Fichier refusé : il doit être déposé dans ton propre dossier, pour ce devoir.';
    end if;
  end loop;
  return new;
end $$;
revoke all on function public.pp_rendu_fichiers() from public, anon, authenticated;

commit;

-- Vérification : 1 ligne attendue, « oui » dans les quatre colonnes.
select
  case when exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'corbeille' and column_name = 'supprime_par') then 'oui' else 'NON' end as corbeille_note_qui,
  case when to_regprocedure('public.pp_fichiers_annules(bigint)') is not null then 'oui' else 'NON' end as fonction_presente,
  case when not has_function_privilege('anon', 'public.pp_fichiers_annules(bigint)', 'execute') then 'oui' else 'NON' end as ferme_aux_visiteurs,
  case when (select prosrc from pg_proc where oid = 'public.pp_rendu_fichiers()'::regprocedure) like '%supprime_par%' then 'oui' else 'NON' end as controle_a_jour;
