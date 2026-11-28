import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CosmicViewport3D } from '@scenes/phase3/CosmicViewport3D';
import { Phase1GenesisStage } from '@scenes/phase1/Phase1GenesisStage';
import { Phase2OrbitsStage } from '@scenes/phase2/Phase2OrbitsStage';
import { DivineCommandDock } from '@scenes/ui/DivineCommandDock';
import { EntropyHeatmapOverlayD3 } from '@scenes/overlays/EntropyHeatmapOverlayD3';
import { DivergenceMapD3 } from '@scenes/overlays/DivergenceMapD3';
import { ChronicleModal, TitleScreenOverlay } from '@scenes/ui/TitleAndModals';
import { TelemetryProbes } from '@scenes/ui/TelemetryProbes';
import {
  CelestialWorldType,
  CosmicPhase,
  CosmosGameState,
  OracleChatMessage,
  TimeArrowMode,
} from '@resources/types/cosmos';
import {
  applyDeterministicAndAiWeave,
  createInitialCosmosState,
  evaluatePlanetArchetype,
  synthesizeMainAlien,
} from '@autoload/causalEngine';
import { solveJuliaAtmosphericPhysics } from '@scripts/physics/juliaPhysicsSolver';
import { phasePluginRegistry } from '@addons/phases/phasePlugins';
import { soundEngine } from '@autoload/sound';
import {
  Eye,
  Flame,
  PanelRightClose,
  PanelRightOpen,
  Volume2,
  VolumeX,
  RotateCcw,
  BookOpen,
  GitBranch,
  Lock,
  Check,
  X,
} from 'lucide-react';

export default function App() {
  const [gameState, setGameState] = useState<CosmosGameState>(() =>
    createInitialCosmosState()
  );
  const [showTitleScreen, setShowTitleScreen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return new URLSearchParams(window.location.search).get('autostart') !== '1';
  });
  const [showChronicleModal, setShowChronicleModal] = useState<boolean>(false);
  const [showFullConstellationModal, setShowFullConstellationModal] = useState<boolean>(false);
  const [showEntropyHeatmap, setShowEntropyHeatmap] = useState<boolean>(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
  const [isWeaving, setIsWeaving] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [inspectedEntity, setInspectedEntity] = useState<{
    title: string;
    subtitle: string;
    details: string;
  } | null>(null);

  const currentPhaseRef = useRef<CosmicPhase>(gameState.phase);
  currentPhaseRef.current = gameState.phase;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = e.key.toLowerCase();
      if (key === 'h') {
        e.preventDefault();
        setIsSidebarOpen((prev) => !prev);
      } else if (key === 'e' && currentPhaseRef.current === 3) {
        e.preventDefault();
        setShowEntropyHeatmap((prev) => !prev);
      } else if (key === 'v' && currentPhaseRef.current === 3) {
        e.preventDefault();
        setGameState((prev) => ({
          ...prev,
          phase2: {
            ...prev.phase2,
            ocular: {
              ...prev.phase2.ocular,
              simulateAlienVisionFilter: !prev.phase2.ocular.simulateAlienVisionFilter,
            },
          },
        }));
      } else if (e.key === 'Escape') {
        setShowChronicleModal(false);
        setShowFullConstellationModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    soundEngine.setMuted(nextMuted);
  };

  const handleStartGame = useCallback(() => {
    soundEngine.playBigBangPulse();
    setShowTitleScreen(false);
  }, []);

  const handleAdvancePhase = useCallback((targetPhase: CosmicPhase) => {
    setGameState((prev) => {
      if (!phasePluginRegistry.canUnlockPhase(prev, targetPhase)) return prev;
      soundEngine.playWeaveChord(targetPhase);
      return phasePluginRegistry.transitionToPhase(prev, targetPhase);
    });
    setInspectedEntity(null);
    if (targetPhase !== 3) {
      setShowEntropyHeatmap(false);
    }
  }, []);

  const handleSelectWorld = useCallback((worldId: CelestialWorldType) => {
    soundEngine.playClick(620);
    setGameState((prev) => {
      if (prev.phase2.worldLockedInStone) return prev;
      const worldDef = prev.candidateWorlds.find((w) => w.id === worldId);
      if (!worldDef) return prev;
      const next: CosmosGameState = JSON.parse(JSON.stringify(prev));
      next.phase2.selectedWorldType = worldId;
      next.phase2.densityG = worldDef.defaultDensityG;
      next.phase2.molecules.acidity = worldDef.defaultAcidity;
      next.phase2.molecules.h2o = worldDef.defaultH2O;
      next.phase2.atmosphericPhysics = solveJuliaAtmosphericPhysics(
        next.phase1,
        next.phase2,
        next.candidateWorlds,
        next.phase3.climate.fossilFuelBurned
      );
      const evalRes = evaluatePlanetArchetype(next.phase2, next.phase3.climate.seaLevelY);
      next.phase2.emergentArchetype = evalRes.archetype;
      next.phase2.diagnosticAlerts = evalRes.alerts;
      next.mainAlien = synthesizeMainAlien(next.phase1, next.phase2);
      return next;
    });
  }, []);

  const handleSetTimeArrow = useCallback((arrow: TimeArrowMode) => {
    soundEngine.playClick(480);
    setGameState((prev) => {
      if (prev.phase1Locked) return prev;
      return {
        ...prev,
        phase1: {
          ...prev.phase1,
          timeArrow: arrow,
        },
      };
    });
  }, []);

  const handleUpdateCutaway = useCallback((sliceZ: number, sliceY: number) => {
    setGameState((prev) => ({
      ...prev,
      phase3: {
        ...prev.phase3,
        cutawaySliceZ: sliceZ,
        cutawaySliceY: sliceY,
      },
    }));
  }, []);

  const handleToggleAlienVision = useCallback(() => {
    soundEngine.playClick(540);
    setGameState((prev) => ({
      ...prev,
      phase2: {
        ...prev.phase2,
        ocular: {
          ...prev.phase2.ocular,
          simulateAlienVisionFilter: !prev.phase2.ocular.simulateAlienVisionFilter,
        },
      },
    }));
  }, []);

  const handleAppendOracleMessages = useCallback((msgs: OracleChatMessage[]) => {
    setGameState((prev) => ({
      ...prev,
      oracleHistory: [...prev.oracleHistory, ...msgs],
    }));
  }, []);

  const handleDismissBanner = useCallback(() => {
    setGameState((prev) => ({
      ...prev,
      phaseTransitionBanner: null,
    }));
  }, []);

  const handleWeaveTurn = async (
    p1Active: string,
    p1Passive: string,
    p2Active: string,
    p2Passive: string,
    actingMode: 'player1' | 'player2' | 'both' = 'both'
  ) => {
    if (isWeaving) return;
    if (
      (gameState.phase === 1 && gameState.phase1Locked) ||
      (gameState.phase === 2 && gameState.phase2.worldLockedInStone)
    ) {
      return;
    }
    setIsWeaving(true);
    soundEngine.playWeaveChord(gameState.phase);

    setApiError(null);
    let aiResponseData: Record<string, unknown> | null = null;
    const controller = new AbortController();
    const fetchTimeout = window.setTimeout(() => controller.abort(), 26000);
    try {
      const response = await fetch('/api/cosmos/weave-turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          phase: gameState.phase,
          p1Active,
          p1Passive,
          p2Active,
          p2Passive,
          actingMode,
          currentState: {
            entropyIndex: gameState.entropyIndex,
            phase1: gameState.phase1,
            phase2: gameState.phase2,
            mainAlien: gameState.mainAlien,
            phase3Summary: {
              eraTitle: gameState.phase3.eraTitle,
              divergenceScores: gameState.phase3.divergenceScores,
              resources: gameState.phase3.resources,
              weather: gameState.phase3.weather,
              existingFeatures: gameState.phase3.implementedFeatures.map((f) => ({
                name: f.name,
                category: f.category,
                status: f.status,
                voxelEffect: f.voxelEffect,
              })),
            },
          },
        }),
      });
      const data = await response.json().catch(() => null);
      if (response.ok && data) {
        aiResponseData = data;
      } else {
        setApiError(
          (data && typeof data.message === 'string' && data.message) ||
            `Causal Weaver API error (HTTP ${response.status}).`
        );
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        setApiError('Causal Weaver timed out — applied deterministic physics & loophole engine.');
      } else {
        setApiError(
          err instanceof Error ? err.message : 'Unable to reach the Causal Weaver server.'
        );
      }
    } finally {
      window.clearTimeout(fetchTimeout);
    }

    setGameState((prev) => {
      const updated = applyDeterministicAndAiWeave(
        prev,
        p1Active,
        p1Passive,
        p2Active,
        p2Passive,
        aiResponseData,
        actingMode
      );
      if (updated.phase === 2 && updated.phase2.greatFireActive && !prev.phase2.greatFireActive) {
        soundEngine.playGreatFireIgnite();
      } else {
        soundEngine.playEntropyDrone();
      }
      return updated;
    });

    setIsWeaving(false);
  };

  const handleResetCosmos = () => {
    soundEngine.playBigBangPulse();
    setInspectedEntity(null);
    setApiError(null);
    setShowEntropyHeatmap(false);
    setGameState(createInitialCosmosState());
  };

  return (
    <div
      data-phase={gameState.phase}
      data-max-unlocked-phase={gameState.maxUnlockedPhase}
      className="flex flex-col w-screen h-screen overflow-hidden select-none bg-[#06090F] text-slate-100"
    >
      {/* Row 1: Single-Row Top Header with Strict Sequential Stepper & Phase-Scoped Telemetry */}
      {!showTitleScreen && (
        <header className="relative z-30 h-12 shrink-0 flex items-center justify-between gap-4 px-4 bg-[#080C12] border-b border-slate-800/90">
          {/* Left Zone: Brand & Sequential Phase Stepper */}
          <div className="flex items-center gap-4 min-w-0">
            <span className="font-display text-sm font-bold tracking-wider text-slate-100 whitespace-nowrap shrink-0">
              Aethelgard
            </span>

            <nav
              aria-label="Evolutionary Phases"
              className="flex items-center gap-1 p-0.5 bg-[#04070B] border border-slate-800 rounded-md shrink-0"
            >
              {phasePluginRegistry.list().map((plugin) => {
                const p = plugin.phaseId;
                const isUnlocked = phasePluginRegistry.canUnlockPhase(gameState, p);
                const isActive = gameState.phase === p;
                const isArchived = plugin.isArchiveLocked(gameState);
                const label = plugin.shortLabel;
                const lockTitle = !isUnlocked
                  ? plugin.getLockHint(gameState)
                  : isArchived
                    ? `${label} (Locked Archive — click to inspect)`
                    : label;

                return (
                  <button
                    key={p}
                    type="button"
                    disabled={!isUnlocked}
                    onClick={() => handleAdvancePhase(p)}
                    title={lockTitle}
                    aria-current={isActive ? 'step' : undefined}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? p === 1
                          ? 'bg-amber-400 text-slate-950 font-semibold'
                          : p === 2
                            ? 'bg-sky-400 text-slate-950 font-semibold'
                            : 'bg-emerald-500 text-slate-950 font-semibold'
                        : isUnlocked
                          ? 'text-slate-300 hover:text-slate-100 hover:bg-slate-800/70 cursor-pointer'
                          : 'text-slate-600 cursor-not-allowed'
                    }`}
                  >
                    {!isUnlocked && <Lock className="w-3 h-3 shrink-0" />}
                    {isUnlocked && isArchived && !isActive && (
                      <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                    )}
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Center Zone: Strictly Phase-Scoped Telemetry Strip driven by Active Phase Plugin */}
          <div className="hidden xl:flex items-center gap-3.5 text-[11px] font-mono-tabular text-slate-300 shrink-0">
            {phasePluginRegistry
              .get(gameState.phase)
              .getTelemetry(gameState)
              .map((metric, idx) => {
                const toneClass =
                  metric.tone === 'amber'
                    ? 'text-amber-300'
                    : metric.tone === 'sky'
                      ? 'text-sky-300'
                      : metric.tone === 'emerald'
                        ? 'text-emerald-300'
                        : metric.tone === 'rose'
                          ? 'text-rose-300'
                          : 'text-slate-200';
                return (
                  <React.Fragment key={metric.id}>
                    {idx > 0 && (
                      <span className="text-slate-600" aria-hidden="true">
                        ·
                      </span>
                    )}
                    <span className={`${toneClass} whitespace-nowrap`}>
                      {metric.label} {metric.value}
                    </span>
                  </React.Fragment>
                );
              })}

            {gameState.phase === 3 && (
              <>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <TelemetryProbes
                  gameState={gameState}
                  showEntropyHeatmap={showEntropyHeatmap}
                  onToggleEntropyHeatmap={() => setShowEntropyHeatmap((prev) => !prev)}
                />
              </>
            )}
          </div>

          {/* Right Zone: Utility Actions & Sidebar Toggle */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowFullConstellationModal(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-amber-300 hover:bg-slate-800/70 rounded transition-colors cursor-pointer whitespace-nowrap"
              title="Open Causal Astrolabe Graph"
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>Astrolabe</span>
            </button>

            <button
              type="button"
              onClick={() => setShowChronicleModal(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-emerald-300 hover:bg-slate-800/70 rounded transition-colors cursor-pointer whitespace-nowrap"
              title="Open Cosmic Chronicle"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Chronicle</span>
              <span className="font-mono-tabular text-[11px] text-slate-400">
                ({gameState.chronicles.length})
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleMute}
              className="p-1.5 text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 rounded transition-colors cursor-pointer"
              title={isMuted ? 'Unmute audio' : 'Mute audio'}
              aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={handleResetCosmos}
              className="p-1.5 text-slate-400 hover:text-rose-300 hover:bg-slate-800/70 rounded transition-colors cursor-pointer"
              title="Reset cosmos"
              aria-label="Reset cosmos"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setIsSidebarOpen((prev) => !prev)}
              className={`ml-1 inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border transition-colors cursor-pointer whitespace-nowrap ${
                isSidebarOpen
                  ? 'bg-slate-800 text-slate-100 border-slate-700'
                  : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/25'
              }`}
              title="Toggle Command Sidebar [H]"
            >
              {isSidebarOpen ? (
                <PanelRightClose className="w-3.5 h-3.5" />
              ) : (
                <PanelRightOpen className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{isSidebarOpen ? 'Hide Panel' : 'Commands'}</span>
            </button>
          </div>
        </header>
      )}

      {/* Row 2: Non-Overlapping Workspace Split (Dedicated Phase Stage + Right Command Sidebar) */}
      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        {/* Main Dedicated Stage — strictly isolated per phase */}
        <main className="relative flex-1 min-w-0 h-full flex flex-col overflow-hidden">
          {!showTitleScreen &&
            gameState.phase !== 3 &&
            (apiError || gameState.phaseTransitionBanner) && (
              <div className="shrink-0 z-20 px-4 pt-3 pb-1 space-y-2 bg-[#06090F]">
                {apiError && (
                  <div className="max-w-5xl mx-auto px-3 py-2 rounded-md bg-[#180A0D] border border-rose-500/70 text-xs flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-semibold text-rose-300 shrink-0">API Notice:</span>
                      <span className="text-[11px] text-rose-100/90 truncate">{apiError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setApiError(null)}
                      className="text-slate-400 hover:text-white cursor-pointer shrink-0"
                      aria-label="Dismiss API notice"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                {gameState.phaseTransitionBanner && (
                  <div className="max-w-5xl mx-auto px-3 py-2 rounded-md bg-[#091410] border border-emerald-500/60 text-xs flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-semibold text-emerald-300 mr-2">
                        {gameState.phaseTransitionBanner.title}
                      </span>
                      <span className="text-[11px] text-slate-300">
                        {gameState.phaseTransitionBanner.summary}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleDismissBanner}
                      className="text-slate-400 hover:text-white cursor-pointer shrink-0"
                      aria-label="Dismiss phase notice"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}

          {!showTitleScreen && gameState.phase === 1 && (
            <Phase1GenesisStage
              gameState={gameState}
              onSetTimeArrow={handleSetTimeArrow}
              onAdvanceToPhase2={() => handleAdvancePhase(2)}
            />
          )}

          {!showTitleScreen && gameState.phase === 2 && (
            <Phase2OrbitsStage
              gameState={gameState}
              onSelectWorld={handleSelectWorld}
              onAdvanceToPhase3={() => handleAdvancePhase(3)}
            />
          )}

          {!showTitleScreen && gameState.phase === 3 && (
            <>
              <CosmicViewport3D
                gameState={gameState}
                onSelectWorld={handleSelectWorld}
                onInspectEntity={setInspectedEntity}
              />

              {/* D3 Entropy Heatmap scoped strictly inside the Phase III 3D stage */}
              <EntropyHeatmapOverlayD3
                gameState={gameState}
                visible={showEntropyHeatmap}
                onClose={() => setShowEntropyHeatmap(false)}
              />

              {/* Phase III-Only Bottom Floating Viewport Controls (solid background over WebGL) */}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 max-w-[calc(100%-24px)] flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#080D13]/95 border border-slate-700/90 shadow-xl pointer-events-auto overflow-x-auto">
                <div className="flex items-center gap-2 pr-2.5 border-r border-slate-700/80 shrink-0">
                  <span className="text-[11px] text-slate-300 whitespace-nowrap">Cutaway</span>
                  <input
                    type="range"
                    min={6}
                    max={24}
                    value={gameState.phase3.cutawaySliceZ}
                    onChange={(e) =>
                      handleUpdateCutaway(Number(e.target.value), gameState.phase3.cutawaySliceY)
                    }
                    className="w-24 h-1.5 accent-emerald-400 cursor-pointer"
                    aria-label="Ant-farm cutaway depth"
                  />
                  <span className="text-[10px] font-mono-tabular text-slate-400 w-9">
                    Z:{gameState.phase3.cutawaySliceZ}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowEntropyHeatmap((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    showEntropyHeatmap
                      ? 'bg-rose-600 text-white'
                      : 'text-slate-300 hover:text-rose-300 hover:bg-slate-800'
                  }`}
                  title="Toggle D3 Entropy Heatmap [E]"
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>Heatmap [E]</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleAlienVision}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    gameState.phase2.ocular.simulateAlienVisionFilter
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-amber-300 hover:bg-slate-800'
                  }`}
                  title="Toggle Alien Ocular Vision Filter [V]"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>
                    {gameState.phase2.ocular.kokosjaSlepotaActive
                      ? 'Alien Eye (No Rods)'
                      : 'Alien Eye [V]'}
                  </span>
                </button>
              </div>
            </>
          )}

          {/* Compact Contextual Notices scoped to Phase III 3D Viewport */}
          {!showTitleScreen &&
            gameState.phase === 3 &&
            (apiError || gameState.phaseTransitionBanner || inspectedEntity) && (
              <div className="absolute top-3 left-3 z-20 max-w-sm space-y-2 pointer-events-none">
                {apiError && (
                  <div className="p-3 rounded-md bg-[#180A0D]/95 border border-rose-500/70 text-xs pointer-events-auto shadow-lg">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-semibold text-rose-300">API Notice</span>
                      <button
                        type="button"
                        onClick={() => setApiError(null)}
                        className="text-slate-400 hover:text-white cursor-pointer"
                        aria-label="Dismiss API notice"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-[11px] text-rose-100/90 mt-1 leading-snug">{apiError}</p>
                  </div>
                )}

                {gameState.phaseTransitionBanner && (
                  <div className="p-3 rounded-md bg-[#091410]/95 border border-emerald-500/60 text-xs pointer-events-auto shadow-lg">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-semibold text-emerald-300">
                        {gameState.phaseTransitionBanner.title}
                      </span>
                      <button
                        type="button"
                        onClick={handleDismissBanner}
                        className="text-slate-400 hover:text-white cursor-pointer"
                        aria-label="Dismiss phase notice"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-200 mt-1 leading-snug">
                      {gameState.phaseTransitionBanner.summary}
                    </p>
                  </div>
                )}

                {inspectedEntity && (
                  <div className="p-3 rounded-md bg-[#0A1016]/95 border border-amber-400/70 text-xs pointer-events-auto shadow-lg">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-semibold text-amber-300">{inspectedEntity.title}</span>
                      <button
                        type="button"
                        onClick={() => setInspectedEntity(null)}
                        className="text-slate-400 hover:text-white cursor-pointer"
                        aria-label="Close entity inspector"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="text-[11px] font-mono text-emerald-300 mt-0.5">
                      {inspectedEntity.subtitle}
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1 leading-snug">
                      {inspectedEntity.details}
                    </p>
                  </div>
                )}
              </div>
            )}
        </main>

        {/* Dedicated Non-Overlapping Right Command Sidebar */}
        {!showTitleScreen && isSidebarOpen && (
          <div className="fixed lg:static inset-y-12 right-0 lg:inset-auto z-25 w-[92vw] max-w-[400px] lg:w-[390px] xl:w-[420px] shrink-0 h-[calc(100vh-3rem)] lg:h-full shadow-2xl lg:shadow-none">
            <DivineCommandDock
              gameState={gameState}
              isWeaving={isWeaving}
              onClosePanel={() => setIsSidebarOpen(false)}
              onWeaveTurn={handleWeaveTurn}
              onAdvancePhase={handleAdvancePhase}
              onAppendOracleMessages={handleAppendOracleMessages}
              onOpenFullConstellationModal={() => setShowFullConstellationModal(true)}
            />
          </div>
        )}
      </div>

      {/* Title Screen Overlay (Strict Sequential Start) */}
      {showTitleScreen && <TitleScreenOverlay onStartGame={handleStartGame} />}

      {/* Full-Screen D3 Causal Constellation Modal */}
      {showFullConstellationModal && (
        <div className="fixed inset-0 z-50 bg-black/80 p-4 md:p-8 flex items-center justify-center">
          <div className="w-full h-full max-w-6xl max-h-[88vh]">
            <DivergenceMapD3
              gameState={gameState}
              mode="modal"
              onCloseModal={() => setShowFullConstellationModal(false)}
            />
          </div>
        </div>
      )}

      {/* Chronicle & Planetary Constitution Modal */}
      {showChronicleModal && (
        <ChronicleModal
          gameState={gameState}
          onClose={() => setShowChronicleModal(false)}
        />
      )}
    </div>
  );
}
