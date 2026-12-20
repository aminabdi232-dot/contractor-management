# Supabase schema for V2

This folder documents the V2 database model for the contractor/project management system.

## Current baseline

- `schema_snapshot.sql` is a generated snapshot of the V2 tables, constraints, indexes, RLS policies, functions, grants and triggers as applied to the connected Supabase project on 2026-12-20.
- The connected project already had legacy tables from the earlier prototype. The V2 schema was added alongside them; no legacy tables or user records were deleted.
- The application uses the `public` schema for data and a non-exposed `private` schema for security helper functions.
- Every V2 business table is protected by RLS. Company membership and role/module permissions are checked in the database, not trusted to the browser. Project membership records are modeled; project-by-project RLS restrictions and the user invitation flow remain part of the next security phase.

## Core data model

- Companies and company memberships
- Company role permissions
- People and organizations
- Projects and project members
- Tenders
- Main contracts and parent/child subcontract relationships
- Employees
- Contract BOQ items
- Progress bills and bill items
- Adjustments
- Correspondence
- Claims and delays
- Project tasks and progress
- Technical reviews and document register
- Quality records
- Handover events
- Project income, cost and commitment entries
- Activity audit log

## Important deployment note

The snapshot is a reference baseline for a clean V2 database. Do not execute it against the already-provisioned connected project as a routine update. Future changes should be created as timestamped Supabase migrations and applied through the Supabase CLI/MCP workflow.

The frontend only contains a Supabase Publishable key. Never put a Supabase Secret or Service Role key in browser code.

## Production security checklist

- Enable Supabase Auth's leaked-password protection in the project's Auth password security settings before production use. The current Supabase security advisor reports this setting as disabled.
- Project-level membership restrictions and invitation/acceptance workflows are not yet enabled. Current database authorization enforces company membership and role/module permissions.
- Configure a production domain and add it to Supabase Auth's allowed redirect URLs before enabling email-based recovery or magic-link flows.

## Current deployment additions

- Migration: `migrations/20261220090000_enterprise_workflow_completion.sql`
- Edge Function source: `functions/invite-company-member/index.ts`
- Private Storage bucket: `project-documents`, maximum file size 50 MB.
- The adjustment engine currently calculates:
  `base_amount × coefficient × ((current_index / base_index) - 1)`
  Configure the coefficient and index values from the applicable contract. It does not fetch official index tables or replace the contract-specific adjustment formula.

## One-time Auth dashboard configuration

Before sending invitations or using email sign-up, open Supabase Dashboard → Authentication → URL Configuration and set the Site URL to:

`https://aminabdi232-dot.github.io/contractor-management/v2/`

Add the same URL (and, if needed, its wildcard path) to the Redirect URLs allow-list. Then open Authentication → Security and enable leaked-password protection. These Auth security controls are not exposed through the connected database deployment tools, so they remain dashboard-side settings.

## Operational notes

- Email delivery depends on the project's configured SMTP provider and its sending limits.
- If the project is used in production, configure a custom domain and production SMTP before inviting large numbers of users.
- Project role labels currently describe the assignment; module permissions still come from the user's company role.

## Progress bill item totals

The `progress_bill_items` register stores each work item, quantity and unit rate. The database trigger recalculates the parent progress bill's gross amount after item insert, edit or deletion. The net amount remains the generated value `gross_amount - deductions`.
