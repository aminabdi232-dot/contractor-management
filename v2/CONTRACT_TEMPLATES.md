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

## Revision 2 — expanded contractual drafting and legal applicability review

The eleven defaults now contain 25 or 26 numbered articles and three annexes (depending on form), with distinct general obligations of each performing party, separately editable subject-specific obligations, and private conditions. The preview accepts an optional sample subject without affecting the saved symbolic template. Entering actual subject/scope in a new contract selects context-specific proposed clauses (e.g., books vs steel; building operations retain existing technical suggestions). The construction, EPC, rental, service, procurement, management and consulting forms have role-appropriate obligations. Override the proposal in the new contract's specific-obligations field, or edit the individual article. Private conditions supplement the other clauses and remain editable. Original company templates are upgraded in memory with a three-way comparison of revision-1 wording, preserving changed titles/body text and order and inserting new sections. Saving is explicit; prior saved contracts preserve revision 1/default snapshots. No database record or historical document was changed by this release.

### Legal review basis (Iran; checked 2026-12-31)

This is original drafting support, not official promulgated model contract text and not a legal opinion. Before signature, determine the contracting parties' authority, type and source of funds, relevant dates (submission, referral, signature, delivery, breach/termination), applicable official form, parent-contract flow-downs, latest amendments, applicable insurance, tax and procurement rules and mandatory conditions. Verify the actual signed documents and official circulars with a qualified Iranian contracts specialist. The software does not certify that a specific contract meets all applicable laws or circulars.

Reviewed reproductions and references:
- [Civil Code, including Arts. 10, 190, 219–230, sale and lease provisions](https://dadyar.org/library/laws/civil-code-iran) — formation, obligations, delay, force majeure, agreed damages, sale, lease.
- [Labour Code Art. 13](https://lawlex.ir/laws/kar/13) and [Social Security Law Art. 38 including notes](https://lawlex.ir/laws/tamin-ejtemaee/38) — worker obligations, holdback, final installment, clearance and fixed-workshop rules only if applicable; no universal contract insurance rate.
- [VAT Law 1400 Arts. 5 and 9](https://dadyar.org/library/laws/value-added-tax-law-1400) — invoicing and book exemption checked item by item; do not hardcode annual VAT rates.
- [Civil Procedure Code](https://vakilan.net/LegalInformation/Law/6187) — arbitration Arts. 454 and 457 and Constitution Art. 139 for public/state property as relevant.
- [Publication 4311 private conditions](https://oqod.ir/general-law/%D9%85%D8%AA%D9%86-%DA%A9%D8%A7%D9%85%D9%84-%D8%B4%D8%B1%D8%A7%DB%8C%D8%B7-%D8%AE%D8%B5%D9%88%D8%B5%DB%8C-%D9%BE%DB%8C%D9%85%D8%A7%D9%86-%D8%9B-%D9%86%D8%B4%D8%B1%DB%8C%D9%87-4311-%D8%B3%D8%A7%D8%B2/) and [published technical Q&A on scope of private conditions](https://www.omoorepeyman.ir/faq/question/25/pdf/) — fields for Arts. 17(a), 18(b/e), 20(a/b/z/h/e), 21(c/v), 22(a/h), 24(b), 28(a), 29(e), 32(c), 35, 36, 38(a/b/e), 39(b), 47(d), 49(b), 50(a/b6). These are drafting checklists, not amendments to the official general conditions. Only the actual applicable 4311 document and its permitted completion govern.
- [Circular 1403/274673 on quantities and BOQ changes](https://www.omoorepeyman.ir/nashriyat/44/نحوه-محاسبه-تغییر-مقادیر-ردیف-های-فهرست-بها-و-مقادیر-منضم-به-پیمان) (1403/06/10), scope includes subsequent offers and unsatisfied existing contracts by agreement; [adjustment circular 101/173073](https://www.omoorepeyman.ir/nashriyat/1753/دستورالعمل-نحوه-تعدیل-آحاد-بهای-پیمان‌ها-سال-1382), as applicable.
- [Circular 1405/437543 amending Art. 47(a)](https://hoghogh.ai/circulars/c-97548e57) dated 1405/08/24, effective one month after notification, with applicability based on commencement of termination or referral processes. Do not assume the old period or use the new deadlines for a private transaction without applicability.
- [Industrial EPC circular 1403/370309 completion guide](https://omoorepeyman.ir/media/attach_file_nashr/b1403370309_2.pdf), which restricts private conditions to express referrals and prioritizes the agreement and general conditions. Neither 4311 nor the industrial EPC form is automatically applied to the other type.
- [Government transaction guarantee regulation 1394 with 1405 amendment](https://hoghogh.ai/circulars/c-646d4c5b). Applicable public procurement, guarantees, delays, escalation and quantities need the actual solicitation and current official rules; no automatic guarantee rate.

Official publication verification: consult the [national integrated technical/executive system](https://nezamfanni.ir/) and [national laws and regulations portal](https://qavanin.ir/) before execution. Direct primary copies were not retrievable for every reference during this review; the links above reproduce the laws/circulars. This release is scoped to the drafting templates, not a retrospective legal audit of individually signed documents.

### Word export revision

All contracts, their blank templates, and amendments share the DOCX exporter: native editable paragraphs with explicit RTL/bidi and right alignment, Windows Tahoma complex-script font, mixed Latin/numeric runs, A4 page settings, RTL fixed-width tables, repeat header/footer with page fields, structured annex tables, and separated signatures. New documents have proper property order and avoid duplicated first-page header or standalone blank-page breaks. Existing downloaded Word files are not modified; download again.

## Revision 3 — plain Persian

All eleven current defaults use direct, practical Persian instead of legal classifications and dense legal phrasing. The subject article is now «موضوع و محدوده قرارداد», without the legal-nature classification. General and subject-specific performer obligations, editable private conditions, applicable law/circular references, financial and technical requirements, and the three annexes remain. This is a readability revision of the previous legal review, not a fresh determination of law or applicability.

The generator preserves revisions 1 and 2 for old saved contracts. Default company templates are upgraded in memory by matching unchanged clause fields against both previous revisions; company edits and order are preserved. The generated legal-nature clause is removed from an edited old subject article while preserving its custom additions. A company can explicitly save the updated default; no existing contract or company data is rewritten.
