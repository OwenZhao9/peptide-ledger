import React from 'react';
import { SyringeSpec } from '../types';

interface SyringeGaugeProps {
  spec: SyringeSpec;
  drawUnits: number;
  drawMl: number;
  compact?: boolean;
}

export const SyringeGauge: React.FC<SyringeGaugeProps> = ({
  spec,
  drawUnits,
  drawMl,
  compact = false,
}) => {
  const clampedRatio = Math.min(1, Math.max(0, drawUnits / spec.maxUnits));
  const exceeds = drawUnits > spec.maxUnits;

  // Barrel geometry inside SVG viewBox
  const width = compact ? 360 : 640;
  const height = compact ? 64 : 116;
  const barrelX = compact ? 42 : 66;
  const barrelW = compact ? 268 : 492;
  const barrelY = compact ? 18 : 34;
  const barrelH = compact ? 24 : 38;

  const fillW = clampedRatio * barrelW;

  // Generate ticks
  const ticks: { unit: number; isMajor: boolean; x: number }[] = [];
  for (let u = 0; u <= spec.maxUnits; u += spec.minorStep) {
    const isMajor = u % spec.majorStep === 0;
    const x = barrelX + (u / spec.maxUnits) * barrelW;
    ticks.push({ unit: u, isMajor, x });
  }

  const accentColor = exceeds ? '#DC2626' : '#0D9488';
  const fillGradId = compact ? 'liqGradCompact' : 'liqGradFull';

  return (
    <div className="w-full select-none">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label={`Syringe gauge showing ${drawUnits.toFixed(1)} units (${drawMl.toFixed(3)} mL) on a ${spec.label} syringe`}
      >
        <defs>
          <linearGradient id={fillGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={exceeds ? '#FCA5A5' : '#5EEAD4'} stopOpacity="0.85" />
            <stop offset="50%" stopColor={exceeds ? '#EF4444' : '#14B8A6'} stopOpacity="0.95" />
            <stop offset="100%" stopColor={exceeds ? '#B91C1C' : '#0F766E'} stopOpacity="0.95" />
          </linearGradient>
        </defs>

        {/* Needle & Hub (left) */}
        <line
          x1={compact ? 6 : 10}
          y1={barrelY + barrelH / 2}
          x2={compact ? 26 : 42}
          y2={barrelY + barrelH / 2}
          stroke="#94A3B8"
          strokeWidth={compact ? 1.5 : 2}
          strokeLinecap="round"
        />
        <rect
          x={compact ? 26 : 42}
          y={barrelY + barrelH * 0.25}
          width={barrelX - (compact ? 26 : 42)}
          height={barrelH * 0.5}
          rx={2}
          fill="#E2E8F0"
          stroke="#CBD5E1"
          strokeWidth={1}
        />

        {/* Glass Barrel Background */}
        <rect
          x={barrelX}
          y={barrelY}
          width={barrelW}
          height={barrelH}
          rx={4}
          fill="#FFFFFF"
          stroke={exceeds ? '#FCA5A5' : '#CBD5E1'}
          strokeWidth={1.5}
        />

        {/* Liquid Column */}
        {fillW > 0 && (
          <rect
            x={barrelX + 1}
            y={barrelY + 2}
            width={Math.max(2, fillW - 2)}
            height={barrelH - 4}
            rx={2.5}
            fill={`url(#${fillGradId})`}
            className="transition-all duration-200 ease-out"
          />
        )}

        {/* Rubber Plunger Stopper */}
        <rect
          x={barrelX + fillW - (compact ? 3 : 4)}
          y={barrelY + 1}
          width={compact ? 7 : 9}
          height={barrelH - 2}
          rx={2}
          fill="#1E293B"
          className="transition-all duration-200 ease-out"
        />

        {/* Plunger Rod (right) */}
        <rect
          x={barrelX + fillW + (compact ? 4 : 5)}
          y={barrelY + barrelH * 0.38}
          width={Math.max(12, barrelW - fillW + (compact ? 24 : 44))}
          height={barrelH * 0.24}
          rx={2}
          fill="#E2E8F0"
          className="transition-all duration-200 ease-out"
        />
        {/* Plunger Flange & Thumb Rest */}
        <rect
          x={barrelX + barrelW}
          y={barrelY - (compact ? 5 : 8)}
          width={compact ? 4 : 6}
          height={barrelH + (compact ? 10 : 16)}
          rx={2}
          fill="#CBD5E1"
        />
        <rect
          x={barrelX + barrelW + (compact ? 26 : 48)}
          y={barrelY + (compact ? 2 : 4)}
          width={compact ? 5 : 7}
          height={barrelH - (compact ? 4 : 8)}
          rx={2}
          fill="#94A3B8"
        />

        {/* Graduation Ticks */}
        {ticks.map((t) => {
          const tickH = t.isMajor ? (compact ? 7 : 12) : compact ? 3.5 : 6;
          return (
            <g key={t.unit}>
              <line
                x1={t.x}
                y1={barrelY}
                x2={t.x}
                y2={barrelY + tickH}
                stroke={t.isMajor ? '#334155' : '#94A3B8'}
                strokeWidth={t.isMajor ? 1.2 : 0.75}
              />
              {!compact && t.isMajor && (
                <text
                  x={t.x}
                  y={barrelY + barrelH + 16}
                  textAnchor="middle"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                  fill="#64748B"
                >
                  {t.unit}
                </text>
              )}
            </g>
          );
        })}

        {/* Active Target Callout Pin (Full Mode) */}
        {!compact && drawUnits > 0 && (
          <g
            transform={`translate(${barrelX + fillW}, ${barrelY - 8})`}
            className="transition-transform duration-200 ease-out"
          >
            <rect
              x={-34}
              y={-22}
              width={68}
              height={18}
              rx={5}
              fill={accentColor}
            />
            <text
              x={0}
              y={-10}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fontFamily="JetBrains Mono, monospace"
              fill="#FFFFFF"
            >
              {exceeds ? `>${spec.maxUnits}U` : `${drawUnits.toFixed(1)} U`}
            </text>
            <polygon points="-4,-4 4,-4 0,2" fill={accentColor} />
          </g>
        )}
      </svg>
    </div>
  );
};
