import React from 'react';

interface LotteryBallProps {
  value: string | number;
  variant: 'red' | 'blue' | 'gold';
  size?: 'md' | 'sm' | 'xs';
  highlighted?: boolean;
  dimmed?: boolean;
}

/** 3D 立体光泽彩球组件（精确对齐 Android LotteryBall.kt 色板与高光层次）。 */
export const LotteryBall: React.FC<LotteryBallProps> = ({
  value,
  variant,
  size = 'md',
  highlighted = false,
  dimmed = false,
}) => {
  const sizeClass = size === 'sm' ? 'ball-sm' : size === 'xs' ? 'ball-xs' : '';
  const stateClass = `${highlighted ? 'ball-hit' : ''} ${dimmed ? 'ball-dim' : ''}`;
  return (
    <span
      className={`ball ball-${variant} ${sizeClass} ${stateClass}`.trim()}
      aria-label={`${variant === 'blue' ? '蓝球' : variant === 'gold' ? '金球' : '红球'} ${value}`}
    >
      {value}
    </span>
  );
};
