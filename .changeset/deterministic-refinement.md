---
"@platforma-open/milaboratories.3d-structure-prediction.software": patch
"@platforma-open/milaboratories.3d-structure-prediction": patch
---

Make predicted structures reproducible. ImmuneBuilder's refinement places
hydrogens using Python's global `random`, so the same parent sequence produced
different coordinates depending on its position in the batch. Re-seeding
immediately before refinement makes the output bit-identical.
