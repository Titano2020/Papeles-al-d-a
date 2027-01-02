import React, { useState } from 'react';

interface AppLogoProps {
  size?: number;
  className?: string;
}

export const AppLogo: React.FC<AppLogoProps> = ({ size = 34, className = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        width={size}
        height={size}
        className={`shrink-0 rounded-[22%] ${className}`}
        aria-hidden="true"
      >
        <rect width="64" height="64" fill="#052D5E" />
        <path
          d="M32 11L50 17.5V32C50 43.2 42.1 50.6 32 54.5C21.9 50.6 14 43.2 14 32V17.5L32 11Z"
          fill="#FFFFFF"
        />
        <path d="M18 19.6L32 14.5L46 19.6V22.2L32 17.2L18 22.2V19.6Z" fill="#C8102E" />
        <path
          d="M23 34L29.2 40.2L41.5 27"
          fill="none"
          stroke="#059669"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <img
      src={`${import.meta.env.BASE_URL}pwa-192x192.png`}
      alt=""
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`shrink-0 rounded-[22%] object-cover ${className}`}
      aria-hidden="true"
    />
  );
};
