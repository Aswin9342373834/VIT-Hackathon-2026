import { Component } from '@angular/core';

@Component({
  selector: 'app-governance-backdrop',
  standalone: true,
  template: `
    <div
      class="pointer-events-none fixed inset-0 overflow-hidden select-none"
      aria-hidden="true"
      style="background: linear-gradient(170deg, #8DBCEB 0%, #C7E4F8 52%, #E5F3FD 100%);"
    >
      <!-- Soft atmospheric sky clouds -->
      <div
        class="absolute -top-24 left-[12%] h-80 w-[30rem] rounded-full blur-3xl opacity-65"
        style="background: radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0) 72%);"
      ></div>
      <div
        class="absolute top-6 right-[8%] h-72 w-96 rounded-full blur-3xl opacity-55"
        style="background: radial-gradient(circle, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0) 70%);"
      ></div>
      <div
        class="absolute top-1/3 left-1/2 -translate-x-1/2 h-64 w-[36rem] rounded-full blur-3xl opacity-40"
        style="background: radial-gradient(circle, rgba(83,245,229,0.28) 0%, rgba(255,255,255,0) 72%);"
      ></div>

      <!-- Full-screen scenic government secretariat & lush tree line -->
      <svg
        viewBox="0 0 1440 520"
        preserveAspectRatio="xMidYMax slice"
        class="absolute bottom-0 left-0 w-full h-[58vh] min-h-[340px] max-h-[560px]"
        fill="none"
      >
        <defs>
          <linearGradient id="skyReadability" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#C7E4F8" stop-opacity="0.1" />
            <stop offset="100%" stop-color="#8DBCEB" stop-opacity="0.45" />
          </linearGradient>
          <linearGradient id="buildingStone" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.72" />
            <stop offset="100%" stop-color="#A7CBEB" stop-opacity="0.78" />
          </linearGradient>
          <linearGradient id="buildingShade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#6998C7" stop-opacity="0.55" />
            <stop offset="100%" stop-color="#073B70" stop-opacity="0.45" />
          </linearGradient>
        </defs>

        <!-- Distant horizon mist -->
        <rect x="0" y="180" width="1440" height="340" fill="url(#skyReadability)" />

        <!-- Secretariat / Civic Architecture Complex -->
        <g opacity="0.62">
          <!-- Central Dome & Drum -->
          <path d="M625 225 C625 148, 670 112, 720 112 C770 112, 815 148, 815 225 Z" fill="url(#buildingStone)" />
          <rect x="716" y="72" width="8" height="42" rx="4" fill="#092D59" fill-opacity="0.45" />
          <circle cx="720" cy="68" r="6" fill="#00BFA6" fill-opacity="0.7" />
          <rect x="605" y="220" width="230" height="34" rx="4" fill="url(#buildingShade)" />

          <!-- Central Portico & Colonnade -->
          <rect x="530" y="254" width="380" height="145" fill="url(#buildingStone)" />
          <polygon points="595,254 720,214 845,254" fill="#FFFFFF" fill-opacity="0.75" />
          <!-- Side Wings -->
          <rect x="210" y="278" width="320" height="121" fill="url(#buildingStone)" />
          <rect x="910" y="278" width="320" height="121" fill="url(#buildingStone)" />
          <rect x="90" y="305" width="120" height="94" fill="url(#buildingShade)" />
          <rect x="1230" y="305" width="120" height="94" fill="url(#buildingShade)" />

          <!-- Windows / Pillared Arches -->
          <g fill="#073B70" fill-opacity="0.28">
            <rect x="560" y="276" width="16" height="48" rx="8" />
            <rect x="596" y="276" width="16" height="48" rx="8" />
            <rect x="632" y="276" width="16" height="48" rx="8" />
            <rect x="668" y="276" width="16" height="48" rx="8" />
            <rect x="712" y="270" width="16" height="58" rx="8" />
            <rect x="756" y="276" width="16" height="48" rx="8" />
            <rect x="792" y="276" width="16" height="48" rx="8" />
            <rect x="828" y="276" width="16" height="48" rx="8" />
            <rect x="864" y="276" width="16" height="48" rx="8" />
            <!-- Wing windows -->
            <rect x="245" y="298" width="14" height="32" rx="7" />
            <rect x="285" y="298" width="14" height="32" rx="7" />
            <rect x="325" y="298" width="14" height="32" rx="7" />
            <rect x="365" y="298" width="14" height="32" rx="7" />
            <rect x="405" y="298" width="14" height="32" rx="7" />
            <rect x="445" y="298" width="14" height="32" rx="7" />
            <rect x="975" y="298" width="14" height="32" rx="7" />
            <rect x="1015" y="298" width="14" height="32" rx="7" />
            <rect x="1055" y="298" width="14" height="32" rx="7" />
            <rect x="1095" y="298" width="14" height="32" rx="7" />
            <rect x="1135" y="298" width="14" height="32" rx="7" />
            <rect x="1175" y="298" width="14" height="32" rx="7" />
          </g>
        </g>

        <!-- Lush Green Trees Framing the Grounds -->
        <g opacity="0.65">
          <circle cx="70" cy="390" r="52" fill="#2E7D6B" />
          <circle cx="135" cy="398" r="46" fill="#3A9679" />
          <circle cx="205" cy="404" r="38" fill="#246B5C" />
          <circle cx="315" cy="410" r="30" fill="#3A9679" />
          <circle cx="1125" cy="410" r="32" fill="#3A9679" />
          <circle cx="1235" cy="402" r="42" fill="#246B5C" />
          <circle cx="1310" cy="395" r="50" fill="#3A9679" />
          <circle cx="1385" cy="388" r="55" fill="#2E7D6B" />
        </g>

        <!-- Decorative Curved Teal & Deep Navy Bottom Waves -->
        <path
          d="M0 392 C290 330, 560 442, 900 384 C1150 342, 1320 394, 1440 368 L1440 520 L0 520 Z"
          fill="#00BFA6"
          fill-opacity="0.45"
        />
        <path
          d="M0 424 C340 482, 690 362, 1040 420 C1235 452, 1355 412, 1440 398 L1440 520 L0 520 Z"
          fill="#073B70"
          fill-opacity="0.82"
        />
        <path
          d="M0 452 C380 404, 740 492, 1110 442 C1280 418, 1375 442, 1440 434 L1440 520 L0 520 Z"
          fill="#092D59"
          fill-opacity="0.96"
        />

        <!-- Government Architecture Line-Art Decoration (Bottom-Left) -->
        <g stroke="#53F5E5" stroke-opacity="0.55" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="hidden sm:inline">
          <path d="M46 504 V466 H78 V452 C78 430, 96 418, 116 418 C136 418, 154 430, 154 452 V466 H186 V504" />
          <line x1="116" y1="402" x2="116" y2="418" />
          <circle cx="116" cy="399" r="3" />
          <line x1="62" y1="478" x2="62" y2="504" />
          <line x1="92" y1="472" x2="92" y2="504" />
          <line x1="116" y1="472" x2="116" y2="504" />
          <line x1="140" y1="472" x2="140" y2="504" />
          <line x1="170" y1="478" x2="170" y2="504" />
        </g>
      </svg>

      <!-- Subtle readability overlay -->
      <div
        class="absolute inset-0"
        style="background: linear-gradient(180deg, rgba(199,228,248,0.22) 0%, rgba(141,188,235,0.14) 65%, rgba(9,45,89,0.18) 100%);"
      ></div>

      <!-- Bottom-Right Governance Caption -->
      <div class="hidden sm:flex items-center gap-2 absolute bottom-4 right-6 text-xs font-medium tracking-wider text-[#C7E4F8]/90">
        <span class="h-1.5 w-6 rounded-full bg-[#00BFA6]"></span>
        <span>Governance Made Smarter</span>
      </div>
    </div>
  `,
})
export class GovernanceBackdropComponent {}
