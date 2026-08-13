export function RiskTrajectory() {
  return (
    <div className="card-surface px-6 py-8 md:px-12 md:py-10">
      <svg viewBox="0 0 900 200" className="w-full" role="img" aria-label="Risk trajectory: healthy to warning to rescue, intercepted before liquidation">
        <defs>
          <linearGradient id="pathGradient" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#10b981" />
            <stop offset="45%" stopColor="#ffb000" />
            <stop offset="75%" stopColor="#ff6a00" />
            <stop offset="100%" stopColor="#ff176b" />
          </linearGradient>
          <filter id="glow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* liquidation floor (avoided) */}
        <line x1="0" y1="178" x2="900" y2="178" stroke="#ff2f5f" strokeOpacity="0.35" strokeDasharray="4 6" strokeWidth="1.5" />
        <text x="900" y="172" textAnchor="end" fontSize="12" letterSpacing="1.5" fill="#ff2f5f" opacity="0.6">
          LIQUIDATION
        </text>

        {/* ghost continuation without rescue */}
        <path d="M 560 108 C 660 130, 760 155, 860 176" fill="none" stroke="#ff2f5f" strokeOpacity="0.3" strokeWidth="2" strokeDasharray="3 6" />

        {/* main trajectory: healthy -> warning -> rescue intercept */}
        <path
          d="M 40 50 C 180 60, 280 78, 400 96 S 520 112, 560 108"
          fill="none"
          stroke="url(#pathGradient)"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* rescue recovery arc, back to safety */}
        <path d="M 560 108 C 640 96, 720 60, 840 42" fill="none" stroke="#10b981" strokeWidth="3" strokeLinecap="round" strokeOpacity="0.9" />

        {/* nodes */}
        <g>
          <circle cx="40" cy="50" r="5" fill="#10b981" />
          <text x="40" y="30" textAnchor="middle" fontSize="13" fontWeight="600" letterSpacing="1" fill="#f5f5f5">
            HEALTHY
          </text>
        </g>

        <g>
          <circle cx="400" cy="96" r="5" fill="#ffb000" />
          <text x="400" y="76" textAnchor="middle" fontSize="13" fontWeight="600" letterSpacing="1" fill="#f5f5f5">
            WARNING
          </text>
        </g>

        <g filter="url(#glow)">
          <circle cx="560" cy="108" r="8" fill="#ff6a00" />
        </g>
        <text x="560" y="140" textAnchor="middle" fontSize="13" fontWeight="700" letterSpacing="1" fill="#ff6a00">
          RESCUE
        </text>

        <g>
          <circle cx="840" cy="42" r="5" fill="#10b981" />
          <text x="840" y="24" textAnchor="middle" fontSize="12" fontWeight="600" letterSpacing="1" fill="#a1a1aa">
            STABILIZED
          </text>
        </g>
      </svg>
    </div>
  );
}
