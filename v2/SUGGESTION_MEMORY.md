# Central suggestion memory (v2)

The PostgreSQL migration creates private long-lived feedback and change-history
tables. No foreign key to a user account or company is needed for retention.
The database owner can inspect the observations and history; ordinary application
users can retrieve only aggregate rankings after company/module access checks.
No raw text, company identity, user identity, or pricing is returned across
companies. The history retains actor IDs for audit but has no cascading user FK.

The generic RPC interface is `record_suggestion_choices(c,m,items)` and
`rank_suggestion_choices(c,m,keys)`. A stable logical event key prevents
repeat approvals and edits to one record from inflating votes. An explicit
withdrawal sets the current choice to null and retains the audit trail.
The implementation supports all companies automatically.
Currently connected surfaces: estimate item confirmation (official catalog
only, exact normalized description + unit + year), subcontract builder
explicit choice of a clause suggestion followed by saving the draft.
The contract options are reordered, not rewritten. Exact catalog matches
remain authoritative, and learned matches still require user confirmation.
Manual or starred rates are stored inside the estimate; they do not alter
official catalog prices or train a shared price list. No external model
training or transmission. For additional suggestion-producing modules, register
the module in the migration permission allowlist and call the same audited
interface with stable hashed contexts and bounded option identifiers. Mandatory
procurement/contract rules are not preference-ranked.
