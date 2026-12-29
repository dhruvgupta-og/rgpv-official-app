import React from "react";

/** The home page's picture: a study desk at night with a lamp, books and tea. Web only. */
export function DeskScene() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 400"
      preserveAspectRatio="xMidYMax slice"
      style={{ display: "block", width: "100%", height: "clamp(230px, 28vw, 430px)" }}
    >
      <defs>
        <linearGradient id="desk-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF3B0" stopOpacity=".62" />
          <stop offset="1" stopColor="#FFF3B0" stopOpacity=".16" />
        </linearGradient>
      </defs>
      <path d="M812 108L560 340h520L904 108z" fill="url(#desk-beam)" />
      <rect y="336" width="1440" height="64" fill="#7C3F2C" />
      <rect y="336" width="1440" height="12" fill="#B4623F" />
      <ellipse cx="820" cy="343" rx="262" ry="6" fill="#FFE9A0" />
      <path d="M1020 336h96v-12h-96z" fill="#D9472B" />
      <path d="M1068 326V150L884 74" fill="none" stroke="#FF7A59" strokeWidth="13" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="1068" cy="150" r="13" fill="#FFB199" />
      <path d="M832 52l76 12 22 58-128-20z" fill="#FF7A59" />
      <path d="M880 60l28 4 22 58-40-6z" fill="#D9472B" />
      <ellipse cx="864" cy="112" rx="50" ry="9" transform="rotate(9 864 112)" fill="#FFF9D6" />
      <path d="M700 336q56-34 120-10 64-24 120 10z" fill="#FFFDF2" />
      <path d="M820 326q64-24 120 10H820z" fill="#E9E4C8" />
      <path d="M726 326q44-18 82-4M738 332q36-10 70-3M834 322q42-15 82 4M836 329q36-9 70 3" stroke="#0E3B38" strokeWidth="2.5" fill="none" />
      <g>
        <rect x="452" y="306" width="190" height="30" rx="4" fill="#2E8C7F" />
        <rect x="470" y="276" width="160" height="30" rx="4" fill="#F4C9B8" />
        <rect x="446" y="248" width="176" height="28" rx="4" fill="#D9472B" />
        <rect x="478" y="222" width="134" height="26" rx="4" fill="#BFE3D3" />
        <path d="M470 306v30M490 276v30M466 248v28M496 222v26" stroke="#0E3B38" strokeOpacity=".5" strokeWidth="7" />
      </g>
      <path d="M1160 270h66v46a20 20 0 0 1-20 20h-26a20 20 0 0 1-20-20z" fill="#BFE3D3" />
      <path d="M1204 270h22v46a20 20 0 0 1-20 20h-10z" fill="#7FB8A6" />
      <path d="M1226 282h10a14 14 0 0 1 0 30h-10" fill="none" stroke="#7FB8A6" strokeWidth="8" />
      <path d="M1180 256q-10-14 0-28t0-28M1202 256q-10-14 0-28t0-28" fill="none" stroke="#BFE3D3" strokeOpacity=".5" strokeWidth="4" />
      <rect x="150" y="30" width="210" height="236" fill="#071F22" />
      <circle cx="296" cy="94" r="30" fill="#FFF3B0" />
      <circle cx="284" cy="86" r="27" fill="#071F22" />
      <g fill="#FFF3B0">
        <circle cx="190" cy="70" r="3" />
        <circle cx="226" cy="116" r="2.5" />
        <circle cx="200" cy="158" r="2" />
        <circle cx="322" cy="160" r="2.5" />
      </g>
      <path d="M150 266v-42h34v-26h40v34h42v-20h36v28h58v26z" fill="#12474A" />
      <g fill="#FFE9A0">
        <rect x="192" y="208" width="8" height="10" />
        <rect x="208" y="224" width="8" height="10" />
        <rect x="278" y="222" width="8" height="10" />
        <rect x="320" y="250" width="8" height="8" />
      </g>
      <path d="M150 30h210v236H150zM255 30v236M150 148h210" fill="none" stroke="#2E8C7F" strokeWidth="10" />
    </svg>
  );
}
