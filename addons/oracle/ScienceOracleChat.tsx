import React, { useState, useMemo } from 'react';
import { CosmosGameState, OracleChatMessage } from '@resources/types/cosmos';
import { generateJuliaPhysicsSnippet } from '@scripts/physics/juliaPhysicsSolver';
import { Send, Code2, Eye, ExternalLink, ChevronDown, ChevronUp } from 'lucide-react';

interface ScienceOracleChatProps {
  gameState: CosmosGameState;
  onAppendOracleMessages: (msgs: OracleChatMessage[]) => void;
}

export const ScienceOracleChat: React.FC<ScienceOracleChatProps> = ({
  gameState,
  onAppendOracleMessages,
}) => {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPhysicsDrawer, setShowPhysicsDrawer] = useState(false);

  const selectedPlanet = useMemo(
    () =>
      gameState.candidateWorlds.find(
        (w) => w.id === gameState.phase2.selectedWorldType
      ) || gameState.candidateWorlds[3] || gameState.candidateWorlds[0],
    [gameState.candidateWorlds, gameState.phase2.selectedWorldType]
  );

  const juliaCode = useMemo(
    () =>
      generateJuliaPhysicsSnippet(
        gameState.phase1,
        gameState.phase2,
        gameState.phase3.climate.fossilFuelBurned
      ),
    [gameState.phase1, gameState.phase2, gameState.phase3.climate.fossilFuelBurned]
  );

  const quickQuestions = [
    'Why did early steam turbines spin kebab spits before trains?',
    'Explain 3-cone vision vs. Rods and Kokošja Slepota.',
    'How does a 1.0 M☉ Yellow Sun set the Goldilocks zone?',
    'What atmospheric density lets Sky Whales float?',
  ];

  const handleAskOracle = async (promptText?: string) => {
    const q = (promptText ?? question).trim();
    if (!q || loading) return;

    const userMsg: OracleChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: q,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    onAppendOracleMessages([userMsg]);
    if (!promptText) setQuestion('');
    setLoading(true);

    try {
      const response = await fetch('/api/cosmos/oracle-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: q,
          history: gameState.oracleHistory.slice(-6).map((m) => ({
            role: m.role,
            content: m.content,
          })),
          worldContext: {
            phase: gameState.phase,
            sunMassSolar: gameState.phase1.sunMassSolar,
            planetName: selectedPlanet.name,
            orbitalRadiusAU: selectedPlanet.orbitRadiusAU,
            inGoldilocksZone: selectedPlanet.inGoldilocksZone,
            atmosphericDensity: gameState.phase2.atmosphericPhysics.airDensityKgM3,
            skyWhaleViable: gameState.phase2.atmosphericPhysics.skyWhalesPresent,
            kokosjaSlepotaActive: gameState.phase2.ocular.kokosjaSlepotaActive,
            colorBlindnessMode: gameState.phase2.ocular.colorBlindnessMode,
            treesRemainingPercent: gameState.phase3.resources.treesRemainingOnIsland,
            seaLevelRiseMeters: gameState.phase3.climate.seaLevelY,
          },
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const errorMessage =
          typeof data?.message === 'string' && data.message.trim()
            ? data.message
            : `Oracle request failed (HTTP ${response.status}).`;
        onAppendOracleMessages([
          {
            id: `oracle-err-${Date.now()}`,
            role: 'assistant',
            content: `Datalink Error: ${errorMessage}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        return;
      }

      const oracleMsg: OracleChatMessage = {
        id: `oracle-${Date.now()}`,
        role: 'assistant',
        content: data.reply || data.answer || 'No response received from the Science Oracle.',
        wolframEquations: data.wolframEquations || [],
        sources: data.sources || [],
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      onAppendOracleMessages([oracleMsg]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to reach the Science Oracle server.';
      onAppendOracleMessages([
        {
          id: `oracle-err-${Date.now()}`,
          role: 'assistant',
          content: `Datalink Connection Error: ${msg}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const ocular = gameState.phase2.ocular;
  const sBluePct = ocular.cones.shortBlue ? 88 : 15;
  const mGreenPct = ocular.cones.mediumGreen ? 92 : 18;
  const lRedPct = ocular.cones.longRed ? 95 : 12;
  const rodPct = ocular.rodsPresent ? 94 : 8;

  return (
    <div className="flex flex-col h-full min-h-0 gap-3 text-xs">
      {/* Collapsible Physics Kernel & Ocular Spectrum Reference */}
      <div className="shrink-0 rounded-md border border-slate-800 bg-[#0B1117]">
        <button
          type="button"
          onClick={() => setShowPhysicsDrawer((prev) => !prev)}
          className="w-full flex items-center justify-between px-3 py-2 text-left text-[11px] font-medium text-slate-200 hover:bg-slate-800/50 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Code2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>Physics Kernel &amp; Ocular Spectrum</span>
          </span>
          <span className="flex items-center gap-2 font-mono-tabular text-[10px] text-slate-400">
            <span>{gameState.phase1.sunMassSolar.toFixed(2)} M☉</span>
            {showPhysicsDrawer ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </span>
        </button>

        {showPhysicsDrawer && (
          <div className="px-3 pb-3 pt-1 space-y-2.5 border-t border-slate-800">
            <pre className="p-2 bg-[#060A0F] border border-slate-800 rounded font-mono text-[10px] text-emerald-300 overflow-x-auto leading-relaxed max-h-32">
              {juliaCode}
            </pre>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10px]">
                <span className="flex items-center gap-1.5 text-slate-300 font-medium">
                  <Eye className="w-3 h-3 text-amber-400" />
                  <span>3-Cone + Rod Spectrum</span>
                </span>
                <span
                  className={`font-mono ${
                    ocular.kokosjaSlepotaActive ? 'text-rose-400' : 'text-emerald-400'
                  }`}
                >
                  {ocular.kokosjaSlepotaActive
                    ? 'Night Blind (No Rods)'
                    : ocular.colorBlindnessMode !== 'none'
                      ? ocular.colorBlindnessMode
                      : 'Trichromatic + Rods'}
                </span>
              </div>
              <svg
                viewBox="0 0 260 52"
                className="w-full h-12 bg-[#060A0F] rounded border border-slate-800"
              >
                <path
                  d={`M 20 48 Q 105 ${48 - rodPct * 0.42} 190 48`}
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth="1.5"
                  strokeDasharray="3 2"
                />
                <path
                  d={`M 10 48 Q 55 ${48 - sBluePct * 0.44} 105 48`}
                  fill="rgba(56, 189, 248, 0.18)"
                  stroke="#38BDF8"
                  strokeWidth="1.8"
                />
                <path
                  d={`M 85 48 Q 145 ${48 - lRedPct * 0.44} 215 48`}
                  fill="rgba(244, 63, 94, 0.18)"
                  stroke="#F43F5E"
                  strokeWidth="1.8"
                />
                <path
                  d={`M 70 48 Q 130 ${48 - mGreenPct * 0.44} 195 48`}
                  fill="rgba(52, 211, 153, 0.18)"
                  stroke="#34D399"
                  strokeWidth="1.8"
                />
                <text x="14" y="12" fill="#38BDF8" fontSize="7" fontFamily="monospace">
                  S-Blue {sBluePct}%
                </text>
                <text x="90" y="12" fill="#F43F5E" fontSize="7" fontFamily="monospace">
                  L-Red {lRedPct}%
                </text>
                <text x="168" y="12" fill="#34D399" fontSize="7" fontFamily="monospace">
                  M-Green {mGreenPct}%
                </text>
                <text x="188" y="24" fill="#CBD5E1" fontSize="7" fontFamily="monospace">
                  Rods {rodPct}%
                </text>
              </svg>
            </div>
          </div>
        )}
      </div>

      {/* Quick Prompt Suggestions */}
      <div className="shrink-0 flex flex-wrap gap-1.5">
        {quickQuestions.map((qq, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => handleAskOracle(qq)}
            disabled={loading}
            className="px-2 py-1 text-[11px] bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 rounded transition-colors text-left cursor-pointer disabled:opacity-50"
          >
            {qq}
          </button>
        ))}
      </div>

      {/* Spacious Scrollable Chat History */}
      <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5 pr-1">
        {gameState.oracleHistory.map((msg) => (
          <div
            key={msg.id}
            className={`p-3 rounded-md text-xs leading-relaxed border ${
              msg.role === 'user'
                ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-50 ml-4'
                : 'bg-[#0B1117] border-slate-800 text-slate-200 mr-2'
            }`}
          >
            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
              <span>{msg.role === 'user' ? 'You' : 'Science Oracle'}</span>
              <span>{msg.timestamp}</span>
            </div>
            <p className="whitespace-pre-line">{msg.content}</p>
            {msg.wolframEquations && msg.wolframEquations.length > 0 && (
              <div className="mt-2 p-2 bg-[#060A0F] border border-slate-800 rounded font-mono text-[10px] text-emerald-300 space-y-0.5">
                {msg.wolframEquations.map((eq, i) => (
                  <div key={i}>{eq}</div>
                ))}
              </div>
            )}
            {msg.sources && msg.sources.length > 0 && (
              <div className="mt-2 pt-2 border-t border-slate-800 flex flex-wrap gap-1.5">
                {msg.sources.map((src, i) => (
                  <a
                    key={i}
                    href={src.uri}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] text-amber-300 hover:text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded"
                  >
                    <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                    <span className="truncate max-w-[180px]">{src.title}</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Anchored Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleAskOracle();
        }}
        className="shrink-0 flex items-center gap-2 pt-2 border-t border-slate-800"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about orbits, chemistry, vision, or history..."
          className="flex-1 bg-[#060A0F] border border-slate-700 rounded px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-400"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="flex items-center gap-1.5 px-3 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-semibold rounded text-xs transition-colors cursor-pointer shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{loading ? 'Solving…' : 'Ask'}</span>
        </button>
      </form>
    </div>
  );
};
