'use client';

import React, { useMemo, useState } from 'react';

interface TrendChartProps {
  data: Record<string, number>;
  color?: string;
}

export default function TrendChart({ data, color = '#059669' }: TrendChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const points = useMemo(() => {
    const keys = Object.keys(data || {}).sort().slice(-10);
    return keys.map((k) => ({
      key: k,
      label: k.length > 7 ? `${k.slice(0, 6)}..` : k,
      value: Number(data[k] || 0),
    }));
  }, [data]);

  if (!points.length) {
    return (
      <div className="flex h-[220px] items-center justify-center text-[13px] text-slate-500">
        Belum ada data grafik
      </div>
    );
  }

  const width = 640;
  const height = 220;
  const padL = 36;
  const padR = 24;
  const padT = 24;
  const padB = 30;
  const dw = width - padL - padR;
  const dh = height - padT - padB;
  const maxVal = Math.max(...points.map((p) => p.value), 1);

  const coords = points.map((p, i) => {
    const x =
      points.length === 1
        ? padL + dw / 2
        : padL + i * (dw / (points.length - 1));
    const y = padT + dh - (p.value / maxVal) * dh;
    return { ...p, x, y };
  });

  // Smooth quadratic curve matching the original Canvas chart
  let linePath = `M ${coords[0].x} ${coords[0].y}`;
  for (let i = 1; i < coords.length; i++) {
    const prev = coords[i - 1];
    const curr = coords[i];
    const xc = (prev.x + curr.x) / 2;
    const yc = (prev.y + curr.y) / 2;
    linePath += ` Q ${prev.x} ${prev.y}, ${xc} ${yc}`;
  }
  if (coords.length > 1) {
    const last = coords[coords.length - 1];
    linePath += ` L ${last.x} ${last.y}`;
  }

  const baselineY = padT + dh;
  const areaPath =
    coords.length === 1
      ? ''
      : `${linePath} L ${coords[coords.length - 1].x} ${baselineY} L ${coords[0].x} ${baselineY} Z`;

  return (
    <div className="w-full overflow-hidden">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-[220px] w-full select-none"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Grafik Tren Implementasi Kegiatan per Bulan"
      >
        <defs>
          <linearGradient id="monevTrendGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Subtle horizontal guide lines */}
        {[0.25, 0.5, 0.75].map((ratio) => {
          const gy = padT + dh * ratio;
          return (
            <line
              key={ratio}
              x1={padL}
              y1={gy}
              x2={width - padR}
              y2={gy}
              stroke="#f1f5f9"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
          );
        })}

        {/* Baseline */}
        <line
          x1={padL}
          y1={baselineY}
          x2={width - padR}
          y2={baselineY}
          stroke="#e2e8f0"
          strokeWidth="1"
        />

        {/* Gradient Area */}
        {areaPath && <path d={areaPath} fill="url(#monevTrendGrad)" />}

        {/* Curve Line */}
        {coords.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke={color}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Data Points & Labels */}
        {coords.map((pt, idx) => {
          const isHovered = hoveredIdx === idx;
          return (
            <g
              key={pt.key}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              {isHovered && (
                <line
                  x1={pt.x}
                  y1={padT}
                  x2={pt.x}
                  y2={baselineY}
                  stroke={color}
                  strokeOpacity="0.25"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHovered ? 5.5 : 4}
                fill="#ffffff"
                stroke={color}
                strokeWidth="2.25"
                className="transition-all duration-150"
              />
              <text
                x={pt.x}
                y={pt.y - 10}
                textAnchor="middle"
                fill="#0f172a"
                fontSize="11"
                fontWeight="700"
              >
                {pt.value}
              </text>
              <text
                x={pt.x}
                y={baselineY + 18}
                textAnchor="middle"
                fill={isHovered ? '#0f172a' : '#64748b'}
                fontSize="10.5"
                fontWeight={isHovered ? '600' : '500'}
              >
                {pt.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
