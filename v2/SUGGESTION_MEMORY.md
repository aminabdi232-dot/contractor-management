# Central suggestion memory (v2)

The PostgreSQL migrations create private long-lived feedback, correction and
change-history tables. No foreign key to a user account or company is needed
for retention of learned observations. There is a separately authorized
system-wide learning administrator; ordinary company owners and company
administrators are not automatically global administrators. Provision an
authorized system administrator through a trusted database operator on each
installation, by inserting the verified account ID into
`private.learning_admins` (never in client code, migration source or user-editable
metadata). Deleting the admin account revokes that grant, not the learning data.

The generic RPC interface is `record_suggestion_choices(c,m,items)` and
`rank_suggestion_choices(c,m,keys)`. A stable logical event key prevents
repeat approvals and edits to one record from inflating votes. An explicit
withdrawal sets the current choice to null and retains the audit trail.
The engine serves every company and all 24 existing module routes. The
module permission alias (e.g. amendments -> contracts) matches the existing
application. Browsing preferences require view access; saving business
classifications requires create/update access. Roles, permissions, status,
legal outcomes, tender regulatory routes, cost values, coefficients, official
rates and personal identifiers never become preference-ranked decisions.

Connected surfaces:
- Estimate item confirmation (official catalog only, normalized description,
  unit and year), report/table layout, and subcontract draft selected clauses
  and contract type.
- Standard categorical form options and controlled text suggestions for project
  types, organizations, contracts, documents, technical reviews, units,
  personnel departments/roles, planning, claim causes, inspection types,
  bill types, correspondence, handover and finance.
- Numbering choices in amendments, non-regulatory reminder preferences in
  tenders, reference category preference, and list view / first column /
  export-format choices across native and specialized report screens, including
  settings, team and project access. Where a module has no business suggestion,
  the connected learning feature is a presentation preference, not invented
  recommendations for security, legal or financial decisions.

System admin > Learning center lists active and historical choices, votes,
company counts, context and labels, and 100 recent observations and corrections
per context. It supports disable, replace with a valid option (official catalog
picker for estimates), and restore. The correction is applied to later
rankings across companies, not to any source contract or estimate. Related
correction chains must be restored before replacement to avoid cycles.
The system admin has access to observation details; ordinary users only receive
aggregate rankings. Observation labels from versions before this migration
may be unavailable (hash-only history). No historical record is guessed or
backfilled. Free-form project/person details, rates and arbitrary text never
become cross-company suggestion values.

No external model training or transmission. Exact catalog matches and mandatory
procurement/contract requirements are authoritative. Learned preferences change
suggestion priority only; explicit confirmation remains required.
