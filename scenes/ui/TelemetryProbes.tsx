import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CosmosGameState } from '@resources/types/cosmos';
import { Flame, Pin, X } from 'lucide-react';

interface TelemetryProbesProps {
  gameState: CosmosGameState;
  showEntropyHeatmap: boolean;
  onToggleEntropyHeatmap: () => void;
}

type ProbeId = 'sea' | 'entropy';

interface FactorBarProps {
  label: string;
  valueText: string;
  percent: number;
  barColorClass: string;
  thresholdPct?: number;
  caption?: string;
}

const FactorBar: React.FC<FactorBarProps> = ({
  label,
  valueText,
  percent,
  barColorClass,
  thresholdPct,
  caption,
}) => {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2 text-[11px]">
        <span className="text-slate-300 truncate">{label}</span>
        <span className="font-mono-tabular text-slate-100 font-medium shrink-0">
          {valueText}
        </span>
      </div>
      <div className="relative h-1.5 w-full rounded-xs bg-slate-800/90 overflow-hidden">
        <div
          className={`h-full transition-all duration-200 ${barColorClass}`}
          style={{ width: `${clamped}%` }}
        />
        {typeof thresholdPct === 'number' && (
          <div
            className="absolute top-0 bottom-0 w-px bg-slate-200/60"
            style={{ left: `${thresholdPct}%` }}
            aria-hidden="true"
          />
        )}
      </div>
      {caption && <div className="text-[10px] text-slate-400 leading-snug">{caption}</div>}
    </div>
  );
};

export const TelemetryProbes: React.FC<TelemetryProbesProps> = ({
  gameState,
  showEntropyHeatmap,
  onToggleEntropyHeatmap,
}) => {
  const [hoveredId, setHoveredId] = useState<ProbeId | null>(null);
  const [pinnedId, setPinnedId] = useState<ProbeId | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const activeId: ProbeId | null = pinnedId ?? hoveredId;

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const handleEnter = (id: ProbeId) => {
    clearCloseTimer();
    setHoveredId(id);
  };

  const handleLeave = () => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setHoveredId(null);
    }, 120);
  };

  const handleTogglePin = (id: ProbeId) => {
    clearCloseTimer();
    setPinnedId((prev) => (prev === id ? null : id));
    setHoveredId(id);
  };

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setPinnedId(null);
        setHoveredId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPinnedId(null);
        setHoveredId(null);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearCloseTimer();
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const seaData = useMemo(() => {
    const climate = gameState.phase3.climate;
    const atm = gameState.phase2.atmosphericPhysics;
    const mol = gameState.phase2.molecules;
    const weather = gameState.phase3.weather;

    const level = climate.seaLevelY;
    const status =
      level >= 2.6
        ? { label: 'Deluge Critical', tone: 'text-rose-400', bar: 'bg-rose-500' }
        : level >= 1.8
          ? { label: 'Flood Watch', tone: 'text-amber-300', bar: 'bg-amber-400' }
          : { label: 'Nominal', tone: 'text-sky-300', bar: 'bg-sky-400' };

    const iceMeltedPct = Math.max(0, Math.min(100, 100 - climate.polarIceRemaining));
    const tauPct = Math.min(100, (atm.opticalDepthTau / 6.0) * 100);
    const precipLabel =
      weather.precipitation === 'none'
        ? 'Clear'
        : weather.precipitation.replace('_', ' ');

    return {
      level,
      status,
      iceMeltedPct,
      polarIceRemaining: climate.polarIceRemaining,
      fossilFuelBurned: climate.fossilFuelBurned,
      warmingDeltaC: climate.globalWarmingDeltaC,
      opticalDepthTau: atm.opticalDepthTau,
      tauPct,
      surfaceTempC: atm.surfaceTempC,
      boilingPointC: atm.waterBoilingPointC,
      h2o: mol.h2o,
      co2Sulfur: mol.co2Sulfur,
      bacteriaSink: gameState.phase2.microbes.carbonSulfurBacteria,
      drownedUnits: climate.drownedUnitsCount,
      precipLabel,
      mudCoverage: weather.mudCoverage,
    };
  }, [gameState]);

  const entropyData = useMemo(() => {
    const p1 = gameState.phase1;
    const p2 = gameState.phase2;
    const p3 = gameState.phase3;
    const idx = gameState.entropyIndex;

    const status =
      idx >= 75
        ? { label: 'Extinction Risk', tone: 'text-rose-400', bar: 'bg-rose-500' }
        : idx >= 40
          ? { label: 'Stasis Shear', tone: 'text-amber-300', bar: 'bg-amber-400' }
          : { label: 'Equilibrium', tone: 'text-emerald-400', bar: 'bg-emerald-500' };

    const deforestationPct = Math.max(0, Math.min(100, 100 - p3.resources.treesRemainingOnIsland));
    const thermalFloodPct = Math.min(
      100,
      Math.max(15, Math.round(p3.climate.fossilFuelBurned * 1.1 + (p3.climate.seaLevelY - 1) * 28))
    );
    const hasSquareWheels = p3.implementedFeatures.some(
      (f) => f.voxelEffect === 'square_wheel_cart'
    );
    const loopholeCount = p3.implementedFeatures.filter(
      (f) =>
        f.status === 'loophole_quirk' ||
        f.status === 'over_optimized' ||
        f.status === 'sabotaged'
    ).length;
    const logisticsFrictionPct = Math.min(
      100,
      Math.max(0, Math.round(100 - p3.resources.trafficFlow + (hasSquareWheels ? 35 : 0)))
    );
    const ocularWeatherPct = p2.ocular.kokosjaSlepotaActive
      ? 88
      : p2.ocular.colorBlindnessMode !== 'none'
        ? 58
        : Math.min(100, Math.round((p3.weather.arrowScatterPenalty + p3.weather.orcSpeedPenalty) * 0.65));

    const ocularWeatherCaption = p2.ocular.kokosjaSlepotaActive
      ? 'Kokošja Slepota active (Rods missing — night blindness)'
      : p2.ocular.colorBlindnessMode !== 'none'
        ? `Ocular deficit: ${p2.ocular.colorBlindnessMode.replace(/_/g, ' ')}`
        : `Wind scatter ${p3.weather.arrowScatterPenalty}% · Mud slow ${p3.weather.orcSpeedPenalty}%`;

    return {
      idx,
      status,
      deforestationPct,
      treesRemaining: p3.resources.treesRemainingOnIsland,
      thermalFloodPct,
      logisticsFrictionPct,
      trafficFlow: p3.resources.trafficFlow,
      loopholeCount,
      ocularWeatherPct,
      ocularWeatherCaption,
      collatzValue: p3.mathRules.collatzValue,
      timeArrow: p1.timeArrow.replace('_', ' '),
      counterLaw: gameState.lastEntropyCounterLaw,
    };
  }, [gameState]);

  return (
    <div ref={rootRef} className="relative flex items-center gap-2">
      {/* Sea Level Interactive Indicator */}
      <div
        className="relative"
        onMouseEnter={() => handleEnter('sea')}
        onMouseLeave={handleLeave}
      >
        <button
          type="button"
          onClick={() => handleTogglePin('sea')}
          onFocus={() => handleEnter('sea')}
          aria-expanded={activeId === 'sea'}
          aria-controls="telemetry-popover-sea"
          className={`flex items-center gap-1.5 px-2 py-1 rounded text-[11px] font-mono-tabular transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-1 focus-visible:outline-sky-400 ${
            activeId === 'sea'
              ? 'bg-sky-500/15 text-sky-200 ring-1 ring-sky-400/50'
              : 'text-sky-300 hover:bg-slate-800/70'
          }`}
        >
          <span>Sea</span>
          <span className="font-semibold">+{seaData.level.toFixed(1)}m</span>
        </button>

        {activeId === 'sea' && (
          <div
            id="telemetry-popover-sea"
            role="dialog"
            aria-label="Sea Level Environmental Breakdown"
            onMouseEnter={() => handleEnter('sea')}
            onMouseLeave={handleLeave}
            className="absolute right-0 top-full mt-2 z-50 w-80 rounded-md bg-[#0B1117]/98 border border-slate-700/90 shadow-2xl p-3.5 text-left font-sans transition-all duration-150"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-800">
              <div>
                <div className="text-[11px] font-medium text-slate-400">
                  Sea Level Telemetry
                </div>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-lg font-bold font-mono-tabular text-slate-50">
                    +{seaData.level.toFixed(1)}
                    <span className="text-xs font-normal text-slate-400 ml-0.5">m</span>
                  </span>
                  <span className={`text-[11px] font-medium ${seaData.status.tone}`}>
                    {seaData.status.label}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {pinnedId === 'sea' && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono text-sky-300">
                    <Pin className="w-3 h-3" />
                    Pinned
                  </span>
                )}
                {pinnedId === 'sea' && (
                  <button
                    type="button"
                    onClick={() => {
                      setPinnedId(null);
                      setHoveredId(null);
                    }}
                    className="p-0.5 text-slate-400 hover:text-slate-100 rounded cursor-pointer"
                    aria-label="Close Sea Level breakdown"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Environmental Factors */}
            <div className="py-2.5 space-y-2.5">
              <FactorBar
                label="Polar Ice Melt"
                valueText={`${seaData.iceMeltedPct.toFixed(0)}% melted`}
                percent={seaData.iceMeltedPct}
                barColorClass={seaData.iceMeltedPct > 50 ? 'bg-rose-500' : 'bg-sky-400'}
                thresholdPct={50}
                caption={`${seaData.polarIceRemaining.toFixed(0)}% polar ice cap remaining`}
              />
              <FactorBar
                label="Fossil Fuel Combustion"
                valueText={`${seaData.fossilFuelBurned.toFixed(0)}%`}
                percent={seaData.fossilFuelBurned}
                barColorClass="bg-amber-400"
                thresholdPct={45}
                caption={`Warming anomaly +${seaData.warmingDeltaC.toFixed(1)}°C`}
              />
              <FactorBar
                label="Greenhouse Optical Depth (τ)"
                valueText={`τ ${seaData.opticalDepthTau.toFixed(2)}`}
                percent={seaData.tauPct}
                barColorClass={seaData.opticalDepthTau > 2.5 ? 'bg-rose-400' : 'bg-cyan-400'}
                caption={`Surface ${seaData.surfaceTempC}°C · Water boils at ${seaData.boilingPointC}°C`}
              />
            </div>

            {/* Secondary Volatiles & Coastal Impact */}
            <div className="pt-2 border-t border-slate-800 space-y-1 text-[11px] text-slate-400">
              <div className="flex items-center justify-between">
                <span>Volatiles</span>
                <span className="font-mono-tabular text-slate-200">
                  H₂O {seaData.h2o}% · CO₂/S {seaData.co2Sulfur}%
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Microbial Carbon Sink</span>
                <span className={seaData.bacteriaSink ? 'text-emerald-400' : 'text-amber-300'}>
                  {seaData.bacteriaSink ? 'Active' : 'Unmitigated'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Coastal Status</span>
                <span className="font-mono-tabular text-slate-200">
                  {seaData.drownedUnits} drowned · {seaData.precipLabel}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Entropy Interactive Indicator */}
      <div
        className="relative"
        onMouseEnter={() => handleEnter('entropy')}
        onMouseLeave={handleLeave}
      >
        <button
          type="button"
          onClick={() => handleTogglePin('entropy')}
          onFocus={() => handleEnter('entropy')}
          aria-expanded={activeId === 'entropy'}
          aria-controls="telemetry-popover-entropy"
          className={`flex items-center gap-1.5 px-2 py-1 rounded text-[11px] font-mono-tabular font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-1 focus-visible:outline-rose-400 ${
            activeId === 'entropy'
              ? 'bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/60'
              : 'text-rose-400 hover:bg-slate-800/70'
          }`}
        >
          <span>Entropy</span>
          <span>{entropyData.idx}%</span>
        </button>

        {activeId === 'entropy' && (
          <div
            id="telemetry-popover-entropy"
            role="dialog"
            aria-label="Entropy Environmental Breakdown"
            onMouseEnter={() => handleEnter('entropy')}
            onMouseLeave={handleLeave}
            className="absolute right-0 top-full mt-2 z-50 w-80 rounded-md bg-[#0B1117]/98 border border-slate-700/90 shadow-2xl p-3.5 text-left font-sans transition-all duration-150"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-800">
              <div>
                <div className="text-[11px] font-medium text-slate-400">
                  Entropy Optimizer Pressure
                </div>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-lg font-bold font-mono-tabular text-slate-50">
                    {entropyData.idx}
                    <span className="text-xs font-normal text-slate-400 ml-0.5">%</span>
                  </span>
                  <span className={`text-[11px] font-medium ${entropyData.status.tone}`}>
                    {entropyData.status.label}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {pinnedId === 'entropy' && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono text-rose-300">
                    <Pin className="w-3 h-3" />
                    Pinned
                  </span>
                )}
                {pinnedId === 'entropy' && (
                  <button
                    type="button"
                    onClick={() => {
                      setPinnedId(null);
                      setHoveredId(null);
                    }}
                    className="p-0.5 text-slate-400 hover:text-slate-100 rounded cursor-pointer"
                    aria-label="Close Entropy breakdown"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Stasis Factors */}
            <div className="py-2.5 space-y-2.5">
              <FactorBar
                label="Timber Depletion"
                valueText={`${entropyData.deforestationPct.toFixed(0)}% cleared`}
                percent={entropyData.deforestationPct}
                barColorClass={entropyData.deforestationPct > 60 ? 'bg-rose-500' : 'bg-emerald-500'}
                thresholdPct={60}
                caption={`${entropyData.treesRemaining.toFixed(0)}% island forest remaining`}
              />
              <FactorBar
                label="Thermal & Flood Forcing"
                valueText={`${entropyData.thermalFloodPct}%`}
                percent={entropyData.thermalFloodPct}
                barColorClass={entropyData.thermalFloodPct > 60 ? 'bg-rose-500' : 'bg-amber-400'}
                thresholdPct={60}
              />
              <FactorBar
                label="Logistics & Loophole Friction"
                valueText={`${entropyData.logisticsFrictionPct}%`}
                percent={entropyData.logisticsFrictionPct}
                barColorClass="bg-amber-400"
                caption={`Traffic flow ${entropyData.trafficFlow}% · ${entropyData.loopholeCount} stressed/loophole rules`}
              />
              <FactorBar
                label="Ocular & Weather Shear"
                valueText={`${entropyData.ocularWeatherPct}%`}
                percent={entropyData.ocularWeatherPct}
                barColorClass={entropyData.ocularWeatherPct > 65 ? 'bg-rose-400' : 'bg-cyan-400'}
                caption={entropyData.ocularWeatherCaption}
              />
            </div>

            {/* Active Directive & Heatmap Quick Toggle */}
            <div className="pt-2.5 border-t border-slate-800 space-y-2.5">
              <div className="space-y-0.5">
                <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono-tabular">
                  <span>Active Entropy Directive</span>
                  <span>
                    Collatz {entropyData.collatzValue} · {entropyData.timeArrow}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 leading-snug">
                  {entropyData.counterLaw}
                </p>
              </div>

              <button
                type="button"
                onClick={onToggleEntropyHeatmap}
                className={`w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                  showEntropyHeatmap
                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 text-rose-300 border border-rose-500/40'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                <span>
                  {showEntropyHeatmap ? 'Hide Entropy Heatmap [E]' : 'Show Entropy Heatmap [E]'}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
