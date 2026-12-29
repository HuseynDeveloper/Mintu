/**
 * Layered SVG Mintu Pet Renderer
 * Faithfully recreates the character sheet (Image A) as separate transformable
 * SVG groups driven by CSS variables and hardware-accelerated transforms.
 */

import type { PetPose, PetAccessory } from "./types.ts";

export class PetRenderer {
  public readonly container: HTMLElement;
  public readonly svg: SVGSVGElement;

  // Cached DOM elements for 60fps transform manipulation
  private elBody!: SVGGElement;
  private elBelly!: SVGGElement;
  private elHead!: SVGGElement;
  private elLeftEar!: SVGGElement;
  private elRightEar!: SVGGElement;
  private elLeftArm!: SVGGElement;
  private elRightArm!: SVGGElement;
  private elLeftFoot!: SVGGElement;
  private elRightFoot!: SVGGElement;
  private elTail!: SVGGElement;
  private elShadow!: SVGEllipseElement;

  // Eyes and facial features
  private elLeftPupil!: SVGGElement;
  private elRightPupil!: SVGGElement;
  private elLeftNormalEye!: SVGGElement;
  private elRightNormalEye!: SVGGElement;
  private elLeftHappyEye!: SVGPathElement;
  private elRightHappyEye!: SVGPathElement;
  private elLeftAlertEye!: SVGGElement;
  private elRightAlertEye!: SVGGElement;
  private elLeftSleepEye!: SVGPathElement;
  private elRightSleepEye!: SVGPathElement;

  // Mouth shapes
  private elMouthSmile!: SVGPathElement;
  private elMouthOpen!: SVGGElement;
  private elMouthO!: SVGGElement;
  private elMouthSleep!: SVGPathElement;
  private elMouthFlat!: SVGPathElement;

  // Accessories
  private elAccHeadphones!: SVGGElement;
  private elAccGlasses!: SVGGElement;
  private elAccWinterHat!: SVGGElement;
  private elAccCoffeeCup!: SVGGElement;
  private elAccDetectiveHat!: SVGGElement;
  private elAccWizardHat!: SVGGElement;
  private elAccGoldenCrown!: SVGGElement;
  private elAccSunglasses!: SVGGElement;
  private elAccPopcorn!: SVGGElement;
  private elAccPartyHat!: SVGGElement;
  private elAccBrush!: SVGGElement;
  private elAccLaptopWindows!: SVGGElement;
  private elAccLaptopMacos!: SVGGElement;
  private elAccSleepZ!: SVGGElement;
  private elAccThinkDots!: SVGGElement;
  private elAccQuestion!: SVGGElement;
  private elAccMusicNotes!: SVGGElement;
  private elAccSparkles!: SVGGElement;
  private elAccUmbrella!: SVGGElement;
  private elAccScarf!: SVGGElement;
  private elAccNightcap!: SVGGElement;
  private elAccShhh!: SVGGElement;
  private elAccBatteryLow!: SVGGElement;
  private elAccStudyBuddy!: SVGGElement;
  private elCustomPngImg!: SVGImageElement;
  private elVectorContour!: SVGGElement;

  private isPillMode: boolean = false;

  constructor(isPillMode: boolean = false) {
    this.isPillMode = isPillMode;
    this.container = document.createElement("div");
    this.container.className = `mintu-pet-container ${isPillMode ? "pill-mode" : "full-mode"}`;
    this.svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    this.initSvg();
    this.container.appendChild(this.svg);
  }

  private initSvg(): void {
    const s = this.svg;
    s.setAttribute("viewBox", "0 0 160 160");
    s.setAttribute("class", "mintu-pet-svg");
    s.setAttribute("xmlns", "http://www.w3.org/2000/svg");

    s.innerHTML = `
      <defs>
        <!-- Soft head specular gradient -->
        <linearGradient id="headHighlightGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.32" />
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0.0" />
        </linearGradient>
        <!-- Ground shadow gradient -->
        <radialGradient id="shadowGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="var(--pet-ground-shadow, rgba(45,62,54,0.22))" />
          <stop offset="100%" stop-color="var(--pet-ground-shadow, rgba(45,62,54,0.0))" />
        </radialGradient>
      </defs>

      <!-- Layer 1: Ground Shadow (Free mode) -->
      <ellipse id="pet-shadow" cx="80" cy="147" rx="38" ry="7" fill="url(#shadowGrad)" />

      <!-- Layer 2: Curly Spiral Tail (behind body) -->
      <g id="pet-tail" style="transform-origin: 122px 115px;">
        <path d="M 122,118 C 132,122 142,118 140,108 C 138,98 126,100 128,110 C 130,116 136,116 137,112"
              fill="var(--pet-body)" stroke="var(--pet-outline)" stroke-width="3.5"
              stroke-linecap="round" stroke-linejoin="round" />
      </g>

      <!-- Layer 3: Tiny Feet (behind/under body) -->
      <g id="pet-left-foot" style="transform-origin: 63px 136px;">
        <path d="M 54,136 C 54,144 58,146 64,146 C 70,146 74,144 74,136 Z"
              fill="var(--pet-body)" stroke="var(--pet-outline)" stroke-width="3.2"
              stroke-linecap="round" stroke-linejoin="round" />
      </g>
      <g id="pet-right-foot" style="transform-origin: 97px 136px;">
        <path d="M 86,136 C 86,144 90,146 96,146 C 102,146 106,144 106,136 Z"
              fill="var(--pet-body)" stroke="var(--pet-outline)" stroke-width="3.2"
              stroke-linecap="round" stroke-linejoin="round" />
      </g>

      <!-- Layer 4: Main Chubby Body Blob (with Custom PNG Skin override slot) -->
      <g id="pet-body" style="transform-origin: 80px 105px;">
        <g id="pet-vector-contour">
          <!-- Base body contour -->
          <path d="M 80,44 C 108,44 126,62 126,92 C 126,122 110,140 80,140 C 50,140 34,122 34,92 C 34,62 52,44 80,44 Z"
                fill="var(--pet-body)" stroke="var(--pet-outline)" stroke-width="3.8"
                stroke-linejoin="round" />

          <!-- Soft top head highlight -->
          <path d="M 64,50 C 72,46 88,46 96,50 C 93,55 87,58 80,58 C 73,58 67,55 64,50 Z"
                fill="url(#headHighlightGrad)" />

          <!-- Cream / Peach Oval Belly -->
          <g id="pet-belly" style="transform-origin: 80px 108px;">
            <ellipse cx="80" cy="108" rx="28" ry="24" fill="var(--pet-belly)" />
          </g>
        </g>
        <image id="pet-custom-png-img" x="16" y="20" width="128" height="128" preserveAspectRatio="xMidYMid meet" style="display: none;" />
      </g>

      <!-- Layer 5: Floppy Puppy Ears -->
      <g id="pet-left-ear" style="transform-origin: 54px 54px;">
        <path d="M 54,54 C 36,54 28,68 34,80 C 37,86 46,88 52,82 C 55,78 52,66 54,54 Z"
              fill="var(--pet-body)" stroke="var(--pet-outline)" stroke-width="3.6"
              stroke-linejoin="round" />
        <!-- Ear fold line -->
        <path d="M 40,73 C 44,79 48,81 51,77"
              fill="none" stroke="var(--pet-outline)" stroke-width="2.6" stroke-linecap="round" />
      </g>
      <g id="pet-right-ear" style="transform-origin: 106px 54px;">
        <path d="M 106,54 C 124,54 132,68 126,80 C 123,86 114,88 108,82 C 105,78 108,66 106,54 Z"
              fill="var(--pet-body)" stroke="var(--pet-outline)" stroke-width="3.6"
              stroke-linejoin="round" />
        <!-- Ear fold line -->
        <path d="M 120,73 C 116,79 112,81 109,77"
              fill="none" stroke="var(--pet-outline)" stroke-width="2.6" stroke-linecap="round" />
      </g>

      <!-- Layer 6: Head & Facial Features Group -->
      <g id="pet-head" style="transform-origin: 80px 80px;">
        <!-- Soft pink blush marks on cheeks -->
        <ellipse cx="54" cy="85" rx="7" ry="4.5" fill="var(--pet-blush)" />
        <ellipse cx="106" cy="85" rx="7" ry="4.5" fill="var(--pet-blush)" />

        <!-- Tiny dark nose -->
        <ellipse cx="80" cy="77.5" rx="2.5" ry="1.8" fill="var(--pet-nose)" />

        <!-- LEFT EYE VARIANTS -->
        <g id="eye-left-normal" style="transform-origin: 66px 74px;">
          <circle cx="66" cy="74" r="7.5" fill="var(--pet-eye)" />
          <g id="pupil-left" style="transform-origin: 66px 74px;">
            <circle cx="64" cy="71.5" r="2.8" fill="var(--pet-eye-highlight)" />
            <circle cx="68" cy="76" r="1.3" fill="var(--pet-eye-highlight)" />
          </g>
        </g>
        <path id="eye-left-happy" d="M 60,76 L 66,70 L 72,76"
              fill="none" stroke="var(--pet-outline)" stroke-width="3.2"
              stroke-linecap="round" stroke-linejoin="round" style="display: none;" />
        <path id="eye-left-sleep" d="M 60,74 Q 66,79 72,74"
              fill="none" stroke="var(--pet-outline)" stroke-width="3.0"
              stroke-linecap="round" style="display: none;" />
        <g id="eye-left-alert" style="display: none;">
          <circle cx="66" cy="74" r="8.5" fill="#ffffff" stroke="var(--pet-outline)" stroke-width="2.5" />
          <circle cx="66" cy="74" r="3.0" fill="var(--pet-eye)" />
        </g>

        <!-- RIGHT EYE VARIANTS -->
        <g id="eye-right-normal" style="transform-origin: 94px 74px;">
          <circle cx="94" cy="74" r="7.5" fill="var(--pet-eye)" />
          <g id="pupil-right" style="transform-origin: 94px 74px;">
            <circle cx="92" cy="71.5" r="2.8" fill="var(--pet-eye-highlight)" />
            <circle cx="96" cy="76" r="1.3" fill="var(--pet-eye-highlight)" />
          </g>
        </g>
        <path id="eye-right-happy" d="M 88,76 L 94,70 L 100,76"
              fill="none" stroke="var(--pet-outline)" stroke-width="3.2"
              stroke-linecap="round" stroke-linejoin="round" style="display: none;" />
        <path id="eye-right-sleep" d="M 88,74 Q 94,79 100,74"
              fill="none" stroke="var(--pet-outline)" stroke-width="3.0"
              stroke-linecap="round" style="display: none;" />
        <g id="eye-right-alert" style="display: none;">
          <circle cx="94" cy="74" r="8.5" fill="#ffffff" stroke="var(--pet-outline)" stroke-width="2.5" />
          <circle cx="94" cy="74" r="3.0" fill="var(--pet-eye)" />
        </g>

        <!-- MOUTH VARIANTS -->
        <!-- 1: Default Puppy "w" smile -->
        <path id="mouth-smile" d="M 73.5,81 Q 76.8,84.5 80,81.5 Q 83.2,84.5 86.5,81"
              fill="none" stroke="var(--pet-mouth)" stroke-width="2.8" stroke-linecap="round" />

        <!-- 2: Happy Open Smile with pink tongue -->
        <g id="mouth-open" style="display: none;">
          <path d="M 73.5,81 Q 80,79.5 86.5,81 C 86.5,88.5 73.5,88.5 73.5,81 Z"
                fill="var(--pet-outline)" stroke="var(--pet-outline)" stroke-width="2.4" stroke-linejoin="round" />
          <path d="M 76,84.5 Q 80,82.5 84,84.5 Q 80,88.5 76,84.5 Z"
                fill="var(--pet-tongue)" />
        </g>

        <!-- 3: Alert / Shocked small round "o" mouth -->
        <g id="mouth-o" style="display: none;">
          <ellipse cx="80" cy="83.5" rx="3.5" ry="4.5" fill="var(--pet-outline)" />
          <ellipse cx="80" cy="84.5" rx="2.2" ry="2.5" fill="var(--pet-tongue)" />
        </g>

        <!-- 4: Sleepy subtle mouth -->
        <path id="mouth-sleep" d="M 77,82.5 Q 80,84.5 83,82.5"
              fill="none" stroke="var(--pet-mouth)" stroke-width="2.4" stroke-linecap="round" style="display: none;" />

        <!-- 5: Thinking flat mouth -->
        <path id="mouth-flat" d="M 75,82.5 Q 79,81.5 83,83"
              fill="none" stroke="var(--pet-mouth)" stroke-width="2.6" stroke-linecap="round" style="display: none;" />
      </g>

      <!-- Layer 7: Stubby Arms (in front of body) -->
      <g id="pet-left-arm" style="transform-origin: 42px 92px;">
        <path d="M 40,88 C 34,92 34,106 46,110 C 52,112 56,108 52,102 C 48,96 44,92 40,88 Z"
              fill="var(--pet-body)" stroke="var(--pet-outline)" stroke-width="3.4"
              stroke-linejoin="round" />
      </g>
      <g id="pet-right-arm" style="transform-origin: 118px 92px;">
        <path d="M 120,88 C 126,92 126,106 114,110 C 108,112 104,108 108,102 C 112,96 116,92 120,88 Z"
              fill="var(--pet-body)" stroke="var(--pet-outline)" stroke-width="3.4"
              stroke-linejoin="round" />
      </g>

      <!-- Layer 8: Accessories Layer (Overlays) -->
      <!-- A: Headphones (Timer slot) -->
      <g id="acc-headphones" style="display: none;">
        <path d="M 44,66 C 44,28 116,28 116,66"
              fill="none" stroke="var(--pet-accessory-headphones, #374151)" stroke-width="5" stroke-linecap="round" />
        <rect x="34" y="54" width="13" height="25" rx="6.5"
              fill="var(--pet-accessory-headphones, #374151)" stroke="var(--pet-accessory-headphones-accent, #10B981)" stroke-width="2.2" />
        <rect x="113" y="54" width="13" height="25" rx="6.5"
              fill="var(--pet-accessory-headphones, #374151)" stroke="var(--pet-accessory-headphones-accent, #10B981)" stroke-width="2.2" />
      </g>

      <!-- G: Stylish Round Glasses -->
      <g id="acc-glasses" style="display: none;">
        <circle cx="66" cy="74" r="11" fill="none" stroke="#1e293b" stroke-width="2.2" />
        <circle cx="94" cy="74" r="11" fill="none" stroke="#1e293b" stroke-width="2.2" />
        <path d="M 77,74 Q 80,71 83,74" fill="none" stroke="#1e293b" stroke-width="2.2" />
        <path d="M 55,73 L 44,71 M 105,73 L 116,71" fill="none" stroke="#1e293b" stroke-width="2.2" stroke-linecap="round" />
        <line x1="61" y1="68" x2="65" y2="65" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round" opacity="0.6" />
        <line x1="89" y1="68" x2="93" y2="65" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round" opacity="0.6" />
      </g>

      <!-- H: Knitted Winter Hat -->
      <g id="acc-winter-hat" style="display: none;">
        <!-- Fluffy pompom on top -->
        <circle cx="80" cy="22" r="8" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1.5" />
        <!-- Red knitted cap body -->
        <path d="M 48,52 C 50,30 110,30 112,52 Z" fill="#ef4444" stroke="#dc2626" stroke-width="1.8" />
        <!-- White folded brim -->
        <rect x="46" y="47" width="68" height="11" rx="5.5" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1.5" />
      </g>

      <!-- I: Warm Coffee Cup -->
      <g id="acc-coffee-cup" style="display: none;">
        <!-- Rising steam -->
        <path d="M 114,88 Q 112,83 115,79 M 121,88 Q 124,83 122,79" fill="none" stroke="#cbd5e1" stroke-width="1.5" stroke-linecap="round" />
        <!-- Cup -->
        <path d="M 108,93 L 111,114 C 111,117 125,117 125,114 L 128,93 Z" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.8" />
        <!-- Mint sleeve -->
        <rect x="109" y="99" width="18" height="8" rx="2" fill="#34d399" />
      </g>

      <!-- J: Detective Hat (Sherlock Holmes) -->
      <g id="acc-detective-hat" style="display: none;">
        <path d="M 50,50 C 50,26 110,26 110,50 Z" fill="#78350f" stroke="#451a03" stroke-width="2" />
        <path d="M 44,51 C 52,56 108,56 116,51 C 114,48 46,48 44,51 Z" fill="#92400e" stroke="#451a03" stroke-width="1.8" />
        <path d="M 66,36 C 68,22 92,22 94,36 Z" fill="#92400e" stroke="#451a03" stroke-width="1.6" />
        <path d="M 77,22 C 75,18 73,15 70,16 M 83,22 C 85,18 87,15 90,16" stroke="#fbbf24" stroke-width="2" stroke-linecap="round" fill="none" />
        <circle cx="80" cy="22" r="2.5" fill="#f59e0b" />
        <line x1="64" y1="30" x2="96" y2="30" stroke="#b45309" stroke-width="1.2" stroke-dasharray="2,2" />
        <line x1="60" y1="40" x2="100" y2="40" stroke="#b45309" stroke-width="1.2" stroke-dasharray="2,2" />
        <line x1="80" y1="26" x2="80" y2="48" stroke="#b45309" stroke-width="1.2" stroke-dasharray="2,2" />
      </g>

      <!-- K: Mystical Wizard Hat -->
      <g id="acc-wizard-hat" style="display: none;">
        <ellipse cx="80" cy="49" rx="38" ry="7" fill="#312e81" stroke="#4338ca" stroke-width="2" />
        <path d="M 52,48 C 58,32 70,14 62,4 C 74,10 88,24 108,48 Z" fill="#3730a3" stroke="#4338ca" stroke-width="2" stroke-linejoin="round" />
        <path d="M 54,46 C 68,43 92,43 106,46 C 104,42 56,42 54,46 Z" fill="#f59e0b" stroke="#d97706" stroke-width="1.2" />
        <ellipse cx="80" cy="44" rx="4.5" ry="3" fill="#fbbf24" stroke="#d97706" stroke-width="1" />
        <path d="M 72,24 L 73.5,21 L 75,24 L 78,25 L 75,26 L 73.5,29 L 72,26 L 69,25 Z" fill="#fde047" />
        <path d="M 86,34 L 87,32 L 88,34 L 90,34.5 L 88,35 L 87,37 L 86,35 L 84,34.5 Z" fill="#fde047" />
        <path d="M 64,12 L 65,10 L 66,12 L 68,12.5 L 66,13 L 65,15 L 64,13 L 62,12.5 Z" fill="#fde047" />
      </g>

      <!-- L: Royal Golden Crown -->
      <g id="acc-golden-crown" style="display: none;">
        <path d="M 54,47 Q 80,49 106,47 L 105,43 Q 80,45 55,43 Z" fill="#f59e0b" stroke="#b45309" stroke-width="1.5" />
        <path d="M 54,44 L 50,28 L 62,35 L 80,20 L 98,35 L 110,28 L 106,44 Q 80,46 54,44 Z" fill="#fbbf24" stroke="#d97706" stroke-width="1.8" stroke-linejoin="round" />
        <circle cx="80" cy="20" r="3" fill="#ef4444" stroke="#b91c1c" stroke-width="0.8" />
        <circle cx="50" cy="28" r="2.2" fill="#3b82f6" stroke="#1d4ed8" stroke-width="0.8" />
        <circle cx="110" cy="28" r="2.2" fill="#10b981" stroke="#047857" stroke-width="0.8" />
        <circle cx="62" cy="35" r="1.8" fill="#a855f7" />
        <circle cx="98" cy="35" r="1.8" fill="#a855f7" />
        <polygon points="80,41 83,44 80,47 77,44" fill="#ef4444" stroke="#b91c1c" stroke-width="0.6" />
      </g>

      <!-- M: Cool Sunglasses -->
      <g id="acc-sunglasses" style="display: none;">
        <path d="M 53,67 L 76,67 C 76,74 74,83 65,83 C 56,83 53,75 53,67 Z" fill="#0f172a" stroke="#020617" stroke-width="2" />
        <path d="M 84,67 L 107,67 C 107,75 104,83 95,83 C 86,83 84,74 84,67 Z" fill="#0f172a" stroke="#020617" stroke-width="2" />
        <path d="M 76,69 Q 80,67 84,69" fill="none" stroke="#020617" stroke-width="2.5" stroke-linecap="round" />
        <path d="M 53,69 L 43,67 M 107,69 L 117,67" fill="none" stroke="#020617" stroke-width="2.5" stroke-linecap="round" />
        <line x1="57" y1="71" x2="68" y2="80" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" opacity="0.65" />
        <line x1="88" y1="71" x2="99" y2="80" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" opacity="0.65" />
      </g>

      <!-- P: Cinema Popcorn Bucket -->
      <g id="acc-popcorn" style="display: none;">
        <polygon points="104,102 126,102 122,130 108,130" fill="#fef2f2" stroke="#dc2626" stroke-width="1.6" />
        <line x1="110" y1="103" x2="112" y2="129" stroke="#ef4444" stroke-width="2.5" />
        <line x1="120" y1="103" x2="118" y2="129" stroke="#ef4444" stroke-width="2.5" />
        <circle cx="109" cy="100" r="4" fill="#fef08a" stroke="#eab308" stroke-width="1" />
        <circle cx="115" cy="97" r="4.5" fill="#fef9c3" stroke="#eab308" stroke-width="1" />
        <circle cx="121" cy="100" r="4" fill="#fef08a" stroke="#eab308" stroke-width="1" />
      </g>

      <!-- Q: Party Cone Hat -->
      <g id="acc-party-hat" style="display: none;">
        <polygon points="80,14 63,46 97,46" fill="#ec4899" stroke="#831843" stroke-width="1.8" stroke-linejoin="round" />
        <line x1="69" y1="36" x2="91" y2="36" stroke="#fde047" stroke-width="2.5" />
        <circle cx="80" cy="13" r="4.5" fill="#fde047" stroke="#ca8a04" stroke-width="1" />
      </g>

      <!-- R: Painter Brush (Color Picker) -->
      <g id="acc-brush" style="display: none;">
        <rect x="112" y="88" width="5" height="28" rx="2" transform="rotate(24 114 102)" fill="#92400e" stroke="#451a03" stroke-width="1.2" />
        <path d="M 118,80 C 122,74 128,76 125,84 C 122,88 117,86 118,80 Z" fill="#10b981" stroke="#065f46" stroke-width="1.2" />
      </g>

      <!-- N: Mini Windows Laptop (Typing State) -->
      <g id="acc-laptop-windows" style="display: none;">
        <!-- Cyber glow under laptop -->
        <ellipse cx="80" cy="142" rx="42" ry="5" fill="rgba(0,164,239,0.3)" />
        <!-- Base / Keyboard plate -->
        <polygon points="46,131 114,131 120,143 40,143" fill="#1e293b" stroke="#475569" stroke-width="1.4" />
        <rect x="50" y="132.5" width="60" height="5" rx="0.8" fill="#090d16" stroke="#334155" stroke-width="0.8" />
        <rect x="73" y="138.5" width="14" height="3" rx="0.6" fill="#334155" />
        <!-- Screen lid tilted toward user -->
        <rect x="52" y="101" width="56" height="31" rx="3.5" fill="#0f172a" stroke="#475569" stroke-width="1.6" />
        <line x1="55" y1="102.5" x2="105" y2="102.5" stroke="rgba(255,255,255,0.3)" stroke-width="1" />
        <!-- Microsoft Windows 4-Square Logo -->
        <g style="filter: drop-shadow(0 0 2px rgba(255,255,255,0.4));">
          <rect x="73.5" y="110.5" width="5.2" height="5.2" rx="0.8" fill="#f25022" />
          <rect x="79.8" y="110.5" width="5.2" height="5.2" rx="0.8" fill="#7fba00" />
          <rect x="73.5" y="116.8" width="5.2" height="5.2" rx="0.8" fill="#00a4ef" />
          <rect x="79.8" y="116.8" width="5.2" height="5.2" rx="0.8" fill="#ffb900" />
        </g>
      </g>

      <!-- O: Mini macOS MacBook Laptop (Typing State) -->
      <g id="acc-laptop-macos" style="display: none;">
        <!-- Soft silver glow under laptop -->
        <ellipse cx="80" cy="142" rx="42" ry="5" fill="rgba(255,255,255,0.3)" />
        <!-- Base / Keyboard plate -->
        <polygon points="46,131 114,131 120,143 40,143" fill="#64748b" stroke="#475569" stroke-width="1.4" />
        <rect x="50" y="132.5" width="60" height="5" rx="0.8" fill="#1e293b" />
        <rect x="72" y="138.5" width="16" height="3" rx="0.6" fill="#94a3b8" />
        <!-- Screen lid tilted toward user -->
        <rect x="52" y="101" width="56" height="31" rx="3.5" fill="#94a3b8" stroke="#64748b" stroke-width="1.6" />
        <line x1="55" y1="102.5" x2="105" y2="102.5" stroke="rgba(255,255,255,0.5)" stroke-width="1" />
        <!-- Apple Logo Silhouette on Lid -->
        <g transform="translate(80, 116.5) scale(0.75)" style="filter: drop-shadow(0 0 3px rgba(255,255,255,0.6));">
          <path d="M 0.2,-5.8 C 1.2,-7.5 2.6,-8.6 2.3,-10.2 C 0.7,-10 0,-8.8 -0.8,-7.4 C -1.2,-6.6 -1,-5.9 0.2,-5.8 Z" fill="#ffffff" />
          <path d="M 4.2,-1.5 C 4.2,-3.5 5.6,-4.8 5.8,-5 C 4.6,-6.6 3.0,-6.7 2.4,-6.8 C 1.0,-6.9 -0.5,-5.9 -1.2,-5.9 C -2.0,-5.9 -3.2,-6.8 -4.3,-6.8 C -5.8,-6.8 -7.3,-5.7 -8.1,-4.3 C -9.8,-1.2 -8.5,3.3 -6.9,5.7 C -6.1,6.8 -5.2,8.1 -3.9,8 C -2.6,8 -2.1,7.2 -0.6,7.2 C 0.9,7.2 1.4,8 2.7,8 C 4.0,8 4.8,6.8 5.6,5.7 C 6.5,4.3 6.9,3.0 7.0,2.9 C 6.9,2.8 4.2,1.7 4.2,-1.5 Z" fill="#ffffff" />
        </g>
      </g>

      <!-- B: Sleep Z's -->
      <g id="acc-sleep-z" style="display: none;" class="acc-float">
        <text x="108" y="38" font-family="'Inter', sans-serif" font-size="14" font-weight="bold" fill="#7ed4bd">Z</text>
        <text x="124" y="24" font-family="'Inter', sans-serif" font-size="19" font-weight="bold" fill="#7ed4bd">Z</text>
      </g>

      <!-- C: Thinking Dots "..." -->
      <g id="acc-think-dots" style="display: none;" class="acc-float">
        <circle cx="70" cy="28" r="3.2" fill="#7ed4bd" />
        <circle cx="80" cy="26" r="3.2" fill="#7ed4bd" />
        <circle cx="90" cy="28" r="3.2" fill="#7ed4bd" />
      </g>

      <!-- D: Curious Question Mark "?" -->
      <g id="acc-question" style="display: none;" class="acc-float">
        <text x="110" y="38" font-family="'Inter', sans-serif" font-size="20" font-weight="900" fill="#7ed4bd">?</text>
      </g>

      <!-- E: Music Notes "♪ ♫" -->
      <g id="acc-music-notes" style="display: none;" class="acc-float">
        <text x="32" y="44" font-family="'Inter', sans-serif" font-size="16" fill="#7ed4bd">♪</text>
        <text x="116" y="36" font-family="'Inter', sans-serif" font-size="18" fill="#7ed4bd">♫</text>
      </g>

      <!-- F: Joyful Sparkles -->
      <g id="acc-sparkles" style="display: none;" class="acc-float">
        <path d="M 36,36 Q 40,36 40,32 Q 40,36 44,36 Q 40,36 40,40 Q 40,36 36,36 Z" fill="#ffd166" />
        <path d="M 120,40 Q 124,40 124,36 Q 124,40 128,40 Q 124,40 124,44 Q 124,40 120,40 Z" fill="#ffd166" />
      </g>

      <!-- S: Mint Rain Umbrella (Weather reactive) -->
      <g id="acc-umbrella" style="display: none;">
        <line x1="122" y1="28" x2="112" y2="104" stroke="#94a3b8" stroke-width="2.8" stroke-linecap="round" />
        <path d="M 112,104 C 112,112 103,112 103,106" fill="none" stroke="#64748b" stroke-width="2.8" stroke-linecap="round" />
        <path d="M 48,44 C 58,12 118,6 138,34 C 122,30 110,36 104,35 C 94,32 82,38 74,39 C 62,38 56,42 48,44 Z"
              fill="#10b981" stroke="#065f46" stroke-width="2.2" stroke-linejoin="round" transform="rotate(-14 94 34)" />
      </g>

      <!-- T: Warm Cozy Knit Scarf (Snow / Cold weather) -->
      <g id="acc-scarf" style="display: none;">
        <path d="M 46,91 Q 80,104 114,91 Q 112,103 80,108 Q 48,103 46,91 Z" fill="#fb7185" stroke="#9f1239" stroke-width="2" />
        <path d="M 92,98 L 100,122 L 88,124 L 83,102 Z" fill="#f43f5e" stroke="#9f1239" stroke-width="1.8" stroke-linejoin="round" />
      </g>

      <!-- U: Cozy Nightcap (Late night sleep) -->
      <g id="acc-nightcap" style="display: none;">
        <path d="M 52,50 C 56,22 96,12 114,32 C 118,38 112,48 106,50 Z" fill="#312e81" stroke="#1e1b4b" stroke-width="2" stroke-linejoin="round" />
        <rect x="49" y="45" width="62" height="10" rx="5" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5" />
        <circle cx="117" cy="34" r="6" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5" />
      </g>

      <!-- V: Meeting / Mic Active Shhh Guard -->
      <g id="acc-shhh" style="display: none;" class="acc-float">
        <rect x="106" y="34" width="38" height="20" rx="8" fill="#0f172a" stroke="#10b981" stroke-width="1.8" />
        <circle cx="115" cy="44" r="3" fill="#10b981" />
        <text x="122" y="48" font-family="'Inter', sans-serif" font-size="9.5" font-weight="800" fill="#a7f3d0">MIC</text>
      </g>

      <!-- W: Low Battery Warning Badge -->
      <g id="acc-battery-low" style="display: none;" class="acc-float">
        <rect x="108" y="36" width="28" height="15" rx="4" fill="#450a0a" stroke="#ef4444" stroke-width="1.8" />
        <rect x="136" y="40" width="3.5" height="7" rx="1" fill="#ef4444" />
        <rect x="111" y="39" width="6" height="9" rx="1.5" fill="#ef4444" />
      </g>

      <!-- X: Pomodoro Study Buddy (Headphones + Tea Cup) -->
      <g id="acc-study-buddy" style="display: none;">
        <path d="M 44,66 C 44,28 116,28 116,66" fill="none" stroke="var(--pet-accessory-headphones, #374151)" stroke-width="5" stroke-linecap="round" />
        <rect x="34" y="54" width="13" height="25" rx="6.5" fill="var(--pet-accessory-headphones, #374151)" stroke="var(--pet-accessory-headphones-accent, #10B981)" stroke-width="2.2" />
        <rect x="113" y="54" width="13" height="25" rx="6.5" fill="var(--pet-accessory-headphones, #374151)" stroke="var(--pet-accessory-headphones-accent, #10B981)" stroke-width="2.2" />
        <path d="M 114,88 Q 112,83 115,79 M 121,88 Q 124,83 122,79" fill="none" stroke="#cbd5e1" stroke-width="1.5" stroke-linecap="round" />
        <path d="M 108,93 L 111,114 C 111,117 125,117 125,114 L 128,93 Z" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.8" />
        <rect x="109" y="99" width="18" height="8" rx="2" fill="#34d399" />
      </g>
    `;

    // Query and cache all elements
    this.elBody = s.querySelector("#pet-body")!;
    this.elBelly = s.querySelector("#pet-belly")!;
    this.elHead = s.querySelector("#pet-head")!;
    this.elLeftEar = s.querySelector("#pet-left-ear")!;
    this.elRightEar = s.querySelector("#pet-right-ear")!;
    this.elLeftArm = s.querySelector("#pet-left-arm")!;
    this.elRightArm = s.querySelector("#pet-right-arm")!;
    this.elLeftFoot = s.querySelector("#pet-left-foot")!;
    this.elRightFoot = s.querySelector("#pet-right-foot")!;
    this.elTail = s.querySelector("#pet-tail")!;
    this.elShadow = s.querySelector("#pet-shadow")!;

    this.elLeftPupil = s.querySelector("#pupil-left")!;
    this.elRightPupil = s.querySelector("#pupil-right")!;
    this.elLeftNormalEye = s.querySelector("#eye-left-normal")!;
    this.elRightNormalEye = s.querySelector("#eye-right-normal")!;
    this.elLeftHappyEye = s.querySelector("#eye-left-happy")!;
    this.elRightHappyEye = s.querySelector("#eye-right-happy")!;
    this.elLeftAlertEye = s.querySelector("#eye-left-alert")!;
    this.elRightAlertEye = s.querySelector("#eye-right-alert")!;
    this.elLeftSleepEye = s.querySelector("#eye-left-sleep")!;
    this.elRightSleepEye = s.querySelector("#eye-right-sleep")!;

    this.elMouthSmile = s.querySelector("#mouth-smile")!;
    this.elMouthOpen = s.querySelector("#mouth-open")!;
    this.elMouthO = s.querySelector("#mouth-o")!;
    this.elMouthSleep = s.querySelector("#mouth-sleep")!;
    this.elMouthFlat = s.querySelector("#mouth-flat")!;

    this.elAccHeadphones = s.querySelector("#acc-headphones")!;
    this.elAccGlasses = s.querySelector("#acc-glasses")!;
    this.elAccWinterHat = s.querySelector("#acc-winter-hat")!;
    this.elAccCoffeeCup = s.querySelector("#acc-coffee-cup")!;
    this.elAccDetectiveHat = s.querySelector("#acc-detective-hat")!;
    this.elAccWizardHat = s.querySelector("#acc-wizard-hat")!;
    this.elAccGoldenCrown = s.querySelector("#acc-golden-crown")!;
    this.elAccSunglasses = s.querySelector("#acc-sunglasses")!;
    this.elAccPopcorn = s.querySelector("#acc-popcorn")!;
    this.elAccPartyHat = s.querySelector("#acc-party-hat")!;
    this.elAccBrush = s.querySelector("#acc-brush")!;
    this.elAccLaptopWindows = s.querySelector("#acc-laptop-windows")!;
    this.elAccLaptopMacos = s.querySelector("#acc-laptop-macos")!;
    this.elAccSleepZ = s.querySelector("#acc-sleep-z")!;
    this.elAccThinkDots = s.querySelector("#acc-think-dots")!;
    this.elAccQuestion = s.querySelector("#acc-question")!;
    this.elAccMusicNotes = s.querySelector("#acc-music-notes")!;
    this.elAccSparkles = s.querySelector("#acc-sparkles")!;
    this.elAccUmbrella = s.querySelector("#acc-umbrella")!;
    this.elAccScarf = s.querySelector("#acc-scarf")!;
    this.elAccNightcap = s.querySelector("#acc-nightcap")!;
    this.elAccShhh = s.querySelector("#acc-shhh")!;
    this.elAccBatteryLow = s.querySelector("#acc-battery-low")!;
    this.elAccStudyBuddy = s.querySelector("#acc-study-buddy")!;
    this.elCustomPngImg = s.querySelector("#pet-custom-png-img")!;
    this.elVectorContour = s.querySelector("#pet-vector-contour")!;

    if (this.isPillMode) {
      this.elShadow.style.display = "none";
      this.elLeftFoot.style.display = "none";
      this.elRightFoot.style.display = "none";
      this.elTail.style.display = "none";
    }
  }

  render(pose: PetPose): void {
    // 1. Body & Belly
    this.elBody.style.transform = `translate(0px, ${pose.bodyOffsetY}px) rotate(${pose.bodyRotation}deg) scale(${pose.bodyScaleX}, ${pose.bodyScaleY})`;
    this.elBelly.style.transform = `translate(0px, ${pose.bellyOffsetY}px) scale(${pose.bellyScaleX}, ${pose.bellyScaleY})`;

    // 2. Head & Tilt
    this.elHead.style.transform = `translate(${pose.headOffsetX}px, ${pose.headOffsetY}px) rotate(${pose.headTilt}deg)`;

    // 3. Ears
    this.elLeftEar.style.transform = `rotate(${pose.leftEarRotate}deg) skewY(${pose.leftEarFold}deg)`;
    this.elRightEar.style.transform = `rotate(${pose.rightEarRotate}deg) skewY(${-pose.rightEarFold}deg)`;

    // 4. Arms
    this.elLeftArm.style.transform = `translate(${pose.leftArmOffsetX}px, ${pose.leftArmOffsetY}px) rotate(${pose.leftArmRotate}deg)`;
    this.elRightArm.style.transform = `translate(${pose.rightArmOffsetX}px, ${pose.rightArmOffsetY}px) rotate(${pose.rightArmRotate}deg)`;

    // 5. Feet & Tail
    if (!this.isPillMode) {
      this.elLeftFoot.style.transform = `translate(${pose.leftFootOffsetX}px, ${pose.leftFootOffsetY}px)`;
      this.elRightFoot.style.transform = `translate(${pose.rightFootOffsetX}px, ${pose.rightFootOffsetY}px)`;
      this.elTail.style.transform = `rotate(${pose.tailRotate}deg)`;

      // Shadow
      this.elShadow.style.transform = `scale(${pose.shadowScale})`;
      this.elShadow.style.opacity = `${pose.shadowOpacity}`;
    }

    // 6. Eyes
    const e = pose.eyeType;
    this.elLeftNormalEye.style.display = e === "normal" ? "inline" : "none";
    this.elRightNormalEye.style.display = e === "normal" ? "inline" : "none";
    this.elLeftHappyEye.style.display = e === "happy" ? "inline" : "none";
    this.elRightHappyEye.style.display = e === "happy" ? "inline" : "none";
    this.elLeftSleepEye.style.display = e === "sleep" ? "inline" : "none";
    this.elRightSleepEye.style.display = e === "sleep" ? "inline" : "none";
    this.elLeftAlertEye.style.display = e === "alert" ? "inline" : "none";
    this.elRightAlertEye.style.display = e === "alert" ? "inline" : "none";

    // Pupils translation (normal eye mode)
    if (e === "normal") {
      const px = pose.pupilOffsetX * 3.5;
      const py = pose.pupilOffsetY * 2.8;
      this.elLeftPupil.style.transform = `translate(${px}px, ${py}px)`;
      this.elRightPupil.style.transform = `translate(${px}px, ${py}px)`;
    }

    // 7. Mouth
    const m = pose.mouthType;
    this.elMouthSmile.style.display = m === "smile" ? "inline" : "none";
    this.elMouthOpen.style.display = m === "open" ? "inline" : "none";
    this.elMouthO.style.display = m === "o" ? "inline" : "none";
    this.elMouthSleep.style.display = m === "sleep" ? "inline" : "none";
    this.elMouthFlat.style.display = m === "flat" ? "inline" : "none";

    // 8. Accessories
    const acc = pose.accessory;
    this.elAccHeadphones.style.display = acc === "headphones" ? "inline" : "none";
    this.elAccGlasses.style.display = acc === "glasses" ? "inline" : "none";
    this.elAccWinterHat.style.display = acc === "winter_hat" ? "inline" : "none";
    this.elAccCoffeeCup.style.display = acc === "coffee_cup" ? "inline" : "none";
    this.elAccDetectiveHat.style.display = acc === "detective_hat" ? "inline" : "none";
    this.elAccWizardHat.style.display = acc === "wizard_hat" ? "inline" : "none";
    this.elAccGoldenCrown.style.display = acc === "golden_crown" ? "inline" : "none";
    this.elAccSunglasses.style.display = acc === "sunglasses" ? "inline" : "none";
    this.elAccPopcorn.style.display = acc === "popcorn" ? "inline" : "none";
    this.elAccPartyHat.style.display = acc === "party_hat" ? "inline" : "none";
    this.elAccBrush.style.display = acc === "brush" ? "inline" : "none";
    this.elAccLaptopWindows.style.display = (acc === "laptop_windows" || pose.typingLaptop === "windows") ? "inline" : "none";
    this.elAccLaptopMacos.style.display = (acc === "laptop_macos" || pose.typingLaptop === "macos") ? "inline" : "none";
    this.elAccSleepZ.style.display = acc === "sleep-z" ? "inline" : "none";
    this.elAccThinkDots.style.display = acc === "think-dots" ? "inline" : "none";
    this.elAccQuestion.style.display = acc === "question" ? "inline" : "none";
    this.elAccMusicNotes.style.display = acc === "music-notes" ? "inline" : "none";
    this.elAccSparkles.style.display = acc === "sparkles" ? "inline" : "none";
    this.elAccUmbrella.style.display = acc === "umbrella" ? "inline" : "none";
    this.elAccScarf.style.display = acc === "scarf" ? "inline" : "none";
    this.elAccNightcap.style.display = acc === "nightcap" ? "inline" : "none";
    this.elAccShhh.style.display = acc === "shhh" ? "inline" : "none";
    this.elAccBatteryLow.style.display = acc === "battery_low" ? "inline" : "none";
    this.elAccStudyBuddy.style.display = acc === "study_buddy" ? "inline" : "none";
  }

  public setCustomSkin(dataUrl: string | null): void {
    const active = Boolean(dataUrl && dataUrl.startsWith("data:image/"));
    if (active && dataUrl) {
      this.elCustomPngImg.setAttribute("href", dataUrl);
      this.elCustomPngImg.style.display = "inline";
      this.elVectorContour.style.display = "none";
      this.elLeftEar.style.display = "none";
      this.elRightEar.style.display = "none";
      this.elHead.style.display = "none";
      this.elLeftArm.style.display = "none";
      this.elRightArm.style.display = "none";
    } else {
      this.elCustomPngImg.style.display = "none";
      this.elVectorContour.style.display = "inline";
      this.elLeftEar.style.display = "inline";
      this.elRightEar.style.display = "inline";
      this.elHead.style.display = "inline";
      this.elLeftArm.style.display = "inline";
      this.elRightArm.style.display = "inline";
    }
  }

  setAccessory(acc: PetAccessory): void {
    this.elAccHeadphones.style.display = acc === "headphones" ? "inline" : "none";
    this.elAccGlasses.style.display = acc === "glasses" ? "inline" : "none";
    this.elAccWinterHat.style.display = acc === "winter_hat" ? "inline" : "none";
    this.elAccCoffeeCup.style.display = acc === "coffee_cup" ? "inline" : "none";
    this.elAccDetectiveHat.style.display = acc === "detective_hat" ? "inline" : "none";
    this.elAccWizardHat.style.display = acc === "wizard_hat" ? "inline" : "none";
    this.elAccGoldenCrown.style.display = acc === "golden_crown" ? "inline" : "none";
    this.elAccSunglasses.style.display = acc === "sunglasses" ? "inline" : "none";
    this.elAccPopcorn.style.display = acc === "popcorn" ? "inline" : "none";
    this.elAccPartyHat.style.display = acc === "party_hat" ? "inline" : "none";
    this.elAccBrush.style.display = acc === "brush" ? "inline" : "none";
    this.elAccLaptopWindows.style.display = acc === "laptop_windows" ? "inline" : "none";
    this.elAccLaptopMacos.style.display = acc === "laptop_macos" ? "inline" : "none";
    this.elAccSleepZ.style.display = acc === "sleep-z" ? "inline" : "none";
    this.elAccThinkDots.style.display = acc === "think-dots" ? "inline" : "none";
    this.elAccQuestion.style.display = acc === "question" ? "inline" : "none";
    this.elAccMusicNotes.style.display = acc === "music-notes" ? "inline" : "none";
    this.elAccSparkles.style.display = acc === "sparkles" ? "inline" : "none";
    this.elAccUmbrella.style.display = acc === "umbrella" ? "inline" : "none";
    this.elAccScarf.style.display = acc === "scarf" ? "inline" : "none";
    this.elAccNightcap.style.display = acc === "nightcap" ? "inline" : "none";
    this.elAccShhh.style.display = acc === "shhh" ? "inline" : "none";
    this.elAccBatteryLow.style.display = acc === "battery_low" ? "inline" : "none";
    this.elAccStudyBuddy.style.display = acc === "study_buddy" ? "inline" : "none";
  }
}
