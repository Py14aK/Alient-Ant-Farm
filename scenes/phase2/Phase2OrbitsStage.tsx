import React, { useMemo, useState } from 'react';
import { CelestialWorldType, CosmosGameState } from '@resources/types/cosmos';
import { computeGoldilocksBoundsAU } from '@scripts/physics/juliaPhysicsSolver';
import { ArrowRight, Eye, Lock, Sparkles } from 'lucide-react';

interface Phase2OrbitsStageProps {
  gameState: CosmosGameState;
  onSelectWorld: (worldId: CelestialWorldType) => void;
  onAdvanceToPhase3: () => void;
}

export const Phase2OrbitsStage: React.FC<Phase2OrbitsStageProps> = ({
  gameState,
  onSelectWorld,
  onAdvanceToPhase3,
}) => {
  const { phase1, phase2, candidateWorlds, mainAlien, maxUnlockedPhase } = gameState;
  const [hoveredWorldId, setHoveredWorldId] = useState<CelestialWorldType | null>(null);
  const [hoveredBand, setHoveredBand] = useState<'blue' | 'green' | 'red' | 'rods' | null>(null);

  const bounds = useMemo(
    () => computeGoldilocksBoundsAU(phase1.sunMassSolar),
    [phase1.sunMassSolar]
  );

  const selectedWorld = useMemo(
    () =>
      candidateWorlds.find((w) => w.id === phase2.selectedWorldType) ||
      candidateWorlds[3] ||
      candidateWorlds[0],
    [candidateWorlds, phase2.selectedWorldType]
  );

  const previewWorld = useMemo(
    () => candidateWorlds.find((w) => w.id === hoveredWorldId) || selectedWorld,
    [candidateWorlds, hoveredWorldId, selectedWorld]
  );

  // Orbital diagram coordinates (center 210, 145; max orbitRadiusAU ~ 28 -> radius 122)
  const orbitalMap = useMemo(() => {
    const cx = 210;
    const cy = 145;
    const maxAU = Math.max(28, ...candidateWorlds.map((w) => w.orbitRadiusAU), bounds.outerAU + 2);
    const scale = 122 / maxAU;
    const ySquash = 0.62; // clean tilted 2.5D orbital perspective

    return {
      cx,
      cy,
      scale,
      ySquash,
      goldInnerRx: bounds.innerAU * scale,
      goldInnerRy: bounds.innerAU * scale * ySquash,
      goldOuterRx: bounds.outerAU * scale,
      goldOuterRy: bounds.outerAU * scale * ySquash,
      planets: candidateWorlds.map((w) => {
        const rx = w.orbitRadiusAU * scale;
        const ry = rx * ySquash;
        const px = cx + Math.cos(w.angle) * rx;
        const py = cy + Math.sin(w.angle) * ry;
        return { ...w, rx, ry, px, py };
      }),
    };
  }, [candidateWorlds, bounds]);

  // Clausius-Clapeyron boiling curve T_boil(P) across P = 0.05..20 bar (log P axis)
  const ccCurve = useMemo(() => {
    const w = 360;
    const h = 175;
    const padL = 44;
    const padR = 16;
    const padT = 16;
    const padB = 28;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const minLogP = Math.log10(0.05);
    const maxLogP = Math.log10(30);
    const minT = -60;
    const maxT = 260;

    const xForP = (p: number) => {
      const lp = Math.log10(Math.max(0.05, Math.min(30, p)));
      return padL + ((lp - minLogP) / (maxLogP - minLogP)) * plotW;
    };
    const yForT = (t: number) => {
      const ct = Math.max(minT, Math.min(maxT, t));
      return padT + (1 - (ct - minT) / (maxT - minT)) * plotH;
    };

    const pSamples = [0.05, 0.1, 0.25, 0.5, 1.013, 2, 4, 8, 15, 30];
    const boilAtP = (p: number) => {
      const invT = 1 / 373.15 - (8.314 / 40660) * Math.log(p / 1.013);
      return 1 / invT - 273.15;
    };

    const boilPath = pSamples
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xForP(p).toFixed(1)} ${yForT(boilAtP(p)).toFixed(1)}`)
      .join(' ');

    const freezeY = yForT(0);
    const curX = xForP(phase2.atmosphericPhysics.surfacePressureBar);
    const curY = yForT(phase2.atmosphericPhysics.surfaceTempC);

    return {
      w,
      h,
      padL,
      padT,
      plotW,
      plotH,
      boilPath,
      freezeY,
      curX,
      curY,
      xForP,
      yForT,
    };
  }, [phase2.atmosphericPhysics]);

  const atm = phase2.atmosphericPhysics;
  const mol = phase2.molecules;
  const ocular = phase2.ocular;
  const isLocked = phase2.worldLockedInStone;
  const canAdvance = maxUnlockedPhase >= 3;

  const liquidWaterOk = atm.surfaceTempC > 0 && atm.surfaceTempC < atm.waterBoilingPointC;

  const bandMeta = {
    blue: {
      title: 'S-Cone (Short / Blue · ~420 nm)',
      active: ocular.cones.shortBlue,
      detail: 'Detects high-energy violet/blue sky scatter and deep-water contrast.',
    },
    green: {
      title: 'M-Cone (Medium / Green · ~534 nm)',
      active: ocular.cones.mediumGreen,
      detail: 'Anchors chlorophyll canopy and photosynthetic foliage discrimination.',
    },
    red: {
      title: 'L-Cone ("Red-in-the-Middle" Cheat · ~564 nm)',
      active: ocular.cones.longRed,
      detail: 'Overlaps closely with M-Cone to amplify ripe fruit and predator contrast.',
    },
    rods: {
      title: 'Scotopic Rods (Rhodopsin · ~498 nm)',
      active: ocular.rodsPresent,
      detail: 'Essential for low-light contours & stargazing. Omitting Rods triggers Kokošja Slepota.',
    },
  };

  return (
    <div className="h-full w-full overflow-y-auto bg-[#06090F] text-slate-100 p-5 lg:p-6">
      <div className="max-w-5xl mx-auto space-y-5">
        {/* Top Stage Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono text-sky-300">
              <span>Phase II · Solar System Orbits, Atmosphere &amp; Ocular Evolution</span>
              {isLocked && (
                <>
                  <span className="text-slate-600">·</span>
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <Lock className="w-3 h-3" />
                    World Set in Stone (Read-Only)
                  </span>
                </>
              )}
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-50 tracking-wide">
              {selectedWorld.name} · Planetary &amp; Sensory Calibration
            </h1>
            <p className="text-xs text-slate-400 max-w-2xl">
              Click any planet on the Goldilocks Orbital Map to compare worlds around your{' '}
              <span className="font-mono-tabular text-amber-300">
                {phase1.sunMassSolar.toFixed(2)} M☉
              </span>{' '}
              star, then execute Phase II chemistry and eye-evolution prompts before locking your
              world for the 3D colony.
            </p>
          </div>

          <div className="text-right space-y-0.5 font-mono-tabular">
            <div className="text-xs font-semibold text-emerald-400">
              {selectedWorld.inGoldilocksZone ? 'Goldilocks Habitable Zone' : 'Outside Goldilocks Band'}
            </div>
            <div className="text-[11px] text-slate-400 capitalize">
              Archetype: {phase2.emergentArchetype.replace(/_/g, ' ')}
            </div>
          </div>
        </div>

        {/* Primary 2-Column Orbital & Atmospheric Charts */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Chart 1: Interactive Goldilocks Orbital Map (7 cols) */}
          <section className="xl:col-span-7 p-4 rounded-md bg-[#0B1117] border border-slate-800 flex flex-col justify-between gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Goldilocks Orbital Mechanics Map
                </h2>
                <p className="text-[11px] text-slate-400">
                  {isLocked
                    ? 'World locked in stone — hover orbits to inspect'
                    : 'Click any planet orbit to switch candidate world'}
                </p>
              </div>
              <span className="text-[11px] font-mono-tabular text-emerald-400">
                HZ: {bounds.innerAU.toFixed(1)}–{bounds.outerAU.toFixed(1)} u
              </span>
            </div>

            <svg
              viewBox="0 0 420 290"
              className="w-full h-auto select-none bg-[#070B11] rounded border border-slate-800/80"
              role="img"
              aria-label="Interactive Solar System and Goldilocks habitable zone diagram"
            >
              {/* Shaded Goldilocks Habitable Ring */}
              <ellipse
                cx={orbitalMap.cx}
                cy={orbitalMap.cy}
                rx={orbitalMap.goldOuterRx}
                ry={orbitalMap.goldOuterRy}
                fill="rgba(34, 197, 94, 0.11)"
                stroke="rgba(34, 197, 94, 0.45)"
                strokeWidth="1"
                strokeDasharray="4 3"
              />
              <ellipse
                cx={orbitalMap.cx}
                cy={orbitalMap.cy}
                rx={orbitalMap.goldInnerRx}
                ry={orbitalMap.goldInnerRy}
                fill="#070B11"
                stroke="rgba(34, 197, 94, 0.45)"
                strokeWidth="1"
                strokeDasharray="4 3"
              />

              {/* Orbital Tracks */}
              {orbitalMap.planets.map((p) => (
                <ellipse
                  key={`orbit-${p.id}`}
                  cx={orbitalMap.cx}
                  cy={orbitalMap.cy}
                  rx={p.rx}
                  ry={p.ry}
                  fill="none"
                  stroke={
                    p.id === phase2.selectedWorldType
                      ? '#F59E0B'
                      : p.inGoldilocksZone
                        ? 'rgba(52, 211, 153, 0.45)'
                        : '#1E293B'
                  }
                  strokeWidth={p.id === phase2.selectedWorldType ? '1.6' : '1'}
                />
              ))}

              {/* Central Ignited Star */}
              <circle
                cx={orbitalMap.cx}
                cy={orbitalMap.cy}
                r="14"
                fill={phase1.starColorHex}
                opacity="0.22"
              />
              <circle
                cx={orbitalMap.cx}
                cy={orbitalMap.cy}
                r="8"
                fill={phase1.starColorHex}
                stroke="#FEF3C7"
                strokeWidth="1"
              />

              {/* Clickable Candidate Planets */}
              {orbitalMap.planets.map((p) => {
                const isSelected = p.id === phase2.selectedWorldType;
                const isHovered = p.id === hoveredWorldId;
                const r = Math.max(5.5, Math.min(10, p.baseSize * 5.2));
                return (
                  <g
                    key={p.id}
                    onMouseEnter={() => setHoveredWorldId(p.id)}
                    onMouseLeave={() => setHoveredWorldId(null)}
                    onClick={() => !isLocked && onSelectWorld(p.id)}
                    className={isLocked ? 'cursor-default' : 'cursor-pointer'}
                  >
                    {isSelected && (
                      <circle
                        cx={p.px}
                        cy={p.py}
                        r={r + 5}
                        fill="none"
                        stroke="#F59E0B"
                        strokeWidth="1.5"
                        strokeDasharray="3 2"
                      />
                    )}
                    <circle
                      cx={p.px}
                      cy={p.py}
                      r={isHovered ? r + 1.5 : r}
                      fill={p.baseColorHex}
                      stroke={isSelected ? '#FEF3C7' : p.accentColorHex}
                      strokeWidth="1.5"
                    />
                    <text
                      x={p.px}
                      y={p.py - r - 5}
                      textAnchor="middle"
                      fill={isSelected ? '#FDE68A' : p.inGoldilocksZone ? '#6EE7B7' : '#94A3B8'}
                      fontSize="8.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      #{p.orbitNumber}
                      {p.inGoldilocksZone ? ' ★' : ''}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Quick Orbit Selector Strip + Focused Planet Info */}
            <div className="space-y-2 pt-2 border-t border-slate-800">
              <div className="flex flex-wrap items-center gap-1.5">
                {candidateWorlds.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    disabled={isLocked}
                    onClick={() => onSelectWorld(w.id)}
                    className={`px-2 py-1 text-[11px] font-mono rounded border transition-colors ${
                      phase2.selectedWorldType === w.id
                        ? 'bg-amber-400 text-slate-950 font-semibold border-amber-300'
                        : w.inGoldilocksZone
                          ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/20'
                          : 'bg-[#080D13] text-slate-400 border-slate-800 hover:text-slate-200'
                    } ${isLocked ? 'opacity-65 cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    #{w.orbitNumber} {w.name.split(' ')[0]}
                    {w.inGoldilocksZone ? ' ★' : ''}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-200 font-medium">{previewWorld.name}</span>
                <span className="font-mono-tabular text-slate-400">
                  r={previewWorld.orbitRadiusAU} u · Base {previewWorld.defaultDensityG}G · H₂O{' '}
                  {previewWorld.defaultH2O}%
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">{previewWorld.description}</p>
            </div>
          </section>

          {/* Chart 2: Clausius-Clapeyron & Atmospheric Volatiles (5 cols) */}
          <section className="xl:col-span-5 p-4 rounded-md bg-[#0B1117] border border-slate-800 flex flex-col justify-between gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Clausius–Clapeyron &amp; Atmosphere
                </h2>
                <p className="text-[11px] text-slate-400">
                  Surface temperature vs. water boiling boundary
                </p>
              </div>
              <span
                className={`text-[11px] font-medium ${
                  liquidWaterOk ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {liquidWaterOk ? 'Liquid H₂O Stable' : 'Phase Extreme'}
              </span>
            </div>

            <svg
              viewBox={`0 0 ${ccCurve.w} ${ccCurve.h}`}
              className="w-full h-auto bg-[#070B11] rounded border border-slate-800/80 select-none"
              role="img"
              aria-label="Clausius-Clapeyron water boiling curve and current planet operating point"
            >
              {/* Freezing Line 0 C */}
              <line
                x1={ccCurve.padL}
                y1={ccCurve.freezeY}
                x2={ccCurve.w - 16}
                y2={ccCurve.freezeY}
                stroke="#38BDF8"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <text
                x={ccCurve.padL - 5}
                y={ccCurve.freezeY + 3}
                textAnchor="end"
                fill="#38BDF8"
                fontSize="8"
                fontFamily="JetBrains Mono, monospace"
              >
                0°C
              </text>

              {/* 100 C & 200 C guides */}
              {[100, 200].map((tVal) => (
                <g key={tVal}>
                  <line
                    x1={ccCurve.padL}
                    y1={ccCurve.yForT(tVal)}
                    x2={ccCurve.w - 16}
                    y2={ccCurve.yForT(tVal)}
                    stroke="#1E293B"
                    strokeDasharray="2 3"
                  />
                  <text
                    x={ccCurve.padL - 5}
                    y={ccCurve.yForT(tVal) + 3}
                    textAnchor="end"
                    fill="#64748B"
                    fontSize="8"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {tVal}°C
                  </text>
                </g>
              ))}

              {/* Boiling Curve */}
              <path d={ccCurve.boilPath} fill="none" stroke="#F59E0B" strokeWidth="2" />
              <text
                x={ccCurve.w - 22}
                y={ccCurve.yForT(215)}
                textAnchor="end"
                fill="#F59E0B"
                fontSize="8"
                fontFamily="JetBrains Mono, monospace"
              >
                T_boil(P₀)
              </text>

              {/* Current Planet Operating Point */}
              <circle
                cx={ccCurve.curX}
                cy={ccCurve.curY}
                r="5.5"
                fill={liquidWaterOk ? '#22C55E' : '#F43F5E'}
                stroke="#06090F"
                strokeWidth="1.5"
              />

              {/* X-Axis Pressure Ticks */}
              {[0.1, 1, 10].map((pVal) => (
                <text
                  key={pVal}
                  x={ccCurve.xForP(pVal)}
                  y={ccCurve.h - 8}
                  textAnchor="middle"
                  fill="#64748B"
                  fontSize="8"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {pVal} bar
                </text>
              ))}
            </svg>

            {/* Key Atmospheric Readouts & Volatiles */}
            <div className="space-y-2 text-[11px]">
              <div className="grid grid-cols-2 gap-2 font-mono-tabular">
                <div className="flex justify-between py-1 border-b border-slate-800/80">
                  <span className="text-slate-400 font-sans">Surface Temp</span>
                  <span className="text-slate-100">{atm.surfaceTempC}°C</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800/80">
                  <span className="text-slate-400 font-sans">Boiling Pt</span>
                  <span className="text-amber-300">{atm.waterBoilingPointC}°C</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800/80">
                  <span className="text-slate-400 font-sans">Pressure P₀</span>
                  <span className="text-sky-300">{atm.surfacePressureBar} bar</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800/80">
                  <span className="text-slate-400 font-sans">Optical τ</span>
                  <span className="text-slate-100">{atm.opticalDepthTau.toFixed(2)}</span>
                </div>
              </div>

              {/* Volatiles & Sky Whale Buoyancy */}
              <div className="space-y-1.5 pt-1">
                {[
                  { label: 'H₂O Hydrosphere', val: mol.h2o, color: 'bg-sky-400' },
                  { label: 'CO₂ / Sulfur Greenhouse', val: mol.co2Sulfur, color: 'bg-amber-400' },
                  { label: 'Acidity', val: mol.acidity, color: 'bg-rose-400' },
                ].map((row) => (
                  <div key={row.label} className="space-y-0.5">
                    <div className="flex justify-between">
                      <span className="text-slate-300">{row.label}</span>
                      <span className="font-mono-tabular text-slate-200">{row.val}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-800 rounded-xs overflow-hidden">
                      <div className={`h-full ${row.color}`} style={{ width: `${row.val}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                <span className="text-slate-400">
                  Sky Whale Buoyancy ({atm.archimedesBuoyancyIndex.toFixed(2)} / 1.15)
                </span>
                <span
                  className={`font-semibold ${
                    atm.skyWhalesPresent ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                >
                  {atm.skyWhalesPresent ? 'Sky Whales Viable' : 'Too Thin / Hot'}
                </span>
              </div>
            </div>
          </section>
        </div>

        {/* Chart 3: Ocular Spectral Sensitivity & Main Alien Preview */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <section className="xl:col-span-7 p-4 rounded-md bg-[#0B1117] border border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-amber-400" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    Ocular Photoreceptor Spectrum (3 Cones + Scotopic Rods)
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Hover bands to inspect evolutionary optics &amp; night-blindness rules
                  </p>
                </div>
              </div>
              <span
                className={`text-xs font-medium ${
                  ocular.kokosjaSlepotaActive
                    ? 'text-rose-400'
                    : ocular.colorBlindnessMode !== 'none'
                      ? 'text-amber-300'
                      : 'text-emerald-400'
                }`}
              >
                {ocular.kokosjaSlepotaActive
                  ? 'Kokošja Slepota (No Rods)'
                  : ocular.colorBlindnessMode !== 'none'
                    ? ocular.colorBlindnessMode.replace(/_/g, ' ')
                    : 'Trichromatic + Rods Active'}
              </span>
            </div>

            <svg
              viewBox="0 0 420 120"
              className="w-full h-auto bg-[#070B11] rounded border border-slate-800/80 select-none"
              role="img"
              aria-label="3-Cone and Scotopic Rod wavelength sensitivity spectrum"
            >
              {/* Wavelength grid ticks */}
              {[
                { x: 40, nm: '400nm' },
                { x: 140, nm: '500nm' },
                { x: 250, nm: '600nm' },
                { x: 360, nm: '700nm' },
              ].map((tick) => (
                <g key={tick.nm}>
                  <line x1={tick.x} y1={14} x2={tick.x} y2={98} stroke="#1E293B" strokeDasharray="2 3" />
                  <text
                    x={tick.x}
                    y={112}
                    textAnchor="middle"
                    fill="#64748B"
                    fontSize="8.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {tick.nm}
                  </text>
                </g>
              ))}

              {/* Scotopic Rods (~498nm) */}
              <path
                d={`M 60 98 Q 140 ${ocular.rodsPresent ? 18 : 84} 230 98`}
                fill="none"
                stroke="#CBD5E1"
                strokeWidth={hoveredBand === 'rods' ? '2.5' : '1.6'}
                strokeDasharray="4 3"
                className="cursor-pointer"
                onMouseEnter={() => setHoveredBand('rods')}
                onMouseLeave={() => setHoveredBand(null)}
              />

              {/* S-Blue (~420nm) */}
              <path
                d={`M 25 98 Q 78 ${ocular.cones.shortBlue ? 20 : 82} 145 98`}
                fill="rgba(56, 189, 248, 0.16)"
                stroke="#38BDF8"
                strokeWidth={hoveredBand === 'blue' ? '2.8' : '2'}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredBand('blue')}
                onMouseLeave={() => setHoveredBand(null)}
              />

              {/* M-Green (~534nm) */}
              <path
                d={`M 115 98 Q 195 ${ocular.cones.mediumGreen ? 16 : 82} 285 98`}
                fill="rgba(52, 211, 153, 0.16)"
                stroke="#34D399"
                strokeWidth={hoveredBand === 'green' ? '2.8' : '2'}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredBand('green')}
                onMouseLeave={() => setHoveredBand(null)}
              />

              {/* L-Red ("Red in the middle cheat", ~564nm) */}
              <path
                d={`M 145 98 Q 232 ${ocular.cones.longRed ? 16 : 82} 340 98`}
                fill="rgba(244, 63, 94, 0.16)"
                stroke="#F43F5E"
                strokeWidth={hoveredBand === 'red' ? '2.8' : '2'}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredBand('red')}
                onMouseLeave={() => setHoveredBand(null)}
              />

              <text x="64" y="16" fill="#38BDF8" fontSize="8" fontFamily="JetBrains Mono, monospace">
                S-Blue
              </text>
              <text x="128" y="16" fill="#CBD5E1" fontSize="8" fontFamily="JetBrains Mono, monospace">
                Rods
              </text>
              <text x="178" y="16" fill="#34D399" fontSize="8" fontFamily="JetBrains Mono, monospace">
                M-Green
              </text>
              <text x="235" y="16" fill="#F43F5E" fontSize="8" fontFamily="JetBrains Mono, monospace">
                L-Red Cheat
              </text>
            </svg>

            <div className="text-[11px] text-slate-300 min-h-[32px]">
              {hoveredBand ? (
                <span>
                  <strong className="text-slate-100">{bandMeta[hoveredBand].title}:</strong>{' '}
                  {bandMeta[hoveredBand].detail}{' '}
                  <span className={bandMeta[hoveredBand].active ? 'text-emerald-400' : 'text-rose-400'}>
                    ({bandMeta[hoveredBand].active ? 'Active' : 'Absent'})
                  </span>
                </span>
              ) : (
                <span className="text-slate-400">
                  Stars visible at night: {ocular.canSeeStarsAtNight ? 'Yes (Rods active)' : 'No (Kokošja Slepota)'} ·
                  Lateral contrast illusion: {ocular.contrastIllusionLevel}%
                </span>
              )}
            </div>
          </section>

          {/* Synthesized Alien Species & Microbial Diagnostics (5 cols) */}
          <section className="xl:col-span-5 p-4 rounded-md bg-[#0B1117] border border-slate-800 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="text-[11px] font-mono text-amber-300">
                Synthesized Dominant Species
              </div>
              <div className="text-base font-semibold text-slate-100">{mainAlien.name}</div>
              <div className="text-xs text-emerald-300">{mainAlien.morphology}</div>
              <p className="text-xs text-slate-300 leading-relaxed">{mainAlien.loreSummary}</p>
            </div>

            <div className="pt-2.5 border-t border-slate-800 space-y-1.5 text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-400">Carbon-Sulfur Bacteria</span>
                <span className={phase2.microbes.carbonSulfurBacteria ? 'text-emerald-400' : 'text-rose-400'}>
                  {phase2.microbes.carbonSulfurBacteria ? 'Active Sink' : 'Missing (Greenhouse Risk)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Wood-Decomposer Fungi</span>
                <span className={phase2.microbes.woodDecomposerFungi ? 'text-emerald-400' : 'text-amber-300'}>
                  {phase2.microbes.woodDecomposerFungi ? 'Active' : 'Missing (Great Fire / Oil Seams)'}
                </span>
              </div>
              <div className="flex justify-between font-mono-tabular">
                <span className="text-slate-400 font-sans">Preferred Strata</span>
                <span className="text-slate-200">{mainAlien.preferredStrata.replace(/_/g, ' ')}</span>
              </div>
            </div>
          </section>
        </div>

        {/* Sequential Progression Gate Banner to Phase III */}
        <div className="p-4 rounded-md bg-[#0B1117] border border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
            <div>
              <div className="font-semibold text-slate-100">
                {canAdvance
                  ? 'Phase III Unlocked: Dedicated 3D Voxel Ant-Farm Colony'
                  : 'Next Milestone: Seed Chemistry & Ocular Biology to Unlock Phase III'}
              </div>
              <div className="text-[11px] text-slate-400">
                {canAdvance
                  ? 'Descending locks your planet, atmosphere, and alien eyes in stone (No Backsies).'
                  : 'Execute at least one Phase II move in the Command Console to unlock the 3D colony.'}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={!canAdvance}
            onClick={onAdvanceToPhase3}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              canAdvance
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            {!canAdvance && <Lock className="w-3.5 h-3.5" />}
            <span>
              {isLocked ? 'Return to Phase III 3D Board' : 'Lock Planet & Descend to Phase III'}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
