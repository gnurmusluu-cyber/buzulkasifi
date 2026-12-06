/**
 * Buzul Kâşifi — Yüksek Detaylı SVG Vektör Penguen Stüdyosu & Animasyon Üreticisi
 */
window.BuzulApp = window.BuzulApp || {};

(function () {
  let svgInstanceCounter = 0;

  function getColorPalette(colorId) {
    const colors = window.BuzulApp.PENGUIN_OPTIONS.colors;
    return colors.find((c) => c.id === colorId) || colors[0];
  }

  function renderCape(accessory, uid) {
    if (accessory !== 'cape') return '';
    return `
      <g class="pg-cape">
        <path d="M52,98 C30,112 18,148 26,174 C44,182 70,176 100,178 C130,176 156,182 174,174 C182,148 170,112 148,98 Z"
              fill="url(#capeGrad_${uid})" stroke="#991b1b" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M40,164 C66,170 134,170 160,164" fill="none" stroke="#facc15" stroke-width="3" stroke-linecap="round" opacity="0.85"/>
      </g>
    `;
  }

  function renderHat(hat, uid) {
    switch (hat) {
      case 'beanie':
        return `
          <g class="pg-hat">
            <!-- Pompon -->
            <circle cx="100" cy="18" r="13" fill="#fef08a" stroke="#eab308" stroke-width="2"/>
            <circle cx="96" cy="15" r="4" fill="#ffffff" opacity="0.7"/>
            <!-- Knit dome -->
            <path d="M58,58 C60,24 140,24 142,58 Z" fill="url(#beanieGrad_${uid})" stroke="#9f1239" stroke-width="2.5"/>
            <!-- Stripes -->
            <path d="M64,46 Q100,36 136,46" fill="none" stroke="#fde047" stroke-width="4" stroke-linecap="round"/>
            <path d="M72,34 Q100,27 128,34" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.85"/>
            <!-- Ribbed cuff -->
            <rect x="53" y="51" width="94" height="15" rx="7.5" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>
            <line x1="68" y1="52" x2="68" y2="65" stroke="#cbd5e1" stroke-width="2"/>
            <line x1="84" y1="52" x2="84" y2="65" stroke="#cbd5e1" stroke-width="2"/>
            <line x1="100" y1="52" x2="100" y2="65" stroke="#cbd5e1" stroke-width="2"/>
            <line x1="116" y1="52" x2="116" y2="65" stroke="#cbd5e1" stroke-width="2"/>
            <line x1="132" y1="52" x2="132" y2="65" stroke="#cbd5e1" stroke-width="2"/>
          </g>
        `;
      case 'explorer':
        return `
          <g class="pg-hat">
            <!-- Wide Brim -->
            <ellipse cx="100" cy="57" rx="58" ry="13" fill="#b45309" stroke="#78350f" stroke-width="2.5"/>
            <!-- Crown -->
            <path d="M62,55 C64,26 84,22 100,26 C116,22 136,26 138,55 Z" fill="#d97706" stroke="#78350f" stroke-width="2.5"/>
            <!-- Band -->
            <path d="M62,48 Q100,56 138,48 L138,55 Q100,63 62,55 Z" fill="#0f766e"/>
            <!-- Compass emblem -->
            <circle cx="100" cy="48" r="7" fill="#fef08a" stroke="#78350f" stroke-width="1.8"/>
            <polygon points="100,43 102.5,48 100,53 97.5,48" fill="#dc2626"/>
          </g>
        `;
      case 'crown':
        return `
          <g class="pg-hat">
            <path d="M64,56 L58,24 L80,40 L100,16 L120,40 L142,24 L136,56 Z"
                  fill="url(#goldGrad_${uid})" stroke="#a16207" stroke-width="2.5" stroke-linejoin="round"/>
            <rect x="63" y="50" width="74" height="10" rx="4" fill="#f59e0b" stroke="#a16207" stroke-width="2"/>
            <circle cx="100" cy="39" r="5" fill="#ef4444" stroke="#ffffff" stroke-width="1.2"/>
            <circle cx="77" cy="46" r="3.8" fill="#38bdf8" stroke="#ffffff" stroke-width="1"/>
            <circle cx="123" cy="46" r="3.8" fill="#22c55e" stroke="#ffffff" stroke-width="1"/>
            <circle cx="100" cy="15" r="3.5" fill="#fef08a"/>
            <circle cx="58" cy="23" r="3" fill="#fef08a"/>
            <circle cx="142" cy="23" r="3" fill="#fef08a"/>
          </g>
        `;
      case 'headphones':
        return `
          <g class="pg-hat">
            <!-- Headband -->
            <path d="M51,78 C51,26 149,26 149,78" fill="none" stroke="#1e293b" stroke-width="9" stroke-linecap="round"/>
            <path d="M55,74 C55,30 145,30 145,74" fill="none" stroke="#38bdf8" stroke-width="3" stroke-linecap="round"/>
            <!-- Left Earcup -->
            <rect x="40" y="67" width="16" height="28" rx="8" fill="#0f172a" stroke="#38bdf8" stroke-width="2.5"/>
            <rect x="44" y="73" width="6" height="16" rx="3" fill="#7ef9ff"/>
            <!-- Right Earcup -->
            <rect x="144" y="67" width="16" height="28" rx="8" fill="#0f172a" stroke="#38bdf8" stroke-width="2.5"/>
            <rect x="150" y="73" width="6" height="16" rx="3" fill="#7ef9ff"/>
          </g>
        `;
      case 'viking':
        return `
          <g class="pg-hat">
            <!-- Horns -->
            <path d="M62,48 C42,46 30,30 34,14 C44,24 52,32 66,35 Z" fill="#fef3c7" stroke="#92400e" stroke-width="2.2" stroke-linejoin="round"/>
            <path d="M138,48 C158,46 170,30 166,14 C156,24 148,32 134,35 Z" fill="#fef3c7" stroke="#92400e" stroke-width="2.2" stroke-linejoin="round"/>
            <!-- Metal dome -->
            <path d="M58,58 C60,22 140,22 142,58 Z" fill="#94a3b8" stroke="#334155" stroke-width="2.5"/>
            <path d="M100,25 L100,58" stroke="#475569" stroke-width="5"/>
            <!-- Rim & rivets -->
            <rect x="55" y="51" width="90" height="11" rx="4" fill="#64748b" stroke="#334155" stroke-width="2"/>
            <circle cx="66" cy="56.5" r="2.2" fill="#facc15"/>
            <circle cx="84" cy="56.5" r="2.2" fill="#facc15"/>
            <circle cx="100" cy="56.5" r="2.5" fill="#facc15"/>
            <circle cx="116" cy="56.5" r="2.2" fill="#facc15"/>
            <circle cx="134" cy="56.5" r="2.2" fill="#facc15"/>
          </g>
        `;
      default:
        return '';
    }
  }

  function renderGlasses(glasses) {
    switch (glasses) {
      case 'pilot':
        return `
          <g class="pg-glasses">
            <line x1="57" y1="77" x2="143" y2="77" stroke="#78350f" stroke-width="5" stroke-linecap="round"/>
            <circle cx="81" cy="78" r="14" fill="#38bdf8" fill-opacity="0.45" stroke="#d97706" stroke-width="4"/>
            <circle cx="119" cy="78" r="14" fill="#38bdf8" fill-opacity="0.45" stroke="#d97706" stroke-width="4"/>
            <path d="M95,78 Q100,73 105,78" fill="none" stroke="#b45309" stroke-width="3.5"/>
            <path d="M74,72 L81,68" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" opacity="0.8"/>
            <path d="M112,72 L119,68" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" opacity="0.8"/>
          </g>
        `;
      case 'pixel':
        return `
          <g class="pg-glasses">
            <rect x="58" y="70" width="84" height="6" fill="#0f172a"/>
            <rect x="65" y="74" width="28" height="14" fill="#0f172a"/>
            <rect x="107" y="74" width="28" height="14" fill="#0f172a"/>
            <rect x="70" y="76" width="6" height="4" fill="#ffffff"/>
            <rect x="76" y="80" width="5" height="4" fill="#ffffff" opacity="0.8"/>
            <rect x="112" y="76" width="6" height="4" fill="#ffffff"/>
            <rect x="118" y="80" width="5" height="4" fill="#ffffff" opacity="0.8"/>
          </g>
        `;
      case 'heart':
        return `
          <g class="pg-glasses">
            <line x1="93" y1="77" x2="107" y2="77" stroke="#ec4899" stroke-width="3.5"/>
            <path d="M81,91 C67,82 65,67 74,66 C78,66 80,69 81,71 C82,69 84,66 88,66 C97,67 95,82 81,91 Z"
                  fill="#f472b6" fill-opacity="0.55" stroke="#db2777" stroke-width="3"/>
            <path d="M119,91 C105,82 103,67 112,66 C116,66 118,69 119,71 C120,69 122,66 126,66 C135,67 133,82 119,91 Z"
                  fill="#f472b6" fill-opacity="0.55" stroke="#db2777" stroke-width="3"/>
            <circle cx="74" cy="73" r="2.2" fill="#ffffff" opacity="0.85"/>
            <circle cx="112" cy="73" r="2.2" fill="#ffffff" opacity="0.85"/>
          </g>
        `;
      case 'monocle':
        return `
          <g class="pg-glasses">
            <circle cx="119" cy="78" r="13.5" fill="#bae6fd" fill-opacity="0.35" stroke="#facc15" stroke-width="3.2"/>
            <path d="M113,72 L119,69" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.9"/>
            <path d="M132,81 Q142,102 130,118" fill="none" stroke="#eab308" stroke-width="2" stroke-dasharray="3,2"/>
          </g>
        `;
      default:
        return '';
    }
  }

  function renderAccessory(accessory) {
    switch (accessory) {
      case 'scarf':
        return `
          <g class="pg-accessory">
            <!-- Fluttering tail -->
            <path d="M122,110 L138,144 L120,149 L109,113 Z" fill="#ef4444" stroke="#991b1b" stroke-width="2" stroke-linejoin="round"/>
            <line x1="116" y1="125" x2="130" y2="122" stroke="#fef08a" stroke-width="4"/>
            <line x1="120" y1="136" x2="134" y2="133" stroke="#ffffff" stroke-width="3.5"/>
            <!-- Neck wrap -->
            <path d="M62,104 Q100,120 138,104 L140,117 Q100,132 60,117 Z" fill="#ef4444" stroke="#991b1b" stroke-width="2.2"/>
            <path d="M74,108 L72,120 M92,112 L91,124 M110,112 L111,124 M128,108 L130,120" stroke="#fef08a" stroke-width="4" stroke-linecap="round"/>
          </g>
        `;
      case 'bowtie':
        return `
          <g class="pg-accessory">
            <polygon points="100,114 78,103 78,125" fill="#ef4444" stroke="#991b1b" stroke-width="2.2" stroke-linejoin="round"/>
            <polygon points="100,114 122,103 122,125" fill="#ef4444" stroke="#991b1b" stroke-width="2.2" stroke-linejoin="round"/>
            <circle cx="100" cy="114" r="6.5" fill="#dc2626" stroke="#991b1b" stroke-width="2"/>
            <circle cx="98.5" cy="112.5" r="2" fill="#fca5a5"/>
          </g>
        `;
      case 'medal':
        return `
          <g class="pg-accessory">
            <path d="M84,106 L100,132 L116,106" fill="none" stroke="#2563eb" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M86,106 L100,129 L114,106" fill="none" stroke="#ef4444" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
            <circle cx="100" cy="137" r="12" fill="#facc15" stroke="#a16207" stroke-width="2.2"/>
            <polygon points="100,129 102.6,134.3 108.5,135 104.2,139 105.3,144.8 100,142 94.7,144.8 95.8,139 91.5,135 97.4,134.3"
                     fill="#fef9c3" stroke="#ca8a04" stroke-width="1"/>
          </g>
        `;
      case 'cape':
        // Clasp on chest (cape itself is behind the body)
        return `
          <g class="pg-accessory">
            <path d="M68,104 Q100,118 132,104" fill="none" stroke="#dc2626" stroke-width="6" stroke-linecap="round"/>
            <circle cx="100" cy="112" r="7" fill="#facc15" stroke="#a16207" stroke-width="2"/>
            <circle cx="100" cy="112" r="3" fill="#ef4444"/>
          </g>
        `;
      default:
        return '';
    }
  }

  function renderEyesAndBeak(expression) {
    if (expression === 'shocked') {
      return `
        <g class="pg-face">
          <!-- Wide shocked eyes -->
          <circle cx="81" cy="78" r="10.5" fill="#ffffff" stroke="#0f172a" stroke-width="2"/>
          <circle cx="119" cy="78" r="10.5" fill="#ffffff" stroke="#0f172a" stroke-width="2"/>
          <circle cx="81" cy="78" r="3.8" fill="#0f172a"/>
          <circle cx="119" cy="78" r="3.8" fill="#0f172a"/>
          <!-- Open panicked beak -->
          <path d="M90,90 Q100,83 110,90 Q100,106 90,90 Z" fill="#f97316" stroke="#c2410c" stroke-width="2"/>
          <ellipse cx="100" cy="95" rx="4.5" ry="4.5" fill="#7f1d1d"/>
          <!-- Exclamation badge -->
          <g class="pg-exclaim">
            <circle cx="152" cy="48" r="15" fill="#ef4444" stroke="#ffffff" stroke-width="2.5"/>
            <rect x="149.5" y="38" width="5" height="12" rx="2.5" fill="#ffffff"/>
            <circle cx="152" cy="55" r="2.8" fill="#ffffff"/>
          </g>
        </g>
      `;
    }

    if (expression === 'celebrate') {
      return `
        <g class="pg-face">
          <!-- Happy curved smiling eyes -->
          <path d="M72,80 Q81,68 90,80" fill="none" stroke="#0f172a" stroke-width="4" stroke-linecap="round"/>
          <path d="M110,80 Q119,68 128,80" fill="none" stroke="#0f172a" stroke-width="4" stroke-linecap="round"/>
          <!-- Rosy cheeks -->
          <ellipse cx="67" cy="90" rx="8" ry="5" fill="#fb7185" opacity="0.55"/>
          <ellipse cx="133" cy="90" rx="8" ry="5" fill="#fb7185" opacity="0.55"/>
          <!-- Happy open beak -->
          <path d="M89,89 Q100,82 111,89 Q100,104 89,89 Z" fill="#fb923c" stroke="#c2410c" stroke-width="2"/>
          <path d="M94,91 Q100,98 106,91" fill="none" stroke="#9a3412" stroke-width="2" stroke-linecap="round"/>
        </g>
      `;
    }

    // Default cute blinking eyes
    return `
      <g class="pg-face">
        <g class="pg-eyes">
          <ellipse cx="81" cy="78" rx="8.5" ry="9.5" fill="#0f172a"/>
          <circle cx="78" cy="74.5" r="3.2" fill="#ffffff"/>
          <circle cx="83.5" cy="81" r="1.4" fill="#ffffff" opacity="0.8"/>

          <ellipse cx="119" cy="78" rx="8.5" ry="9.5" fill="#0f172a"/>
          <circle cx="116" cy="74.5" r="3.2" fill="#ffffff"/>
          <circle cx="121.5" cy="81" r="1.4" fill="#ffffff" opacity="0.8"/>
        </g>
        <!-- Rosy cheeks -->
        <ellipse cx="67" cy="90" rx="7.5" ry="4.5" fill="#fda4af" opacity="0.5"/>
        <ellipse cx="133" cy="90" rx="7.5" ry="4.5" fill="#fda4af" opacity="0.5"/>
        <!-- Cute Beak -->
        <path d="M89,89 Q100,82 111,89 Q100,102 89,89 Z" fill="#fb923c" stroke="#ea580c" stroke-width="1.8"/>
        <path d="M93,88 Q100,85 107,88" fill="none" stroke="#fed7aa" stroke-width="1.6" stroke-linecap="round"/>
      </g>
    `;
  }

  /**
   * Renders a full high-detail animated SVG penguin.
   * @param {Object} avatar { color, hat, glasses, accessory }
   * @param {Object} opts { expression: 'happy'|'shocked'|'celebrate', size: number|string, stateClass: string, shield: boolean, comboLevel: number }
   */
  window.BuzulApp.renderPenguinSVG = function (avatar = {}, opts = {}) {
    svgInstanceCounter += 1;
    const uid = svgInstanceCounter;
    const palette = getColorPalette(avatar.color || 'classic');
    const hat = avatar.hat || 'none';
    const glasses = avatar.glasses || 'none';
    const accessory = avatar.accessory || 'none';
    const expression = opts.expression || 'happy';
    const stateClass = opts.stateClass || 'pg-idle';
    const shield = Boolean(opts.shield);
    const comboLevel = opts.comboLevel || 0;
    const extraClass = opts.className || '';

    const comboAura =
      comboLevel >= 5
        ? `<g class="pg-aura pg-aura-mega">
             <ellipse cx="100" cy="116" rx="76" ry="86" fill="none" stroke="#facc15" stroke-width="4" stroke-dasharray="14 8" opacity="0.9"/>
             <ellipse cx="100" cy="116" rx="68" ry="78" fill="url(#megaAura_${uid})" opacity="0.35"/>
           </g>`
        : comboLevel >= 3
        ? `<g class="pg-aura pg-aura-fire">
             <ellipse cx="100" cy="116" rx="72" ry="82" fill="none" stroke="#38bdf8" stroke-width="3.5" stroke-dasharray="10 8" opacity="0.85"/>
             <ellipse cx="100" cy="116" rx="64" ry="74" fill="url(#fireAura_${uid})" opacity="0.28"/>
           </g>`
        : '';

    const shieldBubble = shield
      ? `<g class="pg-shield-dome">
           <circle cx="100" cy="108" r="88" fill="url(#shieldGrad_${uid})" stroke="#7ef9ff" stroke-width="3.5" stroke-dasharray="8 4"/>
           <path d="M52,64 A70,70 0 0,1 124,38" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.65"/>
         </g>`
      : '';

    return `
      <svg class="penguin-svg ${stateClass} ${extraClass}" viewBox="0 0 200 210" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Penguen Karakteri">
        <defs>
          <linearGradient id="bodyGrad_${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${palette.wing}"/>
            <stop offset="55%" stop-color="${palette.body}"/>
            <stop offset="100%" stop-color="${palette.dark}"/>
          </linearGradient>
          <radialGradient id="bellyGrad_${uid}" cx="50%" cy="35%" r="65%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="80%" stop-color="#f1f5f9"/>
            <stop offset="100%" stop-color="#dbeafe"/>
          </radialGradient>
          <linearGradient id="capeGrad_${uid}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#ef4444"/>
            <stop offset="100%" stop-color="#991b1b"/>
          </linearGradient>
          <linearGradient id="beanieGrad_${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#f43f5e"/>
            <stop offset="100%" stop-color="#be123c"/>
          </linearGradient>
          <linearGradient id="goldGrad_${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fef08a"/>
            <stop offset="50%" stop-color="#facc15"/>
            <stop offset="100%" stop-color="#d97706"/>
          </linearGradient>
          <radialGradient id="shieldGrad_${uid}" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#e0f2fe" stop-opacity="0.35"/>
            <stop offset="70%" stop-color="#38bdf8" stop-opacity="0.16"/>
            <stop offset="100%" stop-color="#0284c7" stop-opacity="0.4"/>
          </radialGradient>
          <radialGradient id="fireAura_${uid}" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.1"/>
            <stop offset="100%" stop-color="#0ea5e9" stop-opacity="0.7"/>
          </radialGradient>
          <radialGradient id="megaAura_${uid}" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stop-color="#fde047" stop-opacity="0.15"/>
            <stop offset="100%" stop-color="#f97316" stop-opacity="0.8"/>
          </radialGradient>
        </defs>

        <!-- Ground shadow -->
        <ellipse class="pg-shadow" cx="100" cy="192" rx="46" ry="10" fill="#071327" opacity="0.32"/>

        ${comboAura}

        <g class="pg-body-group">
          ${renderCape(accessory, uid)}

          <!-- Feet -->
          <g class="pg-feet">
            <ellipse cx="78" cy="183" rx="18" ry="9" fill="#fb923c" stroke="#c2410c" stroke-width="2" transform="rotate(-8 78 183)"/>
            <ellipse cx="122" cy="183" rx="18" ry="9" fill="#fb923c" stroke="#c2410c" stroke-width="2" transform="rotate(8 122 183)"/>
          </g>

          <!-- Left & Right Wings -->
          <g class="pg-wing-left">
            <path d="M53,106 C30,118 24,148 39,159 C50,164 59,144 60,124 Z"
                  fill="${palette.body}" stroke="${palette.dark}" stroke-width="2.4" stroke-linejoin="round"/>
          </g>
          <g class="pg-wing-right">
            <path d="M147,106 C170,118 176,148 161,159 C150,164 141,144 140,124 Z"
                  fill="${palette.body}" stroke="${palette.dark}" stroke-width="2.4" stroke-linejoin="round"/>
          </g>

          <!-- Main Torso & Head Silhouette -->
          <path d="M100,44 C64,44 48,74 49,116 C50,158 64,184 100,184 C136,184 150,158 151,116 C152,74 136,44 100,44 Z"
                fill="url(#bodyGrad_${uid})" stroke="${palette.dark}" stroke-width="2.8"/>

          <!-- Cute White Heart-Shaped Face & Belly Patch -->
          <path d="M100,66 C88,52 62,58 62,84 C62,102 68,110 66,128 C64,158 76,177 100,177 C124,177 136,158 134,128 C132,110 138,102 138,84 C138,58 112,52 100,66 Z"
                fill="url(#bellyGrad_${uid})"/>

          <!-- Soft top sheen -->
          <ellipse cx="88" cy="53" rx="14" ry="5" fill="#ffffff" opacity="0.16" transform="rotate(-10 88 53)"/>

          <!-- Eyes & Beak -->
          ${renderEyesAndBeak(expression)}

          <!-- Neck Accessories -->
          ${renderAccessory(accessory)}

          <!-- Glasses -->
          ${renderGlasses(glasses)}

          <!-- Hat -->
          ${renderHat(hat, uid)}
        </g>

        ${shieldBubble}
      </svg>
    `;
  };
})();
