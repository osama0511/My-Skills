---
name: plan-critique
description: >-
  Structured iterative Plan -> Adversarial Critique -> Refine -> Execute -> Archive workflow for
  Google Antigravity (Agy / Gemini CLI), Claude Code, Codex, and Copilot CLI. Keeps written plans
  as persistent markdown files with adversarial evidence-based critiques (CONFIRMED/UNVERIFIED
  findings + 1-10 grades), automated multi-pass critique/merge cycles (plan-cycle), verified
  step-by-step execution (plan-execute), and clean archival (plan-archive). Use via /plan-critique
  when designing complex refactors, skill redesigns, architecture plans, or multi-stage video
  studio upgrades before writing code.
---

# Plan Critique — Plan -> Critique (Iterate) -> Execute -> Archive (`/plan-critique`)

A structured, adversarial plan-review and verified execution workflow bundled from **`serbanghita/plan-critique-skills`** (MIT License), with first-class support for **Google Antigravity (Agy / Gemini CLI)** via `.gemini/plan-critique-config.json` (plus cross-fallback for `.claude/`, `.codex/`, and `.copilot/`).

> **Why It Exists:** Instead of blindly jumping into code from an unchecked draft, you own a persistent `plan.md`, the agent runs an **adversarial evidence-based critique** (`critique.md` checking real files, types, edge cases, and verification steps with `CONFIRMED` / `UNVERIFIED` tags and 1–10 grades), you approve changes, and execution proceeds step-by-step with verification.

---

## 1. Workflow Loop

```text
create ──► edit plan.md ──► critique ──► read critique.md, update plan.md
               ▲                                        │
               └──────── iterate until satisfied ───────┘
                                   │
                                   ▼
                              execute ──► archive
```

Or run `create -> critique -> merge` iteratively (up to `cycleIterations`, stopping for your explicit approval before executing) via **`cycle`**!

---

## 2. Mode Router (5 Bundled Modules — Read Module `SKILL.md` + Working Agreement First)

Before running any phase, **read [./modules/plan-create/working-agreement.md](./modules/plan-create/working-agreement.md)** (binding rules for `create`, `critique`, `cycle`, and `execute`) and the matching module:

| Mode / Intent | Module File | Supporting Format File | What It Does |
|---|---|---|---|
| **Initialize plan** (`create` / `/plan-create`) | [./modules/plan-create/SKILL.md](./modules/plan-create/SKILL.md) | `plan-template.md`, `working-agreement.md` | Configures `[plansFolder]` (default `.planning`) in `.gemini/plan-critique-config.json` and creates `[plansFolder]/[slug]/plan.md` |
| **Adversarial review** (`critique` / `/plan-critique`) | [./modules/plan-critique/SKILL.md](./modules/plan-critique/SKILL.md) | `critique-format.md` | Verifies codebase evidence, edge cases, risks & testability; writes `critique.md` with `CONFIRMED`/`UNVERIFIED` proof and 1–10 ratings |
| **Draft + critique loop** (`cycle` / `/plan-cycle`) | [./modules/plan-cycle/SKILL.md](./modules/plan-cycle/SKILL.md) | `cycle-log-format.md` | Drafts `plan.md` (if absent), runs critique & safe merges up to 3 rounds, asks about every non-obvious trade-off, and stops for human approval |
| **Verified execution** (`execute` / `/plan-execute`) | [./modules/plan-execute/SKILL.md](./modules/plan-execute/SKILL.md) | `execution-log-format.md`, `execution-state-format.md` | Parses approved `plan.md` into steps, confirms, executes tests-first with verification, and logs progress |
| **Archive finished plan** (`archive` / `/plan-archive`) | [./modules/plan-archive/SKILL.md](./modules/plan-archive/SKILL.md) | `archive-info-format.md` | Moves completed/abandoned plan to `[plansFolder]/archived/` with `archive-info.md` summary |

---

## 3. Agent Setup Guides & Methodologies (`./docs/`)

- **Google Antigravity / Gemini CLI:** [./docs/agy.md](./docs/agy.md)
- **Critique Methodologies:** [./docs/methodologies.md](./docs/methodologies.md)
- **Other Agents:** [./docs/claude-code.md](./docs/claude-code.md), [./docs/codex.md](./docs/codex.md), [./docs/copilot.md](./docs/copilot.md)

> **Git Tip:** Add `.planning/.sessions/` to your project `.gitignore` when running parallel plans across terminals.

---

## 4. Synergy With `My-Skills`

- **Skill & Engine Redesigns (e.g. upgrading `/toon-video-studio`):** Use `/plan-critique cycle` before touching complex Remotion/Three.js/Blender pipelines so every shader, camera, rig, and audio contract is stress-tested and verified on paper before coding.
- **Building Custom Viral Video Engines (`/style-short` + `/hyperframes` + `/openmontage`):** Turn your custom style architecture into a persistent, critiqued `plan.md` and execute each production milestone cleanly without regressions.

---

## 5. License & Attribution

Bundled from [`serbanghita/plan-critique-skills`](https://github.com/serbanghita/plan-critique-skills) under the MIT License (see [`./LICENSE`](./LICENSE)).
