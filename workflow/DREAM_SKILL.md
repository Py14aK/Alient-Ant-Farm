# Dream Skill: Memory Consolidation & Handoff Compactification

> **Skill ID**: `dream-consolidation`
> **Trigger**: Run at the end of every major milestone (`STAGE_4_DREAM`), after structural refactors, or whenever context compaction is approaching.

---

## Purpose

Just as biological dreaming prunes noise and strengthens durable long-term memory, the **Dream Skill** keeps Aethelgard's Wiki Memory, Dynamic Job Orchestrator, and workspace clean, truthful, and token-compact so subsequent sessions resume instantly without stale baggage.

---

## 4-Step Dream Protocol

### 1. Ground-Truth Code Audit (Compare Memory vs. Reality)
- Inspect `project.gadox.json`, active `addons/phases/phasePlugins.ts`, `scenes/`, and `scripts/` to detect drift between documented architecture and live code.
- Flag any outdated phase descriptions (e.g., if a phase upgraded from static 2D charts to live Babylon.js 3D), legacy file paths, or stale job statuses.

### 2. Workspace & Stale Artifact Cleanup
- Delete temporary browser-verification captures (`.playwright-cli/` screenshots, console dumps, snapshot YAMLs) once inspection passes.
- Audit TypeScript with `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` and remove unused imports, dead parameters, or orphaned helper modules.

### 3. Wiki Epoch Sync & Deduplication
- Update each separable epoch memory file **in place** (`wiki_phase_1_genesis.md`, `wiki_phase_2_orbits_and_eye.md`, `wiki_phase_3_voxel_colony.md`):
  - Replace obsolete behavior instead of appending contradictory notes.
  - Keep equations, state contracts, and visual stage layouts crisp and tabular.
- Update the master `wiki_memory.md` index so every GADOX folder domain (`scenes`, `scripts`, `autoload`, `resources`, `addons`, `tests`, `workflow`) and phase unlock invariant matches reality.

### 4. Handoff Compactification (Emit Resume Cursor)
- Compress historical narrative prose in `dynamic_job_orchestrator.md` into **one concise row per completed job** in the Archive table.
- Reset Section 1 (`Active Handoff Cursor`) to a minimal machine-actionable YAML block containing only:
  - `job_id`, `loop_state`, `last_completed_job`
  - `gadox_manifest: "project.gadox.json"`
  - `protected_invariants` pointer
  - `next_resume_hook`
- Never carry duplicate multi-paragraph recaps across turns once indexed.
