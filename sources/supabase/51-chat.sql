-- =====================================================================
--  PhysiquePro · étape 51 : « Discussion » en direct dans chaque cours (09/12/2026)
--
--  Choix de Jalal (09/12/2026) :
--   1. chat de la classe : le prof et les élèves INSCRITS au cours écrivent, tout
--      le monde y lit tout (comme un groupe de classe) ;
--   2. conversation privée : seulement prof ↔ un élève. JAMAIS de conversation
--      privée entre deux élèves (la base le refuse, pas seulement l'affichage) ;
--   3. fermé aux élèves de 21 h à 7 h (heure de Beyrouth) : ils lisent, n'écrivent pas ;
--      le prof écrit à toute heure ;
--   4. texte, message oral (2 min), fichier, photo, lien ; 10 Mo par fichier
--      d'élève, 50 Mo pour le prof ;
--   5. fichiers, photos et oraux effacés après 60 jours, textes après 1 an
--      (ménage fait chaque nuit par la fonction pp-chat, rôle service) ;
--   6. notification push : messages privés (dans les deux sens) et messages du
--      prof dans le chat de la classe ; les messages d'élèves dans le chat de la
--      classe n'en déclenchent pas (pastille seulement).
--
--  Sécurité : RLS sur les 2 tables, rien pour anon, auteur / nom / heure / rôle
--  remplis par la base (un élève ne peut pas écrire « au nom » du prof ou d'un autre).
--  Le prof est est_prof() ; il n'est jamais compté parmi les élèves.
--  Ce script ne contient aucune suppression : la modération (effacer un
--  message) passe par la règle « prof » (for all) et l'appel du site.
-- =====================================================================
begin;

-- ---------- 1. messages ----------------------------------------------
create table if not exists public.chat_messages (
  id              bigint generated always as identity primary key,
  classe_id       text not null references public.classes(id) on delete cascade,
  eleve           uuid references public.profiles(id) on delete cascade,   -- null = chat de la classe ; sinon conversation privée prof ↔ cet élève
  auteur          uuid not null references public.profiles(id) on delete cascade,
  auteur_nom      text not null default '',
  de_prof         boolean not null default false,
  texte           text not null default '' check (length(texte) <= 4000),
  fichier_chemin  text check (fichier_chemin is null or length(fichier_chemin) <= 400),
  fichier_nom     text check (fichier_nom is null or length(fichier_nom) <= 200),
  fichier_type    text check (fichier_type is null or length(fichier_type) <= 120),
  fichier_taille  bigint check (fichier_taille is null or fichier_taille between 0 and 52428800),
  oral_secondes   int check (oral_secondes is null or oral_secondes between 0 and 600),
  fichier_efface  boolean not null default false,       -- vrai quand le ménage des 60 jours a retiré le fichier
  cree_le         timestamptz not null default now(),
  check (length(trim(texte)) > 0 or fichier_chemin is not null or fichier_efface)
);
create index if not exists chat_messages_conv_idx   on public.chat_messages(classe_id, eleve, cree_le desc);
create index if not exists chat_messages_date_idx   on public.chat_messages(cree_le);
create index if not exists chat_messages_eleve_idx  on public.chat_messages(eleve);
create index if not exists chat_messages_auteur_idx on public.chat_messages(auteur);
alter table public.chat_messages enable row level security;

-- fermé aux élèves de 21 h à 7 h, heure de Beyrouth
create or replace function public.pp_chat_nuit() returns boolean
language sql stable set search_path = '' as $$
  select extract(hour from (now() at time zone 'Asia/Beirut')) >= 21
      or extract(hour from (now() at time zone 'Asia/Beirut')) < 7
$$;
revoke all on function public.pp_chat_nuit() from public, anon;
grant execute on function public.pp_chat_nuit() to authenticated;

-- l'élève a-t-il un compte inscrit à ce cours ? (sert au prof pour une conversation privée)
create or replace function public.pp_chat_eleve_inscrit(p_classe text, p_eleve uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p join public.inscriptions i on i.email = lower(p.email)
                 where p.id = p_eleve and p.role = 'eleve' and i.classe_id = p_classe)
$$;
revoke all on function public.pp_chat_eleve_inscrit(text, uuid) from public, anon, authenticated;

-- la base remplit elle-même auteur, nom, rôle et heure ; elle applique les règles d'élève
create or replace function public.pp_chat_avant_envoi()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_prof boolean := public.est_prof();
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
  return new;
end $$;
revoke all on function public.pp_chat_avant_envoi() from public, anon, authenticated;
create or replace trigger pp_chat_avant_envoi before insert on public.chat_messages
  for each row execute function public.pp_chat_avant_envoi();

-- règles : lire = prof, ou élève inscrit (chat de la classe + SA conversation privée)
create policy chat_lecture on public.chat_messages for select to authenticated
  using ((select public.est_prof()) or (public.dans_classe(classe_id) and (eleve is null or eleve = (select auth.uid()))));
create policy chat_envoi on public.chat_messages for insert to authenticated
  with check ((select public.est_prof()) or (auteur = (select auth.uid()) and not de_prof and public.dans_classe(classe_id)
              and (eleve is null or eleve = (select auth.uid())) and not public.pp_chat_nuit()));
-- le prof modère : il peut effacer n'importe quel message (aucune modification de texte : pas de règle update pour les élèves)
create policy chat_prof on public.chat_messages for all to authenticated
  using ((select public.est_prof())) with check ((select public.est_prof()));
revoke all on public.chat_messages from public, anon, authenticated;
grant all on public.chat_messages to authenticated;
revoke truncate, references, trigger, update on public.chat_messages from authenticated;

-- ---------- 2. « déjà lu jusqu'à » (pastilles, sur tous les appareils) ----------
create table if not exists public.chat_vus (
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  classe_id  text not null references public.classes(id) on delete cascade,
  conv       text not null check (conv = 'classe' or conv ~ '^[0-9a-f-]{36}$'),   -- 'classe' ou l'identifiant de l'élève (conversation privée)
  vu_le      timestamptz not null default now(),
  primary key (user_id, classe_id, conv)
);
create index if not exists chat_vus_classe_idx on public.chat_vus(classe_id);
alter table public.chat_vus enable row level security;
create policy chat_vus_moi on public.chat_vus for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.chat_vus from public, anon, authenticated;
grant select, insert, update on public.chat_vus to authenticated;

-- nombre de messages non lus par conversation (règles RLS appliquées : security invoker)
create or replace function public.pp_chat_non_lus()
returns table (classe_id text, conv text, n bigint, dernier timestamptz)
language sql stable security invoker set search_path = '' as $$
  select m.classe_id, coalesce(m.eleve::text, 'classe') as conv,
         count(*) filter (where m.auteur <> auth.uid() and m.cree_le > coalesce(v.vu_le, '-infinity'::timestamptz)) as n,
         max(m.cree_le) as dernier
  from public.chat_messages m
  left join public.chat_vus v on v.user_id = auth.uid() and v.classe_id = m.classe_id and v.conv = coalesce(m.eleve::text, 'classe')
  where m.cree_le > now() - interval '366 days'
  group by m.classe_id, coalesce(m.eleve::text, 'classe')
$$;
revoke all on function public.pp_chat_non_lus() from public, anon;
grant execute on function public.pp_chat_non_lus() to authenticated;

-- ---------- 3. fichiers : dossier privé « chat » ----------
--  chemin : <cours>/<classe | id de l'élève>/<id de l'auteur>/<nom>
insert into storage.buckets (id, name, public, file_size_limit)
values ('chat', 'chat', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

create policy chat_fichiers_lecture on storage.objects for select to authenticated
  using (bucket_id = 'chat' and ((select public.est_prof())
         or (public.dans_classe(split_part(name, '/', 1))
             and (split_part(name, '/', 2) = 'classe' or split_part(name, '/', 2) = (select auth.uid())::text))));
create policy chat_fichiers_envoi on storage.objects for insert to authenticated
  with check (bucket_id = 'chat' and ((select public.est_prof())
         or (public.dans_classe(split_part(name, '/', 1))
             and (split_part(name, '/', 2) = 'classe' or split_part(name, '/', 2) = (select auth.uid())::text)
             and split_part(name, '/', 3) = (select auth.uid())::text
             and not public.pp_chat_nuit())));
create policy chat_fichiers_prof on storage.objects for all to authenticated
  using (bucket_id = 'chat' and (select public.est_prof())) with check (bucket_id = 'chat' and (select public.est_prof()));

-- ---------- 4. en direct (Supabase Realtime, règles RLS appliquées) ----------
alter publication supabase_realtime add table public.chat_messages;

-- ---------- 5. notification push, envoyée par le SERVEUR (comme pp-urgent) ----------
create or replace function public.pp_chat_signaler()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.eleve is not null or new.de_prof then
    begin
      perform net.http_post(
        url := 'https://zycuykixcjgmdbeoflsb.supabase.co/functions/v1/pp-chat',
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-pp-cle', (select cle from public.pp_rappels_cle where id = 1)),
        body := jsonb_build_object('id', new.id),
        timeout_milliseconds := 20000);
    exception when others then
      null;   -- l'envoi du message ne doit jamais échouer à cause de la notification
    end;
  end if;
  return new;
end $$;
revoke all on function public.pp_chat_signaler() from public, anon, authenticated;
create or replace trigger pp_chat_signaler after insert on public.chat_messages
  for each row execute function public.pp_chat_signaler();

-- ---------- 6. ménage chaque nuit (fichiers > 60 jours, textes > 1 an) ----------
select cron.schedule('pp-chat-menage', '30 2 * * *', $job$
  select net.http_post(
    url := 'https://zycuykixcjgmdbeoflsb.supabase.co/functions/v1/pp-chat',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-pp-cle', (select cle from public.pp_rappels_cle where id = 1)),
    body := '{"action":"menage"}'::jsonb,
    timeout_milliseconds := 60000);
$job$);

commit;
select 'PhysiquePro : discussion en direct installée ✓' as resultat;
