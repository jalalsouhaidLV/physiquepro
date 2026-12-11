-- =====================================================================
--  PhysiquePro · contrôle de sécurité de la Discussion (script 51), 09/12/2026
--  À lancer APRÈS 51-chat.sql. Crée 1 prof et 3 élèves FICTIFS dans une
--  transaction, essaie 35 situations, puis ANNULE TOUT (raise exception) :
--  le résultat s'affiche dans le message d'erreur « RESULTATS (tout annulé) ».
--  Attendu : aucune ligne « FAILLE » ni « REFUS ».
--  Essai du 09/12/2026 sur la base d'essai : 23/23 conformes. Situations 24 à 30 : étape 57 (taille réelle
--  des fichiers, fichiers sans message), essayées sur la copie de travail locale (sources/supabase/essai-local).
--  Situations 31 à 35 : étape 60 (messages marqués d'un devoir, 11/12/2026).
-- =====================================================================
do $t$
declare
  P uuid := 'aaaaaaaa-0000-4000-8000-000000000001'; E1 uuid := 'aaaaaaaa-0000-4000-8000-000000000002';
  E2 uuid := 'aaaaaaaa-0000-4000-8000-000000000003'; E3 uuid := 'aaaaaaaa-0000-4000-8000-000000000004';
  r text := ''; nb int; v text; D1 bigint; D2 bigint; pe text := 'prof.essai.chat@lycee-verdun.edu.lb';
begin
  insert into auth.users (id, email, aud, role) values (P, pe, 'authenticated','authenticated'),
    (E1, 'lv.e1.essai@lycee-verdun.edu.lb','authenticated','authenticated'), (E2, 'lv.e2.essai@lycee-verdun.edu.lb','authenticated','authenticated'),
    (E3, 'lv.e3.essai@lycee-verdun.edu.lb','authenticated','authenticated') on conflict do nothing;
  insert into public.profiles (id, email, nom, role) values (P, pe, 'Prof Essai', 'prof'),
    (E1, 'lv.e1.essai@lycee-verdun.edu.lb', 'Eleve Un', 'eleve'), (E2, 'lv.e2.essai@lycee-verdun.edu.lb', 'Eleve Deux', 'eleve'), (E3, 'lv.e3.essai@lycee-verdun.edu.lb', 'Eleve Trois', 'eleve')
    on conflict (id) do update set role = excluded.role;
  insert into public.classes (id, nom) values ('tzchat', 'Cours essai chat') on conflict do nothing;
  insert into public.inscriptions (classe_id, email, nom) values ('tzchat','lv.e1.essai@lycee-verdun.edu.lb','UN Eleve'), ('tzchat','lv.e2.essai@lycee-verdun.edu.lb','DEUX Eleve');
  r := r || ' nuit=' || public.pp_chat_nuit();

  perform set_config('request.jwt.claims', json_build_object('sub', E1, 'email', 'lv.e1.essai@lycee-verdun.edu.lb', 'role','authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  begin insert into public.chat_messages (classe_id, texte, auteur, de_prof, auteur_nom) values ('tzchat', 'bonjour classe', P, true, 'FAUX PROF');
    select de_prof::text || '/' || auteur_nom || '/' || (auteur = E1)::text into v from public.chat_messages where texte = 'bonjour classe'; r := r || ' |1 classe E1 OK (' || v || ')';
  exception when others then r := r || ' |1 classe E1 REFUS ' || sqlerrm; end;
  begin insert into public.chat_messages (classe_id, eleve, texte) values ('tzchat', E1, 'prive E1'); r := r || ' |2 prive E1 OK';
  exception when others then r := r || ' |2 prive E1 REFUS ' || sqlerrm; end;
  begin insert into public.chat_messages (classe_id, eleve, texte) values ('tzchat', E2, 'E1 vers E2'); r := r || ' |3 E1->E2 OK (FAILLE)';
  exception when others then r := r || ' |3 E1->E2 refuse: ' || sqlerrm; end;
  begin update public.chat_messages set texte = 'modifie'; r := r || ' |4 update OK (FAILLE?)';
  exception when others then r := r || ' |4 update refuse: ' || sqlerrm; end;
  begin insert into public.chat_messages (classe_id, texte, fichier_chemin, fichier_taille) values ('tzchat', '', 'tzchat/classe/' || E1 || '/gros.pdf', 20000000); r := r || ' |5 gros fichier OK (FAILLE)';
  exception when others then r := r || ' |5 gros fichier refuse: ' || sqlerrm; end;
  begin insert into public.chat_messages (classe_id, texte, fichier_chemin) values ('tzchat', '', 'tzchat/' || E2 || '/' || E1 || '/x.pdf'); r := r || ' |6 chemin autre conv OK (FAILLE)';
  exception when others then r := r || ' |6 chemin autre conv refuse: ' || sqlerrm; end;
  begin insert into storage.objects (bucket_id, name, owner_id) values ('chat', 'tzchat/classe/' || E1 || '/a.pdf', E1::text); r := r || ' |7 storage classe OK';
  exception when others then r := r || ' |7 storage classe REFUS ' || sqlerrm; end;
  begin insert into storage.objects (bucket_id, name, owner_id) values ('chat', 'tzchat/' || E2 || '/' || E1 || '/b.pdf', E1::text); r := r || ' |8 storage conv E2 OK (FAILLE)';
  exception when others then r := r || ' |8 storage conv E2 refuse: ' || sqlerrm; end;
  begin insert into storage.objects (bucket_id, name, owner_id) values ('chat', 'tzchat/classe/' || E2 || '/c.pdf', E1::text); r := r || ' |9 storage au nom de E2 OK (FAILLE)';
  exception when others then r := r || ' |9 storage au nom de E2 refuse: ' || sqlerrm; end;
  perform set_config('role', 'postgres', true);

  perform set_config('request.jwt.claims', json_build_object('sub', E2, 'email', 'lv.e2.essai@lycee-verdun.edu.lb', 'role','authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select count(*) into nb from public.chat_messages where classe_id = 'tzchat'; r := r || ' |10 E2 voit ' || nb || ' msg (attendu 1)';
  select count(*) into nb from storage.objects where bucket_id = 'chat' and name like 'tzchat/%'; r := r || ' |11 E2 voit ' || nb || ' fichier(s) (attendu 1)';
  select string_agg(x.conv || ':' || x.n, ',') into v from public.pp_chat_non_lus() x where x.classe_id = 'tzchat'; r := r || ' |12 non lus E2 ' || coalesce(v,'-');
  insert into public.chat_vus (classe_id, conv) values ('tzchat','classe') on conflict (user_id, classe_id, conv) do update set vu_le = now();
  select string_agg(x.conv || ':' || x.n, ',') into v from public.pp_chat_non_lus() x where x.classe_id = 'tzchat'; r := r || ' |13 apres vu ' || coalesce(v,'-');
  perform set_config('role', 'postgres', true);

  perform set_config('request.jwt.claims', json_build_object('sub', E3, 'email', 'lv.e3.essai@lycee-verdun.edu.lb', 'role','authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select count(*) into nb from public.chat_messages; r := r || ' |14 E3 voit ' || nb || ' (attendu 0)';
  select count(*) into nb from storage.objects where bucket_id = 'chat'; r := r || ' |15 E3 fichiers ' || nb || ' (attendu 0)';
  begin insert into public.chat_messages (classe_id, texte) values ('tzchat', 'intrus'); r := r || ' |16 E3 ecrit OK (FAILLE)';
  exception when others then r := r || ' |16 E3 refuse: ' || sqlerrm; end;
  begin insert into storage.objects (bucket_id, name, owner_id) values ('chat', 'tzchat/classe/' || E3 || '/d.pdf', E3::text); r := r || ' |17 E3 storage OK (FAILLE)';
  exception when others then r := r || ' |17 E3 storage refuse: ' || sqlerrm; end;
  perform set_config('role', 'postgres', true);

  perform set_config('request.jwt.claims', json_build_object('sub', P, 'email', pe, 'role','authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select count(*) into nb from public.chat_messages where classe_id = 'tzchat'; r := r || ' |18 prof voit ' || nb || ' (attendu 2)';
  begin insert into public.chat_messages (classe_id, eleve, texte) values ('tzchat', E2, 'prof vers E2'); r := r || ' |19 prof->E2 OK';
  exception when others then r := r || ' |19 prof->E2 REFUS ' || sqlerrm; end;
  begin insert into public.chat_messages (classe_id, eleve, texte) values ('tzchat', E3, 'prof vers E3'); r := r || ' |20 prof->E3 non inscrit OK (FAILLE)';
  exception when others then r := r || ' |20 prof->E3 refuse: ' || sqlerrm; end;
  select string_agg(x.conv || ':' || x.n, ',') into v from public.pp_chat_non_lus() x where x.classe_id = 'tzchat'; r := r || ' |21 non lus prof ' || coalesce(v,'-');
  perform set_config('role', 'postgres', true);

  -- ÉTAPE 57 : taille réelle des fichiers (lue dans le stockage) et fichiers sans message
  insert into storage.objects (bucket_id, name, owner_id, metadata, created_at) values
    ('chat', 'tzchat/classe/' || E1 || '/lourd.pdf', E1::text, '{"size": 20000000}', now()),
    ('chat', 'tzchat/classe/' || E1 || '/leger.pdf', E1::text, '{"size": 5000000}', now()),
    ('chat', 'tzchat/classe/' || E1 || '/vieux-sans-message.pdf', E1::text, '{"size": 10}', now() - interval '2 days'),
    ('chat', 'tzchat/classe/' || E1 || '/recent-sans-message.pdf', E1::text, '{"size": 10}', now());
  update storage.objects set created_at = now() - interval '2 days' where bucket_id = 'chat' and name = 'tzchat/classe/' || E1 || '/leger.pdf';
  perform set_config('request.jwt.claims', json_build_object('sub', E1, 'email', 'lv.e1.essai@lycee-verdun.edu.lb', 'role','authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  begin insert into public.chat_messages (classe_id, texte, fichier_chemin, fichier_taille) values ('tzchat', '', 'tzchat/classe/' || E1 || '/lourd.pdf', 1000); r := r || ' |24 fichier de 20 Mo annonce a 1 Ko OK (FAILLE)';
  exception when others then r := r || ' |24 fichier de 20 Mo annonce a 1 Ko refuse: ' || sqlerrm; end;
  begin insert into public.chat_messages (classe_id, texte, fichier_chemin, fichier_taille) values ('tzchat', '', 'tzchat/classe/' || E1 || '/jamais-depose.pdf', 1000); r := r || ' |25 fichier jamais depose OK (FAILLE)';
  exception when others then r := r || ' |25 fichier jamais depose refuse: ' || sqlerrm; end;
  begin insert into public.chat_messages (classe_id, texte, fichier_chemin, fichier_taille) values ('tzchat', 'avec fichier', 'tzchat/classe/' || E1 || '/leger.pdf', 1);
    select fichier_taille into nb from public.chat_messages where texte = 'avec fichier'; r := r || ' |26 fichier de 5 Mo OK, taille enregistree ' || nb || ' (attendu 5000000)';
  exception when others then r := r || ' |26 fichier de 5 Mo REFUS ' || sqlerrm; end;
  begin perform public.pp_chat_fichiers_sans_message(10); r := r || ' |27 liste des fichiers sans message lue par un eleve OK (FAILLE)';
  exception when others then r := r || ' |27 liste des fichiers sans message refuse: ' || sqlerrm; end;
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', json_build_object('sub', P, 'email', pe, 'role','authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  begin insert into public.chat_messages (classe_id, texte, fichier_chemin, fichier_taille) values ('tzchat', 'gros fichier du prof', 'tzchat/classe/' || P || '/cours.pdf', 40000000); r := r || ' |28 prof, fichier de 40 Mo OK';
  exception when others then r := r || ' |28 prof, fichier de 40 Mo REFUS ' || sqlerrm; end;
  perform set_config('role', 'service_role', true);
  select count(*) into nb from public.pp_chat_fichiers_sans_message(1000) x where x like 'tzchat/%'; r := r || ' |29 menage : ' || nb || ' fichier(s) sans message de plus d''un jour (attendu 1)';
  select count(*) into nb from public.pp_chat_fichiers_sans_message(1000) x where x like 'tzchat/%' and x not like '%/vieux-sans-message.pdf'; r := r || ' |30 menage : ' || nb || ' fichier(s) cite(s) ou recent(s) dans la liste (attendu 0)';
  perform set_config('role', 'postgres', true);

  -- ÉTAPE 60 : messages marqués d'un devoir (discussion privée sous la note)
  insert into public.classes (id, nom) values ('tzchat2', 'Autre cours essai') on conflict do nothing;
  insert into public.devoirs (classe_id, titre) values ('tzchat', 'Devoir essai chat') returning id into D1;
  insert into public.devoirs (classe_id, titre) values ('tzchat2', 'Devoir autre cours') returning id into D2;
  perform set_config('request.jwt.claims', json_build_object('sub', E1, 'email', 'lv.e1.essai@lycee-verdun.edu.lb', 'role','authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  begin insert into public.chat_messages (classe_id, eleve, devoir_id, texte) values ('tzchat', E1, D1, 'question sur le devoir'); r := r || ' |31 E1 prive sur son devoir OK';
  exception when others then r := r || ' |31 E1 prive sur son devoir REFUS ' || sqlerrm; end;
  begin insert into public.chat_messages (classe_id, devoir_id, texte) values ('tzchat', D1, 'devoir dans le chat de classe'); r := r || ' |32 devoir dans le chat de classe OK (FAILLE)';
  exception when others then r := r || ' |32 devoir dans le chat de classe refuse: ' || sqlerrm; end;
  begin insert into public.chat_messages (classe_id, eleve, devoir_id, texte) values ('tzchat', E1, D2, 'devoir d un autre cours'); r := r || ' |33 devoir d''un autre cours OK (FAILLE)';
  exception when others then r := r || ' |33 devoir d''un autre cours refuse: ' || sqlerrm; end;
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', json_build_object('sub', E2, 'email', 'lv.e2.essai@lycee-verdun.edu.lb', 'role','authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  select count(*) into nb from public.chat_messages where devoir_id = D1; r := r || ' |34 messages du devoir de E1 lus par E2 : ' || nb || ' (attendu 0)';
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', json_build_object('sub', P, 'email', pe, 'role','authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  begin insert into public.chat_messages (classe_id, eleve, devoir_id, texte) values ('tzchat', E1, D1, 'reponse du prof');
    select count(*) into nb from public.chat_messages where devoir_id = D1; r := r || ' |35 prof repond sur le devoir OK, ' || nb || ' message(s) (attendu 2)';
  exception when others then r := r || ' |35 prof repond sur le devoir REFUS ' || sqlerrm; end;
  perform set_config('role', 'postgres', true);

  perform set_config('role', 'anon', true);
  begin select count(*) into nb from public.chat_messages; r := r || ' |22 anon lit ' || nb || ' (FAILLE)';
  exception when others then r := r || ' |22 anon refuse: ' || sqlerrm; end;
  begin perform public.pp_chat_non_lus(); r := r || ' |23 anon rpc OK (FAILLE)';
  exception when others then r := r || ' |23 anon rpc refuse: ' || sqlerrm; end;
  perform set_config('role', 'postgres', true);
  raise exception 'RESULTATS (tout annulé) :%', r;
end $t$;
