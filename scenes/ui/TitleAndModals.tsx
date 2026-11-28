import React, { useEffect } from 'react';
import { CosmosGameState } from '@resources/types/cosmos';
import { X } from 'lucide-react';

interface TitleScreenOverlayProps {
  onStartGame: () => void;
}

export const TitleScreenOverlay: React.FC<TitleScreenOverlayProps> = ({
  onStartGame,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStartGame();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onStartGame]);

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col items-center justify-between px-6 py-10 bg-[#05080E]"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 75% 60% at 50% 42%, rgba(16, 42, 66, 0.42), rgba(5, 8, 14, 0.96) 72%)',
      }}
    >
      <div className="text-xs font-mono text-slate-400 tracking-wide">
        Aethelgard · 2-Player + Entropy AI Cosmic Strategy
      </div>

      <div className="flex flex-col items-center text-center max-w-2xl my-auto">
        <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-wide text-slate-50 leading-tight">
          First We Must Prompt The Universe
        </h1>
        <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
          Three sequential cosmic epochs where every law you prompt is permanent. Ignite a star in{' '}
          <span className="text-amber-300 font-medium">Phase I</span>, lock a habitable planet and
          alien eye in <span className="text-sky-300 font-medium">Phase II</span>, then descend to
          command a 3D voxel colony against Entropy in{' '}
          <span className="text-emerald-300 font-medium">Phase III</span>.
        </p>

        {/* Non-interactive sequential progression roadmap */}
        <div className="mt-7 grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full max-w-xl text-left">
          <div className="p-3 rounded-md bg-[#0B121B] border border-amber-500/35">
            <div className="text-[11px] font-mono text-amber-300">Phase I · Genesis</div>
            <div className="text-xs text-slate-300 mt-1 leading-snug">
              Fundamental constants, stellar mass curve &amp; nucleosynthesis charts.
            </div>
          </div>
          <div className="p-3 rounded-md bg-[#0B121B] border border-slate-800">
            <div className="text-[11px] font-mono text-sky-300">Phase II · Orbits &amp; Eye</div>
            <div className="text-xs text-slate-400 mt-1 leading-snug">
              Goldilocks orbital map, boiling-point physics &amp; 3-cone ocular charts.
            </div>
          </div>
          <div className="p-3 rounded-md bg-[#0B121B] border border-slate-800">
            <div className="text-[11px] font-mono text-emerald-300">Phase III · Voxel Colony</div>
            <div className="text-xs text-slate-400 mt-1 leading-snug">
              Interactive 3D ant-farm board shaped by your locked cosmic laws.
            </div>
          </div>
        </div>

        <div className="mt-8 flex items-center justify-center">
          <button
            type="button"
            onClick={onStartGame}
            className="px-7 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm rounded-md transition-colors cursor-pointer shadow-lg"
          >
            Begin Phase I: Cosmic Genesis
          </button>
        </div>
      </div>

      <div className="text-xs font-mono text-slate-500 text-center">
        Strict Sequential Unlock: Phase I → Phase II → Phase III · [H] Command Panel · [E] Entropy Heatmap · [V] Alien Vision
      </div>
    </div>
  );
};

interface ChronicleModalProps {
  gameState: CosmosGameState;
  onClose: () => void;
}

export const ChronicleModal: React.FC<ChronicleModalProps> = ({ gameState, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
      <div className="w-full max-w-3xl max-h-[84vh] flex flex-col bg-[#0B1016] border border-slate-700 rounded-lg overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-[#0F161F]">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Cosmic Chronicle &amp; Locked Laws
            </h2>
            <p className="text-xs font-mono-tabular text-slate-400 mt-0.5">
              Turn #{gameState.globalTurn} · Sun {gameState.phase1.sunMassSolar.toFixed(2)} M☉ · Entropy {gameState.entropyIndex}%
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded transition-colors cursor-pointer"
            aria-label="Close chronicle"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          <div className="pb-4 border-b border-slate-800 space-y-2">
            <div className="text-xs font-medium text-amber-300">
              Locked Planetary &amp; Ocular Constitution
            </div>
            <div className="text-base font-semibold text-slate-100">
              {gameState.mainAlien.name} — {gameState.mainAlien.morphology}
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{gameState.mainAlien.loreSummary}</p>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono-tabular text-slate-400 pt-1">
              <span className="text-slate-200">{gameState.phase2.selectedWorldType.replace(/_/g, ' ')}</span>
              <span>·</span>
              <span>{gameState.phase2.atmosphericPhysics.surfacePressureBar} bar</span>
              <span>·</span>
              <span>Boils {gameState.phase2.atmosphericPhysics.waterBoilingPointC}°C</span>
              <span>·</span>
              <span>
                Sky Whales: {gameState.phase2.atmosphericPhysics.skyWhalesPresent ? 'Active' : 'None'}
              </span>
              <span>·</span>
              <span>
                Night Vision: {gameState.phase2.ocular.kokosjaSlepotaActive ? 'Kokošja Slepota' : 'Rods Active'}
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {gameState.chronicles.map((entry) => (
              <div
                key={entry.id}
                className="p-4 rounded-md bg-[#0E151E] border border-slate-800/90 space-y-1.5"
              >
                <div className="flex items-center justify-between text-[11px] font-mono-tabular text-slate-400">
                  <span>
                    Phase {entry.phase} · Turn #{entry.turnNumber}
                  </span>
                  <span>{entry.timestamp}</span>
                </div>
                <h3 className="text-sm font-semibold text-amber-300">{entry.headline}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{entry.narrative}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
