import React from 'react';

interface AnimatedNumberProps {
  value: string | number;
  className?: string;
  title?: string;
}

/**
 * Numeric readout that replays a short CSS enter animation whenever its value
 * changes. Swapping the React key restarts the CSS animation; no JS timers are
 * involved, and prefers-reduced-motion disables the motion in CSS.
 */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  className = '',
  title,
}) => (
  <span key={String(value)} title={title} className={`num-pop ${className}`}>
    {value}
  </span>
);
