<!-- ph-managed:v1 -->
# Development Workflow

This project uses the Trellis `.trellis/` workflow format natively powered by `ph`.

## Phase Index

```
Phase 1: Plan    -> classify, get task-creation consent, then write planning artifacts
Phase 2: Execute -> implement only after task status is in_progress
Phase 3: Finish  -> verify, update spec, commit, archive, and log session
```

[workflow-state:no_task]
No active task. Classify the turn first; for non-trivial work ask consent before running `ph task create`.
To resume a half-finished task, run `ph tasks` or `ph resume [slug]`.
[/workflow-state:no_task]

[workflow-state:task_error]
Active task record could not be read. Inspect its `task.json` and repair it before continuing.
[/workflow-state:task_error]

### Phase 1: Plan
- 1.0 Create task (`ph task create "<title>" --description "<summary>" --slug <slug>`)
- 1.1 Explore requirements (`prd.md`; complex tasks also add `design.md` and `implement.md`)
- 1.2 Research (persist findings under `<task>/research/`)
- 1.3 Curate context (`ph task context add <task> implement|check <spec-path> "<reason>"` when manifests exist)
- 1.4 Activate task after user review (`ph task start <task>`)

[workflow-state:planning]
Stay in Phase 1 planning. Finish `prd.md` (plus `design.md` and `implement.md` for complex tasks), curate context manifests if present, and ask for user review before running `ph task start`.
[/workflow-state:planning]

### Phase 2: Execute
- 2.1 Implement against reviewed artifacts and `.trellis/spec/` guidelines (`ph context --mode packages`; keep main session thin via `ph subagent prepare|harvest` on subagent-capable platforms)
- 2.2 Quality check (tests, lint, type-check, spec compliance) and checkpoint milestones (`ph save -m "<next safe step>"`)
- 2.3 Rollback or return to Phase 1 if requirements change

[workflow-state:in_progress]
Execute per `prd.md` / `design.md` / `implement.md` and `.trellis/spec/`. Respect STOP, `meta.hold`, and stale `D-*` guards surfaced by `ph brief`. Run tests, save milestones with `ph save -m "..."`, update specs, commit, then wrap up with `ph task archive` and `ph session log`.
[/workflow-state:in_progress]

### Phase 3: Finish
- 3.2 Debug retrospective (when debugging looped)
- 3.3 Spec update (capture new contracts or pitfalls under `.trellis/spec/`)
- 3.4 Commit changes in logical batches (confirm with user)
- 3.5 Archive completed task (`ph task archive <task>`) and record journal (`ph session log --title "..." --summary "..."`). Subagents finishing/landing a subtask MUST complete archival, journal logging, and clean merged worktree/branch cleanup BEFORE `ph subagent complete` handoff to the main session.

[workflow-state:completed]
Task completed. Confirm commits are clean, then archive (`ph task archive`) and log the session (`ph session log`).
[/workflow-state:completed]

---

## Phase 1: Plan

#### 1.0 Create task
Run `ph task create "<title>" --description "<one-line summary>" --slug <slug>` after user consent.

#### 1.1 Requirement exploration
Inspect codebase evidence first, ask one high-value question at a time, and update `prd.md` immediately. Complex tasks add `design.md` and `implement.md`.

#### 1.2 Research
Persist external and codebase research under `<task>/research/*.md` so findings survive context compaction.

#### 1.3 Configure context
When `implement.jsonl` / `check.jsonl` exist, curate spec and research paths via `ph task context add`.

#### 1.4 Activate task
After explicit user approval of the planning summary, run `ph task start <task>` to flip `planning -> in_progress`.

## Phase 2: Execute

#### 2.1 Implement
Read `.trellis/spec/` guidelines (`ph context --mode packages`), then execute `prd.md`, `design.md`, and `implement.md`.

#### 2.2 Quality check
Run unit tests, lint, type-check, and cross-layer checks until green. Save checkpoints at milestones with `ph save -m "<next safe step>"`.

## Phase 3: Finish

#### 3.3 Spec update
Record new conventions, contracts, or bug preventions under `.trellis/spec/`.

#### 3.4 Commit changes
Inspect `git status --porcelain`, propose logical commit batches, and commit after user confirmation.

#### 3.5 Wrap-up
Run `ph task archive <task>` and `ph session log --title "..." --summary "..."` (for subagents completing/landing a subtask, finish this archive & clean-worktree flow BEFORE `ph subagent complete` handoff to the main session).
