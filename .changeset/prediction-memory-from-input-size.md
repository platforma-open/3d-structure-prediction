---
"@platforma-open/milaboratories.3d-structure-prediction": patch
"@platforma-open/milaboratories.3d-structure-prediction.workflow": patch
"@platforma-open/milaboratories.3d-structure-prediction.kind": patch
---

Structure prediction requests memory from the size of each batch instead of a fixed 4 GiB, so large batches of paired antibodies get the memory they need while small batches keep the 4 GiB minimum. A step that runs out of memory now retries up to twice, each time with double the memory.
