# Field shorthand regression suite

Ten CSV inputs, containing 645 work items across 1404 building, mechanical,
electrical, and road/runway price books. Each input contains only the description,
unit and quantity. The paired JSON is the test-only expected official identity.

600 rows were allocated using a deterministic seed, excluding the original,
calibration and independent fixtures. The shorthand generator compresses phrases,
changes nomenclature and units, and reorders clauses without deliberately losing
numeric/material constraints. Another 45 examples are independently paraphrased
by hand in field terminology (DN/OD, PEX, PG, shotcrete, binder, etc.).
These are synthetic labelled tests, not a sample of independent customer jobs.
Rows with incomplete specifications in real BOQs cannot be assumed definitive.

Run from v2: `AUDIT_BOOKS=1 ENFORCE_FIELD=1 node tools/field-benchmark.mjs`.
The suite checks each file and the handwritten subset: >=50% definite,
>=90% observed correctness among definite matches, <5% without a suggestion.
The app's CSV parser is used before the exact same local matching engine as the worker.
No server calls, learned votes, customer data, or official code in the input.
