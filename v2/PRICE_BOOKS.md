# Price schedules 1404 (Iran MPO)
The existing quantities module now opens measurement (the unchanged RLS-protected
contract item records) and estimate. The latter contains the catalog and estimate
workflow. The catalog is an immutable static dataset, lazily fetched per discipline;
no service key, external APIs or schema changes are required. Measurement inputs and
matching remain in the browser, and existing records are only read, never altered.
The final estimate can be exported using the shared RTL Excel/PDF report component.
It is not a persisted estimate record or a calculation of contractual coefficients.

Sources:
- 32 1404 workbooks from the public archive (AgreementsAndContracts conversion):
  https://www.saeedasgarii.ir/downloads/02-Zavabete-Sazman-barnameh/01-a/Fahares-1404.rar
- Major discipline PDF circulars from the same public library; the catalog includes
  source URLs and per-file SHA-256, workbook row and PDF page where independently
  matched. The 33rd schedule, 26 (کلان راه‌سازی), is extracted from the actual 40-page
  circular: https://www.saeedasgarii.ir/downloads/02-Zavabete-Sazman-barnameh/01-a/KalanRah1404.pdf
- Source files are not republished; data is transformed into compact versioned rows.
  tools/extract_price_books.py uses PyMuPDF and embedded font cmap digits,
  tools/build_price_books.py uses openpyxl, gzip, and base64 for reproducibility.
  The JSON index is the source of record for counts and audit metadata.
- 7,826 same-code Excel/PDF prices matched exactly; rates in the other schedules
  were not independently compared with their complete circular. Blank source rates
  remain null; percentage rows are searchable but excluded from direct rial estimates.
  Source descriptions/units and the regulations of the relevant chapter must be
  checked before signing or tendering. For example KalanRah uses separate
  engineering calculations for unpriced rows; no artificial rate is inferred.

To regenerate, place official/converted XLSX files in an input directory, optional
PDFs adjacent to tools/extract_price_books.py, and run:
    python tools/extract_price_books.py /path/to/11-Abnieh1404.pdf ...
    python tools/build_price_books.py /path/to/workbooks tools/extracted public/price-books/1404

The tool does not modify Supabase. Existing company contracts and quantities are
accessed through the session and company-scoped queries. No project data is sent
to external models. Ranking is deterministic by normalized Persian code, unit,
tokens and conflicting number detection; all suggestions require user approval.
