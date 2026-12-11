-- =====================================================================
-- PhysiquePro · ÉTAPE 60 : discussion privée sous la note de chaque devoir
-- (demande de Jalal du 11/12/2026, choix « Brancher la Discussion privée »)
--
-- Dans la page de correction d'un devoir, sous le cadre de la note, le
-- professeur a une discussion en direct avec l'élève choisi ; l'élève la
-- voit dans son devoir. Ce sont les messages de la conversation privée de
-- la Discussion (script 51), marqués du devoir dont ils parlent : ils
-- apparaissent aussi dans l'onglet Discussion, avec le nom du devoir.
--
-- Ce script :
--  1. ajoute à chaque message une case « devoir » (vide pour les anciens
--     messages et pour ceux écrits dans l'onglet Discussion) ;
--  2. ajoute un contrôle avant l'envoi : un message marqué d'un devoir est
--     forcément privé (prof ↔ un élève) et le devoir doit être de ce cours.
-- Les règles de lecture ne changent pas : un élève ne lit toujours que SA
-- conversation privée. Aucune donnée n'est touchée. Aucun droit nouveau.
-- À relancer ensuite : 29, 30 et 51-test-chat (situations 31 à 35).
-- =====================================================================
begin;

-- 1. la case « devoir » (sans lien forcé : un devoir mis à la corbeille puis restauré garde ses messages)
alter table public.chat_messages add column if not exists devoir_id bigint;
create index if not exists chat_messages_devoir_idx on public.chat_messages(devoir_id) where devoir_id is not null;

-- 2. le contrôle avant l'envoi (s'ajoute à pp_chat_avant_envoi, qui reste inchangé)
create or replace function public.pp_chat_devoir_controle()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.devoir_id is not null then
    if new.eleve is null then raise exception 'Un message sur un devoir est toujours privé.'; end if;
    if not exists (select 1 from public.devoirs where id = new.devoir_id and classe_id = new.classe_id) then
      raise exception 'Ce devoir n''est pas dans ce cours.';
    end if;
  end if;
  return new;
end $$;
revoke all on function public.pp_chat_devoir_controle() from public, anon, authenticated;
create or replace trigger pp_chat_devoir_controle before insert on public.chat_messages
  for each row execute function public.pp_chat_devoir_controle();

commit;

-- Vérification : 1 ligne attendue, « oui » dans les trois colonnes
select
  case when exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'chat_messages' and column_name = 'devoir_id') then 'oui' else 'NON' end as case_devoir,
  case when exists (select 1 from pg_trigger where tgrelid = 'public.chat_messages'::regclass and tgname = 'pp_chat_devoir_controle' and not tgisinternal) then 'oui' else 'NON' end as controle_en_place,
  case when not has_function_privilege('authenticated', 'public.pp_chat_devoir_controle()', 'execute')
        and not has_function_privilege('anon', 'public.pp_chat_devoir_controle()', 'execute') then 'oui' else 'NON' end as fonction_fermee;
