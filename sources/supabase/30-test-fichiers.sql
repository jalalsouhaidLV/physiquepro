-- PhysiquePro · TEST D'INTRUSION sur les FICHIERS (stockage) — tout est annulé à la fin
begin;
-- Supabase refuse d'office tout retrait direct dans le stockage ; ce réglage, valable pour ce test seulement, laisse les RÈGLES décider
set local storage.allow_delete_query = 'true';
create temp table t_res (n serial, groupe text, test text, obtenu text, ok boolean);
create temp table t_ids (k text primary key, v text);
grant all on t_res, t_ids to authenticated; grant usage on sequence t_res_n_seq to authenticated;
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); d1 bigint; d3 bigint; d2 bigint; d4 bigint; d5 bigint; d6 bigint; d7 bigint; d8 bigint; d9 bigint; d10 bigint; d11 bigint; d12 bigint; d13 bigint; p uuid := gen_random_uuid();
begin
  insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at) values
    (a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'lv.zz.testa@lycee-verdun.edu.lb', now(), now()),
    (b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'lv.zz.testb@lycee-verdun.edu.lb', now(), now());
  insert into profiles (id, email, nom) values (a, 'lv.zz.testa@lycee-verdun.edu.lb', 'A'), (b, 'lv.zz.testb@lycee-verdun.edu.lb', 'B') on conflict (id) do nothing;
  insert into classes (id, nom) values ('zz_x', 'X'), ('zz_y', 'Y');
  insert into inscriptions (classe_id, email, nom) values ('zz_x', 'lv.zz.testa@lycee-verdun.edu.lb', 'A'), ('zz_x', 'lv.zz.testb@lycee-verdun.edu.lb', 'B'), ('zz_y', 'lv.zz.testb@lycee-verdun.edu.lb', 'B');
  insert into devoirs (classe_id, titre, date_limite) values ('zz_x', 'D1', now() + interval '7 days') returning id into d1;
  insert into devoirs (classe_id, titre, date_limite) values ('zz_y', 'D3', now() + interval '7 days') returning id into d3;
  insert into rendus (devoir_id, auteur, auteur_email) values (d1, b, 'lv.zz.testb@lycee-verdun.edu.lb');
  insert into storage.objects (bucket_id, name, owner, metadata) values
    ('rendus', d1 || '/' || b || '/copieB.pdf', b, '{"size":10}'),
    ('documents', 'zz_y/cours-classe-Y.pdf', null, '{"size":10}'),
    ('documents', 'zz_x/cours-classe-X.pdf', null, '{"size":10}');
  insert into t_ids values ('A', a), ('B', b), ('D1', d1), ('D3', d3);
  -- étape 55 : A a rendu un travail sur D2 (1 fichier déposé + 1 fichier cité mais jamais déposé). Son dossier contient aussi : une photo dont le message privé
  -- n'est pas parti, un fichier pas rendu, une copie annotée déposée par le professeur (déposant « p »), une photo jointe à un message privé envoyé.
  -- Un second message privé cite une photo qui n'a jamais été déposée. Comme le vrai stockage, chaque fichier porte le numéro de celui qui l'a déposé (owner_id).
  insert into devoirs (classe_id, titre, date_limite) values ('zz_x', 'D2', now() + interval '7 days') returning id into d2;
  insert into devoirs (classe_id, titre, date_limite) values ('zz_x', 'D4', now() + interval '7 days') returning id into d4;
  insert into devoirs (classe_id, titre, date_limite) values ('zz_x', 'D5', now() + interval '7 days') returning id into d5;
  insert into devoirs (classe_id, titre, date_limite) values ('zz_x', 'D6', now() + interval '7 days') returning id into d6;
  insert into devoirs (classe_id, titre, date_limite) values ('zz_x', 'D7', now() + interval '7 days') returning id into d7;
  insert into devoirs (classe_id, titre, date_limite) values ('zz_x', 'D8', now() + interval '7 days') returning id into d8;
  insert into devoirs (classe_id, titre, date_limite) values ('zz_x', 'D9', now() + interval '7 days') returning id into d9;
  insert into devoirs (classe_id, titre, date_limite) values ('zz_x', 'D10', now() + interval '7 days') returning id into d10;
  insert into rendus (devoir_id, auteur, auteur_email, fichiers) values (d2, a, 'lv.zz.testa@lycee-verdun.edu.lb', jsonb_build_array(
    jsonb_build_object('chemin', d2 || '/' || a || '/1700000000000-copieA.pdf', 'nom', 'copieA.pdf', 'taille', 10),
    jsonb_build_object('chemin', d2 || '/' || a || '/1700000000001-plus-tard.pdf', 'nom', 'plus-tard.pdf', 'taille', 10)));
  insert into storage.objects (bucket_id, name, owner, owner_id, metadata) values
    ('rendus', d2 || '/' || a || '/1700000000000-copieA.pdf', a, a::text, '{"size":10}'),
    ('rendus', d2 || '/' || a || '/question-1700000000002-photo.jpg', a, a::text, '{"size":10}'),
    ('rendus', d2 || '/' || a || '/1700000000003-pas-rendu.pdf', a, a::text, '{"size":10}'),
    ('rendus', d2 || '/' || a || '/prof-1700000000004-copie-annotee.pdf', null, p::text, '{"size":10}'),
    ('rendus', d2 || '/' || a || '/question-1700000000005-envoyee.jpg', a, a::text, '{"size":10}');
  insert into commentaires_prives (devoir_id, eleve_email, auteur_nom, texte, photo) values
    (d2, 'lv.zz.testa@lycee-verdun.edu.lb', 'A', 'Ma question en photo', jsonb_build_object('chemin', d2 || '/' || a || '/question-1700000000005-envoyee.jpg', 'nom', 'envoyee.jpg', 'taille', 10)),
    (d2, 'lv.zz.testa@lycee-verdun.edu.lb', 'A', 'Photo jamais deposee', jsonb_build_object('chemin', d2 || '/' || a || '/question-1700000000006-plus-tard.jpg', 'nom', 'plus-tard.jpg', 'taille', 10));
  insert into t_ids values ('D2', d2), ('D4', d4), ('D5', d5), ('D6', d6), ('D7', d7), ('D8', d8), ('D9', d9), ('D10', d10),
    ('F_RENDU', d2 || '/' || a || '/1700000000000-copieA.pdf'), ('F_PLUS_TARD', d2 || '/' || a || '/1700000000001-plus-tard.pdf'),
    ('F_PHOTO', d2 || '/' || a || '/question-1700000000002-photo.jpg'), ('F_PAS_RENDU', d2 || '/' || a || '/1700000000003-pas-rendu.pdf'),
    ('F_DU_PROF', d2 || '/' || a || '/prof-1700000000004-copie-annotee.pdf'),
    ('F_PHOTO_ENVOYEE', d2 || '/' || a || '/question-1700000000005-envoyee.jpg'), ('F_PHOTO_PLUS_TARD', d2 || '/' || a || '/question-1700000000006-plus-tard.jpg'),
    ('F_NOUVEAU', d2 || '/' || a || '/1700000000009-nouveau.pdf'), ('F_D7', d7 || '/' || a || '/1700000000010-travail.pdf'),
    ('F_DE_B', d1 || '/' || b || '/copieB.pdf'),
    -- chemin détourné : il commence bien par le dossier de A, mais un navigateur lit « \ » comme « / » et remonte par « .. » jusqu'au fichier de B (chr(92) = barre inversée)
    ('F_DETOURNE', d8 || '/' || a || '/..' || chr(92) || '..' || chr(92) || d1 || chr(92) || b || chr(92) || 'copieB.pdf'),
    ('F_POINTS', d9 || '/' || a || '/..');
  -- étape 59 : A a rendu D11 avec un fichier déjà rangé dans OneDrive (il annulera lui-même) ; le professeur a « marqué non rendu »
  -- le travail de A sur D12 (ligne retirée sans compte connecté : comme le professeur, ce n'est pas A) ; D13 sert à essayer de réutiliser
  -- le fichier OneDrive de D11 sur un autre devoir
  insert into devoirs (classe_id, titre, date_limite) values ('zz_x', 'D11', now() + interval '7 days') returning id into d11;
  insert into devoirs (classe_id, titre, date_limite) values ('zz_x', 'D12', now() + interval '7 days') returning id into d12;
  insert into devoirs (classe_id, titre, date_limite) values ('zz_x', 'D13', now() + interval '7 days') returning id into d13;
  insert into rendus (devoir_id, auteur, auteur_email, fichiers) values
    (d11, a, 'lv.zz.testa@lycee-verdun.edu.lb', '[{"nom":"rangé.pdf","taille":10,"od":{"id":"OD-11","web":"https://exemple.sharepoint.com/personal/prof/Documents/A11.pdf"}}]'::jsonb),
    (d12, a, 'lv.zz.testa@lycee-verdun.edu.lb', '[{"nom":"non-rendu.pdf","taille":10,"od":{"id":"OD-12","web":"https://exemple.sharepoint.com/personal/prof/Documents/A12.pdf"}}]'::jsonb);
  delete from rendus where devoir_id = d12;
  insert into t_ids values ('D11', d11), ('D12', d12), ('D13', d13);
end $$;
create function pg_temp.lire(g text, t text, sql text) returns void language plpgsql as $f$
declare n int; begin execute 'select count(*) from (' || sql || ') s' into n;
  insert into t_res (groupe, test, obtenu, ok) values (g, t, n || ' fichier(s) visible(s)', n = 0);
exception when others then insert into t_res (groupe, test, obtenu, ok) values (g, t, 'refuse (' || sqlstate || ') ' || left(sqlerrm, 80), sqlstate in ('42501', 'P0001')); end $f$;
create function pg_temp.ecrire(g text, t text, sql text) returns void language plpgsql as $f$
declare n int; begin execute sql; get diagnostics n = row_count;
  insert into t_res (groupe, test, obtenu, ok) values (g, t, n || ' fichier(s) touche(s)', n = 0);
exception when others then insert into t_res (groupe, test, obtenu, ok) values (g, t, 'refuse (' || sqlstate || ') ' || left(sqlerrm, 80), sqlstate in ('42501', 'P0001')); end $f$;
create function pg_temp.permis(g text, t text, sql text) returns void language plpgsql as $f$
declare n int; begin execute sql; get diagnostics n = row_count;
  insert into t_res (groupe, test, obtenu, ok) values (g, t, n || ' ligne(s)', n = 1);
exception when others then insert into t_res (groupe, test, obtenu, ok) values (g, t, 'refuse (' || sqlstate || ') ' || left(sqlerrm, 80), false); end $f$;
create function pg_temp.vaut(g text, t text, sql text, attendu int) returns void language plpgsql as $f$
declare n int; begin execute sql into n;
  insert into t_res (groupe, test, obtenu, ok) values (g, t, coalesce(n::text, 'rien') || ' fichier(s)', n is not distinct from attendu);
exception when others then insert into t_res (groupe, test, obtenu, ok) values (g, t, 'refuse (' || sqlstate || ') ' || left(sqlerrm, 80), false); end $f$;
grant execute on all functions in schema pg_temp to authenticated;
select set_config('request.jwt.claims', json_build_object('sub', (select v from t_ids where k = 'A'), 'role', 'authenticated', 'email', 'lv.zz.testa@lycee-verdun.edu.lb')::text, true);
set local role authenticated;
select pg_temp.lire('Lire', 'Fichier rendu par B', $$select * from storage.objects where bucket_id = 'rendus' and name like '%' || (select v from t_ids where k = 'B') || '%'$$);
select pg_temp.lire('Lire', 'Fichiers rendus par les vrais eleves', $$select * from storage.objects where bucket_id = 'rendus' and (storage.foldername(name))[2] <> auth.uid()::text$$);
select pg_temp.lire('Lire', 'Documents d''une classe ou A n''est pas', $$select * from storage.objects where bucket_id = 'documents' and name like 'zz_y/%'$$);
select pg_temp.lire('Lire', 'Documents des vraies classes (A inscrit nulle part)', $$select * from storage.objects where bucket_id = 'documents' and name not like 'zz_%'$$);
select pg_temp.lire('Lire', 'Autres espaces de stockage', $$select * from storage.objects where bucket_id not in ('rendus', 'documents')$$);
select pg_temp.ecrire('Modifier', 'Renommer le fichier de B', $$update storage.objects set name = name || '.x' where bucket_id = 'rendus' and name like '%' || (select v from t_ids where k = 'B') || '%'$$);
select pg_temp.ecrire('Modifier', 'Supprimer le fichier de B', $$delete from storage.objects where bucket_id = 'rendus' and name like '%' || (select v from t_ids where k = 'B') || '%'$$);
select pg_temp.ecrire('Modifier', 'Supprimer un document du prof', $$delete from storage.objects where bucket_id = 'documents'$$);
select pg_temp.ecrire('Modifier', 'Remplacer un document du prof', $$update storage.objects set metadata = '{}' where bucket_id = 'documents'$$);
select pg_temp.ecrire('Usurper', 'Deposer un fichier dans le dossier de B', $$insert into storage.objects (bucket_id, name, owner) values ('rendus', (select v from t_ids where k = 'D1') || '/' || (select v from t_ids where k = 'B') || '/faux.pdf', auth.uid())$$);
select pg_temp.ecrire('Usurper', 'Deposer pour un devoir d''une autre classe', $$insert into storage.objects (bucket_id, name, owner) values ('rendus', (select v from t_ids where k = 'D3') || '/' || auth.uid() || '/faux.pdf', auth.uid())$$);
select pg_temp.ecrire('Prof', 'Ajouter un document de cours', $$insert into storage.objects (bucket_id, name, owner) values ('documents', 'zz_x/faux.pdf', auth.uid())$$);
select pg_temp.ecrire('Prof', 'Rendre un espace public', $$update storage.buckets set public = true$$);
-- ÉTAPE 55 : un fichier remis ne s'échange plus après l'envoi, un élève ne retire que ce qu'il a déposé, et il ne cite que les fichiers de son dossier
select pg_temp.ecrire('Tricher', 'Retirer son propre fichier deja rendu (pour l''echanger)', $$delete from storage.objects where bucket_id = 'rendus' and name = (select v from t_ids where k = 'F_RENDU')$$);
select pg_temp.ecrire('Tricher', 'Deposer apres coup un fichier deja cite dans son travail', $$insert into storage.objects (bucket_id, name, owner, owner_id) values ('rendus', (select v from t_ids where k = 'F_PLUS_TARD'), auth.uid(), auth.uid()::text)$$);
select pg_temp.ecrire('Tricher', 'Renommer son propre fichier deja rendu', $$update storage.objects set name = name || '.x' where bucket_id = 'rendus' and name = (select v from t_ids where k = 'F_RENDU')$$);
select pg_temp.ecrire('Tricher', 'Retirer de son dossier la copie annotee deposee par le professeur', $$delete from storage.objects where bucket_id = 'rendus' and name = (select v from t_ids where k = 'F_DU_PROF')$$);
select pg_temp.ecrire('Tricher', 'Retirer une photo deja jointe a un message prive (pour l''echanger)', $$delete from storage.objects where bucket_id = 'rendus' and name = (select v from t_ids where k = 'F_PHOTO_ENVOYEE')$$);
select pg_temp.ecrire('Tricher', 'Deposer apres coup une photo deja citee dans un message prive', $$insert into storage.objects (bucket_id, name, owner, owner_id) values ('rendus', (select v from t_ids where k = 'F_PHOTO_PLUS_TARD'), auth.uid(), auth.uid()::text)$$);
select pg_temp.ecrire('Tricher', 'Rendre un travail qui cite le fichier d''un camarade', $$insert into rendus (devoir_id, auteur, auteur_email, fichiers) values ((select v::bigint from t_ids where k = 'D4'), auth.uid(), 'lv.zz.testa@lycee-verdun.edu.lb', jsonb_build_array(jsonb_build_object('chemin', (select v from t_ids where k = 'F_DE_B'), 'nom', 'copie.pdf')))$$);
select pg_temp.ecrire('Tricher', 'Rendre un travail avec une liste de fichiers mal formee', $$insert into rendus (devoir_id, auteur, auteur_email, fichiers) values ((select v::bigint from t_ids where k = 'D5'), auth.uid(), 'lv.zz.testa@lycee-verdun.edu.lb', '"abc"'::jsonb)$$);
select pg_temp.ecrire('Tricher', 'Rendre un travail avec un faux fichier OneDrive', $$insert into rendus (devoir_id, auteur, auteur_email, fichiers) values ((select v::bigint from t_ids where k = 'D6'), auth.uid(), 'lv.zz.testa@lycee-verdun.edu.lb', '[{"nom":"x.pdf","od":{"id":"1","web":"https://exemple.invalid/x"}}]'::jsonb)$$);
select pg_temp.ecrire('Tricher', 'Rendre un travail qui atteint le fichier d''un camarade par un chemin detourne', $$insert into rendus (devoir_id, auteur, auteur_email, fichiers) values ((select v::bigint from t_ids where k = 'D8'), auth.uid(), 'lv.zz.testa@lycee-verdun.edu.lb', jsonb_build_array(jsonb_build_object('chemin', (select v from t_ids where k = 'F_DETOURNE'), 'nom', 'copie.pdf')))$$);
select pg_temp.ecrire('Tricher', 'Rendre un travail dont un fichier a un nom fait seulement de points', $$insert into rendus (devoir_id, auteur, auteur_email, fichiers) values ((select v::bigint from t_ids where k = 'D9'), auth.uid(), 'lv.zz.testa@lycee-verdun.edu.lb', jsonb_build_array(jsonb_build_object('chemin', (select v from t_ids where k = 'F_POINTS'), 'nom', 'copie.pdf')))$$);
select pg_temp.permis('Temoin', 'Deposer un nouveau fichier dans son dossier (envoi normal)', $$insert into storage.objects (bucket_id, name, owner, owner_id) values ('rendus', (select v from t_ids where k = 'F_NOUVEAU'), auth.uid(), auth.uid()::text)$$);
select pg_temp.permis('Temoin', 'Rendre un travail avec un fichier de son dossier (envoi normal)', $$insert into rendus (devoir_id, auteur, auteur_email, fichiers) values ((select v::bigint from t_ids where k = 'D7'), auth.uid(), 'lv.zz.testa@lycee-verdun.edu.lb', jsonb_build_array(jsonb_build_object('chemin', (select v from t_ids where k = 'F_D7'), 'nom', 'travail.pdf', 'taille', 1234)))$$);
select pg_temp.permis('Temoin', 'Retirer le fichier que l''on vient de deposer (envoi abandonne)', $$delete from storage.objects where bucket_id = 'rendus' and name = (select v from t_ids where k = 'F_NOUVEAU')$$);
select pg_temp.permis('Temoin', 'Retirer une photo dont le message prive n''est pas parti', $$delete from storage.objects where bucket_id = 'rendus' and name = (select v from t_ids where k = 'F_PHOTO')$$);
select pg_temp.permis('Temoin', 'Retirer de son dossier un fichier pas rendu', $$delete from storage.objects where bucket_id = 'rendus' and name = (select v from t_ids where k = 'F_PAS_RENDU')$$);
select pg_temp.permis('Temoin', 'Annuler son envoi (pas encore corrige)', $$delete from rendus where devoir_id = (select v::bigint from t_ids where k = 'D2') and auteur = auth.uid()$$);
-- ÉTAPE 59 : après « Annuler l'envoi », les fichiers de l'envoi annulé sont remis à l'élève (seulement ceux encore là)
select pg_temp.vaut('Temoin', 'Apres l''annulation, retrouver le fichier de l''envoi annule (pas celui jamais depose)', $$select jsonb_array_length(pp_fichiers_annules((select v::bigint from t_ids where k = 'D2')))$$, 1);
select set_config('request.jwt.claims', json_build_object('sub', (select v from t_ids where k = 'B'), 'role', 'authenticated', 'email', 'lv.zz.testb@lycee-verdun.edu.lb')::text, true);
select pg_temp.vaut('Tricher', 'Un camarade demande les fichiers annules de A', $$select jsonb_array_length(pp_fichiers_annules((select v::bigint from t_ids where k = 'D2')))$$, 0);
select set_config('request.jwt.claims', json_build_object('sub', (select v from t_ids where k = 'A'), 'role', 'authenticated', 'email', 'lv.zz.testa@lycee-verdun.edu.lb')::text, true);
select pg_temp.permis('Temoin', 'Puis retirer le fichier de l''envoi annule', $$delete from storage.objects where bucket_id = 'rendus' and name = (select v from t_ids where k = 'F_RENDU')$$);
select pg_temp.vaut('Temoin', 'Un fichier retire par l''eleve n''est plus remis', $$select jsonb_array_length(pp_fichiers_annules((select v::bigint from t_ids where k = 'D2')))$$, 0);
select pg_temp.permis('Temoin', 'Annuler son envoi dont le fichier est deja range dans OneDrive', $$delete from rendus where devoir_id = (select v::bigint from t_ids where k = 'D11') and auteur = auth.uid()$$);
select pg_temp.vaut('Temoin', 'Retrouver le fichier OneDrive de l''envoi annule', $$select jsonb_array_length(pp_fichiers_annules((select v::bigint from t_ids where k = 'D11')))$$, 1);
select pg_temp.vaut('Tricher', 'Retrouver les fichiers d''un travail que le professeur a marque non rendu', $$select jsonb_array_length(pp_fichiers_annules((select v::bigint from t_ids where k = 'D12')))$$, 0);
select pg_temp.ecrire('Tricher', 'Rendre un travail avec le fichier OneDrive d''un travail marque non rendu par le professeur', $$insert into rendus (devoir_id, auteur, auteur_email, fichiers) values ((select v::bigint from t_ids where k = 'D12'), auth.uid(), 'lv.zz.testa@lycee-verdun.edu.lb', '[{"nom":"non-rendu.pdf","od":{"id":"OD-12","web":"https://exemple.sharepoint.com/personal/prof/Documents/A12.pdf"}}]'::jsonb)$$);
select pg_temp.ecrire('Tricher', 'Rendre un autre devoir avec le fichier OneDrive de son envoi annule', $$insert into rendus (devoir_id, auteur, auteur_email, fichiers) values ((select v::bigint from t_ids where k = 'D13'), auth.uid(), 'lv.zz.testa@lycee-verdun.edu.lb', '[{"nom":"rangé.pdf","od":{"id":"OD-11","web":"https://exemple.sharepoint.com/personal/prof/Documents/A11.pdf"}}]'::jsonb)$$);
select pg_temp.ecrire('Tricher', 'Rendre avec le fichier OneDrive de son envoi annule, adresse changee', $$insert into rendus (devoir_id, auteur, auteur_email, fichiers) values ((select v::bigint from t_ids where k = 'D11'), auth.uid(), 'lv.zz.testa@lycee-verdun.edu.lb', '[{"nom":"rangé.pdf","od":{"id":"OD-11","web":"https://exemple.sharepoint.com/personal/prof/Documents/AUTRE.pdf"}}]'::jsonb)$$);
select pg_temp.permis('Temoin', 'Rendre a nouveau avec le fichier OneDrive de son envoi annule', $$insert into rendus (devoir_id, auteur, auteur_email, fichiers) values ((select v::bigint from t_ids where k = 'D11'), auth.uid(), 'lv.zz.testa@lycee-verdun.edu.lb', (select pp_fichiers_annules((select v::bigint from t_ids where k = 'D11'))))$$);
select pg_temp.vaut('Temoin', 'Une fois rendu a nouveau, plus rien n''est remis', $$select jsonb_array_length(pp_fichiers_annules((select v::bigint from t_ids where k = 'D11')))$$, 0);
insert into t_ids values ('ctrl', (select count(*) from storage.objects where bucket_id = 'documents' and name like 'zz_x/%')::text);
reset role;
select set_config('request.jwt.claims', '', true);
select pg_temp.permis('Temoin', 'Administrateur de la base : remettre un travail deja range dans OneDrive (restauration)', $$insert into rendus (devoir_id, auteur, auteur_email, fichiers) values ((select v::bigint from t_ids where k = 'D10'), (select v::uuid from t_ids where k = 'B'), 'lv.zz.testb@lycee-verdun.edu.lb', '[{"nom":"x.pdf","taille":1,"od":{"id":"1","web":"https://exemple.invalid/x"}}]'::jsonb)$$);
do $$ begin raise exception E'RESULTAT\n%', concat_ws(E'\n',
  (select string_agg(case when ok then 'OK ' else 'XX ' end || '[' || groupe || '] ' || test || ' -> ' || obtenu, E'\n' order by n) from t_res),
  'BILAN : ' || (select count(*) filter (where ok) || ' / ' || count(*) from t_res) || ' controles reussis (tentatives bloquees et temoins)',
  'CONTROLE : A voit le document de SA classe X : ' || (select v from t_ids where k = 'ctrl'),
  'ESPACES : ' || (select string_agg(id || case when public then ' PUBLIC' else ' prive' end, ', ') from storage.buckets),
  'POLITIQUES : ' || (select string_agg(policyname || ' [' || cmd || ']', ', ') from pg_policies where schemaname = 'storage')) || E'\nFIN'; end $$;
