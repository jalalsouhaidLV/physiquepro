-- =====================================================================
-- PhysiquePro · ÉTAPE 52 : ménage du journal des tâches automatiques (09/12/2026)
-- Audit complet du 09/12/2026, point 2.
-- La base note chaque passage d'une tâche planifiée dans la table
-- cron.job_run_details. La tâche « pp-urgent-filet » (étape 48) passe chaque
-- minute : 1 440 lignes par jour, et rien n'efface jamais ce journal
-- (38 875 lignes et 31 Mo le 09/12/2026, sur une base de 51 Mo ; l'offre
-- gratuite de Supabase passe en lecture seule au-delà de 500 Mo).
-- Ce script :
--   1. efface tout de suite les lignes du journal de plus de 7 jours ;
--   2. programme le même ménage chaque dimanche à 3 h 15 UTC
--      (tâche « pp-cron-menage ») ;
--   3. affiche le résultat (lignes restantes, taille, tâches planifiées).
-- Les 7 derniers jours restent lisibles pour chercher une panne récente.
-- Aucune donnée du site (élèves, notes, travaux, messages) n'est touchée :
-- le script ne lit et n'écrit que dans le journal de pg_cron.
-- La place déjà prise n'est pas rendue tout de suite : elle est réutilisée,
-- et le journal cesse de grossir.
-- Le script contient « delete » : le connecteur Supabase le refuse, il se
-- lance donc dans l'éditeur SQL de Supabase, depuis le Chrome de Jalal.
-- Droits et règles RLS inchangés : inutile de relancer 29 et 30.
-- Peut être relancé sans risque (la tâche est remplacée si elle existe déjà).
-- =====================================================================
begin;

-- 1. le ménage tout de suite (une ligne sans heure de fin est jugée sur son heure de début)
delete from cron.job_run_details
 where coalesce(end_time, start_time) < now() - interval '7 days';

-- 2. le même ménage chaque dimanche à 3 h 15 UTC (tâche remplacée si elle existe déjà)
select cron.unschedule(jobid) from cron.job where jobname = 'pp-cron-menage';
select cron.schedule('pp-cron-menage', '15 3 * * 0',
  $job$ delete from cron.job_run_details where coalesce(end_time, start_time) < now() - interval '7 days' $job$);

commit;

-- 3. le résultat : ce qui reste dans le journal, et les tâches planifiées
select (select count(*) from cron.job_run_details)                                as lignes_restantes,
       (select min(coalesce(end_time, start_time)) from cron.job_run_details)     as plus_ancienne_ligne,
       pg_size_pretty(pg_total_relation_size('cron.job_run_details'))             as taille_du_journal,
       (select string_agg(jobname || ' (' || schedule || ')', ', ' order by jobname) from cron.job) as taches_planifiees;
