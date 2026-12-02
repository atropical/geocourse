# Changelog

Spec, schema and validator versions. Dates are UTC.

## Unreleased

- Spec 0.1: water courses (#5). New range types `waterway` (5.4: `water` river, lake, sea or canal; optional `width`) and `current` (5.5: `speed` in m/s, readers MUST apply it); hazard kinds `rapid` (optional `grade` 1 to 6) and `weir`; water surfaces `freshwater`, `saltwater` and `brackish`; rules 18 and 19; river example in 9.1. Sections 5.4 to 5.9 renumbered 5.6 to 5.11. "Cycling course" becomes "course"; sports follow from what a course is built on, with no `sports` field, and game rules stay in extensions.
- Schema 0.1: `waterway`, `current`, hazard `rapid`/`weir` with `grade`.
- Registry: range types `waterway`, `current`; hazard kinds `rapid`, `weir`.
- Validator: rules 18 and 19.
- Tests: valid river example; invalid water kind, overlapping currents, rapid grade 7, current on a road, water surface on a road, asphalt on a waterway, road over a waterway.
- Spec 0.1: optional `laps` on closed courses (rule 16); optional `roadRules` with `driveSide`, `signs` and `markings` (rule 17); section 7 shows wrong against right for extension names (`vendor_feature`) and extension types and kinds (`vendor:name`); section 10 moves scenery to a renderer-independent companion spec and says course extensions SHOULD NOT carry it beyond small hints.
- Spec: GeoCourse Scenery 0.1 outline at `spec/scenery-0.1/` (scope only).
- Schema 0.1: `laps`, `roadRules`.
- Registry: `road-standards.json` (`vienna`, `mutcd`, `sadc`, `japan`, `australia` signs; `vienna`, `mutcd` markings).
- Validator: rules 16 and 17; unknown road-standard ids are warnings.
- Tests: valid stadium loop with laps and road rules; invalid laps on an open course, 0 laps, and a bad `driveSide`.
- GeoCourse presented as a proposed open standard: status block on the home page and spec, process and path to 1.0 in Contributing, an Implementations list, and a /feedback/ link to issues.
- Spec 0.1: bend window clamped at the ends of an open course and wrapping on a loop, S-bends split where the direction changes, rule 9 windows defined, headings that round to 360° stored as 0, no finish marker on a closed course (rule 15), `widthSource` `"design"`, drafts may change until released.
- Schema 0.1: `widthSource` accepts `"design"`.
- Validator: rule 15, a finish marker on a closed course; measured apex as 5.4 defines it; bend completeness skipped above 10 000 km.
- Spec 0.1: working notes (trademark check, review findings and to-do lists) removed from section 10; only the rules they led to remain, and one open question on file size.
- Tests: valid S-bend and bend-at-start courses; invalid heading of 3600 (rule 5) and finish on a loop.

## Draft 0.1 — 2026-10-30

- Spec draft 0.1 published at `spec/0.1/`.
- JSON Schema 0.1 at `https://geocourse.org/schema/0.1/geocourse.schema.json`.
- Reference validator and `geocourse-validate` CLI covering rules 1 to 14 of section 8.
- Test files for 0.1: two valid courses and one invalid file per rule.
- Registry: range types, `kind` values, extension names, attribution licences.
