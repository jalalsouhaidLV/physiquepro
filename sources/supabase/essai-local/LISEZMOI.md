# Copie de travail locale de la base (depuis le 09/12/2026)

But : essayer un nouveau script SQL et relancer les tests de sécurité **sans toucher à la vraie base** (accord de Jalal avant chaque script) ni dépendre de la base d'essai de Supabase (qui n'est pas une copie fidèle et que le connecteur bloque dès qu'un script contient `drop` ou `delete`).

Image : c'est une maquette de la base, montée sur l'établi à partir des plans (les scripts du dépôt). On y essaie la nouvelle pièce avant de la poser sur la vraie.

## Utilisation

```
pg_ctlcluster 16 main start                          # démarrer PostgreSQL (conteneur de travail)
sources/supabase/essai-local/rejouer.sh --tests      # base neuve « pp_local » + tests 29, 30 et 51
sources/supabase/essai-local/rejouer.sh --tests-seuls   # seulement les tests, sur la base déjà montée
su postgres -c "psql -d pp_local -f /chemin/lisible/mon-script.sql"   # essayer un script (le fichier doit être lisible par l'utilisateur postgres : le copier dans /tmp)
```

Résultat attendu au 10/12/2026 (scripts 01 à 55 et 57) : 34 tables, 99 règles, 0 erreur ; test 29 : 101 / 101 ; test 30 : 32 / 32 ; test 51 : 30 / 30 situations conformes. Quand un script s'ajoute au dépôt, mettre cette ligne à jour.

## Ce que fait `rejouer.sh`

1. Crée une base neuve et y pose `00-bouchons-supabase.sql` : les rôles `anon`, `authenticated`, `service_role`, un faux schéma `auth` (table `users`, `auth.uid()`, `auth.jwt()` lus dans `request.jwt.claims`, comme le vrai), un faux `storage` (tables `buckets` et `objects`, `storage.foldername`, et le garde-fou `storage.protect_delete` de Supabase : tout retrait direct d'un fichier par SQL est refusé, sauf `set local storage.allow_delete_query = 'true'` dans une transaction), de faux `cron` et `net` (rien n'est planifié ni envoyé : les appels sont seulement notés), les droits d'office de Supabase et la publication `supabase_realtime`.
2. Rejoue chaque script numéroté dans l'ordre, sauf les exemples (02, 03) et les tests (`*-test-*`). Les deux lignes `create extension … pg_net / pg_cron` sont retirées (remplacées par les bouchons).
3. Affiche le nombre de tables, de règles et d'erreurs. Un journal par script dans `/tmp/pp-essai-local/<base>/`.

## Se mettre à la place d'un élève ou du prof

```sql
begin;
select set_config('request.jwt.claims', json_build_object('sub', '<id du compte>', 'role', 'authenticated', 'email', '<adresse>')::text, true);
set local role authenticated;
-- … les requêtes à essayer …
rollback;
```

## Limites (à dire franchement)

- Ce n'est pas Supabase : pas de vraie connexion, pas d'envoi de fichiers, pas de temps réel, pas de tâches planifiées, pas de fonctions Edge. On y vérifie les tables, les droits, les règles (RLS), les déclencheurs et les fonctions SQL.
- La copie suit **les scripts du dépôt**. Si la vraie base a été modifiée à la main sans script, la copie ne le sait pas : la vérification finale se fait toujours sur la vraie base (tests 29 et 30 relancés après chaque changement de droits).
- Jamais de donnée réelle d'élève ici non plus : seulement des comptes fictifs (`lv.zz.…`).
