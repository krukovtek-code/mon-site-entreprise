import React from 'react';

interface LogoProps {
  className?: string;
}

export default function Logo({ className = "w-16 h-16" }: LogoProps) {
  return (
    <svg 
      viewBox="0 0 100 100" 
      className={className} 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
      id="krukov-logo-svg"
    >
      {/* Left rounded vertical bar */}
      <rect 
        x="28" 
        y="14" 
        width="10" 
        height="50" 
        rx="5" 
        fill="#000000" 
      />
      {/* Bottom dot */}
      <circle 
        cx="33" 
        cy="79" 
        r="5" 
        fill="#000000" 
      />
      {/* Right chevron (Burgundy/Brown) */}
      <path 
        d="M73 18L40 48L73 78" 
        stroke="#541515" 
        strokeWidth="10" 
        strokeLinecap="round" 
        strokeLinejoin="round" 
      />
    </svg>
  );
}
