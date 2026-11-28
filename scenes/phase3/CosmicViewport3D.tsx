import React, { useEffect, useRef, useState } from 'react';
import { CelestialWorldType, CosmosGameState } from '@resources/types/cosmos';
import {
  BabylonColonyEngine,
  BabylonInspectedEntity,
} from '@scripts/babylon/BabylonColonyEngine';

interface CosmicViewport3DProps {
  gameState: CosmosGameState;
  onSelectWorld?: (worldId: CelestialWorldType) => void;
  onInspectEntity: (info: BabylonInspectedEntity | null) => void;
}

export const CosmicViewport3D: React.FC<CosmicViewport3DProps> = ({
  gameState,
  onInspectEntity,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<CosmosGameState>(gameState);
  const inspectRef = useRef(onInspectEntity);

  const [dragBox, setDragBox] = useState<{
    startX: number;
    startY: number;
    endX: number;
    endY: number;
  } | null>(null);

  useEffect(() => {
    stateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    inspectRef.current = onInspectEntity;
  }, [onInspectEntity]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const babylonEngine = new BabylonColonyEngine({
      canvas,
      getState: () => stateRef.current,
      onInspectEntity: (info) => inspectRef.current(info),
    });

    const handleResize = () => babylonEngine.resize();
    window.addEventListener('resize', handleResize);
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    let pointerDownPos: { x: number; y: number } | null = null;
    const handlePointerDown = (e: MouseEvent) => {
      if (e.button === 0 && e.shiftKey) {
        pointerDownPos = { x: e.clientX, y: e.clientY };
        setDragBox({
          startX: e.clientX,
          startY: e.clientY,
          endX: e.clientX,
          endY: e.clientY,
        });
      }
    };
    const handlePointerMove = (e: MouseEvent) => {
      if (!pointerDownPos) return;
      setDragBox({
        startX: pointerDownPos.x,
        startY: pointerDownPos.y,
        endX: e.clientX,
        endY: e.clientY,
      });
    };
    const handlePointerUp = () => {
      if (pointerDownPos) {
        pointerDownPos = null;
        setDragBox(null);
      }
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      babylonEngine.dispose();
    };
  }, []);

  const ocular = gameState.phase2.ocular;
  const visionFilterClass = ocular.simulateAlienVisionFilter
    ? ocular.kokosjaSlepotaActive
      ? 'brightness-75 contrast-125 saturate-75'
      : ocular.colorBlindnessMode === 'protanopia_no_red'
        ? 'hue-rotate-60 saturate-75'
        : 'contrast-110 saturate-110'
    : '';

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden bg-[#040608]"
    >
      <canvas
        ref={canvasRef}
        data-testid="babylon-colony-canvas"
        aria-label="Babylon.js 3D Voxel Colony Viewport"
        className={`block w-full h-full outline-none transition-all duration-300 ${visionFilterClass}`}
        style={{ imageRendering: 'pixelated' }}
      />

      {/* Subtle CRT Scanline Overlay scoped strictly to the 3D stage */}
      <div
        className="absolute inset-0 z-[5] pointer-events-none opacity-20"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(0,0,0,0.45) 0px, rgba(0,0,0,0.45) 1px, transparent 1px, transparent 3px)',
        }}
      />

      {/* Rubber-Band Selection Box (Shift + Drag) */}
      {dragBox && (
        <div
          className="fixed z-30 pointer-events-none border-2 border-[#00FF00] bg-[#00FF00]/10"
          style={{
            left: Math.min(dragBox.startX, dragBox.endX),
            top: Math.min(dragBox.startY, dragBox.endY),
            width: Math.abs(dragBox.endX - dragBox.startX),
            height: Math.abs(dragBox.endY - dragBox.startY),
          }}
        />
      )}
    </div>
  );
};
