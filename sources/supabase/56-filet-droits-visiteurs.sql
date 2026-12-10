-- =====================================================================
-- PhysiquePro · ÉTAPE 56 : filet de sécurité sur les droits d'office
-- des visiteurs (audit complet du 09/12/2026, petit point 9)
--
-- Avant : par réglage d'origine de Supabase, toute nouvelle table,
-- fonction ou séquence créée dans la base recevait d'office des droits
-- pour les visiteurs non connectés (rôle « anon »). Chaque script les
-- retirait à la main (règle du 30/10/2026). Un oubli dans un futur script
-- n'aurait pas été rattrapé. Les 19 séquences (compteurs de numéros)
-- portaient encore ces droits, sans effet aujourd'hui puisque aucune
-- table n'est ouverte aux visiteurs.
--
-- Maintenant : plus aucun droit d'office pour les visiteurs sur les
-- futurs objets créés par les scripts (rôle « postgres », le seul que
-- nous utilisons), et les droits inutiles des séquences sont retirés.
-- Rien ne change pour les élèves connectés ni pour le professeur. Les
-- deux fonctions ouvertes aux visiteurs, et voulues ainsi, ne sont pas
-- touchées : pp_accueil_public (page publique) et pp_ping (maintien en
-- éveil). Aucune donnée n'est touchée. À relancer ensuite : 29 et 30.
-- =====================================================================
begin;

alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke all on sequences from anon;
alter default privileges for role postgres in schema public revoke all on functions from anon;

revoke all on all sequences in schema public from anon;

commit;

-- Vérification : 1 ligne attendue, « oui » partout et « pp_accueil_public, pp_ping » dans la dernière colonne
select
  case when not exists (select 1 from pg_default_acl d join pg_namespace n on n.oid = d.defaclnamespace, aclexplode(d.defaclacl) a
                        where n.nspname = 'public' and d.defaclrole = 'postgres'::regrole and a.grantee = 'anon'::regrole) then 'oui' else 'NON' end as plus_de_droit_d_office,
  case when not exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace, aclexplode(c.relacl) a
                        where n.nspname = 'public' and c.relkind = 'S' and a.grantee in (0, 'anon'::regrole)) then 'oui' else 'NON' end as sequences_fermees,
  case when not exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace, aclexplode(c.relacl) a
                        where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm', 'f') and a.grantee in (0, 'anon'::regrole)) then 'oui' else 'NON' end as tables_fermees,
  (select string_agg(p.proname, ', ' order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')) as fonctions_ouvertes_aux_visiteurs;
