# Installing the V2 schema on a clean server

Run the commands below from `v2/supabase`. They do not require access to a production project.

## What the manifest replays

- The 36 dated V2 migrations beginning at `20261220054951` use the SQL recorded in the existing server's migration history, with formatting normalized. Earlier migration history belongs to the previous application.
- The amendment table, policies and bucket from the repository have a prerequisite slot `20261221093000`. The table must exist before the history trigger. The existing `20261221131500` signatories change also has no matching hosted history entry. Verify both definitions before reconciling any installation's migration history.
- The register migration `20261230090000`, continuity migration `20261230130000` and RPC retirement `20261230131000` follow the earlier migrations. The latter revokes direct client deletion without dropping the routine or deleting records. The manifest does not certify their state on an existing server.
- `preflight.sql` refuses a database with app tables, colliding functions, existing users, existing buckets or Storage policies. `access.sql` supplies grants for previously implicit defaults, restricts privileged table operations and scopes project amendment data, files and audit history. These fresh-install protections are separate from the historical definitions.
- The earlier `schema_snapshot.sql` and `archive/pre-reconciliation` are historical references. Do not mix them into this replay. The build reads only `fresh/manifest.txt`.

## Verify and install

Use Node.js 22 or later. Installation SQL generation has no package dependencies.

```sh
BOOTSTRAP="$(mktemp)"
node fresh/build.mjs > "$BOOTSTRAP"
```

Review the SQL and run it using a migration administrator on a **new, empty** Supabase installation with PostgreSQL 15+, pgcrypto, Auth, Storage, and the standard roles already configured. Confirm the database name and host manually. Use a protected libpq service entry for the intended test target. Do not store credentials in the repository or CLI arguments.

```sh
PGSERVICE=engineering_empty_test psql -X -v ON_ERROR_STOP=1 -f "$BOOTSTRAP"
```

All changes are in one transaction. This is a schema bootstrap. It does not import Auth users, business records, Storage objects, Edge Functions, runtime settings or secrets. Restore a complete backup separately into a compatible clean environment. Do not layer a full schema restore over this bootstrap. Do not use this SQL on the original project.

This script does not write the Supabase CLI's migration ledger. Record the manifest and commit ID in the deployment log. Before any subsequent CLI deployment, compare installed objects and migration ledgers, then reconcile verified versions. Running a bulk migration push solely because the ledger is empty risks replaying history.

## Local verification

The optional test dependency is pinned separately from the web build.

```sh
npm ci --prefix fresh --ignore-scripts
npm test --prefix fresh
```

Tests run in a fresh in-memory PostgreSQL engine with pgcrypto, simulated Auth identities, Storage metadata and folder parsing. They exercise owner RPCs, trigger totals, amendment versions, stale writes, row and project visibility, history, journal and cancellation, and refusal to overwrite an existing installation. They do not send invitations or operate a real file service. Verify real login, mail, Storage, project access and recovery separately before switching production.

For a new migration, add its relative path to the manifest in order, review dependencies and fresh grants, update fixture counts and scenarios, run `node fresh/types.mjs` to regenerate the TypeScript definitions, then run the checks above. The generator is scoped to the current public V2 schema and RPC signatures, and stops on unknown types or overloads.
