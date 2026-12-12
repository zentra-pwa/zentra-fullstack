DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'zentra_migrations_ro') THEN
    EXECUTE 'CREATE ROLE zentra_migrations_ro LOGIN NOINHERIT NOBYPASSRLS NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION';
  END IF;
END
$$;

-- Read-only role used by CI to compare the migration history of an environment
-- with supabase/migrations. Do not set a password here. Provision it
-- independently in each environment.
ALTER ROLE zentra_migrations_ro
  LOGIN
  NOINHERIT
  NOBYPASSRLS;

ALTER ROLE zentra_migrations_ro SET default_transaction_read_only = on;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_roles
    WHERE rolname = 'zentra_migrations_ro'
      AND (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication)
  ) THEN
    RAISE EXCEPTION 'zentra_migrations_ro must not have superuser, database, role, or replication privileges';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_auth_members
    WHERE member = 'zentra_migrations_ro'::regrole
  ) THEN
    RAISE EXCEPTION 'zentra_migrations_ro must not be a member of another role';
  END IF;
END
$$;

GRANT CONNECT ON DATABASE postgres TO zentra_migrations_ro;

REVOKE ALL PRIVILEGES ON SCHEMA supabase_migrations FROM zentra_migrations_ro;
REVOKE ALL PRIVILEGES ON TABLE supabase_migrations.schema_migrations
  FROM zentra_migrations_ro;

GRANT USAGE ON SCHEMA supabase_migrations TO zentra_migrations_ro;
GRANT SELECT ON TABLE supabase_migrations.schema_migrations TO zentra_migrations_ro;
