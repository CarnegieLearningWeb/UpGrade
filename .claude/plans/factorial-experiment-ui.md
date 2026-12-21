# Factorial Experiment UI (redesigned frontend)

Branch: `feature/factorial-experiment-ui` (one branch off `dev`, a commit per step, single PR).

Specs: "Factorial designs" (concepts + "enrollments by factor/level" user story) and the older
"Factorial Experiment Examples" doc (data model the backend implements: decision points independent of
factors; factors → levels with payloads; conditions = level combinations with their own payloads/weights).
Neither describes the redesigned card/modal UI, so the UI below adapts that model to it.

## Decisions (agreed with the user)

- **Factor editing:** one Add/Edit Factor modal per factor (name, description, full list of levels + payloads).
- **Partial factorial:** conditions are always the full cross-product of levels, regenerated automatically;
  a combination is excluded by giving it weight 0 (old UI's "Include" semantics). No deleting combinations.
- **Thompson Sampling is supported for factorial** (each combination is an arm).
- **≥ 2 factors required** (UI + backend DTO). A 1-factor factorial is a simple experiment, and with TS it
  breaks `/mark`: `getFactorialCondition` returns the level payload/name, not the stored conditionCode.
- **Delivery:** one feature branch, phased commits, one PR.

## Contract constraints (backend, as of dev @ f1ce4aa79)

- conditionCode must be exactly `Factor=Level; Factor=Level` in factor `order` — `/assign` rebuilds it that
  way and TS `/mark` matches the client-reported string against stored `conditionCode`.
- Level ids and LCE ids are client-supplied UUIDs and are not remapped on create; update deletes all
  factors and re-inserts with the sent ids. Keep level ids stable across edits (metrics `mainEffect` is
  keyed by `levelId`); duplicate must mint fresh factor/level/LCE ids.
- Update rebuilds condition payloads per decision point × condition, defaulting to conditionCode.
- Factor/level edits are not frozen after start (only conditions are) — fix.

## Steps

1. Enable Factorial type; Factors section card + Upsert Factor modal; factorial helper (pure functions:
   cross-product generation preserving condition ids/weights by level-id combination, condition code
   + display name).
2. Conditions card/table, payloads table, weights modal, TS prior modal/reward card show display names;
   hide add/delete condition for factorial.
3. Enrollment by factor/level (client-side aggregation from per-condition stats via LCEs).
4. Metrics query-result: stop mutating the `@Input` experiment.
5. Backend: ≥2 factors validation for FACTORIAL, freeze factors after start, LCE delete `.execute()`.
6. Tests + i18n; CLAUDE.md notes.
