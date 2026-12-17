"""Regression tests for the per-save seed reset in `run_immunebuilder.py`.

What is guarded
---------------
`antibody.save()` runs ImmuneBuilder's OpenMM refinement, and that calls
`Modeller.addHydrogens`, which draws from Python's GLOBAL `random` stream. So
the refined structure depends on every draw made before it — a row's position
in the batch, how many retries earlier rows needed, which rows hit the dedup
cache. `process_batch` therefore re-seeds immediately before EVERY save, not
once at startup.

Nothing downstream notices when that breaks: `confidence.tsv` is built from
`error_estimates`, the ensemble disagreement computed BEFORE refinement, so an
identical confidence file does NOT mean an identical structure. The structures
feed AntiFold scoring in the Library Designer block, where a moved hydrogen
changes which residues a library nominates. The assertions below compare PDB
bytes for that reason.

How it is tested without ImmuneBuilder
--------------------------------------
Real ImmuneBuilder needs torch, OpenMM, pdbfixer and ANARCI — too heavy for a
unit test, and ANARCI/pdbfixer are not installable from PyPI at all. The fake
below models the one property under test and nothing else:

  - `predict()` is deterministic, as it is in reality (seeded weights).
  - `save()` draws from the global `random` stream, as `addHydrogens` does,
    and writes those draws into the coordinate columns.
  - `error_estimates` is derived from the sequence alone, never from `random`,
    mirroring that confidence is computed pre-refinement.

So "the PDB bytes differ" here means exactly "the refinement consumed a
different part of the random stream" — the real failure, in miniature.

`test_seed_once_at_startup_is_caught` is the mutation guard: it restores the
pre-fix behaviour (seed once, not per save) and asserts these tests go red. If
the fix is ever moved back out of the loop, that is what this file detects.

Run:  cd software && python -m pytest test -q
"""

from __future__ import annotations

import importlib.util
import random
import sys
from pathlib import Path

import pytest

SRC = Path(__file__).parent.parent / "src_python"
# run_immunebuilder imports its siblings (numbering, pdb_writer, sanitize) by
# bare name, the way it is laid out inside the built package.
if str(SRC) not in sys.path:
    sys.path.insert(0, str(SRC))


def _load_runner():
    spec = importlib.util.spec_from_file_location(
        "run_immunebuilder", SRC / "run_immunebuilder.py"
    )
    mod = importlib.util.module_from_spec(spec)
    # Registered before exec: @dataclass resolves annotations through
    # sys.modules[cls.__module__], and RowResult is a dataclass.
    sys.modules[spec.name] = mod
    spec.loader.exec_module(mod)
    return mod


rib = _load_runner()


# A nanobody-shaped VH (122 aa, inside sanitize's 108-135 VH window) and a
# variant of the same length. Two distinct sequences are needed so one can
# consume random draws ahead of the other.
VH_A = (
    "QVQLVESGGGLVQAGGSLRLSCAASGRTFSSYAMGWFRQAPGKEREFVAAISWSGGSTYYADSVKG"
    "RFTISRDNAKNTVYLQMNSLKPEDTAVYYCAAKYSSGWYSTDYDYWGQGTQVTVSS"
)
VH_B = (
    "QVQLVESGGGLVQAGGSLRLSCAASGRTFSDYVMAWFRQAPGKEREFVAAINWNGGHTYYADSVKG"
    "RFTISRDNAKNTVYLQMNSLKPEDTAVYYCAAKLTTGWFSTDYDYWGQGTQVTVSS"
)

SEED = 42


class _FakeErrorEstimates:
    """Stands in for the torch tensor on `antibody.error_estimates`.

    `_per_residue_records` calls `.mean(0).sqrt().cpu().numpy()` on it and then
    indexes the result, so a list is enough. The values come from the sequence,
    never from `random` — confidence is computed before refinement.
    """

    def __init__(self, values: list[float]) -> None:
        self._values = values

    def mean(self, _axis):
        return self

    def sqrt(self):
        return self

    def cpu(self):
        return self

    def numpy(self):
        return self._values


class _FakeAntibody:
    """An ImmuneBuilder Antibody, reduced to what `process_batch` reads."""

    def __init__(self, vh: str) -> None:
        self._vh = vh
        # Sequential IMGT-style numbering. The span covers 105-117, so the
        # CDR-H3 region that the default `cdrh3Mean` metric reads is populated.
        self.numbered_sequences = {
            "H": [((i + 1, " "), aa) for i, aa in enumerate(vh)]
        }
        self.error_estimates = _FakeErrorEstimates(
            [((ord(aa) % 17) / 10.0) for aa in vh]
        )

    def save(self, path: str) -> None:
        """Write a PDB whose coordinates come from the global random stream.

        This is the whole point of the fake: `addHydrogens` perturbs atom
        positions using `random`, so identical input yields identical output
        only when the stream is at the same place.
        """
        errors = self.error_estimates.numpy()
        lines = ["TITLE     fake prediction"]
        for idx, aa in enumerate(self._vh):
            x, y, z = random.random(), random.random(), random.random()
            lines.append(
                "ATOM  "
                f"{idx + 1:5d} "
                " CA "
                " "
                "ALA"
                " "
                "H"
                f"{idx + 1:4d}"
                " "
                "   "
                f"{x * 100:8.3f}{y * 100:8.3f}{z * 100:8.3f}"
                f"{1.00:6.2f}{errors[idx]:6.2f}"
                "          "
                " C"
            )
        lines.append("END")
        Path(path).write_text("\n".join(lines) + "\n")


class _FakePredictor:
    def __init__(self) -> None:
        self.calls = 0

    def predict(self, sequences: dict) -> _FakeAntibody:
        self.calls += 1
        return _FakeAntibody(sequences["H"])


@pytest.fixture
def predictor(monkeypatch) -> _FakePredictor:
    fake = _FakePredictor()
    monkeypatch.setattr(rib, "_load_predictor", lambda mode, weights_dir=None: fake)
    return fake


def _write_batch(path: Path, sequences: list[tuple[str, str]]) -> None:
    lines = ["parentId\theavyChain"]
    lines += [f"{key}\t{vh}" for key, vh in sequences]
    path.write_text("\n".join(lines) + "\n")


def _run(tmp_path: Path, name: str, sequences: list[tuple[str, str]]) -> Path:
    """Run one batch in its own directory; return that directory."""
    work = tmp_path / name
    work.mkdir()
    batch = work / "batch.tsv"
    _write_batch(batch, sequences)

    rib.process_batch(
        input_tsv=batch,
        pdb_dir=work / "pdbs",
        manifest_tsv=work / "pdbs" / "manifest.tsv",
        confidence_tsv=work / "confidence.tsv",
        summary_json=None,
        mode="NanoBodyBuilder2",
        seed=SEED,
        metric="cdrh3Mean",
        threshold=2.5,
        weights_dir=None,
    )
    return work


def _pdb(work: Path, row_idx: int) -> str:
    return (work / "pdbs" / rib.indexed_filename(row_idx)).read_text()


def _confidence_row(work: Path, key: str) -> str:
    for line in (work / "confidence.tsv").read_text().splitlines()[1:]:
        if line.split("\t")[0] == key:
            return line
    raise AssertionError(f"{key} missing from confidence.tsv")


# --- the regression test -----------------------------------------------------


def test_same_sequence_yields_identical_pdb_in_any_batch_position(
    tmp_path, predictor
):
    """One sequence, three batch positions, byte-identical structures.

    Alone; after another sequence (which consumed draws of its own); and as a
    duplicate, where the second row is served from the dedup cache and so
    reaches `save()` without going through `predict()` again.
    """
    alone = _run(tmp_path, "alone", [("A", VH_A)])
    after_other = _run(tmp_path, "after_other", [("B", VH_B), ("A", VH_A)])

    before_duplicated = predictor.calls
    duplicated = _run(tmp_path, "duplicated", [("A", VH_A), ("A2", VH_A)])
    # Two rows, one prediction: the second row reached save() through the
    # dedup cache, which is the path that must still be re-seeded.
    assert predictor.calls - before_duplicated == 1

    baseline = _pdb(alone, 0)

    assert _pdb(after_other, 1) == baseline, (
        "folding another sequence first changed the structure — the seed is "
        "not being reset per save"
    )
    assert _pdb(duplicated, 0) == baseline
    assert _pdb(duplicated, 1) == baseline, (
        "the dedup-cache hit skipped the seed reset — a cached prediction must "
        "still refine from the same stream position"
    )


def test_identical_structures_are_also_exported(tmp_path, predictor):
    """The identical runs stay confident, so the PDBs reach the manifest.

    Without this, the test above could pass while every structure was dropped
    by the confidence gate and nothing was exported.
    """
    work = _run(tmp_path, "exported", [("A", VH_A), ("B", VH_B)])
    manifest = (work / "pdbs" / "manifest.tsv").read_text().splitlines()

    assert manifest[0].split("\t") == ["parentId", "pdb_filename"]
    assert [line.split("\t")[0] for line in manifest[1:]] == ["A", "B"]


# --- the mutation guard ------------------------------------------------------


def test_seed_once_at_startup_is_caught(tmp_path, monkeypatch, predictor):
    """Restore the pre-fix behaviour and assert the suite goes red.

    Seeding once at process start is what the fix replaced. Under it the same
    sequence must come out DIFFERENT depending on batch position — and the
    confidence file must stay identical, which is why confidence values cannot
    be used as the assertion.
    """
    real_set_seed = rib._set_seed
    seeded = {"done": False}

    def seed_once(seed: int) -> None:
        if seeded["done"]:
            return
        seeded["done"] = True
        real_set_seed(seed)

    monkeypatch.setattr(rib, "_set_seed", seed_once)

    alone = _run(tmp_path, "alone", [("A", VH_A)])
    after_other = _run(tmp_path, "after_other", [("B", VH_B), ("A", VH_A)])
    duplicated = _run(tmp_path, "duplicated", [("A", VH_A), ("A2", VH_A)])

    assert _pdb(after_other, 1) != _pdb(alone, 0), (
        "the fake no longer models refinement drawing from the global random "
        "stream, so these tests can no longer detect the real bug"
    )
    assert _pdb(duplicated, 1) != _pdb(duplicated, 0)

    # ...while confidence is blind to all of it.
    assert _confidence_row(after_other, "A") == _confidence_row(alone, "A")
