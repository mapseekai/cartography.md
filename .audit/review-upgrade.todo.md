- [x] Read the Principles section of the poteto-mode skill.

## figure-it-out/SKILL.md
- [x] ## Phase A: Frame
- [x] ## Phase B: Design the workflow
- [x] ## Phase C: Run the loop
- [x] ## Phase D: Keep the audit trail
- [x] ## Phase E: Verify and hand back

## poteto-mode/playbooks/investigation.md
- [x] 1. Trace the code the question is about. For motivation questions, also route through the **why** skill.
- [x] 2. Throughput checkpoint stays one line: `throughput checkpoint: n/a, read-only investigation`.
- [x] 3. Produce the output (Overview / Key Concepts / How It Works / Where Things Live / Gotchas), or a recommendation with a tradeoffs table if the request is a decision between alternatives.
- [x] 4. Apply the **unslop** skill to the reply.

## swarm/SKILL.md
- [x] 1. Frame
- [x] 2. Fan out
- [x] 3. Aggregate
- [x] 4. Report
- [x] 1. State the done predicate and the artifact or report the swarm must return.
- [x] 2. Choose the shape. Partition into slices, race N workers on identical briefs, or mix both. For a race or mixed shape, declare `first pass`, `rank all`, or `best-of` before spawning.
- [x] 3. Pick the worker model from the `swarm workers` line in `pstack-models.md`. If the sheet or that line is missing, use the default in [Models](#models). For `auto` or `inherit-parent`, omit `model` so the workers run on the parent model. If the `Agent` tool rejects a slug, use the default and say so. If it rejects the default, use the closest valid slug of the same family from its error message. For a model race, name each arm's model up front. Pick each subagent's reasoning level for the job, per the Subagents section of the **poteto-mode** skill.
- [x] 4. Give each worker its own writable output when it writes. When workers verify or measure commits, each brief names the exact SHAs. A measurement brief also names the method (sample count, what one sample is, order). The worker records both in its result.

## no-comments/SKILL.md
- [x] 1. Spawn `Agent` with `subagent_type: "pstack:comment-sicko"`. Pass the scope. Pick each subagent's reasoning level for the job, per the Subagents section of the **poteto-mode** skill. Do not restate its rules.

   Set `model` to the `no-comments reviewer` line in `pstack-models.md`, or to the default in [Models](#models) if the sheet or that line is missing. Leave `model` unset when the value is `auto` or `inherit-parent`. If the `Agent` tool rejects a slug, use the default and say so. If it rejects the default, use the closest valid slug of the same family from its error message.
- [x] 2. Inspect its report and diff. Reject application-code edits, scope escapes, exception-protected deletions, misstated `MUST KILL` reasons, and flags that treat kept intentional code as guilty. Reshape flags on our-code surprises stay actionable. Do not restore those comments. A keep survives only with proof it is about something we cannot change. Audit missed scoped lint and TypeScript suppressions. Correctness or safety suppressions stay actionable `MUST KILL`s. Restore deletions only with exact exceptions and scoped proof. Before accepting thin `IMPORTANT` or `do not remove` kills or keeps, trace their symbol or run `/why` on it. If a kill is ambiguous, do not restore. If a keep is refuted or still ambiguous, delete it. Revert and rerun one rejected report with the failure named. Reject a second, report it open, and fail `/no-comments` for that report's rejected findings, not for the run.

   A `HOLD` that names a rule of a dependency, platform, vendor, or protocol and where to check it is not an ambiguous keep. Leave it in place and report it open. Any other `HOLD` is an ambiguous keep. Reject a kill of a comment that states such a rule unless the report cites a documentation page or source file that refutes the rule or shows it binds something else. Restore that comment as a `HOLD`, even where an ambiguous kill would otherwise stay deleted. After a second rejection, revert its rejected findings and finish steps 3 to 6 with every finding you accepted.
- [x] 3. Fix trivial accepted flags directly by deleting a dead path, dropping a parameter, or using the real API. If any fix needs a shape, run `/architect` once for the accepted set and surrounding code. Stop at the sketch. Architect shapes. Step 4 implements.
  - skip: No actionable comment flags were accepted.
- [x] 4. Implement the smallest root-cause fix in scope. Remove every named workaround. If the root cause is out of scope, land the smallest in-scope fix and report the rest open. The **principle-fix-root-causes** and **principle-redesign-from-first-principles** skills guide intent only. Neither authorizes widening the fence nor fixing instances outside it. Never bolt on symptom guards.
  - skip: No comment-related workarounds required a change.
- [x] 5. Constraint comments say `do not remove`, `do not change wording`, or `talk to X before changing`. Leave keeps about things we cannot change. Offer the cheapest in-scope type, runtime, test, or CI lint. Wait for interactive approval. Unattended and eval require caller pre-approval. If approved, encode then delete. Otherwise delete, report the constraint open, and sketch out-of-scope work.
  - skip: No constraint comments needed an encoding decision.
- [x] 6. Report the deletion count, restored comments, `HOLD` comments, reruns, architect sketch, fixes, encoding offers, encodings, unenforced constraints, and other open work.

## Work
- [x] Check baseline, inventory direct dependencies, actions and pins. Compare against registry latest.
- [x] Review CLI, parser, linter, generator and data profile. Reproduce each finding.
- [x] Update manifests, lockfile, build tools, CI and adapt required compatibility changes.
- [x] Reinstall frozen. Run checks, examples, packed CLI and API on supported Node versions.
- [x] Review changes, check evidence and report gaps.


## Outcome

- throughput checkpoint: n/a, read-only investigation
- Comment pass on the original code had zero deletions, restorations, HOLDs or reruns, no architecture sketch, no encoding offers and no unenforced constraints. The upgrade clarifies why the release check accepts the legacy CI prefix.
- The three read-only reviewers covered the CLI, the two private skills and comments. A separate review examined the upgrade and its evidence. Review findings and acceptance tests are in review-findings.md.
- No release, commit or issue creation was requested. Remote GitHub Actions and Linux were not exercised.
