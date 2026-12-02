# Hephaestus — Arts & Crafts Workspace

A monorepo for personal arts-and-crafts projects, mostly 3D printing (Snapmaker U1, Orca slicer),
but open to anything (e.g. a duck print, woodworking, generative art). Each **top-level folder is one
independent project**. Current projects:

- `kitchen-utensil-hanger/` — pivoting-fin wall rack; browser CAD lab (Three.js) + OpenSCAD in `v2/cad`.
- `watch-dial/` — Python CLI generating math-driven, multi-color 3D-printable watch dials.

## Folder organization

- One project = one top-level folder, named `lowercase-kebab-case` (e.g. `duck-figurine`).
- Never put project files at the repo root other than shared config (`.gitignore`, `AGENTS.md`, root `README.md`).
- Each project is self-contained: its own tooling, dependencies, and docs. Do not import across projects;
  if code is genuinely shared, ask first before creating a shared folder.
- Each project should have a `README.md` (what it is, how to build/run, print settings) and may have a
  `HANDOFF.md` for current state, locked parameters, and next steps.
- Suggested layout for a 3D-print project (adapt as needed, don't restructure existing projects unprompted):
  ```
  <project>/
    README.md
    src/ or cad/     # source of truth: .scad, .py, .f3d, .step, etc.
    stl/ or output/  # final printable models (.stl, .3mf)
    renders/         # preview images
    docs/            # references, notes
  ```
- Design iterations: use `v2/`, `v3/` subfolders (as in the hanger) or an `archive/` folder for superseded
  work, rather than suffixes like `final_FINAL`.
- Use descriptive filenames that encode the variant, e.g. `hanger_v2_20fin.stl`.

## Version control rules

- Branch: `main`. Commit directly for small personal changes; use a branch for big redesigns.
- Commit **source of truth + final printable models** (`.scad`, scripts, `.stl`, `.3mf`, docs, preview images).
- Do **not** commit: virtualenvs, `node_modules`, caches, `.DS_Store`, G-code, slicer backups, secrets
  (all covered by `.gitignore`). If a new project introduces new junk, extend `.gitignore` rather than
  committing it.
- Don't commit regenerable bulk output. If a generator can recreate a file in seconds and it is large,
  prefer documenting the command in the README over committing it.
- Keep individual files well under 50 MB (GitHub warns at 50 MB, rejects at 100 MB). If a project needs
  bigger binaries, flag it and consider Git LFS rather than committing them.
- Commit messages: imperative, prefixed with the project, e.g.
  `kitchen-utensil-hanger: widen fin pitch to 7.4 mm`, `watch-dial: add matcha_moss palette`.
  One logical change per commit; keep changes to a single project per commit where practical.
- Record locked dimensions/print settings in the project's `HANDOFF.md`/README in the same commit that
  changes the model, so docs never drift from the geometry.
- Tag meaningful print-ready milestones: `<project>/v2` style (e.g. `kitchen-utensil-hanger/v2`).

## Working conventions for agents

- Read the project's `README.md` / `HANDOFF.md` before changing anything in it.
- Units are millimeters unless stated otherwise.
- Prefer parametric source (OpenSCAD, scripts) over hand-edited meshes; regenerate STL/3MF from source.
- After changing geometry, re-run the project's own checks (e.g. `node test_hook_clearances.js`,
  `check_stl.py`, `watch-dial` validation) before committing.
- Don't delete or overwrite existing final models; add a new version or move the old one to `archive/`.
- Ask before pushing, force-pushing, rewriting history, or deleting project folders.
