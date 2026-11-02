import React from 'react';

export interface AnimatedCheckmarkProps {
  size?: number;
  className?: string;
  showRipple?: boolean;
}

/**
 * Animated SVG Checkmark with Spring/Bounce Keyframes.
 * Features:
 * - Geometric SVG circular badge with pop scale spring
 * - Precise SVG stroke-dashoffset drawing animation
 * - Outward expanding shockwave / ping ripple
 * - Emerald/Lime high-luminous shadow glow
 */
export const AnimatedCheckmark: React.FC<AnimatedCheckmarkProps> = ({
  size = 20,
  className = '',
  showRipple = true,
}) => {
  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
    >
      {/* Expanding shockwave ripple */}
      {showRipple && (
        <span
          className="absolute inset-0 rounded-full bg-emerald-400/40 anim-checkmark-ripple pointer-events-none"
          style={{ width: size, height: size }}
        />
      )}

      {/* Main Crisp Animated SVG Checkmark */}
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="w-full h-full anim-checkmark-badge"
        style={{ overflow: 'visible' }}
      >
        {/* Outer Circular Badge */}
        <circle
          cx="12"
          cy="12"
          r="10"
          className="fill-emerald-950/80 stroke-emerald-500"
          strokeWidth="1.8"
        />

        {/* Checkmark Polyline Path */}
        <path
          d="M 7 12.5 L 10.5 16 L 17 8.5"
          fill="none"
          stroke="#34D399"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="anim-checkmark-check"
        />
      </svg>
    </div>
  );
};
