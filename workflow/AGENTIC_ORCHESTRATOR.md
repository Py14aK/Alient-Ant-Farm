# Aethelgard Agentic Workflow & Goal-Loop Orchestrator

> Canonical repository-level mandate for **Aethelgard: First We Must Prompt The Universe** (mirrored in project memory artifact `dynamic_job_orchestrator.md`). Every engineering turn follows a deterministic goal-driven execution loop rather than ad-hoc prompting.

---

## 1. The Goal & Loop Mandate

```
┌────────────────────────────────────────────────────────────────────────────┐
│                   AGENTIC GOAL & LOOP ORCHESTRATION                        │
│                                                                            │
│   [1. CLARIFY & PLAN] ──▶ [2. GADOX BUILD] ──▶ [3. HARD VERIFY GATE]       │
│           ▲                                            │                   │
│           │ (Scope Shift)                              ▼ (All Gates Pass)  │
│   [5. INDEX & AUTO-CONTINUE] ◀── [4. DREAM SKILL] ◀────┘                   │
│           │                       (Compact + Sync)     │ (Gate Fails)      │
│           ▼                                            └──▶ [PATCH & LOOP] │
│   Emit Compact YAML Handoff Cursor                                         │
└────────────────────────────────────────────────────────────────────────────┘
```

### Mandatory Loop Stages
1. **`STAGE_1_PLAN` (Clarify & Architect)**:
   - When planning mode is active (`plan always on`), resolve design ambiguities first (`ask_question`), inspect the live codebase, and produce `implementation_plan.md` before modifying application code.
2. **`STAGE_2_BUILD` (GADOX Modular Execution)**:
   - Respect Godot-style domain boundaries declared in `project.gadox.json`:
     - `scenes/` — React scene views, 3D/2D canvases, overlays, and UI HUDs
     - `scripts/` — Babylon.js engine core (`core/babylonEngine.ts`), fixed-timestep loop, scene adapters, and physics solvers
     - `autoload/` — Global singletons (`causalEngine.ts`, `contentPacks.ts`, `sound.ts`)
     - `resources/` — JSON scenario/rule/world packs, TypeScript data contracts, and global styles
     - `addons/` — Pluggable phase modules (`phasePlugins.ts`), Science Oracle, and Google Chat Comms
     - `tests/` — Headless `node:test` verification suite
3. **`STAGE_3_VERIFY` (Hard Quality Gate)**:
   - Execute and pass **all** checks after the final code edit:
     1. `npm test` (`tsx --test tests/engineCore.test.ts`)
     2. `npm run lint` (`tsc --noEmit`) + unused symbol audit (`--noUnusedLocals --noUnusedParameters`)
     3. `npm run build` (`vite build`)
     4. Headless Chromium inspection (`1440×900`, `0` console/page errors, visual screenshot audit)
4. **`STAGE_4_DREAM` (Dream Skill Consolidation)**:
   - Trigger `workflow/DREAM_SKILL.md` to prune stale captures/dead code, reconcile separable phase wiki pages with ground truth, and compact handoff history.
5. **`STAGE_5_INDEX` (Stamp & Continue)**:
   - Append a single compact row to the Completed Jobs Archive (`dynamic_job_orchestrator.md`), update `wiki_memory.md`, and reset the YAML handoff cursor cleanly for the next job.

---

## 2. Protected Architecture Invariants

- **Strict Sequential Unlock**: `Phase I -> Phase II -> Phase III` gated by `maxUnlockedPhase`, with Read-Only Archive locks on completed epochs.
- **Shared Babylon.js Core**: Both Phase I (`BabylonGenesisEngine`) and Phase III (`BabylonColonyEngine`) initialize through `scripts/core/babylonEngine.ts` (`FixedTimestepLoop` + WebGL recovery + idempotent `dispose()`).
- **Prompt-Driven Calibration (Phase I & II)**: Physics and biology shifts come strictly from Player 1 + Player 2 Active/Passive prompt moves (plus `Arrow of Time` and orbital planet selection), never hidden cheat sliders.
- **Real Server AI Proxy**: `/api/cosmos/weave-turn` and `/api/cosmos/oracle-chat` in `server.ts` run `@google/genai` with automatic model failover.
