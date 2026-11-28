import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Lock, RotateCcw } from 'lucide-react';
import { BabylonGenesisEngine } from '@scripts/babylon/BabylonGenesisEngine';
import { CosmosGameState, TimeArrowMode } from '@resources/types/cosmos';
import { computeGoldilocksBoundsAU } from '@scripts/physics/juliaPhysicsSolver';

interface Phase1GenesisStageProps {
  gameState: CosmosGameState;
  onSetTimeArrow: (arrow: TimeArrowMode) => void;
  onAdvanceToPhase2: () => void;
}

interface RadarAxis {
  id: string;
  label: string;
  shortLabel: string;
  valueText: string;
  normalized: number;
  description: string;
}

export const Phase1GenesisStage: React.FC<Phase1GenesisStageProps> = ({
  gameState,
  onSetTimeArrow,
  onAdvanceToPhase2,
}) => {
  const { phase1, phase1Locked, maxUnlockedPhase } = gameState;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BabylonGenesisEngine | null>(null);
  const stateRef = useRef<CosmosGameState>(gameState);

  const [hoveredAxis, setHoveredAxis] = useState<string | null>(null);
  const [hoveredMass, setHoveredMass] = useState<number | null>(null);
  const [webglLost, setWebglLost] = useState(false);

  useEffect(() => {
    stateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const handleContextRestored = () => {
      setWebglLost(false);
    };

    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    const engine = new BabylonGenesisEngine({
      canvas,
      getState: () => stateRef.current,
    });
    engineRef.current = engine;

    return () => {
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const goldilocks = useMemo(
    () => computeGoldilocksBoundsAU(phase1.sunMassSolar),
    [phase1.sunMassSolar]
  );

  const radarAxes = useMemo<RadarAxis[]>(
    () => [
      {
        id: 'inflation',
        label: 'Inflation Field (φ)',
        shortLabel: 'INFLATION φ',
        valueText: phase1.inflationFieldPhi.toFixed(2),
        normalized: Math.min(1, Math.max(0.1, (phase1.inflationFieldPhi - 0.5) / 2.5)),
        description: 'Governs early spacetime expansion and primordial nebula radius.',
      },
      {
        id: 'cp',
        label: 'CP Asymmetry',
        shortLabel: 'CP ASYM',
        valueText: `${(phase1.cpAsymmetry * 100).toFixed(0)}%`,
        normalized: Math.min(1, Math.max(0.1, phase1.cpAsymmetry)),
        description: 'Matter-over-antimatter baryogenesis survival ratio.',
      },
      {
        id: 'su3',
        label: 'SU(3) Strong Coupling (α_s)',
        shortLabel: 'SU(3) α_s',
        valueText: phase1.su3StrongCoupling.toFixed(2),
        normalized: Math.min(1, Math.max(0.1, (phase1.su3StrongCoupling - 0.5) / 1.5)),
        description: 'Quark confinement binding protons and driving core fusion.',
      },
      {
        id: 'gravity',
        label: 'Gravity Constant (G)',
        shortLabel: 'GRAVITY G',
        valueText: `${phase1.gravityStrength.toFixed(2)}×`,
        normalized: Math.min(1, Math.max(0.1, (phase1.gravityStrength - 0.4) / 2.4)),
        description: 'Scales orbital velocity and Phase II surface gravity directly.',
      },
      {
        id: 'em',
        label: 'U(1) Electromagnetism',
        shortLabel: 'U(1) EM',
        valueText: `${phase1.electricityStrength.toFixed(2)}×`,
        normalized: Math.min(1, Math.max(0.1, (phase1.electricityStrength - 0.4) / 2.1)),
        description: 'Determines atomic bonding strength and molecular stability.',
      },
      {
        id: 'cloud',
        label: 'Molecular Cloud Density',
        shortLabel: 'NEBULA ρ',
        valueText: `${phase1.molecularCloudDensity.toFixed(0)}%`,
        normalized: Math.min(1, Math.max(0.1, phase1.molecularCloudDensity / 100)),
        description: 'Fuel density collapsing into the proto-planetary disk.',
      },
    ],
    [phase1]
  );

  const radarGeometry = useMemo(() => {
    const cx = 155;
    const cy = 94;
    const r = 60;
    const n = radarAxes.length;
    const pointAt = (idx: number, scale: number) => {
      const angle = (Math.PI * 2 * idx) / n - Math.PI / 2;
      return {
        x: cx + Math.cos(angle) * r * scale,
        y: cy + Math.sin(angle) * r * scale,
        lx: cx + Math.cos(angle) * (r + 22),
        ly: cy + Math.sin(angle) * (r + 14),
      };
    };

    const rings = [0.25, 0.5, 0.75, 1.0].map((s) =>
      radarAxes
        .map((_, idx) => {
          const pt = pointAt(idx, s);
          return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
        })
        .join(' ')
    );

    const dataPoints = radarAxes.map((ax, idx) => ({
      ...ax,
      ...pointAt(idx, ax.normalized),
      outer: pointAt(idx, 1.0),
    }));

    const dataPolygon = dataPoints
      .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ');

    return { cx, cy, rings, dataPoints, dataPolygon };
  }, [radarAxes]);

  const lumCurve = useMemo(() => {
    const padL = 40;
    const padR = 14;
    const padT = 8;
    const padB = 18;
    const w = 360;
    const h = 98;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const minM = 0.35;
    const maxM = 2.2;
    const minLogL = Math.log10(Math.pow(minM, 3.5));
    const maxLogL = Math.log10(Math.pow(maxM, 3.5));

    const xForM = (m: number) => padL + ((m - minM) / (maxM - minM)) * plotW;
    const yForL = (l: number) => {
      const logL = Math.log10(Math.max(0.02, l));
      const t = (logL - minLogL) / (maxLogL - minLogL);
      return padT + (1 - Math.max(0, Math.min(1, t))) * plotH;
    };

    const samples = [0.35, 0.5, 0.65, 0.8, 0.9, 1.0, 1.15, 1.35, 1.6, 1.9, 2.2];
    const pathD = samples
      .map((m, i) => {
        const l = Math.pow(m, 3.5);
        return `${i === 0 ? 'M' : 'L'} ${xForM(m).toFixed(1)} ${yForL(l).toFixed(1)}`;
      })
      .join(' ');

    const clampedM = Math.max(minM, Math.min(maxM, phase1.sunMassSolar));
    const curX = xForM(clampedM);
    const curY = yForL(Math.pow(clampedM, 3.5));

    const goldX1 = xForM(0.85);
    const goldX2 = xForM(1.22);

    return {
      w,
      h,
      padL,
      padT,
      plotH,
      pathD,
      samples,
      xForM,
      yForL,
      curX,
      curY,
      goldX1,
      goldX2,
    };
  }, [phase1.sunMassSolar]);

  const elements = useMemo(() => {
    const el = phase1.synthesizedElements;
    return [
      { symbol: 'H', name: 'Hydrogen', value: el.hydrogen, color: 'bg-sky-400' },
      { symbol: 'C', name: 'Carbon', value: el.carbon, color: 'bg-emerald-400' },
      { symbol: 'O', name: 'Oxygen', value: el.oxygen, color: 'bg-cyan-400' },
      { symbol: 'S', name: 'Sulfur', value: el.sulfur, color: 'bg-amber-400' },
      { symbol: 'Fe', name: 'Iron', value: el.iron, color: 'bg-rose-400' },
      { symbol: 'Si', name: 'Silicates', value: el.silicates, color: 'bg-slate-400' },
    ];
  }, [phase1.synthesizedElements]);

  const activeAxisInfo = radarAxes.find((a) => a.id === hoveredAxis) || null;
  const inspectedMass = hoveredMass ?? phase1.sunMassSolar;
  const inspectedBounds = useMemo(
    () => computeGoldilocksBoundsAU(inspectedMass),
    [inspectedMass]
  );

  const canAdvance = maxUnlockedPhase >= 2;

  return (
    <div className="flex-1 min-h-0 w-full flex flex-col lg:flex-row overflow-hidden bg-[#06090F] text-slate-100">
      {/* Left Focal Anchor: Live Babylon.js 3D Primordial Nebula & Stellar Core */}
      <div className="relative flex-1 min-w-0 min-h-[280px] bg-[#060A12] overflow-hidden">
        <canvas
          ref={canvasRef}
          data-testid="babylon-genesis-canvas"
          aria-label="Babylon.js 3D Primordial Nebula and Stellar Core"
          className="block w-full h-full outline-none cursor-crosshair"
        />

        {/* Retro CRT Scanline Overlay scoped strictly to the 3D Genesis viewport */}
        <div
          className="absolute inset-0 z-[5] pointer-events-none opacity-20"
          style={{
            backgroundImage:
              'repeating-linear-gradient(0deg, rgba(0,0,0,0.45) 0px, rgba(0,0,0,0.45) 1px, transparent 1px, transparent 3px)',
          }}
        />

        {/* Styled WebGL Context Fallback if software/hardware context drops */}
        {webglLost && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#060A12]/95 p-6 text-center">
            <div className="max-w-sm space-y-2 border border-slate-800 bg-[#0B1117] p-4 rounded-md">
              <div className="text-sm font-semibold text-amber-300">
                3D Genesis Viewport Paused
              </div>
              <p className="text-xs text-slate-400">
                WebGL context was interrupted. Telemetry readouts remain live on the right deck.
              </p>
            </div>
          </div>
        )}

        {/* Top-Left Measured Scrim Header Overlay (Semantic DOM text, zero pill badges) */}
        <div className="absolute top-3 left-3 z-10 max-w-md px-3.5 py-2.5 rounded-md bg-[#080D13]/85 border border-slate-800/90 pointer-events-none">
          <div className="flex items-center gap-2 text-[11px] font-mono text-amber-300">
            <span>Phase I · Cosmic Genesis</span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className={phase1.sunIgnited ? 'text-emerald-400' : 'text-slate-300'}>
              {phase1.sunIgnited ? phase1.starSpectralClass : 'Protostellar Cloud'}
            </span>
            {phase1Locked && (
              <>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-slate-400">
                  <Lock className="w-3 h-3" />
                  Read-Only Archive
                </span>
              </>
            )}
          </div>
          <h1 className="mt-1 font-display text-lg font-bold text-slate-50 tracking-wide">
            Primordial Spacetime &amp; Stellar Ignition
          </h1>
          <p className="mt-0.5 text-[11px] text-slate-400 leading-snug">
            Weave Player 1 and Player 2 prompts in the Command Console to collapse the nebula,
            ignite your star, and calibrate the Phase II Goldilocks orbit.
          </p>
        </div>

        {/* Bottom Viewport HUD Bar (Matches Phase III CRT Toolbar) */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 max-w-[calc(100%-24px)] flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#080D13]/95 border border-slate-700/90 shadow-xl pointer-events-auto overflow-x-auto">
          <span className="text-[11px] font-mono text-slate-400 pl-1 whitespace-nowrap shrink-0">
            Arrow of Time
          </span>
          <div className="flex items-center gap-1 pr-2.5 border-r border-slate-700/80 shrink-0">
            {(['forward', 'reversible_echo', 'dilated'] as TimeArrowMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                disabled={phase1Locked}
                onClick={() => onSetTimeArrow(mode)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  phase1.timeArrow === mode
                    ? 'bg-amber-400 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-slate-100 hover:bg-slate-800'
                } ${phase1Locked ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                {mode === 'forward' ? 'Forward' : mode === 'reversible_echo' ? 'Echo' : 'Dilated'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => engineRef.current?.resetView()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-amber-300 hover:bg-slate-800 rounded transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Reset 3D genesis camera view"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset View</span>
          </button>
        </div>
      </div>

      {/* Right Column: Retro CRT Standard Model Telemetry Deck */}
      <aside
        aria-label="Phase I Physics Telemetry"
        className="w-full lg:w-[430px] xl:w-[465px] shrink-0 border-t lg:border-t-0 lg:border-l border-slate-800 bg-[#080C12] flex flex-col min-h-0"
      >
        <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2">
          {/* 1. Headline Readout Grid */}
          <div className="grid grid-cols-2 gap-1.5">
            <div className="p-2 rounded-md bg-[#0B1117] border border-slate-800">
              <div className="text-[11px] text-slate-400">Stellar Mass</div>
              <div className="mt-0.5 flex items-baseline gap-1.5">
                <span className="text-base font-bold font-mono-tabular text-amber-300">
                  {phase1.sunMassSolar.toFixed(2)}
                </span>
                <span className="text-[11px] font-mono text-slate-400">M☉</span>
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {phase1.sunIgnited ? phase1.starSpectralClass : 'Unignited Nebula'}
              </div>
            </div>

            <div className="p-2 rounded-md bg-[#0B1117] border border-slate-800">
              <div className="text-[11px] text-slate-400">Radiant Luminosity</div>
              <div className="mt-0.5 flex items-baseline gap-1.5">
                <span className="text-base font-bold font-mono-tabular text-sky-300">
                  {phase1.sunLuminositySolar.toFixed(2)}
                </span>
                <span className="text-[11px] font-mono text-slate-400">L☉</span>
              </div>
              <div className="text-[11px] font-mono-tabular text-slate-400">
                L = M^3.5 scaling
              </div>
            </div>

            <div className="p-2 rounded-md bg-[#0B1117] border border-slate-800">
              <div className="text-[11px] text-slate-400">Goldilocks Window</div>
              <div className="mt-0.5 flex items-baseline gap-1.5">
                <span className="text-base font-bold font-mono-tabular text-emerald-400">
                  {goldilocks.innerAU.toFixed(1)}–{goldilocks.outerAU.toFixed(1)}
                </span>
                <span className="text-[11px] font-mono text-slate-400">u</span>
              </div>
              <div className="text-[11px] font-mono-tabular text-slate-400">
                Optimal {goldilocks.optimalAU.toFixed(1)} u (Orbit #4)
              </div>
            </div>

            <div className="p-2 rounded-md bg-[#0B1117] border border-slate-800">
              <div className="text-[11px] text-slate-400">Phase II Gate</div>
              <div className="mt-0.5 text-sm font-semibold">
                {canAdvance ? (
                  <span className="text-emerald-400">● Unlocked · Ready</span>
                ) : (
                  <span className="text-amber-300">○ Awaiting Ignition</span>
                )}
              </div>
              <div className="text-[11px] text-slate-400">
                {canAdvance
                  ? `${phase1.turnCount} Genesis turn${phase1.turnCount === 1 ? '' : 's'} woven`
                  : 'Prompt Turn #1 to ignite'}
              </div>
            </div>
          </div>

          {/* 2. Fundamental Constants 6-Axis Radar */}
          <section className="p-2.5 rounded-md bg-[#0B1117] border border-slate-800 space-y-1">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-xs font-semibold text-slate-100">
                Standard Model Coupling Radar
              </h2>
              <span className="text-[11px] font-mono-tabular text-slate-400">
                SU(3) × SU(2) × U(1)
              </span>
            </div>

            <div className="w-full flex items-center justify-center">
              <svg
                viewBox="0 0 310 186"
                className="w-full max-w-[205px] h-auto select-none"
                role="img"
                aria-label="Fundamental constants 6-axis radar chart"
              >
                {radarGeometry.rings.map((pts, idx) => (
                  <polygon
                    key={idx}
                    points={pts}
                    fill="none"
                    stroke="#1E293B"
                    strokeWidth={idx === 3 ? '1.2' : '0.8'}
                  />
                ))}

                {radarGeometry.dataPoints.map((pt) => (
                  <line
                    key={`spoke-${pt.id}`}
                    x1={radarGeometry.cx}
                    y1={radarGeometry.cy}
                    x2={pt.outer.x}
                    y2={pt.outer.y}
                    stroke="#1E293B"
                    strokeWidth="0.9"
                  />
                ))}

                <polygon
                  points={radarGeometry.dataPolygon}
                  fill="rgba(245, 158, 11, 0.18)"
                  stroke="#F59E0B"
                  strokeWidth="2"
                />

                {radarGeometry.dataPoints.map((pt) => {
                  const isHovered = hoveredAxis === pt.id;
                  return (
                    <g
                      key={pt.id}
                      onMouseEnter={() => setHoveredAxis(pt.id)}
                      onMouseLeave={() => setHoveredAxis(null)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isHovered ? 5.5 : 3.8}
                        fill={isHovered ? '#FDE68A' : '#F59E0B'}
                        stroke="#06090F"
                        strokeWidth="1.5"
                      />
                      <text
                        x={pt.lx}
                        y={pt.ly}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill={isHovered ? '#FDE68A' : '#94A3B8'}
                        fontSize="8.2"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {pt.shortLabel}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="pt-1.5 border-t border-slate-800 min-h-[32px] text-[11px]">
              {activeAxisInfo ? (
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-amber-300">{activeAxisInfo.label}</span>
                    <span className="font-mono-tabular text-slate-100">
                      {activeAxisInfo.valueText}
                    </span>
                  </div>
                  <p className="text-slate-400">{activeAxisInfo.description}</p>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-1 font-mono-tabular text-slate-400">
                  <span>φ {phase1.inflationFieldPhi.toFixed(2)}</span>
                  <span>α_s {phase1.su3StrongCoupling.toFixed(2)}</span>
                  <span>G {phase1.gravityStrength.toFixed(2)}×</span>
                  <span>CP {(phase1.cpAsymmetry * 100).toFixed(0)}%</span>
                  <span>EM {phase1.electricityStrength.toFixed(2)}×</span>
                  <span>ρ {phase1.molecularCloudDensity.toFixed(0)}%</span>
                </div>
              )}
            </div>
          </section>

          {/* 3. Mass-Luminosity Curve */}
          <section className="p-2.5 rounded-md bg-[#0B1117] border border-slate-800 space-y-1">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-xs font-semibold text-slate-100">
                Mass–Luminosity Horizon (L = M³·⁵)
              </h2>
              <span
                className="text-[11px] font-mono-tabular"
                style={{ color: phase1.starColorHex }}
              >
                {phase1.sunIgnited ? 'Ignited' : 'Pre-Ignition'}
              </span>
            </div>

            <svg
              viewBox={`0 0 ${lumCurve.w} ${lumCurve.h}`}
              className="w-full h-auto select-none"
              role="img"
              aria-label="Stellar Mass-Luminosity scaling curve"
            >
              <rect
                x={lumCurve.goldX1}
                y={lumCurve.padT}
                width={lumCurve.goldX2 - lumCurve.goldX1}
                height={lumCurve.plotH}
                fill="rgba(34, 197, 94, 0.1)"
              />
              <text
                x={(lumCurve.goldX1 + lumCurve.goldX2) / 2}
                y={lumCurve.padT + 11}
                textAnchor="middle"
                fill="#4ADE80"
                fontSize="8"
                fontFamily="JetBrains Mono, monospace"
              >
                Yellow Sun Band
              </text>

              {[0.1, 1.0, 10.0].map((lVal) => {
                const y = lumCurve.yForL(lVal);
                return (
                  <g key={lVal}>
                    <line
                      x1={lumCurve.padL}
                      y1={y}
                      x2={lumCurve.w - 14}
                      y2={y}
                      stroke="#1E293B"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={lumCurve.padL - 5}
                      y={y + 3}
                      textAnchor="end"
                      fill="#64748B"
                      fontSize="8"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {lVal}L☉
                    </text>
                  </g>
                );
              })}

              <path d={lumCurve.pathD} fill="none" stroke="#38BDF8" strokeWidth="2" />

              {lumCurve.samples.map((m) => {
                const l = Math.pow(m, 3.5);
                const cx = lumCurve.xForM(m);
                const cy = lumCurve.yForL(l);
                const active = hoveredMass === m;
                return (
                  <g
                    key={m}
                    onMouseEnter={() => setHoveredMass(m)}
                    onMouseLeave={() => setHoveredMass(null)}
                    className="cursor-pointer"
                  >
                    <circle cx={cx} cy={cy} r={8} fill="transparent" />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={active ? 4.5 : 2.5}
                      fill={active ? '#38BDF8' : '#0EA5E9'}
                    />
                  </g>
                );
              })}

              <line
                x1={lumCurve.curX}
                y1={lumCurve.padT}
                x2={lumCurve.curX}
                y2={lumCurve.padT + lumCurve.plotH}
                stroke={phase1.starColorHex}
                strokeWidth="1"
                strokeDasharray="2 2"
              />
              <circle
                cx={lumCurve.curX}
                cy={lumCurve.curY}
                r="5.5"
                fill={phase1.starColorHex}
                stroke="#06090F"
                strokeWidth="2"
              />

              {[0.4, 1.0, 1.6, 2.2].map((mVal) => (
                <text
                  key={mVal}
                  x={lumCurve.xForM(mVal)}
                  y={lumCurve.h - 4}
                  textAnchor="middle"
                  fill="#64748B"
                  fontSize="8"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {mVal.toFixed(1)} M☉
                </text>
              ))}
            </svg>

            <div className="pt-1 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular">
              <span className="text-slate-300">
                {hoveredMass !== null ? 'Preview' : 'Star'}:{' '}
                <strong className="text-amber-300">{inspectedMass.toFixed(2)} M☉</strong> →{' '}
                <strong className="text-sky-300">{inspectedBounds.luminositySolar.toFixed(2)} L☉</strong>
              </span>
              <span className="text-emerald-400">
                HZ: {inspectedBounds.innerAU.toFixed(1)}–{inspectedBounds.outerAU.toFixed(1)} u
              </span>
            </div>
          </section>

          {/* 4. Nucleosynthesis Reserves */}
          <section className="p-2.5 rounded-md bg-[#0B1117] border border-slate-800 space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-xs font-semibold text-slate-100">
                Nucleosynthesis Elemental Reserves
              </h2>
              <span className="text-[11px] font-mono-tabular text-slate-400">Abundance (%)</span>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
              {elements.map((el) => (
                <div key={el.symbol} className="space-y-0.5">
                  <div className="flex items-baseline justify-between text-[11px]">
                    <span className="text-slate-200">
                      <span className="font-mono font-semibold text-slate-400 mr-1">
                        {el.symbol}
                      </span>
                      {el.name}
                    </span>
                    <span className="font-mono-tabular text-slate-100">
                      {el.value.toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-xs bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${el.color}`}
                      style={{ width: `${Math.min(100, Math.max(4, el.value))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Pinned Bottom Sequential Progression Gate */}
        <div className="shrink-0 p-3 border-t border-slate-800 bg-[#070B10] space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-100">
              {canAdvance
                ? 'Phase II Unlocked: Solar System & Eye'
                : 'Ignite Star to Unlock Phase II'}
            </span>
            <span className="text-[11px] font-mono text-slate-400">No Backsies</span>
          </div>

          <button
            type="button"
            disabled={!canAdvance}
            onClick={onAdvanceToPhase2}
            className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              canAdvance
                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            {!canAdvance && <Lock className="w-3.5 h-3.5" />}
            <span>
              {phase1Locked ? 'Return to Phase II' : 'Lock Constants & Enter Phase II'}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>
    </div>
  );
};
