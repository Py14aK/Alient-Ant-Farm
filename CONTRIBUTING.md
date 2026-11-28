# Contributing to Aethelgard

Welcome! **Aethelgard: First We Must Prompt The Universe** uses a **GADOX** (Godot-style top-level domain) + **Babylon.js** + **headless TypeScript** architecture declared in `project.gadox.json`.

## Top-Level GADOX Architecture

1. **`scenes/` (`@scenes/*`)**
   - `App.tsx`: Root shell, sequential 3-phase stepper, and command sidebar layout.
   - `phase1/Phase1GenesisStage.tsx`, `phase2/Phase2OrbitsStage.tsx`, `phase3/CosmicViewport3D.tsx`: Strictly isolated per-phase stages.
   - `overlays/` & `ui/`: D3 divergence/entropy overlays, command dock, telemetry probes, and modals.
2. **`scripts/` (`@scripts/*`)**
   - `core/babylonEngine.ts`, `core/FixedTimestepLoop.ts`, `core/PhasePluginRegistry.ts`: Shared Babylon.js WebGL/Fixed-Timestep backbone and plugin registry.
   - `babylon/`: `BabylonGenesisEngine.ts` (Phase I 3D nebula & star forge), `BabylonColonyEngine.ts` (Phase III 3D voxel ant-farm), and `voxelTextures.ts`.
   - `physics/juliaPhysicsSolver.ts`: Astrophysical mass-luminosity, Goldilocks bounds, and hydrostatic climate solver.
3. **`autoload/` (`@autoload/*`)**
   - `causalEngine.ts`, `contentPacks.ts`, `sound.ts`: Global simulation orchestrator, schema-validated pack loader, and Web Audio synthesizer.
4. **`resources/` (`@resources/*`)**
   - `packs/` (`worlds.json`, `scenarios.json`, `loopholeRules.json`), `types/cosmos.ts`, and `styles/index.css`.
5. **`addons/` (`@addons/*`)**
   - `phases/phasePlugins.ts`, `oracle/ScienceOracleChat.tsx`, and `comms/GoogleChatSidePanel.tsx`.
6. **`workflow/` (`@workflow/*`) & `tests/`**
   - `workflow/AGENTIC_ORCHESTRATOR.md` & `workflow/DREAM_SKILL.md`: Goal-loop execution rules and wiki compaction skill.
   - `tests/engineCore.test.ts`: Automated `node:test` verification suite.

## Agile Development & Verification Workflow

1. **Install dependencies**: `npm install`
2. **Run headless engine tests**: `npm test`
3. **Type-check & build**: `npm run lint && npm run build`
4. **Start local full-stack dev server**: `npm run dev`
