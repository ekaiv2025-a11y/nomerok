/*
 * Картинки для плиток категорий — свои, в цветах NomerOk. Рисунок стоит на нижнем краю плитки (поле 120×84).
 * Чего здесь нет — плитка остаётся без картинки.
 */
const G = "#1f6b4f";
const M = "#5aa786";
const S = "#bfe0d0";
const A = "#e0a526";
const Y = "#f6d98b";
const I = "#2c3a34";
const C = "#e07b60";
const B = "#8fc1d9";
const P = "#fffdf7";
const K = "#cdd8d2";

const wheel = (x: number, y: number, r = 11) => (
  <>
    <circle cx={x} cy={y} r={r} fill={I} />
    <circle cx={x} cy={y} r={r * 0.45} fill={K} />
  </>
);

const ART = {
  tower: (
    <>
      <path d="M22 84V44h22v40z" fill={S} />
      <path d="M27 51h5v6h-5zM35 51h5v6h-5zM27 62h5v6h-5zM35 62h5v6h-5zM27 73h5v6h-5zM35 73h5v6h-5z" fill={G} />
      <path d="M46 84V18h34v66z" fill={C} />
      <path d="M52 26h7v8h-7zM67 26h7v8h-7zM52 40h7v8h-7zM67 40h7v8h-7zM52 54h7v8h-7zM67 54h7v8h-7z" fill={Y} />
      <path d="M58 70h10v14H58z" fill={I} />
      <path d="M94 84V12M80 20h34M94 12l-14 8M94 12l20 8" fill="none" stroke={A} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M109 20v16" stroke={I} strokeWidth="2.5" />
      <rect x="103" y="36" width="12" height="9" rx="2" fill={A} />
    </>
  ),
  suitcase: (
    <>
      <path d="M66 24V9h24v15" fill="none" stroke={I} strokeWidth="5" strokeLinejoin="round" />
      <rect x="50" y="22" width="56" height="56" rx="9" fill={M} />
      <path d="M62 22v56M94 22v56" stroke={G} strokeWidth="5" />
      <circle cx="78" cy="48" r="9" fill={Y} />
      <circle cx="62" cy="79" r="5" fill={I} />
      <circle cx="94" cy="79" r="5" fill={I} />
    </>
  ),
  coins: (
    <>
      <path d="M36 84V52l22-18 22 18v32z" fill={P} />
      <path d="M30 55l28-23 28 23" fill="none" stroke={C} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="51" y="62" width="14" height="22" rx="2" fill={G} />
      <ellipse cx="97" cy="78" rx="16" ry="6" fill="#c98f18" />
      <ellipse cx="97" cy="73" rx="16" ry="6" fill={A} />
      <ellipse cx="97" cy="67" rx="16" ry="6" fill="#c98f18" />
      <ellipse cx="97" cy="62" rx="16" ry="6" fill={A} />
      <ellipse cx="97" cy="62" rx="9" ry="3" fill={Y} />
    </>
  ),
  roller: (
    <>
      <path d="M98 27h10v21H76v12" fill="none" stroke={I} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
      <rect x="69" y="56" width="14" height="32" rx="6" fill={G} />
      <rect x="34" y="12" width="64" height="30" rx="9" fill={A} />
      <rect x="41" y="18" width="50" height="5" rx="2.5" fill={Y} />
      <path d="M20 84V62q0-5 5-5h28q5 0 5 5v22Z" fill={C} />
      <path d="M18 57h42v7H18Z" fill="#c9674e" />
      <ellipse cx="39" cy="57" rx="19" ry="4" fill={Y} />
    </>
  ),
  house: (
    <>
      <rect x="86" y="14" width="10" height="22" fill="#b95a43" />
      <rect x="30" y="38" width="72" height="46" fill={P} />
      <path d="M20 43 66 8l46 35-5 6-41-31-41 31Z" fill={C} />
      <rect x="58" y="56" width="17" height="28" rx="2" fill={G} />
      <circle cx="71" cy="71" r="1.6" fill={Y} />
      <rect x="37" y="50" width="14" height="14" rx="1.5" fill={B} />
      <rect x="82" y="50" width="14" height="14" rx="1.5" fill={B} />
      <path d="M44 50v14M37 57h14M89 50v14M82 57h14" stroke={P} strokeWidth="1.8" />
      <circle cx="16" cy="66" r="12" fill={M} />
      <rect x="14.5" y="70" width="3" height="14" fill={I} />
    </>
  ),
  car: (
    <>
      <path d="M10 66q0-13 13-15l16-3 14-17q4-5 11-5h18q7 0 10 5l9 17q11 2 11 13v7q0 5-5 5H15q-5 0-5-5Z" fill={G} />
      <path d="M48 47l10-12q2-3 6-3h7v15Z" fill={B} />
      <path d="M76 32h7q4 0 6 4l6 11H76Z" fill={B} />
      <rect x="104" y="53" width="8" height="6" rx="2" fill={Y} />
      <rect x="10" y="55" width="7" height="5" rx="2" fill={C} />
      <rect x="77" y="52" width="9" height="2.6" rx="1.3" fill={S} />
      {wheel(35, 72)}
      {wheel(91, 72)}
    </>
  ),
  briefcase: (
    <>
      <path d="M50 32v-9q0-7 7-7h18q7 0 7 7v9" fill="none" stroke={I} strokeWidth="5" />
      <rect x="24" y="30" width="84" height="54" rx="9" fill={A} />
      <path d="M24 39q0-9 9-9h66q9 0 9 9v13q-20 9-42 9t-42-9Z" fill="#c98f17" />
      <rect x="58" y="52" width="16" height="14" rx="3" fill={Y} />
    </>
  ),
  armchair: (
    <>
      <rect x="32" y="74" width="6" height="10" fill={I} />
      <rect x="94" y="74" width="6" height="10" fill={I} />
      <rect x="34" y="12" width="64" height="54" rx="15" fill={M} />
      <rect x="32" y="50" width="68" height="20" rx="8" fill={G} />
      <rect x="20" y="38" width="20" height="39" rx="10" fill="#2f8564" />
      <rect x="92" y="38" width="20" height="39" rx="10" fill="#2f8564" />
      <rect x="54" y="27" width="28" height="26" rx="6" fill={A} transform="rotate(-9 68 40)" />
    </>
  ),
  devices: (
    <>
      <rect x="16" y="20" width="76" height="50" rx="6" fill={I} />
      <rect x="21" y="25" width="66" height="40" rx="2" fill={S} />
      <path d="M21 65V52l18-14 16 12 12-8 20 14v9Z" fill={M} />
      <path d="M6 70h96l6 9q1 5-4 5H4q-5 0-4-5Z" fill={K} />
      <rect x="82" y="26" width="31" height="58" rx="7" fill={G} />
      <rect x="86.5" y="32" width="22" height="46" rx="3" fill={Y} />
      <circle cx="97.5" cy="55" r="6" fill={A} />
    </>
  ),
  phone: (
    <g transform="rotate(9 70 50)">
      <rect x="46" y="8" width="46" height="88" rx="10" fill={G} />
      <rect x="51" y="14" width="36" height="76" rx="5" fill={S} />
      <rect x="62" y="17" width="14" height="4" rx="2" fill={I} />
      <circle cx="69" cy="42" r="11" fill={A} />
      <rect x="56" y="60" width="26" height="5" rx="2.5" fill={P} />
      <rect x="56" y="69" width="18" height="5" rx="2.5" fill={P} />
    </g>
  ),
  laptop: (
    <>
      <rect x="24" y="16" width="80" height="54" rx="6" fill={I} />
      <rect x="29.5" y="21.5" width="69" height="43" rx="2" fill={B} />
      <path d="M29.5 64.500V50l19-13 17 13 13-8 20 13v9.500Z" fill={M} />
      <path d="M12 70h104l5 9q1 5-4 5H11q-5 0-4-5Z" fill={K} />
      <rect x="52" y="70" width="24" height="4" rx="2" fill="#a9b8b0" />
    </>
  ),
  tshirt: (
    <>
      <path d="M46 12 18 27l9 23 13-5v39h56V45l13 5 9-23-28-15q-5 11-22 11T46 12Z" fill={C} />
      <path d="M46 12q5 11 22 11t22-11l-5-2q-5 8-17 8t-17-8Z" fill="#b95a43" />
      <circle cx="68" cy="50" r="10" fill={Y} />
    </>
  ),
  dress: (
    <>
      <path d="M52 10h6q2 8 10 8t10-8h6l-1 20-7 10 16 44H44l16-44-7-10Z" fill={C} />
      <path d="M59 39h18l1.500 5h-21Z" fill="#b95a43" />
      <circle cx="58" cy="62" r="2.400" fill={Y} />
      <circle cx="72" cy="56" r="2.400" fill={Y} />
      <circle cx="78" cy="72" r="2.400" fill={Y} />
      <circle cx="66" cy="76" r="2.400" fill={Y} />
    </>
  ),
  sneaker: (
    <>
      <path d="M18 68V40q0-4 4-3l16 5 18-14q4-3 7 1l14 17 26 8q11 4 11 14Z" fill={M} />
      <path d="M18 68V40q0-4 4-3l14 4.500-2 26.500Z" fill={G} />
      <path d="M14 68h102v6q0 7-7 7H20q-6 0-6-6Z" fill={P} />
      <path d="M14 76h102q-1 6-7 6H20q-5 0-6-6Z" fill={A} />
      <path d="m55 40 9-7M62 47l9-8M70 53l8-8" stroke={P} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  bag: (
    <>
      <path d="M48 36V26q0-16 18-16t18 16v10" fill="none" stroke={I} strokeWidth="5" />
      <path d="M30 34h72l7 44q1 6-5 6H28q-6 0-5-6Z" fill={A} />
      <path d="M30 34h72l2.500 16q-18 9-38.500 9t-38.500-9Z" fill="#c98f17" />
      <circle cx="66" cy="58" r="5" fill={Y} />
    </>
  ),
  bike: (
    <>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="31" cy="60" r="21" stroke={I} strokeWidth="4.500" />
        <circle cx="95" cy="60" r="21" stroke={I} strokeWidth="4.500" />
        <path d="M31 60 48 32h34L62 60Z M48 32l14 28M82 32l13 28" stroke={G} strokeWidth="5" />
        <path d="M82 32l-3-13h11" stroke={I} strokeWidth="4.500" />
        <path d="M41 26h15" stroke={I} strokeWidth="6" />
      </g>
      <circle cx="62" cy="60" r="6" fill={A} />
    </>
  ),
  dumbbell: (
    <g transform="rotate(-16 66 52)">
      <rect x="20" y="47" width="92" height="9" rx="4" fill={K} />
      <rect x="26" y="28" width="14" height="47" rx="6" fill={G} />
      <rect x="41" y="35" width="10" height="33" rx="5" fill={M} />
      <rect x="92" y="28" width="14" height="47" rx="6" fill={G} />
      <rect x="81" y="35" width="10" height="33" rx="5" fill={M} />
    </g>
  ),
  tent: (
    <>
      <path d="M8 84 62 18l54 66Z" fill={G} />
      <path d="M62 18 116 84H76Z" fill="#175540" />
      <path d="M62 34 40 84h36Z" fill={Y} />
      <path d="M62 34 58 84h18Z" fill={A} />
      <path d="M62 18v-9" stroke={I} strokeWidth="3" strokeLinecap="round" />
      <path d="M62 8h14l-4 4 4 4H62Z" fill={C} />
    </>
  ),
  guitar: (
    <g transform="translate(8 14) scale(.84) rotate(38 66 48)">
      <rect x="61" y="-8" width="9" height="52" fill={I} />
      <rect x="57" y="-20" width="17" height="15" rx="3" fill={G} />
      <path d="M65.500 26q14 0 14 13 0 6-3 10 9 5 9 17 0 18-20 18t-20-18q0-12 9-17-3-4-3-10 0-13 14-13Z" fill={A} />
      <circle cx="65.500" cy="52" r="7" fill={I} />
      <rect x="57" y="70" width="17" height="4" rx="1.500" fill={I} />
      <path d="M63.500-8v78M67.500-8v78" stroke={Y} strokeWidth="1" />
    </g>
  ),
  books: (
    <>
      <rect x="22" y="68" width="84" height="16" rx="3" fill={G} />
      <rect x="30" y="72" width="76" height="8" fill={P} />
      <rect x="30" y="52" width="74" height="16" rx="3" fill={A} />
      <rect x="30" y="56" width="66" height="8" fill={P} />
      <path d="M46 28v13q20 11 40 0V28l-20 8Z" fill="#40524a" />
      <path d="M66 6l42 16-42 16-42-16Z" fill={I} />
      <path d="M102 24v16" stroke={A} strokeWidth="2.500" />
      <circle cx="102" cy="42" r="3.500" fill={A} />
    </>
  ),
  cat: (
    <>
      <path d="M88 80q26 2 20-24" fill="none" stroke="#c98f17" strokeWidth="9" strokeLinecap="round" />
      <path d="M38 84q-3-38 26-40 29 2 26 40Z" fill={A} />
      <path d="M42 34V6l16 12ZM86 34V6L70 18Z" fill={A} />
      <path d="M46 24V13l7 6ZM82 24V13l-7 6Z" fill={C} />
      <circle cx="64" cy="33" r="22" fill={A} />
      <ellipse cx="64" cy="72" rx="13" ry="16" fill={Y} />
      <circle cx="56" cy="31" r="3" fill={I} />
      <circle cx="72" cy="31" r="3" fill={I} />
      <path d="M61 38h6l-3 3.500Z" fill={C} />
      <path d="M64 41.500q-3 5-7 2M64 41.500q3 5 7 2" fill="none" stroke={I} strokeWidth="1.600" strokeLinecap="round" />
    </>
  ),
  dog: (
    <>
      <path d="M36 84q-2-34 28-36 30 2 28 36Z" fill="#c08a5b" />
      <ellipse cx="64" cy="74" rx="14" ry="15" fill={P} />
      <path d="M42 18q-15 2-12 26 1 7 7 5 6-3 8-16ZM86 18q15 2 12 26-1 7-7 5-6-3-8-16Z" fill="#8a5a35" />
      <rect x="41" y="12" width="46" height="44" rx="21" fill="#c08a5b" />
      <ellipse cx="64" cy="43" rx="14" ry="11" fill={P} />
      <circle cx="54" cy="30" r="3.200" fill={I} />
      <circle cx="74" cy="30" r="3.200" fill={I} />
      <ellipse cx="64" cy="38" rx="5" ry="3.600" fill={I} />
      <path d="M64 42v4" stroke={I} strokeWidth="1.800" />
      <rect x="46" y="54" width="36" height="6" rx="3" fill={G} />
      <circle cx="64" cy="62" r="4" fill={A} />
    </>
  ),
  shop: (
    <>
      <rect x="22" y="36" width="84" height="48" fill={P} />
      <rect x="30" y="48" width="36" height="24" rx="2" fill={B} />
      <rect x="76" y="48" width="21" height="36" rx="2" fill={G} />
      {[0, 1, 2, 3, 4, 5].map((k) => (
        <path key={k} d={`M${16 + k * 16} 14h16v22a8 8 0 0 1-16 0Z`} fill={k % 2 ? P : C} />
      ))}
      <rect x="16" y="9" width="96" height="7" rx="3" fill={I} />
    </>
  ),
  gear: (
    <>
      <rect x="14" y="56" width="96" height="14" rx="7" fill={I} />
      <circle cx="26" cy="63" r="4" fill={K} />
      <circle cx="50" cy="63" r="4" fill={K} />
      <circle cx="74" cy="63" r="4" fill={K} />
      <circle cx="98" cy="63" r="4" fill={K} />
      <rect x="22" y="70" width="8" height="14" fill={K} />
      <rect x="94" y="70" width="8" height="14" fill={K} />
      <rect x="24" y="32" width="28" height="24" rx="2" fill={A} />
      <rect x="35" y="32" width="6" height="24" fill="#c98f17" />
      <rect x="66" y="12" width="36" height="34" rx="4" fill={G} />
      <rect x="78" y="46" width="12" height="7" fill={M} />
      <circle cx="84" cy="28" r="8" fill={S} />
    </>
  ),
  faucet: (
    <>
      <rect x="28" y="72" width="50" height="12" rx="3" fill="#8b9f99" />
      <path d="M53 74V42q0-13 13-13h14q14 0 14 14v6" fill="none" stroke="#aebdb7" strokeWidth="14" />
      <path d="M49 72V42q0-16 17-17h8" fill="none" stroke="#dfe8e4" strokeWidth="3" strokeLinecap="round" />
      <rect x="86" y="46" width="16" height="7" rx="2" fill="#8b9f99" />
      <rect x="61" y="14" width="8" height="12" fill="#8b9f99" />
      <rect x="46" y="7" width="38" height="9" rx="4.500" fill={C} />
      <path d="M94 58q9 12 0 18-9-6 0-18Z" fill={B} />
    </>
  ),
  bulb: (
    <>
      <g stroke={A} strokeWidth="4" strokeLinecap="round">
        <path d="M24 34h-9M113 34h-9M35 9l-6-6M93 9l6-6" />
      </g>
      <path d="M64 6q27 0 27 26 0 13-11 22-3 3-3 8H51q0-5-3-8-11-9-11-22Q37 6 64 6Z" fill={Y} />
      <path d="M53 32l7 7 4-8 4 8 7-7M60 39v22M68 39v22" fill="none" stroke={A} strokeWidth="2.800" strokeLinejoin="round" strokeLinecap="round" />
      <rect x="51" y="62" width="26" height="7" rx="2" fill="#8b9f99" />
      <rect x="51" y="70" width="26" height="7" rx="2" fill="#aebdb7" />
      <path d="M55 78h18q-2 6-9 6t-9-6Z" fill={I} />
    </>
  ),
  spray: (
    <>
      <path d="M66 44h46l-6 40H72Z" fill={C} />
      <path d="M63 40h52v7H63Z" fill="#c9674e" />
      <path d="M67 42q22-32 44 0" fill="none" stroke={I} strokeWidth="3" />
      <circle cx="78" cy="38" r="7" fill={P} />
      <circle cx="90" cy="35" r="9" fill={P} />
      <circle cx="101" cy="39" r="6" fill={P} />
      <path d="M24 84V52q0-9 9-12V28h16v12q9 3 9 12v32Z" fill={M} />
      <path d="M31 30V15h27q6 0 8 9h-9v6Z" fill={I} />
      <path d="M58 24l-3 12" stroke={I} strokeWidth="3" strokeLinecap="round" />
      <rect x="29" y="56" width="24" height="16" rx="3" fill={P} />
      <path d="M41 58q5 7 0 11-5-4 0-11Z" fill={B} />
    </>
  ),
  lipstick: (
    <>
      <rect x="36" y="50" width="24" height="34" rx="3" fill={I} />
      <rect x="39" y="36" width="18" height="16" fill={A} />
      <path d="M41 36V18q2-8 14-10v28Z" fill={C} />
      <rect x="76" y="14" width="15" height="34" rx="4" fill={I} />
      <path d="M67 60q0-12 12-13h9q12 1 12 13v15q0 9-9 9H76q-9 0-9-9Z" fill="#eaa1b0" />
      <path d="M73 60q0-7 7-7" fill="none" stroke={P} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  medkit: (
    <>
      <path d="M50 30v-8q0-6 6-6h22q6 0 6 6v8" fill="none" stroke={I} strokeWidth="5" />
      <rect x="22" y="28" width="90" height="56" rx="10" fill={P} />
      <rect x="22" y="70" width="90" height="14" rx="6" fill={S} />
      <rect x="60.500" y="36" width="13" height="36" rx="2" fill={C} />
      <rect x="49" y="47.500" width="36" height="13" rx="2" fill={C} />
    </>
  ),
  camera: (
    <>
      <path d="M46 30l7-12h26l7 12Z" fill={I} />
      <rect x="16" y="28" width="100" height="56" rx="11" fill={I} />
      <rect x="16" y="42" width="100" height="9" fill={G} />
      <circle cx="66" cy="58" r="22" fill={K} />
      <circle cx="66" cy="58" r="16" fill={G} />
      <circle cx="66" cy="58" r="8" fill={I} />
      <circle cx="61" cy="52" r="3.500" fill={P} />
      <rect x="95" y="34" width="13" height="6" rx="2" fill={A} />
      <circle cx="29" cy="36" r="3" fill={C} />
    </>
  ),
  stamp: (
    <>
      <path d="M26 10h40l14 14v60H26Z" fill={P} />
      <path d="M66 10l14 14H66Z" fill={K} />
      <path d="M34 34h34M34 43h38M34 52h24" stroke={K} strokeWidth="3.500" strokeLinecap="round" />
      <circle cx="42" cy="69" r="8.500" fill="none" stroke={C} strokeWidth="2.500" />
      <circle cx="42" cy="69" r="4" fill={C} />
      <circle cx="95" cy="38" r="11" fill={G} />
      <path d="M90 46h10l4 18H86Z" fill={G} />
      <rect x="72" y="62" width="46" height="13" rx="4" fill="#2f8564" />
      <rect x="76" y="75" width="38" height="5" fill={I} />
    </>
  ),
  washer: (
    <>
      <rect x="30" y="6" width="72" height="84" rx="8" fill={P} />
      <path d="M30 14q0-8 8-8h56q8 0 8 8v11H30Z" fill={K} />
      <circle cx="90" cy="15.500" r="4.500" fill={A} />
      <rect x="38" y="12" width="22" height="7" rx="2" fill={G} />
      <circle cx="66" cy="55" r="24" fill="#8b9f99" />
      <circle cx="66" cy="55" r="18" fill={B} />
      <path d="M48 57q9-7 18 0t18 0q-2 16-18 16T48 57Z" fill="#5f9fbd" />
      <circle cx="59" cy="47" r="3" fill={P} />
      <circle cx="70" cy="44" r="2" fill={P} />
    </>
  ),
  truck: (
    <>
      <rect x="6" y="18" width="68" height="52" rx="4" fill={A} />
      <path d="M6 32h68" stroke="#c98f17" strokeWidth="4" />
      <path d="M74 32h20q4 0 6 3l14 17q2 2 2 5v13H74Z" fill={G} />
      <path d="M81 39h11q2 0 4 2l10 13H81Z" fill={B} />
      <rect x="4" y="66" width="112" height="6" rx="2" fill={I} />
      {wheel(30, 73)}
      {wheel(94, 73)}
    </>
  ),
  stones: (
    <>
      <path d="M66 40q-20-6-20-30 20 4 20 30ZM66 40q20-6 20-30-20 4-20 30Z" fill={M} />
      <path d="M66 42Q50 26 66 4q16 22 0 38Z" fill={G} />
      <ellipse cx="66" cy="48" rx="18" ry="8" fill="#93a49d" />
      <ellipse cx="66" cy="61" rx="27" ry="9" fill="#66786f" />
      <ellipse cx="66" cy="76" rx="38" ry="11" fill={I} />
    </>
  ),
  tire: (
    <>
      <circle cx="58" cy="46" r="38" fill={I} />
      <circle cx="58" cy="46" r="23" fill={K} />
      <g fill="#8b9f99">
        <path d="M55.500 24h5l2 22h-9ZM55.500 68h5l2-22h-9ZM36 43.500v5l22 2v-9ZM80 43.500v5l-22 2v-9Z" />
      </g>
      <circle cx="58" cy="46" r="6" fill={A} />
      <path d="M104 84V48q-10-3-10-13 0-8 7-11v12l6 3 6-3V24q7 3 7 11 0 10-9 13v36Z" fill={C} />
    </>
  ),
  blocks: (
    <>
      <rect x="22" y="48" width="38" height="38" rx="5" fill={C} />
      <rect x="66" y="48" width="38" height="38" rx="5" fill={B} />
      <rect x="44" y="8" width="38" height="38" rx="5" fill={A} />
      <circle cx="41" cy="67" r="9" fill={P} />
      <path d="M85 57l10 18H75Z" fill={P} />
      <path d="M63 16l3.300 7.200 7.700.9-5.700 5.300 1.500 7.700-6.800-3.900-6.800 3.900 1.500-7.700-5.700-5.300 7.700-.9Z" fill={P} />
    </>
  ),
  hammer: (
    <>
      <g transform="rotate(24 62 48)">
        <rect x="56" y="24" width="11" height="70" rx="5" fill={A} />
        <rect x="36" y="10" width="42" height="19" rx="5" fill={I} />
        <path d="M78 12h10q8 4 10 14-10-6-20-4Z" fill={I} />
      </g>
      <g transform="rotate(-24 92 60)">
        <rect x="88" y="14" width="6" height="36" fill="#8b9f99" />
        <rect x="84" y="46" width="14" height="40" rx="6" fill={C} />
      </g>
    </>
  ),
  bubbles: (
    <>
      <path d="M26 8h50q12 0 12 12v18q0 12-12 12H44L30 62V50h-4q-12 0-12-12V20Q14 8 26 8Z" fill={M} />
      <path d="M58 36h44q12 0 12 11v14q0 11-12 11h-2v12L86 72H58q-12 0-12-11V47q0-11 12-11Z" fill={A} />
      <circle cx="66" cy="54" r="4" fill={P} />
      <circle cx="80" cy="54" r="4" fill={P} />
      <circle cx="94" cy="54" r="4" fill={P} />
      <path d="M28 22h34M28 32h16" stroke={P} strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  balloons: (
    <>
      <path d="M44 48Q52 66 62 84M72 40q-4 24-10 44M94 54Q82 70 62 84" fill="none" stroke={I} strokeWidth="1.800" />
      <ellipse cx="42" cy="28" rx="17" ry="21" fill={C} />
      <ellipse cx="94" cy="34" rx="16" ry="20" fill={M} />
      <ellipse cx="70" cy="22" rx="17" ry="21" fill={A} />
      <ellipse cx="64" cy="14" rx="3.500" ry="5.500" fill={Y} transform="rotate(24 64 14)" />
      <ellipse cx="35" cy="21" rx="3.500" ry="5.500" fill="#f2b3a1" transform="rotate(24 35 21)" />
    </>
  ),
  plant: (
    <>
      <path d="M66 52q-30 0-32-32 30 0 32 32ZM66 52q0-36 30-42 6 34-30 42Z" fill={M} />
      <path d="M66 54q-14-26 0-50 14 24 0 50Z" fill={G} />
      <path d="M44 56h44l-6 28H50Z" fill={C} />
      <rect x="40" y="50" width="52" height="9" rx="3" fill="#c9674e" />
    </>
  ),
  tv: (
    <>
      <path d="M46 74h40l5 10H41Z" fill={I} />
      <rect x="12" y="10" width="108" height="64" rx="6" fill={I} />
      <rect x="17" y="15" width="98" height="54" rx="2" fill={B} />
      <path d="M17 69V54l28-20 22 17 18-11 30 20v9Z" fill={G} />
      <circle cx="94" cy="29" r="7" fill={Y} />
    </>
  ),
  gamepad: (
    <>
      <path d="M38 26h56q18 0 22 26 4 26-8 28-8 1-16-14H40Q32 81 24 80q-12-2-8-28 4-26 22-26Z" fill={G} />
      <path d="M36 38h8v7h7v8h-7v7h-8v-7h-7v-8h7Z" fill={S} />
      <circle cx="92" cy="40" r="4.500" fill={A} />
      <circle cx="101" cy="49" r="4.500" fill={C} />
      <circle cx="83" cy="49" r="4.500" fill={B} />
      <circle cx="92" cy="58" r="4.500" fill={Y} />
    </>
  ),
  watch: (
    <>
      <path d="M50 26l4-22h24l4 22ZM50 66l4 24h24l4-24Z" fill={G} />
      <rect x="40" y="18" width="52" height="56" rx="14" fill={I} />
      <rect x="46" y="24" width="40" height="44" rx="9" fill={S} />
      <path d="M66 34v13l9 6" fill="none" stroke={G} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="92" y="38" width="5" height="12" rx="2" fill={A} />
    </>
  ),
  pan: (
    <>
      <path d="M22 44h72v22q0 18-18 18H40q-18 0-18-18Z" fill={C} />
      <rect x="16" y="38" width="84" height="8" rx="4" fill="#c9674e" />
      <path d="M94 52h12q8 0 8 7t-8 7H94M22 52H12" fill="none" stroke={I} strokeWidth="5" strokeLinecap="round" />
      <path d="M44 28q-6-7 0-13t0-12M60 28q-6-7 0-13t0-12M76 28q-6-7 0-13t0-12" fill="none" stroke={K} strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  lamp: (
    <>
      <path d="M46 8h40l16 34H30Z" fill={A} />
      <path d="M46 8h12L46 42H30Z" fill={Y} />
      <rect x="63" y="42" width="6" height="34" fill={I} />
      <ellipse cx="66" cy="80" rx="22" ry="6" fill={I} />
      <path d="M84 42v14" stroke={I} strokeWidth="2" />
      <circle cx="84" cy="58" r="3" fill={C} />
    </>
  ),
  fruit: (
    <>
      <path d="M10 50h110q-3 34-34 34H44Q13 84 10 50Z" fill={G} />
      <circle cx="42" cy="38" r="17" fill={C} />
      <circle cx="90" cy="38" r="17" fill={A} />
      <path d="M66 14q16 0 16 20 0 16-16 16T50 34q0-20 16-20Z" fill={M} />
      <path d="M66 14q0-8 9-10" fill="none" stroke={I} strokeWidth="3" strokeLinecap="round" />
      <rect x="6" y="48" width="118" height="8" rx="4" fill="#2f8564" />
    </>
  ),
  cake: (
    <>
      <rect x="18" y="80" width="96" height="6" rx="3" fill={K} />
      <rect x="26" y="50" width="80" height="30" rx="5" fill="#eaa1b0" />
      <path d="M26 56q0-6 6-6h68q6 0 6 6v5q-7 8-13 0-7 8-14 0-6 8-13 0-7 8-14 0-6 8-13 0-7 8-13 0Z" fill={P} />
      <rect x="38" y="28" width="56" height="22" rx="4" fill={A} />
      <path d="M38 34q0-6 5-6h46q5 0 5 6v2q-5 6-10 0-4 6-9 0-5 6-9 0-5 6-10 0-4 6-9 0-5 5-9 0Z" fill={P} />
      <rect x="63.500" y="12" width="5" height="16" fill={B} />
      <path d="M66 2q6 6 0 10-6-4 0-10Z" fill={C} />
    </>
  ),
  scooter: (
    <>
      <path d="M22 58q2-16 20-16h16l4 14h16l-8-34h-8" fill="none" stroke={I} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M12 62q0-20 24-20h22l6 16h16L70 26h14l16 36q-8-4-14 4H34q-8-8-22-4Z" fill={C} />
      <rect x="26" y="34" width="34" height="9" rx="4.500" fill={I} />
      <path d="M70 26 66 12h14" fill="none" stroke={I} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="82" cy="24" r="5" fill={Y} />
      {wheel(28, 70, 13)}
      {wheel(98, 70, 13)}
    </>
  ),
  boat: (
    <>
      <path d="M62 8v48H24Q40 40 62 8Z" fill={P} />
      <path d="M68 16q26 16 30 40H68Z" fill={C} />
      <path d="M65 4v56" stroke={I} strokeWidth="3.500" />
      <path d="M12 58h106q-6 20-22 20H34Q18 78 12 58Z" fill={G} />
      <path d="M0 80q10-8 20 0t20 0 20 0 20 0 20 0 20 0v8H0Z" fill={B} />
    </>
  ),
  key: (
    <>
      <path d="M58 40 100 82l8-8-6-6 7-7-6-6-7 7-30-30Z" fill="#c98f17" />
      <circle cx="46" cy="32" r="25" fill={A} />
      <circle cx="40" cy="26" r="8" fill={P} />
      <path d="M24 56l-14 8 4 22h24l2-22Z" fill={G} />
      <circle cx="24" cy="65" r="3" fill={P} />
    </>
  ),
  calc: (
    <>
      <rect x="38" y="6" width="58" height="82" rx="8" fill={G} />
      <rect x="45" y="13" width="44" height="18" rx="3" fill={S} />
      {[0, 1, 2].map((r) => [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={45 + c * 15.500} y={38 + r * 15} width="13" height="11" rx="3" fill={c === 2 ? A : P} />))}
      <circle cx="26" cy="72" r="13" fill={Y} />
      <circle cx="26" cy="72" r="8.500" fill={A} />
    </>
  ),
  fan: (
    <>
      <rect x="10" y="12" width="110" height="38" rx="8" fill={P} />
      <rect x="18" y="38" width="94" height="6" rx="3" fill={K} />
      <rect x="92" y="20" width="18" height="6" rx="3" fill={M} />
      <path d="M32 58q-7 7 0 13t0 13M56 58q-7 7 0 13t0 13M80 58q-7 7 0 13t0 13M102 58q-7 7 0 13t0 13" fill="none" stroke={B} strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  printer: (
    <>
      <rect x="40" y="6" width="52" height="30" rx="2" fill={P} />
      <rect x="18" y="30" width="96" height="40" rx="8" fill={I} />
      <rect x="36" y="54" width="60" height="32" rx="2" fill={P} />
      <path d="M44 64h34M44 72h44" stroke={K} strokeWidth="3.500" strokeLinecap="round" />
      <circle cx="101" cy="42" r="4" fill={M} />
      <rect x="44" y="14" width="44" height="14" fill={A} />
    </>
  ),
  palette: (
    <>
      <path d="M62 14q46 0 46 34 0 18-20 17-12-1-10 8 1 11-14 11Q16 84 16 50q0-36 46-36Z" fill="#d9a873" />
      <circle cx="42" cy="36" r="7" fill={C} />
      <circle cx="64" cy="28" r="7" fill={Y} />
      <circle cx="86" cy="38" r="7" fill={M} />
      <circle cx="34" cy="57" r="7" fill={B} />
      <circle cx="54" cy="66" r="6" fill={P} />
      <path d="M116 6 78 58l-6 4 2-8L110 3Z" fill={G} />
    </>
  ),
  tooth: (
    <>
      <path d="M40 10q12-4 26 3 14-7 26-3 14 6 10 28-3 14-7 22-4 26-13 26-7 0-8-16-1-9-8-9t-8 9q-1 16-8 16-9 0-13-26-4-8-7-22-4-22 10-28Z" fill={P} />
      <path d="M36 26q1-9 10-9" fill="none" stroke={K} strokeWidth="4" strokeLinecap="round" />
      <path d="M100 58l3 6 6 3-6 3-3 6-3-6-6-3 6-3Z" fill={A} />
    </>
  ),
  ticket: (
    <>
      <g transform="rotate(-12 66 50)">
        <path d="M16 28h100v13a8 8 0 0 0 0 16v13H16V57a8 8 0 0 0 0-16Z" fill={A} />
        <path d="M88 30v40" stroke={P} strokeWidth="3" strokeDasharray="4 5" />
        <path d="M28 42h40M28 52h28" stroke={P} strokeWidth="5" strokeLinecap="round" />
      </g>
    </>
  ),
  chess: (
    <>
      <rect x="66" y="52" width="46" height="34" rx="5" fill={P} />
      <circle cx="78" cy="62" r="4" fill={C} />
      <circle cx="100" cy="62" r="4" fill={C} />
      <circle cx="89" cy="70" r="4" fill={C} />
      <circle cx="78" cy="79" r="4" fill={C} />
      <circle cx="100" cy="79" r="4" fill={C} />
      <circle cx="42" cy="20" r="13" fill={G} />
      <path d="M32 34h20l-4 8q2 18 10 30H26q8-12 10-30Z" fill={G} />
      <rect x="20" y="72" width="44" height="12" rx="4" fill={I} />
    </>
  ),
} as const;

export type ArtId = keyof typeof ART;

/** Категория или её раздел → рисунок. Услуги — «s:<id>», доска — «<рубрика>» или «<рубрика>/<раздел>». */
const MAP: Record<string, ArtId> = {
  services: "roller", realty: "house", transport: "car", jobs: "briefcase", home: "armchair", electronics: "devices", personal: "tshirt", hobby: "bike", animals: "cat", business: "shop",
  "s:repair": "roller", "s:handyman": "hammer", "s:plumber": "faucet", "s:electrician": "bulb", "s:cleaning": "spray", "s:appliances": "washer", "s:furniture": "armchair", "s:moving": "truck", "s:aircon": "fan", "s:inspection": "house",
  "s:nanny": "blocks", "s:tutor": "books", "s:speech": "bubbles", "s:languages": "bubbles", "s:music": "guitar",
  "s:doctor": "medkit", "s:dentist": "tooth", "s:psychologist": "bubbles", "s:massage": "stones",
  "s:vet": "cat", "s:petsitter": "dog", "s:groomer": "dog", "s:dogtrainer": "dog",
  "s:beauty": "lipstick", "s:tattoo": "palette", "s:fitness": "dumbbell",
  "s:lawyer": "stamp", "s:notary": "stamp", "s:accountant": "calc", "s:translator": "bubbles", "s:realtor": "key", "s:photo": "camera", "s:it": "laptop",
  "s:events": "balloons", "s:transfer": "car", "s:autoservice": "tire", "s:print3d": "printer", "s:print": "printer", "s:food": "cake", "s:art": "palette",
  "transport/cars": "car", "transport/moto": "scooter", "transport/trucks": "truck", "transport/water": "boat", "transport/parts": "tire", "transport/tires": "tire",
  "electronics/phones": "phone", "electronics/laptops": "laptop", "electronics/computers": "devices", "electronics/tablets": "phone", "electronics/tv": "tv", "electronics/games": "gamepad", "electronics/photo": "camera", "electronics/gadgets": "watch",
  "home/furniture": "armchair", "home/appliances": "washer", "home/kitchen": "pan", "home/decor": "lamp", "home/repair": "hammer", "home/plants": "plant", "home/food": "fruit",
  "personal/women": "dress", "personal/men": "tshirt", "personal/shoes": "sneaker", "personal/bags": "bag", "personal/kidswear": "tshirt", "personal/kids": "blocks", "personal/beauty": "lipstick",
  "hobby/bikes": "bike", "hobby/sport": "dumbbell", "hobby/camping": "tent", "hobby/music": "guitar", "hobby/books": "books", "hobby/collect": "stamp", "hobby/boardgames": "chess", "hobby/tickets": "ticket",
  "animals/dogs": "dog", "animals/cats": "cat", "animals/otherpets": "plant", "animals/petgoods": "bag",
  "jobs/vacancies": "briefcase", "jobs/resumes": "stamp",
  "business/equipment": "gear", "business/ready": "shop",
  "r:rent": "key", "r:sale": "house", "r:daily": "suitcase", "r:pledge": "coins", "r:projects": "tower", "r:house": "house", "r:shop": "shop", "r:land": "plant",
};
export const artOf = (key: string): ArtId | undefined => MAP[key];

export function CatArt({ id, className = "" }: { id: string; className?: string }) {
  const a = MAP[id] ?? (id in ART ? (id as ArtId) : undefined);
  if (!a) return null;
  return (
    <svg viewBox="0 0 120 84" className={className} aria-hidden focusable="false" preserveAspectRatio="xMaxYMax meet">
      {ART[a]}
    </svg>
  );
}
export const ART_IDS = Object.keys(ART) as ArtId[];
