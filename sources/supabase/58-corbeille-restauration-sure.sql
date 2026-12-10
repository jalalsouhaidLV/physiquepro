-- =====================================================================
-- PhysiquePro · ÉTAPE 58 : la corbeille ne marque « restauré » que ce
-- que la base a vraiment remis, et rend une annonce ou un commentaire
-- à son auteur (audit complet du 09/12/2026, constat C)
--
-- Avant : pp_restaurer (scripts 21 et 28) remettait une à une les lignes
-- d'un lot, laissait de côté celles que la base refuse (leur thème, leur
-- devoir, leur annonce, leur cours ou le compte de l'élève n'existe
-- plus), puis marquait TOUT le lot comme restauré. Une ligne refusée
-- sortait donc de la corbeille sans être revenue : elle était perdue.
-- Exemple : un devoir supprimé, puis son thème supprimé ; « Restaurer »
-- le devoir répondait 0, et le devoir ne pouvait plus jamais revenir,
-- même après avoir restauré le thème.
--
-- Maintenant : une ligne que la base refuse RESTE dans la corbeille
-- (jusqu'au ménage des 30 jours) ; elle revient quand ce qui lui manque
-- a été restauré (le thème d'abord, puis le devoir). Une ligne remise,
-- ou qui existe déjà, quitte la corbeille comme avant. Depuis le
-- 10/12/2026, le site refuse déjà ces cas avant d'appeler la base ; ce
-- script protège aussi un onglet resté ouvert sur une ancienne version.
--
-- Deuxième défaut corrigé : une annonce ou un commentaire d'élève remis
-- par le professeur devenait « écrit par le professeur » (à l'ajout, le
-- déclencheur fixer_auteur écrit toujours celui qui est connecté) :
-- l'élève ne pouvait plus supprimer son propre commentaire. L'auteur
-- d'origine est maintenant remis ; si son compte n'existe plus, la ligne
-- n'a plus d'auteur, comme le fait la base quand un compte est supprimé
-- (le nom affiché, lui, reste celui de l'élève).
--
-- Aucune donnée n'est touchée ; la fonction reste réservée au
-- professeur. À relancer ensuite : 29.
-- =====================================================================
begin;

create or replace function public.pp_restaurer(p_lot bigint) returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; k int; t text;
  ordre text[] := array['themes','supports','devoirs','quiz','quiz_solutions','annonces','commentaires','rendus','corrections','resultats_quiz','flashcards'];
  cols text;
begin
  if not public.est_prof() then raise exception 'Réservé au professeur.'; end if;
  foreach t in array ordre loop
    for r in select * from public.corbeille where lot = p_lot and table_nom = t and restaure_le is null order by id loop
      select string_agg(quote_ident(c.column_name), ',') into cols
        from information_schema.columns c where c.table_schema = 'public' and c.table_name = t and r.ligne ? c.column_name;
      begin
        execute format('insert into public.%I (%s) overriding system value select %s from jsonb_populate_record(null::public.%I, $1) on conflict do nothing', t, cols, cols, t) using r.ligne;
        get diagnostics k = row_count; n := n + k;
        -- une annonce ou un commentaire remis revient à son auteur (le déclencheur fixer_auteur vient d'y écrire le
        -- professeur qui restaure) ; si le compte de l'auteur n'existe plus : personne (« on delete set null »)
        if k > 0 and t in ('annonces', 'commentaires') then
          execute format('update public.%I x set auteur = (select p.id from public.profiles p where p.id = ($1 ->> ''auteur'')::uuid) where x.id = ($1 ->> ''id'')::bigint', t) using r.ligne;
        end if;
        -- remise (k = 1) ou déjà présente (k = 0) : la ligne quitte la corbeille
        update public.corbeille set restaure_le = now() where id = r.id;
      exception when foreign_key_violation then null;   -- refusée par la base : elle reste dans la corbeille
      end;
    end loop;
  end loop;
  return n;
end $$;
revoke all on function public.pp_restaurer(bigint) from public, anon;
grant execute on function public.pp_restaurer(bigint) to authenticated;

commit;

-- Vérification : 1 ligne attendue, « oui » dans les quatre premières colonnes et « pp_accueil_public, pp_ping » dans la dernière
select
  case when position('update public.corbeille set restaure_le' in pg_get_functiondef('public.pp_restaurer(bigint)'::regprocedure)) between 1
            and position('exception when foreign_key_violation' in pg_get_functiondef('public.pp_restaurer(bigint)'::regprocedure)) then 'oui' else 'NON' end as ligne_refusee_gardee,
  case when pg_get_functiondef('public.pp_restaurer(bigint)'::regprocedure) like '%set auteur = (select p.id from public.profiles p%' then 'oui' else 'NON' end as auteur_remis,
  case when (select prosecdef from pg_proc where oid = 'public.pp_restaurer(bigint)'::regprocedure)
            and pg_get_functiondef('public.pp_restaurer(bigint)'::regprocedure) like '%est_prof()%' then 'oui' else 'NON' end as reservee_au_professeur,
  case when not has_function_privilege('anon', 'public.pp_restaurer(bigint)', 'execute')
            and has_function_privilege('authenticated', 'public.pp_restaurer(bigint)', 'execute') then 'oui' else 'NON' end as fermee_aux_visiteurs,
  (select string_agg(p.proname, ', ' order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')) as fonctions_ouvertes_aux_visiteurs;
