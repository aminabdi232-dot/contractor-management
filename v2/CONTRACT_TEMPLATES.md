# Contract drafting templates (v1)

The downstream contract builder provides eleven original, editable drafting templates. The selected type changes the title, legal roles, subject, valuation and payment model, obligations, acceptance, defects, termination and dedicated clauses/annexes. Common articles cover documents, insurance (conditional), tax, guarantees, changes, delay, force majeure, confidentiality, disputes and final settlement. Roles are contextual; e.g., buyer/seller for goods and lessee/lessor for equipment rental.

Values are taken from the existing record and form; commercial rates are not silently imposed on new drafts. Incomplete forms are visibly marked as drafts for legal review. No database migration or bulk change to saved contracts is involved. Signed/source-only records retain their existing render path; saved article text is preserved unless the user explicitly applies a new template. The selected template and articles are stored in the existing contract_data JSON.

These templates are **not official government forms or a lawyer's approval**. Before execution, a qualified Iranian legal professional should verify governing law, current amendments, parent-contract flow-downs, tax/insurance treatment, party credentials, signatory authority, mandatory public-sector requirements (if applicable), and all completed schedules. General conditions of contract (including publication 4311) are not incorporated automatically.

Legal reference texts reviewed for drafting (public reproductions of the laws, not a substitute for checking current official publications):
- [Iranian Civil Code](https://www.ekhtebar.ir/%D9%82%D8%A7%D9%86%D9%88%D9%86-%D9%85%D8%AF%D9%86%DB%8C/): general contractual principles, damages, sale and equipment rental.
- [Civil Code Article 362](https://lawlex.ir/laws/madani/362): effects of sale.
- [Social Security Law Article 38](https://lawlex.ir/laws/tamin-ejtemaee/38): conditional withholding and clearance; not a universal premium rate.
- [Labour Law Article 13](https://lawlex.ir/laws/kar/13): statutory worker protections in subcontracting.
- [VAT Act Article 5](https://omidapp.com/laws/vat-1400/5): invoicing; rates/exemptions must be determined at the time of transaction.
- [Civil Procedure Article 454](https://lawlex.ir/laws/aeen-madani/454): consensual arbitration.

## Read-only template preview

From Contracts → «الگوهای پیش‌فرض قرارداد», choose any of the eleven types without choosing a company counterparty, parent contract or project, or entering any contract fields. The preview calls the same article generator and document renderer as the actual contract builder, with intentionally blank values. Navigation to the preview is also available from the main and downstream contract lists. Word and print/PDF exports contain the blank template, not a saved contract. No contract is created, loaded by the gallery itself, or modified.

## Company-specific editable defaults

Owners and company administrators with contract viewing access can edit the selected contract type in the template gallery, including article titles/text, annexes, order, and enabled state, or restore the built-in template. The company-scoped, revisioned `company_contract_templates` table enforces read/view and admin write permissions through RLS. Other users with contract viewing permission can use the defaults, but cannot edit them. A save changes the default for that company and type only.

The editor uses named double-brace placeholders (for instance `{{موضوع}}`, `{{مبلغ}}`, and `{{طرف اول}}`). These resolve to the actual contract data when generating a draft. The preview and exports resolve the same fields with blank inputs. A newly started downstream contract snapshots its selected default in `contract_data.templateSnapshot`; previously stored contract articles and snapshots are not rewritten by a template save or restore. Legal review remains required prior to signing. Company database backups include the defaults.
