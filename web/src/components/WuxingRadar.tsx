import React from 'react';
import type { WuxingScores } from '../types/domain';

interface WuxingRadarProps {
  scores: WuxingScores;
}

const AXES: Array<{ key: keyof WuxingScores; label: string; colorVar: string }> = [
  { key: 'wood', label: '木', colorVar: 'var(--el-wood)' },
  { key: 'fire', label: '火', colorVar: 'var(--el-fire)' },
  { key: 'earth', label: '土', colorVar: 'var(--el-earth)' },
  { key: 'metal', label: '金', colorVar: 'var(--el-metal)' },
  { key: 'water', label: '水', colorVar: 'var(--el-water)' },
];

/** 纯 SVG 五行五维能量雷达图（零重型图表依赖，自动适配暗夜/宣纸双主题）。 */
export const WuxingRadar: React.FC<WuxingRadarProps> = ({ scores }) => {
  const cx = 120;
  const cy = 114;
  const maxR = 78;
  const maxScore = Math.max(45, ...Object.values(scores));

  const pointAt = (index: number, ratio: number) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / 5;
    return {
      x: cx + maxR * ratio * Math.cos(angle),
      y: cy + maxR * ratio * Math.sin(angle),
    };
  };

  const rings = [0.25, 0.5, 0.75, 1.0];
  const dataPoints = AXES.map((axis, idx) => {
    const val = Math.max(0, scores[axis.key] || 0);
    const ratio = Math.min(1, Math.max(0.12, val / maxScore));
    return pointAt(idx, ratio);
  });
  const polygonStr = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <svg
      viewBox="0 0 240 228"
      width="100%"
      style={{ maxWidth: 250, display: 'block', margin: '0 auto' }}
      role="img"
      aria-label="五行能量雷达图"
    >
      {/* 同心五边形网格 */}
      {rings.map((r) => {
        const pts = AXES.map((_, i) => pointAt(i, r))
          .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
          .join(' ');
        return (
          <polygon
            key={r}
            points={pts}
            fill="none"
            stroke="var(--outline)"
            strokeWidth={1}
          />
        );
      })}

      {/* 放射轴线 */}
      {AXES.map((axis, i) => {
        const end = pointAt(i, 1);
        return (
          <line
            key={axis.key}
            x1={cx}
            y1={cy}
            x2={end.x}
            y2={end.y}
            stroke="var(--outline)"
            strokeWidth={1}
          />
        );
      })}

      {/* 能量多边形 */}
      <polygon
        points={polygonStr}
        fill="var(--accent-gold-bg)"
        stroke="var(--accent-gold)"
        strokeWidth={2.2}
        strokeLinejoin="round"
      />

      {/* 顶点圆点与五行标签 */}
      {AXES.map((axis, i) => {
        const pt = dataPoints[i];
        const labelPt = pointAt(i, 1.24);
        const val = (scores[axis.key] || 0).toFixed(1);
        return (
          <g key={axis.key}>
            <circle cx={pt.x} cy={pt.y} r={4.2} fill={axis.colorVar} stroke="var(--surface)" strokeWidth={1.5} />
            <text
              x={labelPt.x}
              y={labelPt.y - 3}
              textAnchor="middle"
              fill={axis.colorVar}
              fontSize={13}
              fontWeight={800}
            >
              {axis.label}
            </text>
            <text
              x={labelPt.x}
              y={labelPt.y + 11}
              textAnchor="middle"
              fill="var(--text-secondary)"
              fontSize={10}
              fontWeight={600}
            >
              {val}
            </text>
          </g>
        );
      })}
    </svg>
  );
};
