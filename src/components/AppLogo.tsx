import React from 'react';

interface AppLogoProps {
  size?: number;
  className?: string;
}

export const AppLogo: React.FC<AppLogoProps> = ({ size = 34, className = '' }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {/* Chilean Civic Navy rounded badge */}
      <rect width="64" height="64" rx="16" fill="#0A2E5C" />
      {/* White document card */}
      <rect x="11" y="13" width="42" height="38" rx="6.5" fill="#FFFFFF" />
      {/* Chilean crimson top band */}
      <path
        d="M17.5 13H46.5C50.09 13 53 15.91 53 19.5V23H11V19.5C11 15.91 13.91 13 17.5 13Z"
        fill="#C8102E"
      />
      {/* Subtle Chilean 5-point star inside crimson band */}
      <path
        d="M18.2 15.1L18.95 17.1H21.05L19.35 18.35L20 20.35L18.2 19.15L16.4 20.35L17.05 18.35L15.35 17.1H17.45L18.2 15.1Z"
        fill="#FFFFFF"
      />
      {/* Stylized plate bars inside red band */}
      <rect x="25" y="16.8" width="12" height="2.4" rx="1.2" fill="#FFFFFF" opacity="0.9" />
      <rect x="40" y="16.8" width="7" height="2.4" rx="1.2" fill="#FFFFFF" opacity="0.65" />
      {/* Bold emerald check mark ("al día") */}
      <path
        d="M21 37.2L28.6 44.5L43.5 29.2"
        fill="none"
        stroke="#059669"
        strokeWidth="5.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
