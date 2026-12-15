'use client';

const ENSO_MAIN_BODY =
  'M94.9 28.6Q99 31.1 100.8 32.7Q102.7 34.2 104.2 36.1Q105.7 38 106.8 40.1Q107.8 42.3 108.5 44.6Q109.2 46.9 109.7 49.3Q110.1 51.7 110.3 54.1Q110.5 56.5 110.5 58.9Q110.6 61.3 110.3 63.6Q110.1 66 109.5 68.3Q108.9 70.7 108.1 72.9Q107.3 75.1 106.3 77.3Q105.4 79.4 104.3 81.5Q103.2 83.6 102 85.5Q100.8 87.5 99.3 89.3Q97.8 91.1 96.2 92.8Q94.5 94.4 92.8 95.9Q91 97.4 89.2 98.8Q87.4 100.1 85.4 101.3Q83.4 102.4 81.3 103.3Q79.1 104.2 76.9 104.8Q74.8 105.5 72.6 106Q70.4 106.6 68.2 107.1Q66 107.6 63.7 107.8Q61.4 108 59.1 107.9Q56.9 107.8 54.6 107.4Q52.4 107.1 50.2 106.7Q48 106.2 45.9 105.5Q43.7 104.7 41.8 103.7Q39.8 102.6 38 101.3Q36.1 100 34.4 98.5Q32.7 97.1 31.1 95.7Q29.4 94.3 27.9 92.8Q26.3 91.3 24.9 89.6Q23.5 87.9 22.4 86.1Q21.3 84.2 20.3 82.3Q19.3 80.3 18.5 78.3Q17.6 76.4 16.9 74.3Q16.2 72.3 15.8 70.2Q15.4 68.1 15.3 65.9Q15.1 63.8 15.1 61.7Q15.1 59.6 15.1 57.5Q15.1 55.3 15.2 53.1Q15.3 51 15.8 48.9Q16.2 46.7 17 44.7Q17.8 42.7 18.8 40.8Q19.7 38.8 20.8 36.9Q21.8 35 23 33.3Q24.2 31.5 25.7 29.9Q27.2 28.3 28.8 26.9Q30.4 25.5 32.1 24.1Q33.8 22.8 35.5 21.5Q37.2 20.1 39 18.9Q40.9 17.6 42.9 16.7Q44.9 15.8 47 15.3Q49.2 14.7 51.4 14.3Q53.5 13.9 53.5 13.9Q53.5 13.9 51.4 14.3Q49.2 14.7 47.1 15.3Q45 16 42.9 16.8Q40.8 17.5 38.8 18.5Q36.9 19.5 35.1 20.9Q33.4 22.2 31.9 23.8Q30.3 25.3 28.9 27Q27.5 28.6 26.2 30.3Q24.9 32 23.7 33.8Q22.5 35.5 21.6 37.4Q20.6 39.3 20 41.3Q19.3 43.3 18.9 45.3Q18.4 47.4 18 49.5Q17.7 51.5 17.5 53.5Q17.4 55.5 17.5 57.5Q17.6 59.6 17.9 61.6Q18.1 63.6 18.5 65.5Q18.9 67.5 19.3 69.5Q19.6 71.4 20.1 73.3Q20.6 75.2 21.4 77.1Q22.2 78.9 23.2 80.7Q24.2 82.4 25.4 84Q26.5 85.6 27.8 87.2Q29 88.8 30.4 90.2Q31.8 91.6 33.4 92.8Q35 94.1 36.7 95.1Q38.4 96.1 40.1 97Q41.9 98 43.8 98.8Q45.6 99.6 47.5 100.3Q49.4 101 51.3 101.4Q53.3 101.8 55.3 101.9Q57.3 102.1 59.3 102Q61.3 102 63.3 101.8Q65.2 101.7 67.2 101.3Q69.1 101 71 100.3Q72.9 99.7 74.7 98.9Q76.5 98.1 78.3 97.2Q80 96.3 81.7 95.3Q83.4 94.3 85 93.2Q86.5 92 87.9 90.6Q89.3 89.2 90.5 87.7Q91.8 86.1 92.9 84.5Q94 82.9 95 81.3Q96 79.6 96.8 77.8Q97.7 76.1 98.3 74.3Q98.9 72.4 99.4 70.6Q99.9 68.7 100.3 66.8Q100.7 64.9 101 63Q101.2 61 101.3 59Q101.3 57.1 101.1 55.2Q100.9 53.2 100.6 51.3Q100.2 49.3 99.7 47.5Q99.1 45.6 98.4 43.7Q97.8 41.8 97.2 39.8Q96.5 37.9 95.8 35.9Q95.2 33.9 94.3 31.9L93.5 29.8Z';

const BRISTLE_OUTER_TAIL =
  'M13.4 56.7Q13.5 52.5 14.1 50.5Q14.7 48.5 15.3 46.5Q15.9 44.5 16.4 42.5Q16.9 40.4 17.7 38.5Q18.5 36.5 19.6 34.6Q20.6 32.8 21.9 31Q23.2 29.3 24.6 27.8Q26.1 26.2 27.7 24.8Q29.3 23.4 31 22Q32.6 20.7 34.2 19.3Q35.8 17.8 37.7 16.8Q39.6 15.7 41.7 14.8Q43.7 14 45.7 13.2Q47.7 12.4 49.9 12.2Q52.1 12 54.3 11.7Q56.4 11.4 58.6 10.9Q60.8 10.4 63 10.6L65.2 10.8';

const BRISTLE_CENTER_TAIL =
  'M19.9 42.2Q21 38.5 21.8 36.8Q22.5 35 23.8 33.6Q25.1 32.2 26.4 30.8Q27.6 29.3 29.1 28.1Q30.5 26.8 31.9 25.6Q33.4 24.4 34.9 23.2Q36.4 22 38 21.1Q39.7 20.1 41.4 19.1Q43 18.2 44.9 17.8Q46.7 17.3 48.6 17.1Q50.5 16.9 52.3 16.2Q54.1 15.5 56 15.3Q57.9 15 59.8 15.1Q61.8 15.2 63.7 15.1Q65.6 15.1 67.4 15.6L69.3 16.2';

const BRISTLE_INNER_TAIL =
  'M18.1 51.1Q19.3 47.7 20.1 46.2Q21 44.6 21.6 43Q22.3 41.4 23 39.8Q23.7 38.2 24.9 36.9Q26 35.5 27 34Q28 32.6 29.2 31.4Q30.4 30.2 32 29.4Q33.7 28.6 35 27.5Q36.2 26.3 37.5 25.2Q38.9 24.1 40.5 23.4Q42 22.7 43.6 22Q45.2 21.4 46.9 21.1Q48.6 20.8 50.3 20.5Q51.9 20.2 53.5 19.9Q55.2 19.7 56.9 19.6L58.6 19.6';

const BRISTLE_BELLY_STRAY =
  'M107.2 71.8Q105.3 77.4 104.2 80.2Q103.1 82.9 101.7 85.6Q100.3 88.2 98.4 90.6Q96.5 92.9 94.5 95.1Q92.5 97.3 90 98.9Q87.4 100.6 84.8 101.9Q82.1 103.3 79.5 104.9Q76.9 106.6 74.1 107.4Q71.2 108.3 68.2 108.8Q65.2 109.2 62.2 109.5Q59.1 109.7 56.1 109.3Q53.1 108.8 50.2 108.2Q47.2 107.6 44.3 106.8Q41.4 106 38.6 104.8Q35.8 103.7 33.1 102.2L30.4 100.7';

const BRISTLE_ENTRY_WHISKER =
  'M85.9 26.9Q87.9 28.8 88.7 30Q89.4 31.2 90.5 32.1Q91.5 33 92.3 34.1Q93 35.3 93.8 36.5Q94.5 37.6 95 38.9Q95.5 40.2 96.3 41.3Q97.2 42.3 97.9 43.5Q98.6 44.7 98.7 46.2Q98.7 47.6 99.2 48.9L99.6 50.1';

const FEIBAI_SCRATCH_1 =
  'M69.6 105Q64.6 105.8 62.1 105.9Q59.6 106 57.1 105.8Q54.6 105.7 52.2 104.9Q49.8 104.1 47.4 103.5Q45 103 42.5 102.3Q40.1 101.7 38 100.3Q35.9 98.9 33.9 97.5Q31.8 96.1 30 94.4Q28.1 92.7 26.6 90.8Q25.1 88.8 23.6 86.8Q22 84.9 20.6 82.8Q19.3 80.7 18.1 78.5Q17 76.3 16.3 73.9Q15.6 71.5 15.5 69Q15.4 66.5 15.1 64L14.7 61.6';

const FEIBAI_SCRATCH_2 =
  'M30.5 92.8Q27.6 89.4 26.5 87.6Q25.3 85.7 23.7 84.1Q22.1 82.5 21 80.6Q19.9 78.7 19.2 76.6Q18.5 74.5 17.8 72.4Q17 70.3 16.8 68.1Q16.6 65.9 16.5 63.7Q16.3 61.5 16.1 59.3Q16 57.1 16.1 54.9Q16.3 52.7 16.6 50.5Q16.9 48.3 17.9 46.3Q18.9 44.2 19.9 42.3Q21 40.3 21.8 38.3Q22.6 36.2 24 34.4Q25.3 32.6 26.7 30.9L28.1 29.2';

const FEIBAI_SCRATCH_3 =
  'M102.9 72.3Q101.5 76.3 100.4 78.2Q99.3 80 98.5 82Q97.7 84 96.5 85.8Q95.3 87.6 93.9 89.3Q92.6 90.9 90.8 92.2Q89.1 93.4 87.5 94.8Q85.9 96.3 84.2 97.5Q82.4 98.8 80.5 99.8Q78.6 100.9 76.5 101.5Q74.4 102 72.4 102.6Q70.4 103.2 68.3 103.7L66.2 104.2';

const FEIBAI_SCRATCH_4 =
  'M18.3 76.8Q17.1 71.8 16.3 69.3Q15.5 66.8 15.2 64.2Q14.8 61.6 14.9 59Q14.9 56.3 15.6 53.8Q16.2 51.2 16.8 48.7Q17.3 46.1 18.1 43.6Q18.9 41.1 20.1 38.8Q21.3 36.4 23 34.4Q24.7 32.4 26.4 30.5Q28.2 28.6 30 26.8Q31.9 24.9 34 23.3L36.1 21.7';

const HALO_ARC_1 =
  'M113.8 52.4Q114.1 59.6 113.8 63.2Q113.4 66.7 112.8 70.2Q112.3 73.7 110.9 77Q109.5 80.2 108 83.3Q106.4 86.5 104.7 89.7Q103 92.8 100.7 95.4Q98.3 98.1 95.7 100.5Q93 102.9 90 104.9Q87.1 106.9 83.8 108.3Q80.5 109.6 77.2 110.7Q73.8 111.8 70.3 112.6Q66.9 113.4 63.4 113.8Q59.8 114.1 56.3 113.9Q52.7 113.7 49.2 113Q45.7 112.2 42.4 111Q39 109.8 35.9 108Q32.8 106.2 29.9 104.3L27 102.3';

const HALO_ARC_2 =
  'M7.9 71.1Q7.1 65.2 6.5 62.2Q6 59.2 6.3 56.2Q6.6 53.2 7.2 50.3Q7.8 47.3 9 44.5Q10.2 41.7 11.4 39Q12.6 36.3 13.8 33.5Q14.9 30.7 16.7 28.3Q18.5 25.9 20.5 23.6Q22.5 21.4 25.1 19.8Q27.6 18.2 30.1 16.4Q32.5 14.7 35 13.1Q37.5 11.5 40.3 10.3Q43 9.1 45.9 8.3L48.8 7.4';

export function EnsoBrushRing() {
  return (
    <svg
      className="enso-ring-svg"
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="ink-cursor-enso-grad"
          x1="98"
          y1="24"
          x2="46"
          y2="14"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#f7f4ec" stopOpacity="0.96" />
          <stop offset="48%" stopColor="#ece7da" stopOpacity="0.9" />
          <stop offset="82%" stopColor="#ded8c8" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#d4cebe" stopOpacity="0.46" />
        </linearGradient>

        <linearGradient
          id="ink-cursor-bristle-grad"
          x1="16"
          y1="56"
          x2="68"
          y2="12"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#f2efe7" stopOpacity="0.78" />
          <stop offset="65%" stopColor="#e5e0d2" stopOpacity="0.46" />
          <stop offset="100%" stopColor="#dad4c5" stopOpacity="0.06" />
        </linearGradient>

        <mask id="ink-cursor-feibai-mask">
          <rect width="120" height="120" fill="white" />
          <path
            d={FEIBAI_SCRATCH_1}
            stroke="black"
            strokeWidth="1.35"
            strokeLinecap="round"
            strokeOpacity="0.82"
          />
          <path
            d={FEIBAI_SCRATCH_2}
            stroke="black"
            strokeWidth="1.05"
            strokeLinecap="round"
            strokeOpacity="0.74"
          />
          <path
            d={FEIBAI_SCRATCH_3}
            stroke="black"
            strokeWidth="0.9"
            strokeLinecap="round"
            strokeOpacity="0.56"
          />
          <path
            d={FEIBAI_SCRATCH_4}
            stroke="black"
            strokeWidth="0.85"
            strokeLinecap="round"
            strokeOpacity="0.65"
          />
        </mask>
      </defs>

      <g className="enso-halo-layer">
        <path
          d={HALO_ARC_1}
          stroke="#f2efe7"
          strokeWidth="0.7"
          strokeLinecap="round"
          strokeOpacity="0.34"
        />
        <path
          d={HALO_ARC_2}
          stroke="#f2efe7"
          strokeWidth="0.6"
          strokeLinecap="round"
          strokeOpacity="0.24"
        />
      </g>

      <g className="enso-brush-layer">
        <path
          d={ENSO_MAIN_BODY}
          fill="url(#ink-cursor-enso-grad)"
          mask="url(#ink-cursor-feibai-mask)"
        />
        <path
          d={BRISTLE_OUTER_TAIL}
          stroke="url(#ink-cursor-bristle-grad)"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <path
          d={BRISTLE_CENTER_TAIL}
          stroke="url(#ink-cursor-bristle-grad)"
          strokeWidth="0.95"
          strokeLinecap="round"
        />
        <path
          d={BRISTLE_INNER_TAIL}
          stroke="url(#ink-cursor-bristle-grad)"
          strokeWidth="0.85"
          strokeLinecap="round"
          strokeOpacity="0.72"
        />
        <path
          d={BRISTLE_BELLY_STRAY}
          stroke="#f2efe7"
          strokeWidth="0.9"
          strokeLinecap="round"
          strokeOpacity="0.46"
        />
        <path
          d={BRISTLE_ENTRY_WHISKER}
          stroke="#f2efe7"
          strokeWidth="0.85"
          strokeLinecap="round"
          strokeOpacity="0.52"
        />
        <circle cx="74.2" cy="14.6" r="1.15" fill="#f2efe7" fillOpacity="0.7" />
        <circle cx="79.1" cy="18.2" r="0.65" fill="#f2efe7" fillOpacity="0.48" />
        <circle cx="69.4" cy="9.9" r="0.72" fill="#f2efe7" fillOpacity="0.42" />
        <circle cx="99.4" cy="25.8" r="0.9" fill="#f2efe7" fillOpacity="0.58" />
        <circle cx="104.6" cy="30.6" r="0.55" fill="#f2efe7" fillOpacity="0.38" />
      </g>
    </svg>
  );
}

export function EnsoInkCore() {
  return (
    <svg
      className="enso-core-svg"
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
    >
      <g className="enso-eye-aperture">
        <path
          d="M9.5 24Q24 14.5 38.5 24Q24 33.5 9.5 24Z"
          fill="#050505"
          fillOpacity="0.46"
        />
        <path
          d="M6.5 24C13 13.8 35 13.8 41.5 24C35 16.9 13 16.9 6.5 24Z"
          fill="#f4f0e6"
          fillOpacity="0.94"
        />
        <path
          d="M6.5 24C13 34.2 35 34.2 41.5 24C35 31.1 13 31.1 6.5 24Z"
          fill="#f4f0e6"
          fillOpacity="0.82"
        />
        <circle
          className="enso-eye-iris"
          cx="24"
          cy="24"
          r="5.5"
          stroke="#f2efe7"
          strokeOpacity="0.6"
          strokeWidth="0.85"
        />
        <circle
          className="enso-eye-pupil"
          cx="24"
          cy="24"
          r="2.7"
          fill="#f2efe7"
          fillOpacity="0.94"
        />
        <circle
          className="enso-eye-glint"
          cx="24"
          cy="24"
          r="1.15"
          fill="#c25241"
        />
      </g>
      <circle cx="24" cy="10.8" r="0.72" fill="#f2efe7" fillOpacity="0.5" />
      <circle cx="24" cy="37.2" r="0.72" fill="#f2efe7" fillOpacity="0.5" />
    </svg>
  );
}
