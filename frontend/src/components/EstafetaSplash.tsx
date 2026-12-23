import React, { useEffect, useState } from 'react';

interface EstafetaSplashProps {
  onFinish: () => void;
}

export default function EstafetaSplash({ onFinish }: EstafetaSplashProps) {
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFadingOut(true), 2600);
    const doneTimer = setTimeout(onFinish, 3050);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [onFinish]);

  return (
    <div
      className={`fixed inset-0 z-50 bg-[#081C15] flex justify-center transition-opacity duration-500 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="w-full max-w-md min-h-screen bg-[#113224] flex flex-col items-center justify-center px-6 select-none">
        {/* Coração verde + cruz branca animada */}
        <div className="animate-cuida-heart mb-7">
          <svg
            width="116"
            height="108"
            viewBox="0 0 116 108"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path
              d="M58 103.5C58 103.5 9 72.4 9 36.2C9 19.1 22.3 6 38.8 6C48.2 6 54.6 10.6 58 15.8C61.4 10.6 67.8 6 77.2 6C93.7 6 107 19.1 107 36.2C107 72.4 58 103.5 58 103.5Z"
              fill="#13A44B"
            />
            <g className="animate-cuida-cross">
              <rect x="49" y="29" width="18" height="44" rx="9" fill="#FFFFFF" />
              <rect x="36" y="42" width="44" height="18" rx="9" fill="#FFFFFF" />
            </g>
          </svg>
        </div>

        {/* Marca Cuida+ e subtítulo */}
        <div className="animate-cuida-text text-center">
          <div className="text-4xl font-extrabold tracking-tight leading-none">
            <span className="text-white">Cuida</span>
            <span className="text-[#22C55E]">+</span>
          </div>
          <p className="text-sm text-[#7EA195] mt-2.5 font-medium">
            App do parceiro de entregas
          </p>
        </div>

        {/* Pulsos de batimento cardíaco (ECG) */}
        <div className="mt-6 w-52">
          <svg
            viewBox="0 0 220 44"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-11 overflow-visible"
            aria-hidden="true"
          >
            <path
              d="M4 24 H46 L54 17 L61 24 H76 L83 31 L93 5 L103 39 L111 24 H130 L138 18 L145 24 H216"
              stroke="#22C55E"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="animate-cuida-ecg drop-shadow-[0_0_6px_rgba(34,197,94,0.65)]"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
