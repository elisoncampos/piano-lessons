// The keys follow the opening of the selected exercise.
export function PianoArt({ pitches }: { pitches: number[] }) {
  const keys = [0, 2, 4, 5, 7, 9, 11]
  const selected = new Set(pitches.map((m) => m % 12))
  return (
    <svg
      viewBox="0 0 570 252"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
      className="pointer-events-none absolute inset-y-0 right-0 h-full w-[58%] [mask-image:linear-gradient(to_right,transparent,black_32%)] max-md:opacity-45 max-sm:hidden"
    >
      <defs>
        <linearGradient id="ivory" x2="0.3" y2="1">
          <stop stopColor="#596583" />
          <stop offset=".55" stopColor="#abb6d1" />
          <stop offset="1" stopColor="#edf1ff" />
        </linearGradient>
        <linearGradient id="lit" x2="0" y2="1">
          <stop stopColor="#985328" />
          <stop offset=".65" stopColor="#ffab39" />
          <stop offset="1" stopColor="#ffe3a2" />
        </linearGradient>
        <linearGradient id="ebony" x2="0.13" y2="1">
          <stop stopColor="#101324" />
          <stop offset="1" stopColor="#383e5c" />
        </linearGradient>
      </defs>
      <g transform="translate(40 144) rotate(-17) skewX(20)">
        {Array.from({ length: 17 }, (_, i) => {
          const lit = i >= 5 && i < 12 && selected.has(keys[i % 7])
          return (
            <g key={i} transform={"translate(" + i * 37 + " 0)"}>
              <rect width="36" height="163" rx="4" fill={lit ? "#bf702b" : "#636d89"} />
              <rect width="36" height="150" rx="4" fill={lit ? "url(#lit)" : "url(#ivory)"} />
              <path d="M3 147h30" stroke="#fff" strokeOpacity=".52" />
            </g>
          )
        })}
        {Array.from({ length: 17 }, (_, i) => {
          const pc = keys[i % 7]
          if (pc === 4 || pc === 11) return null
          const lit = i >= 5 && i < 12 && selected.has(pc + 1)
          return (
            <g key={i} transform={"translate(" + (i * 37 + 25) + " -3)"}>
              <rect width="26" height="109" x="5" rx="4" fill="#101323" opacity=".32" />
              <rect width="23" height="106" rx="4" fill={lit ? "#8c5021" : "#080b14"} />
              <rect width="22" height="94" rx="3" fill={lit ? "url(#lit)" : "url(#ebony)"} stroke="#555b74" />
              <path d="M3 91h16" stroke="#fff" strokeOpacity=".22" />
            </g>
          )
        })}
      </g>
      {Array.from({ length: 5 }, (_, i) => (
        <path
          key={i}
          d={"M-10 " + (60 + i * 12) + " Q180 " + (165 + i * 9) + " 330 " + (48 + i * 10) + " T610 " + i * 11}
          stroke="#f7ca88"
          strokeWidth=".9"
          strokeOpacity=".44"
          fill="none"
        />
      ))}
      {[
        [198, 110],
        [245, 71],
        [315, 87],
        [352, 44],
        [436, 38],
      ].map(([x, y], i) => (
        <g key={i} transform={"translate(" + x + " " + y + ") rotate(-10)"} fill="#ffcf7b">
          <ellipse rx="8" ry="5" transform="rotate(-22)" />
          <rect x="6" y="-33" width="2" height="33" />
        </g>
      ))}
    </svg>
  )
}
