// SVG art for Sagolunden: crystals with faces, special tiles, garden scene.
// Every colour has a unique shape so the game works for colour-blind players.

import { COLORS } from "./data";
import type { Special } from "./engine";

const SHAPE_PATHS: Record<string, string> = {
  drop: "M50 5 C50 5 84 45 84 65 A34 34 0 1 1 16 65 C16 45 50 5 50 5 Z",
  heart:
    "M50 90 C18 66 9 47 9 33 A20.5 20.5 0 0 1 50 25 A20.5 20.5 0 0 1 91 33 C91 47 82 66 50 90 Z",
  leaf: "M50 4 C80 22 90 54 50 96 C10 54 20 22 50 4 Z",
  star: "M50 4 L61.8 36.5 L96 37.6 L68.6 58.4 L78.2 91.4 L50 72.6 L21.8 91.4 L31.4 58.4 L4 37.6 L38.2 36.5 Z",
  gem: "M50 4 L88 32 L50 96 L12 32 Z",
  moon: "M68 6 A44 44 0 1 0 68 94 A35 35 0 1 1 68 6 Z",
};

function Face({ cx = 50, cy = 56, dark = "#2b1a33" }: { cx?: number; cy?: number; dark?: string }) {
  return (
    <g>
      <ellipse cx={cx - 17} cy={cy + 7} rx={7.5} ry={5} fill="#ff8fb3" opacity={0.55} />
      <ellipse cx={cx + 17} cy={cy + 7} rx={7.5} ry={5} fill="#ff8fb3" opacity={0.55} />
      <circle cx={cx - 11} cy={cy - 3} r={5.2} fill={dark} />
      <circle cx={cx + 11} cy={cy - 3} r={5.2} fill={dark} />
      <circle cx={cx - 9.4} cy={cy - 4.8} r={1.9} fill="#fff" />
      <circle cx={cx + 12.6} cy={cy - 4.8} r={1.9} fill="#fff" />
      <path
        d={`M ${cx - 7} ${cy + 6} Q ${cx} ${cy + 13} ${cx + 7} ${cy + 6}`}
        fill="none"
        stroke={dark}
        strokeWidth={3.4}
        strokeLinecap="round"
      />
    </g>
  );
}

export function CrystalArt({ color, special }: { color: number; special: Special }) {
  if (special === "key") return <KeyArt />;
  if (special === "rainbow") return <RainbowFairyArt />;
  const def = COLORS[color] ?? COLORS[0];
  if (!def) return null;
  const gid = `cg-${color}`;
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0%" stopColor={def.light} />
          <stop offset="55%" stopColor={def.main} />
          <stop offset="100%" stopColor={def.dark} />
        </linearGradient>
      </defs>
      {special === "bomb" && <PetalRing />}
      {(special === "lineH" || special === "lineV") && <FireflyWings vertical={special === "lineV"} />}
      <path d={SHAPE_PATHS[def.shape]} fill={`url(#${gid})`} stroke={def.dark} strokeWidth={2.5} />
      {def.shape === "leaf" && (
        <path d="M50 14 L50 86" stroke={def.dark} strokeWidth={2.5} opacity={0.45} strokeLinecap="round" />
      )}
      {def.shape === "gem" && (
        <path d="M12 32 L88 32 M50 4 L34 32 L50 96 M50 4 L66 32 L50 96" fill="none" stroke="#fff" strokeWidth={2} opacity={0.35} />
      )}
      <ellipse cx={36} cy={30} rx={11} ry={7} fill="#fff" opacity={0.5} transform="rotate(-24 36 30)" />
      <Face cy={def.shape === "star" ? 54 : 57} />
      {(special === "lineH" || special === "lineV") && (
        <g>
          <circle cx={50} cy={50} r={13} fill="#fff7cc" opacity={0.85} />
          <path
            d={special === "lineH" ? "M30 50 L70 50 M38 41 L30 50 L38 59 M62 41 L70 50 L62 59" : "M50 30 L50 70 M41 38 L50 30 L59 38 M41 62 L50 70 L59 62"}
            fill="none"
            stroke="#b97a08"
            strokeWidth={4.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
      {special === "bomb" && (
        <g>
          <circle cx={50} cy={50} r={12} fill="#fff0f6" opacity={0.9} />
          <path d="M50 40 L53 47 L60 47 L54.5 51.5 L56.5 59 L50 54.5 L43.5 59 L45.5 51.5 L40 47 L47 47 Z" fill="#f04d8d" />
        </g>
      )}
    </svg>
  );
}

function FireflyWings({ vertical }: { vertical: boolean }) {
  const wing = (transform: string, delay: string) => (
    <ellipse
      cx={50}
      cy={50}
      rx={vertical ? 15 : 34}
      ry={vertical ? 34 : 15}
      fill="#fef9c3"
      opacity={0.75}
      transform={transform}
      style={{ transformOrigin: "50px 50px", animation: `sg-wing-flap 0.55s ease-in-out ${delay} infinite` }}
    />
  );
  return (
    <g>
      {wing(vertical ? "translate(-17 0)" : "translate(0 -17)", "0s")}
      {wing(vertical ? "translate(17 0)" : "translate(0 17)", "0.14s")}
    </g>
  );
}

function PetalRing() {
  const petals = Array.from({ length: 8 }, (_, i) => (i * 360) / 8);
  return (
    <g>
      {petals.map((deg) => (
        <ellipse
          key={deg}
          cx={50}
          cy={9}
          rx={10}
          ry={15}
          fill={deg % 90 === 0 ? "#ff9ec4" : "#f04d8d"}
          opacity={0.95}
          transform={`rotate(${deg} 50 50)`}
        />
      ))}
    </g>
  );
}

function RainbowFairyArt() {
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="rainbow-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ff5d5d" />
          <stop offset="22%" stopColor="#ffb84d" />
          <stop offset="42%" stopColor="#ffe74d" />
          <stop offset="62%" stopColor="#5dd95d" />
          <stop offset="82%" stopColor="#4da6ff" />
          <stop offset="100%" stopColor="#b44dff" />
        </linearGradient>
      </defs>
      <ellipse cx={18} cy={38} rx={17} ry={9} fill="#e0f2fe" opacity={0.85} transform="rotate(-32 18 38)" style={{ transformOrigin: "34px 48px", animation: "sg-wing-flap 0.5s ease-in-out infinite" }} />
      <ellipse cx={82} cy={38} rx={17} ry={9} fill="#e0f2fe" opacity={0.85} transform="rotate(32 82 38)" style={{ transformOrigin: "66px 48px", animation: "sg-wing-flap 0.5s ease-in-out 0.12s infinite" }} />
      <circle cx={50} cy={52} r={37} fill="url(#rainbow-grad)" stroke="#fff" strokeWidth={3} />
      <ellipse cx={37} cy={34} rx={12} ry={7} fill="#fff" opacity={0.65} transform="rotate(-24 37 34)" />
      <path d="M50 2 L54 12 L65 12 L56.5 19 L59.5 30 L50 23.5 L40.5 30 L43.5 19 L35 12 L46 12 Z" fill="#fbbf24" stroke="#b97a08" strokeWidth={1.6} />
      <Face cy={56} />
    </svg>
  );
}

function KeyArt() {
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="gold-grad" x1="0" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor="#ffe9a8" />
          <stop offset="55%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
      </defs>
      <g style={{ animation: "sg-glow-pulse 1.6s ease-in-out infinite" }}>
        <circle cx={38} cy={34} r={21} fill="none" stroke="url(#gold-grad)" strokeWidth={11} />
        <path d="M52 48 L84 80" stroke="url(#gold-grad)" strokeWidth={11} strokeLinecap="round" />
        <path d="M72 68 L84 62 M80 76 L92 70" stroke="url(#gold-grad)" strokeWidth={9} strokeLinecap="round" />
        <path d="M38 16 L41 25 L50 25 L43 30.5 L45.5 39 L38 34 L30.5 39 L33 30.5 L26 25 L35 25 Z" fill="#fff7cc" />
      </g>
    </svg>
  );
}

export function ThornArt() {
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
      <path d="M14 84 C10 52 26 30 50 26 C74 30 90 52 86 84 C70 92 30 92 14 84 Z" fill="#1e3a2a" />
      <path d="M20 78 C30 50 44 38 62 36 M80 78 C72 54 58 42 42 40 M50 86 C50 62 50 46 50 30" fill="none" stroke="#2f5c40" strokeWidth={5} strokeLinecap="round" />
      {[
        [30, 52, -30],
        [50, 38, 0],
        [70, 52, 30],
        [38, 68, -18],
        [62, 68, 18],
      ].map(([x, y, rot]) => (
        <path
          key={`${x}-${y}`}
          d={`M ${x} ${y} l 3 -16 l 4 15 Z`}
          fill="#cbd5e1"
          transform={`rotate(${rot} ${x} ${y})`}
        />
      ))}
      <circle cx={38} cy={58} r={4} fill="#7f1d3a" />
      <circle cx={64} cy={60} r={4} fill="#7f1d3a" />
      <circle cx={51} cy={72} r={4} fill="#7f1d3a" />
    </svg>
  );
}

export function FrostArt({ cracked }: { cracked: boolean }) {
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
      <path
        d="M12 22 L34 10 L62 12 L88 24 L90 56 L78 86 L46 92 L18 82 L8 50 Z"
        fill="#bae6fd"
        opacity={cracked ? 0.45 : 0.62}
        stroke="#e0f2fe"
        strokeWidth={2.5}
      />
      <path d="M22 30 L44 44 M70 24 L56 46 M30 74 L48 58" stroke="#fff" strokeWidth={2.4} opacity={0.75} strokeLinecap="round" />
      {cracked && (
        <path
          d="M50 12 L44 34 L58 48 L46 66 L54 90 M44 34 L26 42 M58 48 L78 54"
          fill="none"
          stroke="#f0f9ff"
          strokeWidth={2.6}
          strokeLinecap="round"
        />
      )}
      <path d="M76 66 l0 14 M69 73 l14 0 M71 68 l10 10 M81 68 l-10 10" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" opacity={0.9} />
    </svg>
  );
}

export function FlowerBedArt({ bloomed }: { bloomed: boolean }) {
  if (!bloomed) {
    return (
      <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
        <ellipse cx={50} cy={52} rx={42} ry={38} fill="#14352b" opacity={0.85} />
        <ellipse cx={50} cy={52} rx={42} ry={38} fill="none" stroke="#2f5c40" strokeWidth={2.5} strokeDasharray="5 6" />
        <path d="M50 66 C50 56 46 50 40 46 M50 66 C50 54 56 48 62 45" fill="none" stroke="#3d7a52" strokeWidth={3.5} strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true" style={{ animation: "sg-bloom 420ms ease-out" }}>
      <ellipse cx={50} cy={54} rx={44} ry={40} fill="#1d5c3a" opacity={0.9} />
      {[
        [32, 42, "#f04d8d"],
        [56, 34, "#f5a623"],
        [70, 54, "#ff9ec4"],
        [42, 64, "#c99aff"],
        [62, 72, "#f04d8d"],
        [26, 62, "#ffd166"],
      ].map(([x, y, fill]) => (
        <g key={`${x}-${y}`}>
          {[0, 72, 144, 216, 288].map((deg) => (
            <circle
              key={deg}
              cx={Number(x) + 7 * Math.cos((deg * Math.PI) / 180)}
              cy={Number(y) + 7 * Math.sin((deg * Math.PI) / 180)}
              r={6}
              fill={String(fill)}
            />
          ))}
          <circle cx={Number(x)} cy={Number(y)} r={4.4} fill="#fff7cc" />
        </g>
      ))}
    </svg>
  );
}

export function PetalIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M12 2 C17 7 19 12 12 22 C5 12 7 7 12 2 Z" fill="#f472b6" stroke="#be185d" strokeWidth={1.4} />
      <path d="M12 6 L12 18" stroke="#be185d" strokeWidth={1.2} opacity={0.6} />
    </svg>
  );
}

export function StarIcon({ filled, className = "h-6 w-6" }: { filled: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 1.8 L15 8.6 L22.2 9.3 L16.8 14.1 L18.4 21.2 L12 17.4 L5.6 21.2 L7.2 14.1 L1.8 9.3 L9 8.6 Z"
        fill={filled ? "#fbbf24" : "rgba(255,255,255,0.16)"}
        stroke={filled ? "#b97a08" : "rgba(255,255,255,0.35)"}
        strokeWidth={1.2}
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The fairy garden scene; owned items appear in it. */
export function GardenScene({ owned }: { owned: string[] }) {
  const has = (id: string) => owned.includes(id);
  return (
    <svg viewBox="0 0 400 270" className="h-full w-full" role="img" aria-label="Din sagoträdgård">
      <defs>
        <linearGradient id="garden-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#12294d" />
          <stop offset="60%" stopColor="#14532d" />
          <stop offset="100%" stopColor="#166534" />
        </linearGradient>
        <radialGradient id="pond-grad" cx="0.5" cy="0.4" r="0.7">
          <stop offset="0%" stopColor="#7dd3fc" />
          <stop offset="100%" stopColor="#0369a1" />
        </radialGradient>
      </defs>
      <rect width={400} height={270} fill="url(#garden-sky)" />
      <circle cx={342} cy={42} r={22} fill="#fef9c3" opacity={0.95} />
      <circle cx={334} cy={36} r={19} fill="#12294d" opacity={0.35} />
      {[
        [40, 34],
        [110, 22],
        [190, 40],
        [262, 26],
        [70, 66],
        [300, 70],
      ].map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r={2.2}
          fill="#fff"
          style={{ animation: `sg-twinkle ${2 + i * 0.4}s ease-in-out ${i * 0.3}s infinite` }}
        />
      ))}
      {/* distant trees */}
      {[18, 66, 330, 372].map((x) => (
        <g key={x} opacity={0.75}>
          <rect x={x - 4} y={118} width={8} height={44} rx={3} fill="#3b2a1a" />
          <circle cx={x} cy={102} r={30} fill="#14532d" />
          <circle cx={x - 18} cy={118} r={20} fill="#166534" />
          <circle cx={x + 18} cy={118} r={20} fill="#15803d" />
        </g>
      ))}
      <ellipse cx={200} cy={292} rx={270} ry={108} fill="#1d7a44" />
      <ellipse cx={200} cy={300} rx={270} ry={104} fill="#22a355" opacity={0.55} />
      {/* winding path */}
      <path d="M200 270 C186 232 222 214 204 188 C192 170 198 156 200 140" fill="none" stroke="#e7d8b7" strokeWidth={17} strokeLinecap="round" opacity={0.85} />
      <path d="M200 270 C186 232 222 214 204 188 C192 170 198 156 200 140" fill="none" stroke="#d6c69c" strokeWidth={3} strokeDasharray="2 12" strokeLinecap="round" />

      {has("damm") && (
        <g>
          <ellipse cx={298} cy={222} rx={74} ry={30} fill="url(#pond-grad)" />
          <ellipse cx={272} cy={212} rx={26} ry={7} fill="#fff" opacity={0.35} />
        </g>
      )}
      {has("nackrosor") && (
        <g>
          {!has("damm") && <ellipse cx={298} cy={222} rx={52} ry={21} fill="url(#pond-grad)" opacity={0.9} />}
          {(
            [
              [268, 218],
              [306, 230],
              [332, 214],
            ] as [number, number][]
          ).map(([x, y]) => (
            <g key={`${x}-${y}`}>
              <path d={`M ${x} ${y} m -13 0 a 13 6 0 1 0 26 0 a 13 6 0 1 0 -26 0`} fill="#16a34a" />
              <circle cx={x} cy={y - 5} r={5.5} fill="#f9a8d4" />
              <circle cx={x} cy={y - 5} r={2.4} fill="#fde68a" />
            </g>
          ))}
        </g>
      )}

      {has("svamphus") && (
        <g>
          <path d="M86 206 L90 158 L128 158 L132 206 Z" fill="#fef3c7" />
          <path d="M64 162 A46 34 0 0 1 154 162 Z" fill="#dc2626" />
          <circle cx={92} cy={140} r={8} fill="#fff" opacity={0.9} />
          <circle cx={124} cy={132} r={6} fill="#fff" opacity={0.9} />
          <circle cx={112} cy={150} r={5} fill="#fff" opacity={0.85} />
          <rect x={101} y={178} width={17} height={28} rx={8} fill="#92400e" />
          <circle cx={114} cy={193} r={2.2} fill="#fbbf24" />
          <circle cx={88} cy={176} r={7} fill="#fde68a" stroke="#92400e" strokeWidth={2.4} />
          <circle cx={132} cy={176} r={7} fill="#fde68a" stroke="#92400e" strokeWidth={2.4} />
        </g>
      )}

      {has("rosengang") && (
        <g>
          <path d="M164 196 L164 138 A36 36 0 0 1 236 138 L236 196" fill="none" stroke="#2f5c40" strokeWidth={9} strokeLinecap="round" />
          {[
            [164, 150],
            [176, 122],
            [200, 110],
            [224, 122],
            [236, 150],
            [186, 112],
            [214, 112],
          ].map(([x, y]) => (
            <g key={`${x}-${y}`}>
              <circle cx={x} cy={y} r={8} fill="#e11d63" />
              <circle cx={x} cy={y} r={4} fill="#f9a8d4" />
            </g>
          ))}
        </g>
      )}

      {has("blomsterbadd") && (
        <g>
          {[
            [52, 238, "#f04d8d"],
            [86, 250, "#f5a623"],
            [124, 240, "#c99aff"],
            [158, 252, "#f04d8d"],
            [238, 250, "#ffd166"],
            [356, 250, "#f04d8d"],
            [330, 258, "#c99aff"],
          ].map(([x, y, fill]) => (
            <g key={`${x}-${y}`} style={{ transformOrigin: `${x}px ${Number(y) + 12}px`, animation: "sg-sway 3.4s ease-in-out infinite" }}>
              <path d={`M ${x} ${Number(y) + 14} L ${x} ${y}`} stroke="#15803d" strokeWidth={3.4} strokeLinecap="round" />
              {[0, 72, 144, 216, 288].map((deg) => (
                <circle
                  key={deg}
                  cx={Number(x) + 6.5 * Math.cos((deg * Math.PI) / 180)}
                  cy={Number(y) + 6.5 * Math.sin((deg * Math.PI) / 180)}
                  r={5.6}
                  fill={String(fill)}
                />
              ))}
              <circle cx={x} cy={y} r={4} fill="#fff7cc" />
            </g>
          ))}
        </g>
      )}

      {has("fe_luma") && (
        <g style={{ animation: "sg-bob 2.6s ease-in-out infinite" }}>
          <ellipse cx={262} cy={128} rx={21} ry={10} fill="#e0f2fe" opacity={0.85} transform="rotate(-30 262 128)" style={{ transformOrigin: "282px 140px", animation: "sg-wing-flap 0.5s ease-in-out infinite" }} />
          <ellipse cx={314} cy={128} rx={21} ry={10} fill="#e0f2fe" opacity={0.85} transform="rotate(30 314 128)" style={{ transformOrigin: "294px 140px", animation: "sg-wing-flap 0.5s ease-in-out 0.12s infinite" }} />
          <path d="M288 138 L272 182 Q288 192 304 182 Z" fill="#f04d8d" />
          <circle cx={288} cy={122} r={17} fill="#ffe4c7" />
          <path d="M271 120 A17 17 0 0 1 305 120 L305 112 A17 13 0 0 0 271 112 Z" fill="#f5a623" />
          <circle cx={282} cy={124} r={2.4} fill="#2b1a33" />
          <circle cx={294} cy={124} r={2.4} fill="#2b1a33" />
          <path d="M283 131 Q288 135 293 131" fill="none" stroke="#2b1a33" strokeWidth={2} strokeLinecap="round" />
          <path d="M302 148 L322 128" stroke="#fbbf24" strokeWidth={3.4} strokeLinecap="round" />
          <path d="M322 116 L325 124 L333 124 L327 129 L329 137 L322 132 L315 137 L317 129 L311 124 L319 124 Z" fill="#fde68a" />
          {[
            [248, 108],
            [330, 104],
            [288, 88],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={2.6} fill="#fde68a" style={{ animation: `sg-twinkle 1.8s ease-in-out ${i * 0.4}s infinite` }} />
          ))}
        </g>
      )}
    </svg>
  );
}
