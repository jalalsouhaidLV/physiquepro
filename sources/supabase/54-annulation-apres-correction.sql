-- =====================================================================
-- PhysiquePro · ÉTAPE 54 : un élève ne peut plus annuler son envoi quand
-- le professeur a commencé à le corriger (audit complet du 09/12/2026, point 3)
--
-- Avant : la règle « rendus_annuler » ne refusait l'annulation que si la
-- note était PUBLIÉE. Un élève ne voit pas une note en brouillon : il
-- pouvait donc annuler son envoi pendant que le professeur corrigeait, et
-- la note, le commentaire, la copie annotée et le commentaire vocal
-- partaient à la corbeille avec l'envoi.
--
-- Maintenant : le verrou déjà posé sur la table des travaux rendus
-- (étape 16) refuse aussi l'annulation dès qu'une correction existe, même
-- en brouillon, avec un message clair pour l'élève. Le professeur n'est
-- jamais bloqué (« Marquer comme non rendu », retrait d'un devoir, d'un
-- compte…), ni un ménage fait depuis le tableau de bord de Supabase (il
-- n'y a alors aucun élève connecté).
--
-- Une seule fonction est remplacée. Aucune donnée n'est touchée, aucune
-- table et aucun droit ne changent. À relancer ensuite : 29 et 30.
-- =====================================================================
begin;

create or replace function public.pp_verrou_remise() returns trigger
language plpgsql security definer set search_path = '' as $$
declare did bigint := coalesce(new.devoir_id, old.devoir_id);
begin
  if public.est_prof() then return coalesce(new, old); end if;
  if exists (select 1 from public.devoirs d where d.id = did and d.accepte = false) then
    raise exception 'Ce devoir n''accepte plus de remises.';
  end if;
  -- annulation demandée par l'élève lui-même (le déclencheur ne suit que les ajouts et les retraits : « pas un ajout » = un retrait)
  if tg_op <> 'INSERT' and old.auteur = (select auth.uid())
     and exists (select 1 from public.corrections c where c.rendu_id = old.id) then
    raise exception 'Ton professeur a commencé à corriger ce travail : tu ne peux plus annuler ni modifier ton envoi.';
  end if;
  return coalesce(new, old);
end $$;

commit;

-- Vérification : 1 ligne attendue, « oui » dans les deux colonnes
select case when p.prosrc like '%commencé à corriger%' then 'oui' else 'NON' end as verrou_a_jour,
       case when exists (select 1 from pg_trigger t where t.tgrelid = 'public.rendus'::regclass
                         and t.tgname = 'pp_verrou_remise' and not t.tgisinternal) then 'oui' else 'NON' end as declencheur_en_place
from pg_proc p where p.oid = 'public.pp_verrou_remise()'::regprocedure;
