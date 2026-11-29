-- Release setup, after the owner approves the production migration.
-- Supabase supplies pg_cron; the isolated vanilla Postgres test service calls the worker directly.
create extension if not exists pg_cron with schema pg_catalog;
do $$declare job bigint;begin
 select jobid into job from cron.job where jobname='ift2-pending-occurrences';
 if job is not null then perform cron.unschedule(job);end if;
 perform cron.schedule('ift2-pending-occurrences','10 18 * * *','select ift_private.ift_generate_pending_occurrences()');
end $$;
