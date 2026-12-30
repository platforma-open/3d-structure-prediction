---
"@platforma-open/milaboratories.3d-structure-prediction": patch
"@platforma-open/milaboratories.3d-structure-prediction.workflow": patch
"@platforma-open/milaboratories.3d-structure-prediction.kind": patch
---

Structure prediction now requests memory based on the size of each batch, with a 4 GiB minimum. On supported queues, prediction can retry twice after an out-of-memory failure, doubling memory each time.
