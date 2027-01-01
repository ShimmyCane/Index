# 🔐 Data, Supabase and privacy

Read the live schema first; owner rules; nothing private in a public repo.

`id` · status · title · tags

- **S1** Read the live schema, not the repo’s schema file · supabase, schema
- **S2** No rows and no error usually means row-level security · supabase, rls
- **S3** Enable RLS in the same step as the table · supabase, rls
- **S4** Revoke default anon grants explicitly · supabase, rls
- **S5** Never a sign-in email in a public migration · privacy, supabase, owner
- **S6** Check the live policies, not only the repo copy · privacy, supabase
- **S7** Run the security advisors, and read each flagged function · supabase, security
- **S8** Only the publishable key goes in browser code · supabase, keys
- **S9** Test security inside a rolled-back transaction · supabase, testing
- **S10** Log every change with one generic trigger · supabase, history
- **S11** Shared project, prefixed tables, a registered owner · supabase, registry
- **S12** The registry drifts after graduating · registry, graduation
- **S13** Keep the log of record in a table, not files · logs, supabase
- **S14** Check the registry convention first · supabase, registry
- **S15** (Superseded) Choose a manual SQL paste for the database change · supabase, paste
- **S16** A migration call can time out without applying anything · supabase
- **S17** Let the database refuse everything except named functions · supabase, auth
- **A22** Read the constraints before you write a script · supabase, constraints
- **W24** Test sync with two devices and try to lose data · sync, testing, data
- **A27** A synced cloud folder needs no API · documents, files, privacy
- **A28** Page every read of a table that grows · database, paging, data-loss
- **A29** Change a week or period with a cutover date · dates, migration, history
- **A30** Set the rule before you lock records · database, migration, cache
- **A31** Clearing in a synced app needs a marker · sync, delete, devices
- **A32** An old version that shares a save keeps what it does not know · save, versions, archive
- **A33** Send play-count totals, not steps · play-time, sync, privacy
- **A35** Keep a child’s drawing as strokes in a save · drawing, save, storage
- **A37** Look at the cloud copy before the first upload · sync, saves
