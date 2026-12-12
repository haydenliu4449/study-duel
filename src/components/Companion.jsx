// Original cartoon companions drawn as SVG: a tree and a dog, 8 growth stages each.
// `color` is the player's color (flowers, collar, bandana, ball). `active` = studying right now:
// the tree sways, the dog wags. viewBox 120×120, ground at y≈112.

const TRUNK = '#8a5a3b';
const LEAF = '#4caf50';
const LEAF_DARK = '#3b8f40';
const LEAF_LIGHT = '#6cc76f';

function Pot() {
  return (
    <g>
      <path d="M43 98 L77 98 L73 116 L47 116 Z" fill="#c4683f" />
      <rect x="40" y="92" width="40" height="8" rx="2" fill="#d98157" />
      <ellipse cx="60" cy="93" rx="17" ry="2.6" fill="#5b3a29" />
    </g>
  );
}

function Ground() {
  return <ellipse cx="60" cy="113" rx="46" ry="6" fill="#2f5d34" />;
}

function Canopy({ circles }) {
  return (
    <g>
      {circles.map(([cx, cy, r, fill], i) => <circle key={i} cx={cx} cy={cy} r={r} fill={fill || LEAF} />)}
    </g>
  );
}

function Leaf({ x, y, rot, s = 1, fill = LEAF }) {
  return <ellipse cx={x} cy={y} rx={6 * s} ry={3.2 * s} fill={fill} transform={`rotate(${rot} ${x} ${y})`} />;
}

function Flower({ x, y, color }) {
  return (
    <g>
      {[0, 72, 144, 216, 288].map((a) => (
        <circle key={a} cx={x + 3 * Math.cos((a * Math.PI) / 180)} cy={y + 3 * Math.sin((a * Math.PI) / 180)} r="2.2" fill={color} />
      ))}
      <circle cx={x} cy={y} r="1.6" fill="#fff6c9" />
    </g>
  );
}

function Tree({ stage, color }) {
  const big = [[60, 44, 27], [38, 56, 19], [82, 56, 19], [60, 26, 18, LEAF_LIGHT], [46, 38, 14, LEAF_LIGHT], [74, 38, 14], [60, 60, 18, LEAF_DARK]];
  return (
    <g>
      {stage <= 3 ? <Pot /> : <Ground />}
      {stage === 0 && (
        <g>
          <ellipse cx="60" cy="90" rx="5.5" ry="3.8" fill="#8a5a3b" />
          <ellipse cx="58.5" cy="89" rx="1.6" ry="1" fill="#b98560" />
        </g>
      )}
      {stage === 1 && (
        <g className="sway">
          <path d="M60 93 Q59 86 60 80" stroke={LEAF_DARK} strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <Leaf x={55} y={80} rot={-25} />
          <Leaf x={65} y={79} rot={25} />
        </g>
      )}
      {stage === 2 && (
        <g className="sway">
          <path d="M60 93 Q58 80 60 64" stroke={LEAF_DARK} strokeWidth="3" fill="none" strokeLinecap="round" />
          <Leaf x={53} y={80} rot={-30} />
          <Leaf x={67} y={76} rot={30} />
          <Leaf x={54} y={66} rot={-35} s={1.1} fill={LEAF_LIGHT} />
          <Leaf x={66} y={63} rot={35} s={1.1} fill={LEAF_LIGHT} />
        </g>
      )}
      {stage === 3 && (
        <g className="sway">
          <path d="M60 93 L60 58" stroke={TRUNK} strokeWidth="4" strokeLinecap="round" />
          <path d="M60 72 L50 64 M60 66 L70 58" stroke={TRUNK} strokeWidth="2.5" strokeLinecap="round" />
          <Canopy circles={[[60, 48, 12], [48, 58, 9, LEAF_DARK], [72, 54, 9], [60, 40, 8, LEAF_LIGHT]]} />
        </g>
      )}
      {stage >= 4 && (
        <path d={stage === 4 ? 'M56 112 L57 74 L63 74 L64 112 Z' : 'M53 112 Q57 90 56 64 L64 64 Q63 90 67 112 Z'} fill={TRUNK} />
      )}
      {stage === 4 && (
        <g className="sway">
          <Canopy circles={[[60, 58, 19], [46, 66, 12, LEAF_DARK], [74, 66, 12, LEAF_DARK], [60, 46, 13, LEAF_LIGHT]]} />
        </g>
      )}
      {stage >= 5 && (
        <g className="sway">
          <Canopy circles={big} />
          {stage >= 6 && [[44, 50], [70, 30], [80, 58], [56, 22], [36, 62], [66, 50], [50, 36]].map(([x, y]) => (
            <Flower key={`${x}-${y}`} x={x} y={y} color={color} />
          ))}
          {stage >= 7 && [[54, 60], [76, 44], [42, 42], [64, 34]].map(([x, y]) => (
            <g key={`f${x}`}>
              <circle cx={x} cy={y} r="3.6" fill="#e53935" />
              <path d={`M${x} ${y - 3.5} l1.5 -2.5`} stroke="#5b3a29" strokeWidth="1" />
            </g>
          ))}
        </g>
      )}
      {stage >= 7 && (
        <g className="bird" transform="translate(0 15)">
          <ellipse cx="92" cy="88" rx="6" ry="4.5" fill="#4ac0ff" />
          <circle cx="97" cy="84.5" r="3.2" fill="#4ac0ff" />
          <path d="M100 84.5 l3 1 l-3 1 Z" fill="#fbbf24" />
          <circle cx="97.8" cy="83.8" r="0.8" fill="#14161c" />
          <path d="M87 87 q-4 -4 -1 -6" stroke="#2b8fc9" strokeWidth="2" fill="none" />
          <path d="M90 92 v4 M94 92 v4" stroke="#fbbf24" strokeWidth="1" />
        </g>
      )}
    </g>
  );
}

// One dog drawing, scaled for age; feet on the ground at y=112.
function DogFigure({ scale = 1, sleeping = false, collar, bandana }) {
  const FUR = '#e0a96d';
  const LIGHT = '#f6dcb8';
  const EAR = '#a8693a';
  return (
    <g transform={`translate(60 112) scale(${scale}) translate(-60 -112)`}>
      <g className="wag" style={{ transformOrigin: '76px 98px' }}>
        <path d="M76 99 Q95 98 93 80" stroke="#c8894f" strokeWidth="7" fill="none" strokeLinecap="round" />
      </g>
      <ellipse cx="60" cy="92" rx="20" ry="19" fill={FUR} />
      <ellipse cx="60" cy="96" rx="11" ry="13" fill={LIGHT} />
      <rect x="47" y="99" width="9" height="13" rx="4.5" fill={FUR} />
      <rect x="64" y="99" width="9" height="13" rx="4.5" fill={FUR} />
      <ellipse cx="51.5" cy="111" rx="5.5" ry="2.8" fill={LIGHT} />
      <ellipse cx="68.5" cy="111" rx="5.5" ry="2.8" fill={LIGHT} />
      {bandana && <path d="M44 76 L76 76 L60 91 Z" fill={bandana} />}
      {collar && (
        <g>
          <path d="M45 76 Q60 84 75 76" stroke={collar} strokeWidth="4.5" fill="none" strokeLinecap="round" />
          <circle cx="60" cy="83" r="2.8" fill="#fbbf24" />
        </g>
      )}
      <g className="head">
        <ellipse cx="42" cy="58" rx="6.5" ry="13" fill={EAR} transform="rotate(22 42 58)" />
        <ellipse cx="78" cy="58" rx="6.5" ry="13" fill={EAR} transform="rotate(-22 78 58)" />
        <circle cx="60" cy="61" r="19" fill={FUR} />
        <ellipse cx="60" cy="69" rx="10.5" ry="7.5" fill={LIGHT} />
        {sleeping ? (
          <g stroke="#2a1d14" strokeWidth="1.6" fill="none" strokeLinecap="round">
            <path d="M50 60 q3 2.5 6 0" />
            <path d="M64 60 q3 2.5 6 0" />
          </g>
        ) : (
          <g>
            <circle cx="53" cy="59" r="2.8" fill="#2a1d14" />
            <circle cx="67" cy="59" r="2.8" fill="#2a1d14" />
            <circle cx="54" cy="58" r="0.9" fill="#fff" />
            <circle cx="68" cy="58" r="0.9" fill="#fff" />
          </g>
        )}
        <ellipse cx="60" cy="66" rx="3.6" ry="2.7" fill="#2a1d14" />
        <path d="M60 68.5 Q57 72.5 54 70.8 M60 68.5 Q63 72.5 66 70.8" stroke="#2a1d14" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        {!sleeping && <path d="M58 71.5 q2 5 4 0 Z" fill="#ef6b7b" />}
      </g>
    </g>
  );
}

function Dog({ stage, color }) {
  const scale = [0.55, 0.6, 0.66, 0.8, 1, 1, 1, 1][stage];
  return (
    <g>
      <ellipse cx="60" cy="113" rx="46" ry="5" fill="rgba(255,255,255,0.07)" />
      {stage >= 6 && (
        <g>
          <path d="M4 112 V82 L21 66 L38 82 V112 Z" fill="#b5651d" />
          <path d="M0 84 L21 63 L42 84" stroke="#7a3f12" strokeWidth="5" fill="none" strokeLinejoin="round" strokeLinecap="round" />
          <path d="M13 112 V97 a8 8 0 0 1 16 0 V112 Z" fill="#3b2412" />
          {stage >= 7 && (
            <g>
              <path d="M15 52 h12 v5 a6 6 0 0 1 -12 0 Z" fill="#fbbf24" />
              <path d="M15 53 h-3 a3 3 0 0 0 3 4 M27 53 h3 a3 3 0 0 1 -3 4" stroke="#fbbf24" strokeWidth="1.5" fill="none" />
              <rect x="19.5" y="62" width="3" height="3" fill="#fbbf24" />
              <rect x="16.5" y="65" width="9" height="2.5" rx="1" fill="#d99c13" />
            </g>
          )}
        </g>
      )}
      {stage === 0 && <ellipse cx="60" cy="102" rx="31" ry="8" fill="#6b4226" />}
      <DogFigure scale={scale} sleeping={stage === 0} collar={stage >= 4 ? color : null} bandana={stage >= 5 ? color : null} />
      {stage === 0 && (
        <g>
          <path d="M28 100 H92 L86 116 H34 Z" fill="#b07a45" />
          <path d="M31 106 H89 M33 111 H87" stroke="#8a5a30" strokeWidth="1.5" />
          <text x="80" y="70" fill="#9097a6" fontSize="10" fontWeight="700" className="zzz">z</text>
          <text x="87" y="60" fill="#9097a6" fontSize="13" fontWeight="700" className="zzz z2">Z</text>
        </g>
      )}
      {stage >= 2 && stage <= 3 && (
        <g className="ball">
          <circle cx="92" cy="106" r="6" fill={color} />
          <path d="M86.5 104 Q92 108 97.5 104" stroke="#fff" strokeWidth="1.5" fill="none" />
        </g>
      )}
      {stage >= 7 && (
        <g transform="translate(96 108) rotate(-15)">
          <rect x="-8" y="-2" width="16" height="4" rx="2" fill="#f1ede4" />
          <circle cx="-8" cy="-2.3" r="2.6" fill="#f1ede4" /><circle cx="-8" cy="2.3" r="2.6" fill="#f1ede4" />
          <circle cx="8" cy="-2.3" r="2.6" fill="#f1ede4" /><circle cx="8" cy="2.3" r="2.6" fill="#f1ede4" />
        </g>
      )}
    </g>
  );
}

export default function Companion({ kind = 'tree', stage = 0, color = '#ff6b4a', active = false, pop = false, size = 96, title }) {
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} role="img" aria-label={title}
      className={`companion ${active ? 'active' : ''} ${pop ? 'pop' : ''}`}>
      {title && <title>{title}</title>}
      {kind === 'dog' ? <Dog stage={stage} color={color} /> : <Tree stage={stage} color={color} />}
    </svg>
  );
}
