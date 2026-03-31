# Ralph-dev Workflow Rules

## CRITICAL: Recovery After Context Compression

**If you're unsure of current state, ALWAYS do this FIRST:**

```bash
# Step 1: Query current phase
ralph-dev state get --json

# Step 2: Check task progress
ralph-dev tasks list --json

# Step 3: Get next task (if in implement phase)
ralph-dev tasks next --json
```

**Then resume based on phase:**
| Phase | Action |
|-------|--------|
| `clarify` | Use Skill tool: `skill: "ralph-dev:phase-1-clarify"` |
| `breakdown` | Use Skill tool: `skill: "ralph-dev:phase-2-breakdown"` |
| `implement` | Use Skill tool: `skill: "ralph-dev:phase-3-implement"` |
| `heal` | Use Skill tool: `skill: "ralph-dev:phase-4-heal"` |
| `deliver` | Use Skill tool: `skill: "ralph-dev:phase-5-deliver"` |
| `none` | Initialize: `ralph-dev state set --phase clarify` |

---

## Phase State Machine

```
CLARIFY → BREAKDOWN → IMPLEMENT ⇄ HEAL → DELIVER → COMPLETE
```

**Valid Transitions:**
- `clarify` → `breakdown`
- `breakdown` → `implement`
- `implement` → `heal` (on error)
- `implement` → `deliver` (all tasks done)
- `heal` → `implement` (fixed)
- `deliver` → `complete`

---

## Phase 1: CLARIFY

- **Skill:** `ralph-dev:phase-1-clarify`
- **Goal:** Generate PRD from user requirements
- **Input:** Natural language requirement
- **Output:** `.ralph-dev/prd.md`
- **Transition:** `ralph-dev state set --phase breakdown`

---

## Phase 2: BREAKDOWN

- **Skill:** `ralph-dev:phase-2-breakdown`
- **Goal:** Decompose PRD into atomic tasks (<30 min each)
- **Input:** `.ralph-dev/prd.md`
- **Output:** `.ralph-dev/tasks/*.md` + `index.json`
- **Create tasks via CLI:**
  ```bash
  ralph-dev tasks create --id <id> --module <mod> --priority <n> --description "..."
  ```
- **REQUIRES:** User approval before transition
- **Transition:** `ralph-dev state set --phase implement`

---

## Phase 3: IMPLEMENT

- **Skill:** `ralph-dev:phase-3-implement`
- **Goal:** Implement all tasks with TDD
- **Loop (CRITICAL):**
  1. `ralph-dev tasks next --json` → Get next task
  2. `ralph-dev tasks start <id>` → Mark as started
  3. Write failing test first (TDD)
  4. Implement minimal code to pass
  5. `ralph-dev tasks done <id>` → On success
  6. Invoke Phase 4 (heal) → On failure
  7. Repeat until no pending tasks
- **Fresh context:** Each task uses fresh agent (Task tool)
- **Transition:** `ralph-dev state set --phase deliver`

---

## Phase 4: HEAL

- **Skill:** `ralph-dev:phase-4-heal`
- **Goal:** Fix implementation errors
- **Trigger:** Invoked by Phase 3 when tests fail
- **Circuit breaker:** Max 5 consecutive failures
- **On fix:** Return to Phase 3
- **On circuit open:** `ralph-dev tasks fail <id>`, continue with next

---

## Phase 5: DELIVER

- **Skill:** `ralph-dev:phase-5-deliver`
- **Goal:** Create commit and PR
- **Steps:**
  1. Run quality gates: `ralph-dev detect --json` → get verify commands
  2. Execute: test, lint, typecheck, build
  3. Create git commit
  4. Create pull request
- **Transition:** `ralph-dev state set --phase complete`

---

## Error Handling

| Situation | Action |
|-----------|--------|
| Tests fail | Invoke `ralph-dev:phase-4-heal` skill |
| Heal fails 5x | `ralph-dev tasks fail <id>`, continue |
| No tasks left | Transition to deliver phase |
| State not found | `ralph-dev state set --phase clarify` |
| Unknown phase | Query CLI: `ralph-dev state get --json` |
