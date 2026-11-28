import React, { useEffect, useState } from 'react';
import {
  CosmosGameState,
  OracleChatMessage,
} from '@resources/types/cosmos';
import { PHASE_PRESETS, PromptInspirationPreset } from '@autoload/causalEngine';
import { ScienceOracleChat } from '@addons/oracle/ScienceOracleChat';
import { GoogleChatSidePanel } from '@addons/comms/GoogleChatSidePanel';
import {
  Swords,
  Globe,
  MessageSquare,
  Radar,
  ShieldAlert,
  ArrowRight,
  ChevronRight,
  Sparkles,
  GitBranch,
  Lock,
  Atom,
  Orbit,
} from 'lucide-react';
import { computeGoldilocksBoundsAU } from '@scripts/physics/juliaPhysicsSolver';
import { phasePluginRegistry } from '@addons/phases/phasePlugins';

interface DivineCommandDockProps {
  gameState: CosmosGameState;
  isWeaving: boolean;
  onClosePanel: () => void;
  onWeaveTurn: (
    p1Active: string,
    p1Passive: string,
    p2Active: string,
    p2Passive: string,
    actingMode?: 'player1' | 'player2' | 'both'
  ) => void;
  onAdvancePhase: (targetPhase: 1 | 2 | 3) => void;
  onAppendOracleMessages: (msgs: OracleChatMessage[]) => void;
  onOpenFullConstellationModal: () => void;
}

type SidebarTab = 'moves' | 'world' | 'oracle' | 'comms';

export const DivineCommandDock: React.FC<DivineCommandDockProps> = ({
  gameState,
  isWeaving,
  onClosePanel,
  onWeaveTurn,
  onAdvancePhase,
  onAppendOracleMessages,
  onOpenFullConstellationModal,
}) => {
  const [p1Active, setP1Active] = useState(
    PHASE_PRESETS[gameState.phase][0]?.p1Active || ''
  );
  const [p1Passive, setP1Passive] = useState(
    PHASE_PRESETS[gameState.phase][0]?.p1Passive || ''
  );
  const [p2Active, setP2Active] = useState(
    PHASE_PRESETS[gameState.phase][0]?.p2Active || ''
  );
  const [p2Passive, setP2Passive] = useState(
    PHASE_PRESETS[gameState.phase][0]?.p2Passive || ''
  );
  const [activeTab, setActiveTab] = useState<SidebarTab>('moves');

  // Sync starter prompts whenever phase changes
  useEffect(() => {
    const defaultPreset = PHASE_PRESETS[gameState.phase][0];
    if (defaultPreset) {
      setP1Active(defaultPreset.p1Active);
      setP1Passive(defaultPreset.p1Passive);
      setP2Active(defaultPreset.p2Active);
      setP2Passive(defaultPreset.p2Passive);
    }
  }, [gameState.phase]);

  const applyPreset = (preset: PromptInspirationPreset) => {
    setP1Active(preset.p1Active);
    setP1Passive(preset.p1Passive);
    setP2Active(preset.p2Active);
    setP2Passive(preset.p2Passive);
    setActiveTab('moves');
  };

  const handleApplyNegotiatedMove = (
    player: 'player1' | 'player2',
    activeMove: string,
    passiveMove: string
  ) => {
    if (player === 'player1') {
      setP1Active(activeMove);
      setP1Passive(passiveMove);
    } else {
      setP2Active(activeMove);
      setP2Passive(passiveMove);
    }
    setActiveTab('moves');
  };

  const currentPlugin = phasePluginRegistry.get(gameState.phase);
  const isCurrentPhaseLocked = currentPlugin.isArchiveLocked(gameState);

  const canUnlockPhase2 = phasePluginRegistry.canUnlockPhase(gameState, 2);
  const canUnlockPhase3 = phasePluginRegistry.canUnlockPhase(gameState, 3);

  const phaseChronicle =
    gameState.chronicles.find((c) => c.phase === gameState.phase) || gameState.chronicles[0];
  const presets = currentPlugin.getPresets(gameState);
  const goldilocks = computeGoldilocksBoundsAU(gameState.phase1.sunMassSolar);
  const selectedWorld =
    gameState.candidateWorlds.find((w) => w.id === gameState.phase2.selectedWorldType) ||
    gameState.candidateWorlds[3] ||
    gameState.candidateWorlds[0];

  const secondTabMeta =
    gameState.phase === 1
      ? { label: currentPlugin.consoleTabLabel, icon: <Atom className="w-3.5 h-3.5" /> }
      : gameState.phase === 2
        ? { label: currentPlugin.consoleTabLabel, icon: <Orbit className="w-3.5 h-3.5" /> }
        : { label: currentPlugin.consoleTabLabel, icon: <Radar className="w-3.5 h-3.5" /> };

  const tabs: Array<{ id: SidebarTab; label: string; icon: React.ReactNode }> = [
    { id: 'moves', label: 'Moves', icon: <Swords className="w-3.5 h-3.5" /> },
    { id: 'world', label: secondTabMeta.label, icon: secondTabMeta.icon },
    { id: 'oracle', label: 'Oracle', icon: <Globe className="w-3.5 h-3.5" /> },
    { id: 'comms', label: 'Comms', icon: <MessageSquare className="w-3.5 h-3.5" /> },
  ];

  const activePhaseLabel = phasePluginRegistry.get(gameState.maxUnlockedPhase).title;

  return (
    <aside
      aria-label="Command Sidebar"
      className="flex flex-col h-full w-full bg-[#090E14] border-l border-slate-800/90 text-slate-100 select-text"
    >
      {/* Sidebar Header & Segmented Tab Bar */}
      <div className="shrink-0 px-3.5 pt-3 pb-2.5 border-b border-slate-800 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2 min-w-0">
            <span className="text-xs font-semibold text-slate-100 truncate">
              Phase {gameState.phase === 1 ? 'I' : gameState.phase === 2 ? 'II' : 'III'} Console
            </span>
            <span className="text-[11px] font-mono-tabular text-slate-400 whitespace-nowrap">
              Turn #{gameState.globalTurn} · {isCurrentPhaseLocked ? 'Archived' : 'No Backsies'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClosePanel}
            title="Collapse sidebar [H]"
            className="flex items-center gap-1 px-2 py-1 text-[11px] text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 rounded transition-colors cursor-pointer shrink-0"
          >
            <span className="hidden sm:inline">Hide</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Command Sidebar Sections"
          className="grid grid-cols-4 gap-1 p-1 bg-[#05080C] border border-slate-800/80 rounded-md"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-slate-800 text-slate-50 shadow-xs'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Scrollable Sidebar Content */}
      <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
        {/* TAB 1: MOVES COMPOSER (Or Read-Only Archive Notice if Phase is Locked) */}
        {activeTab === 'moves' && (
          <>
            {isCurrentPhaseLocked ? (
              <div className="flex-1 min-h-0 overflow-y-auto p-4 flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  <div className="p-3.5 rounded-md bg-amber-500/8 border border-amber-500/35 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Phase {gameState.phase === 1 ? 'I · Genesis' : 'II · Orbits & Eye'} Locked in
                        Stone
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Under <strong className="text-slate-100">No Backsies</strong> causal rules,
                      you are inspecting an archived cosmic constitution. Fundamental constants and
                      locked planetary traits from this epoch cannot be rewritten once the cosmos
                      has advanced.
                    </p>
                  </div>

                  {gameState.phase === 1 && (
                    <div className="p-3 rounded-md bg-[#0C1219] border border-slate-800 space-y-1.5 text-xs font-mono-tabular">
                      <div className="text-[11px] font-sans font-medium text-slate-400 mb-1">
                        Sealed Stellar Laws
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-800/70">
                        <span className="font-sans text-slate-400">Star</span>
                        <span className="text-amber-300">{gameState.phase1.starSpectralClass}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-800/70">
                        <span className="font-sans text-slate-400">Luminosity</span>
                        <span className="text-slate-200">
                          {gameState.phase1.sunLuminositySolar.toFixed(2)} L☉
                        </span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="font-sans text-slate-400">Time Arrow</span>
                        <span className="text-slate-200">
                          {gameState.phase1.timeArrow.replace(/_/g, ' ')}
                        </span>
                      </div>
                    </div>
                  )}

                  {gameState.phase === 2 && (
                    <div className="p-3 rounded-md bg-[#0C1219] border border-slate-800 space-y-1.5 text-xs font-mono-tabular">
                      <div className="text-[11px] font-sans font-medium text-slate-400 mb-1">
                        Sealed Planetary &amp; Ocular Constitution
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-800/70">
                        <span className="font-sans text-slate-400">World</span>
                        <span className="text-sky-300">{selectedWorld.name}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-800/70">
                        <span className="font-sans text-slate-400">Surface P₀ / Boil</span>
                        <span className="text-slate-200">
                          {gameState.phase2.atmosphericPhysics.surfacePressureBar} bar ·{' '}
                          {gameState.phase2.atmosphericPhysics.waterBoilingPointC}°C
                        </span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="font-sans text-slate-400">Species</span>
                        <span className="text-emerald-300">{gameState.mainAlien.name}</span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <button
                    type="button"
                    onClick={() => onAdvancePhase(gameState.maxUnlockedPhase)}
                    className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs rounded-md transition-colors cursor-pointer"
                  >
                    <span>Return to {activePhaseLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-4">
                  {/* Scenario Presets */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="flex items-center gap-1.5 font-medium text-slate-300">
                        <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                        <span>
                          Phase {gameState.phase === 1 ? 'I' : gameState.phase === 2 ? 'II' : 'III'}{' '}
                          Scenarios
                        </span>
                      </span>
                      <span className="font-mono text-[10px]">
                        Active: {gameState.activePlayerTurn === 'player1' ? 'P1' : 'P2'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {presets.map((preset, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => applyPreset(preset)}
                          className="px-2 py-1 text-[11px] bg-[#0F1720] hover:bg-slate-800 text-slate-300 hover:text-slate-100 border border-slate-800 rounded transition-colors cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Open Loophole Hint (only when present) */}
                  {gameState.lastPlayerMove?.openLoopholeHint && (
                    <div className="p-2.5 rounded-md bg-amber-500/8 border border-amber-500/30 text-[11px] text-amber-200/90 leading-snug">
                      <span className="font-semibold text-amber-300">
                        Open Loophole ({gameState.lastPlayerMove.player === 'player1' ? 'P1' : 'P2'}
                        ):{' '}
                      </span>
                      {gameState.lastPlayerMove.openLoopholeHint}
                    </div>
                  )}

                  {/* Player 1 Card */}
                  <section
                    className={`p-3 rounded-md bg-[#0C1219] border space-y-2.5 ${
                      gameState.activePlayerTurn === 'player1'
                        ? 'border-amber-500/60'
                        : 'border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-amber-300">
                        Player 1 · Architect of Order
                      </div>
                      <button
                        type="button"
                        disabled={isWeaving}
                        onClick={() =>
                          onWeaveTurn(p1Active, p1Passive, p2Active, p2Passive, 'player1')
                        }
                        className="px-2.5 py-1 text-[11px] font-medium bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 rounded transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
                      >
                        Commit P1
                      </button>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="p1-active-move" className="block text-[11px] text-slate-400">
                        Active Move
                      </label>
                      <textarea
                        id="p1-active-move"
                        rows={2}
                        value={p1Active}
                        onChange={(e) => setP1Active(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-[#060A0F] text-slate-100 border border-slate-800 rounded focus:outline-none focus:border-amber-400 resize-none leading-snug"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="p1-passive-law" className="block text-[11px] text-slate-400">
                        Passive Law
                      </label>
                      <input
                        id="p1-passive-law"
                        type="text"
                        value={p1Passive}
                        onChange={(e) => setP1Passive(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-[#060A0F] text-slate-200 border border-slate-800 rounded focus:outline-none focus:border-amber-400"
                      />
                    </div>
                  </section>

                  {/* Player 2 Card */}
                  <section
                    className={`p-3 rounded-md bg-[#0C1219] border space-y-2.5 ${
                      gameState.activePlayerTurn === 'player2'
                        ? 'border-sky-500/60'
                        : 'border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-sky-300">
                        Player 2 · Weaver &amp; Counter
                      </div>
                      <button
                        type="button"
                        disabled={isWeaving}
                        onClick={() =>
                          onWeaveTurn(p1Active, p1Passive, p2Active, p2Passive, 'player2')
                        }
                        className="px-2.5 py-1 text-[11px] font-medium bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/40 rounded transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
                      >
                        Commit P2
                      </button>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="p2-active-move" className="block text-[11px] text-slate-400">
                        Active Move
                      </label>
                      <textarea
                        id="p2-active-move"
                        rows={2}
                        value={p2Active}
                        onChange={(e) => setP2Active(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-[#060A0F] text-slate-100 border border-slate-800 rounded focus:outline-none focus:border-sky-400 resize-none leading-snug"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="p2-passive-law" className="block text-[11px] text-slate-400">
                        Passive Law
                      </label>
                      <input
                        id="p2-passive-law"
                        type="text"
                        value={p2Passive}
                        onChange={(e) => setP2Passive(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-[#060A0F] text-slate-200 border border-slate-800 rounded focus:outline-none focus:border-sky-400"
                      />
                    </div>
                  </section>

                  {/* Entropy AI Counter-Law Note */}
                  <div className="p-2.5 rounded-md bg-rose-500/6 border border-rose-500/25 text-[11px] space-y-1">
                    <div className="flex items-center gap-1.5 font-medium text-rose-300">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      <span>Entropy AI (3rd Faction)</span>
                    </div>
                    <p className="text-slate-300 leading-snug">{gameState.lastEntropyCounterLaw}</p>
                  </div>
                </div>

                {/* Pinned Primary Action Footer with Strict Sequential Unlock Gates */}
                <div className="shrink-0 p-3.5 border-t border-slate-800 bg-[#070B10] space-y-2">
                  <button
                    type="button"
                    disabled={isWeaving}
                    onClick={() =>
                      onWeaveTurn(p1Active, p1Passive, p2Active, p2Passive, 'both')
                    }
                    className="w-full py-2.5 px-4 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs rounded-md transition-colors cursor-pointer"
                  >
                    {isWeaving
                      ? 'Evaluating Causal Physics…'
                      : `Execute Turn #${gameState.globalTurn} (P1 + P2 × Entropy)`}
                  </button>

                  {gameState.phase === 1 && (
                    <button
                      type="button"
                      disabled={!canUnlockPhase2}
                      onClick={() => onAdvancePhase(2)}
                      title={
                        canUnlockPhase2
                          ? 'Seal Phase I laws and advance to Phase II'
                          : 'Execute a Phase I turn to ignite your star and unlock Phase II'
                      }
                      className={`w-full flex items-center justify-center gap-1.5 py-2 px-3 font-medium text-xs rounded-md border transition-colors ${
                        canUnlockPhase2
                          ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-500/50 cursor-pointer'
                          : 'bg-[#0A0F16] text-slate-500 border-slate-800 cursor-not-allowed'
                      }`}
                    >
                      {canUnlockPhase2 ? (
                        <>
                          <span>Proceed to Phase II · Orbits &amp; Eye</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          <span>Ignite Star (Execute Turn) to Unlock Phase II</span>
                        </>
                      )}
                    </button>
                  )}

                  {gameState.phase === 2 && (
                    <button
                      type="button"
                      disabled={!canUnlockPhase3}
                      onClick={() => onAdvancePhase(3)}
                      title={
                        canUnlockPhase3
                          ? 'Lock planet & alien vision and descend to the 3D Voxel Colony'
                          : 'Execute a Phase II turn to seed planetary chemistry and unlock Phase III'
                      }
                      className={`w-full flex items-center justify-center gap-1.5 py-2 px-3 font-medium text-xs rounded-md border transition-colors ${
                        canUnlockPhase3
                          ? 'bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border-sky-500/50 cursor-pointer'
                          : 'bg-[#0A0F16] text-slate-500 border-slate-800 cursor-not-allowed'
                      }`}
                    >
                      {canUnlockPhase3 ? (
                        <>
                          <span>Lock Planet &amp; Descend to Phase III</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          <span>Seed Chemistry (Execute Turn) to Unlock Phase III</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </>
            )}
          </>
        )}

        {/* TAB 2: STRICTLY PHASE-SCOPED INSPECTOR (Physics / Planet / Colony) */}
        {activeTab === 'world' && (
          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-4">
            {/* PHASE I: FUNDAMENTAL CONSTANTS LEDGER */}
            {gameState.phase === 1 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="font-medium text-slate-200">
                    Standard Model &amp; Genesis Ledger
                  </span>
                  <span className="font-mono-tabular text-amber-300">
                    {gameState.phase1.sunIgnited ? 'Star Ignited' : 'Pre-Ignition'}
                  </span>
                </div>

                <div className="p-3 rounded-md bg-[#0C1219] border border-slate-800 space-y-1.5 font-mono-tabular text-[11px]">
                  <div className="flex justify-between py-1 border-b border-slate-800/70">
                    <span className="text-slate-400 font-sans">Inflation Field (φ)</span>
                    <span className="text-amber-300">
                      {gameState.phase1.inflationFieldPhi.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800/70">
                    <span className="text-slate-400 font-sans">CP Matter Asymmetry</span>
                    <span className="text-slate-200">
                      {(gameState.phase1.cpAsymmetry * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800/70">
                    <span className="text-slate-400 font-sans">SU(3) Strong Coupling</span>
                    <span className="text-slate-200">
                      {gameState.phase1.su3StrongCoupling.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800/70">
                    <span className="text-slate-400 font-sans">Gravity (G)</span>
                    <span className="text-slate-200">
                      {gameState.phase1.gravityStrength.toFixed(2)}×
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800/70">
                    <span className="text-slate-400 font-sans">Electromagnetism (α)</span>
                    <span className="text-slate-200">
                      {gameState.phase1.electricityStrength.toFixed(2)}×
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800/70">
                    <span className="text-slate-400 font-sans">Cloud Density</span>
                    <span className="text-slate-200">
                      {gameState.phase1.molecularCloudDensity.toFixed(2)}×
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-400 font-sans">Goldilocks Zone</span>
                    <span className="text-emerald-300">
                      {goldilocks.innerAU.toFixed(2)}–{goldilocks.outerAU.toFixed(2)} AU
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* PHASE II: PLANETARY ATMOSPHERE & OCULAR DIAGNOSTICS */}
            {gameState.phase === 2 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="font-medium text-slate-200">
                    Atmospheric &amp; Ocular Diagnostics
                  </span>
                  <span className="font-mono-tabular text-sky-300">
                    Orbit #{selectedWorld.orbitNumber}
                  </span>
                </div>

                <div className="p-3 rounded-md bg-[#0C1219] border border-slate-800 space-y-1.5 font-mono-tabular text-[11px]">
                  <div className="flex justify-between py-1 border-b border-slate-800/70">
                    <span className="text-slate-400 font-sans">Target World</span>
                    <span className="text-sky-300">{selectedWorld.name}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800/70">
                    <span className="text-slate-400 font-sans">Surface Pressure P₀</span>
                    <span className="text-slate-200">
                      {gameState.phase2.atmosphericPhysics.surfacePressureBar} bar
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800/70">
                    <span className="text-slate-400 font-sans">Water Boiling Point</span>
                    <span className="text-slate-200">
                      {gameState.phase2.atmosphericPhysics.waterBoilingPointC}°C
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800/70">
                    <span className="text-slate-400 font-sans">Mean Surface Temp</span>
                    <span className="text-amber-300">
                      {gameState.phase2.atmosphericPhysics.surfaceTempC}°C
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800/70">
                    <span className="text-slate-400 font-sans">Sky Whales Buoyancy</span>
                    <span className="text-slate-200">
                      {gameState.phase2.atmosphericPhysics.skyWhalesPresent
                        ? 'Viable (Active)'
                        : 'Insufficient'}
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-400 font-sans">Scotopic Night Vision</span>
                    <span
                      className={
                        gameState.phase2.ocular.kokosjaSlepotaActive
                          ? 'text-rose-400'
                          : 'text-emerald-400'
                      }
                    >
                      {gameState.phase2.ocular.kokosjaSlepotaActive
                        ? 'Kokošja Slepota'
                        : '3-Cone + Rods'}
                    </span>
                  </div>
                </div>

                {/* Synthesized Main Alien Preview */}
                <div className="p-3 rounded-md bg-[#0C1219] border border-slate-800 space-y-1.5">
                  <div className="text-[11px] font-medium text-emerald-300">
                    Emergent Species · {gameState.mainAlien.name}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">
                    {gameState.mainAlien.morphology}
                  </div>
                  <p className="text-[11px] text-slate-300 leading-snug">
                    {gameState.mainAlien.loreSummary}
                  </p>
                </div>

                {gameState.phase2.diagnosticAlerts.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-slate-400">
                      Causal Physics Alerts
                    </div>
                    {gameState.phase2.diagnosticAlerts.map((alert, idx) => (
                      <div
                        key={idx}
                        className="p-2 rounded bg-amber-500/8 border border-amber-500/25 text-[11px] text-amber-200/90 leading-snug"
                      >
                        {alert}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* PHASE III: COLONY TACTICAL RADAR & LOCKED CONSTITUTION */}
            {gameState.phase === 3 && (
              <div className="grid grid-cols-12 gap-3 items-start">
                <div className="col-span-5">
                  <div className="text-[11px] font-medium text-slate-400 mb-1.5">
                    Tactical Radar
                  </div>
                  <div className="aspect-square w-full bg-[#05090D] border border-slate-800 rounded-md overflow-hidden">
                    <svg viewBox="0 0 100 100" className="w-full h-full block">
                      <rect x="65" y="5" width="32" height="90" fill="rgba(34, 197, 94, 0.14)" />
                      <line
                        x1="65"
                        y1="5"
                        x2="65"
                        y2="95"
                        stroke="#22C55E"
                        strokeWidth="1.2"
                        strokeDasharray="3 2"
                      />
                      <rect x="55" y="40" width="12" height="20" fill="rgba(245, 158, 11, 0.25)" />
                      <rect x="4" y="20" width="18" height="60" fill="rgba(2, 132, 199, 0.35)" />
                      <circle cx="88" cy="32" r="2.5" fill="#38BDF8" />
                      <circle cx="88" cy="40" r="2.5" fill="#38BDF8" />
                      <circle cx="32" cy="22" r="2.5" fill="#38BDF8" />
                      <rect x="82" y="68" width="5" height="5" fill="#22C55E" />
                      {gameState.phase3.agents.map((ag, idx) => {
                        const bx = Math.min(94, Math.max(6, (ag.x / 20) * 100));
                        const bz = Math.min(94, Math.max(6, (ag.z / 20) * 100));
                        const blipCol =
                          ag.faction === 'player1'
                            ? '#F59E0B'
                            : ag.faction === 'player2'
                              ? '#38BDF8'
                              : ag.faction === 'entropy'
                                ? '#F43F5E'
                                : '#22C55E';
                        return <circle key={idx} cx={bx} cy={bz} r="2.6" fill={blipCol} />;
                      })}
                      <rect
                        x="18"
                        y="18"
                        width="64"
                        height="64"
                        fill="none"
                        stroke="#FFFFFF"
                        strokeWidth="1"
                        opacity="0.6"
                      />
                    </svg>
                  </div>
                </div>

                <div className="col-span-7 space-y-2 text-xs">
                  <div className="text-[11px] font-medium text-slate-400">
                    Locked Constitution
                  </div>
                  <div className="space-y-1.5 font-mono-tabular text-[11px]">
                    <div className="flex justify-between py-1 border-b border-slate-800/80">
                      <span className="text-slate-400 font-sans">Star Mass</span>
                      <span className="text-amber-300">
                        {gameState.phase1.sunMassSolar.toFixed(2)} M☉
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800/80">
                      <span className="text-slate-400 font-sans">Pressure</span>
                      <span className="text-sky-300">
                        {gameState.phase2.atmosphericPhysics.surfacePressureBar} bar
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800/80">
                      <span className="text-slate-400 font-sans">Boiling Pt</span>
                      <span className="text-slate-200">
                        {gameState.phase2.atmosphericPhysics.waterBoilingPointC}°C
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800/80">
                      <span className="text-slate-400 font-sans">Vision</span>
                      <span
                        className={
                          gameState.phase2.ocular.kokosjaSlepotaActive
                            ? 'text-rose-400'
                            : 'text-emerald-400'
                        }
                      >
                        {gameState.phase2.ocular.kokosjaSlepotaActive
                          ? 'No Rods'
                          : '3-Cone + Rods'}
                      </span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-slate-400 font-sans">Sky Whales</span>
                      <span className="text-slate-200">
                        {gameState.phase2.atmosphericPhysics.skyWhalesPresent ? 'Active' : 'None'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Open Full D3 Astrolabe Button */}
            <button
              type="button"
              onClick={onOpenFullConstellationModal}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-md bg-[#0E1620] hover:bg-slate-800 border border-slate-700 text-xs font-medium text-amber-300 transition-colors cursor-pointer"
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>Open Full Causal Astrolabe Graph</span>
            </button>

            {/* Latest Phase-Scoped Turn Chronicle & Synergies */}
            {phaseChronicle && (
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <div className="text-[11px] font-medium text-slate-400">
                  Phase {phaseChronicle.phase} Outcome (Turn #{phaseChronicle.turnNumber})
                </div>
                <div className="text-xs font-semibold text-amber-300">
                  {phaseChronicle.headline}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {phaseChronicle.narrative}
                </p>
                {phaseChronicle.synergies.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {phaseChronicle.synergies.map((syn, i) => (
                      <div key={i} className="text-[11px] text-slate-300 leading-snug">
                        <span className="text-emerald-400 font-medium">{syn.source}</span> ×{' '}
                        <span className="text-sky-300 font-medium">{syn.target}</span>:{' '}
                        {syn.outcome}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Phase III Only: Implemented Colony Features */}
            {gameState.phase === 3 && (
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="font-medium">Locked Colony Laws &amp; Features</span>
                  <span className="font-mono-tabular">
                    {gameState.phase3.implementedFeatures.length}
                  </span>
                </div>
                <div className="space-y-2">
                  {gameState.phase3.implementedFeatures.map((feat) => (
                    <div
                      key={feat.id}
                      className="p-2.5 rounded-md bg-[#0C1219] border border-slate-800/90 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-emerald-300 truncate">{feat.name}</span>
                        <span className="font-mono-tabular text-[11px] text-amber-300 shrink-0">
                          {feat.efficiency}%
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-snug">
                        {feat.literalOutcome}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: SCIENCE ORACLE */}
        {activeTab === 'oracle' && (
          <div className="flex-1 min-h-0 p-3.5 overflow-hidden">
            <ScienceOracleChat
              gameState={gameState}
              onAppendOracleMessages={onAppendOracleMessages}
            />
          </div>
        )}

        {/* TAB 4: GOOGLE CHAT COMMS */}
        {activeTab === 'comms' && (
          <div className="flex-1 min-h-0 p-3.5 overflow-hidden">
            <GoogleChatSidePanel
              gameState={gameState}
              isOpen={true}
              embedded={true}
              onClose={() => setActiveTab('moves')}
              p1Active={p1Active}
              p1Passive={p1Passive}
              p2Active={p2Active}
              p2Passive={p2Passive}
              onApplyNegotiatedMove={handleApplyNegotiatedMove}
            />
          </div>
        )}
      </div>
    </aside>
  );
};
