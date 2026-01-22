// =========================
// Constants
// =========================
const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

const LIGHTNESS_MAP = {
    50: 96, 100: 92, 200: 85, 300: 75,
    400: 65, 500: 55, 600: 48, 700: 40,
    800: 30, 900: 20, 950: 12
};

// =========================
// Color Conversions
// =========================
function hexToHSL(hex) {
    let r = parseInt(hex.slice(1, 3), 16) / 255;
    let g = parseInt(hex.slice(3, 5), 16) / 255;
    let b = parseInt(hex.slice(5, 7), 16) / 255;

    let max = Math.max(r, g, b);
    let min = Math.min(r, g, b);
    let delta = max - min;
    let h = 0, s = 0;
    let l = (max + min) / 2;

    if (delta !== 0) {
        s = delta / (1 - Math.abs(2 * l - 1));
        switch (max) {
            case r: h = ((g - b) / delta) % 6; break;
            case g: h = (b - r) / delta + 2; break;
            case b: h = (r - g) / delta + 4; break;
        }
        h = Math.round(h * 60);
        if (h < 0) h += 360;
    }

    return { h, s: Math.round(s * 100), l: Math.round(l * 100) };
}

function hslToHex(h, s, l) {
    s /= 100; l /= 100;
    let c = (1 - Math.abs(2 * l - 1)) * s;
    let x = c * (1 - Math.abs((h / 60) % 2 - 1));
    let m = l - c / 2;
    let r = 0, g = 0, b = 0;

    if (h < 60) [r, g, b] = [c, x, 0];
    else if (h < 120) [r, g, b] = [x, c, 0];
    else if (h < 180) [r, g, b] = [0, c, x];
    else if (h < 240) [r, g, b] = [0, x, c];
    else if (h < 300) [r, g, b] = [x, 0, c];
    else[r, g, b] = [c, 0, x];

    r = Math.round((r + m) * 255);
    g = Math.round((g + m) * 255);
    b = Math.round((b + m) * 255);

    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase();
}

function hslToRGB(h, s, l) {
    s /= 100; l /= 100;
    let c = (1 - Math.abs(2 * l - 1)) * s;
    let x = c * (1 - Math.abs((h / 60) % 2 - 1));
    let m = l - c / 2;
    let r = 0, g = 0, b = 0;

    if (h < 60) { r = c; g = x; b = 0; }
    else if (h < 120) { r = x; g = c; b = 0; }
    else if (h < 180) { r = 0; g = c; b = x; }
    else if (h < 240) { r = 0; g = x; b = c; }
    else if (h < 300) { r = x; g = 0; b = c; }
    else { r = c; g = 0; b = x; }

    return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

function rgbToCmyk(r, g, b) {
    let c = 1 - r / 255;
    let m = 1 - g / 255;
    let y = 1 - b / 255;
    let k = Math.min(c, m, y);
    if (k === 1) return [0, 0, 0, 100];
    c = Math.round((c - k) / (1 - k) * 100);
    m = Math.round((m - k) / (1 - k) * 100);
    y = Math.round((y - k) / (1 - k) * 100);
    k = Math.round(k * 100);
    return [c, m, y, k];
}

// =========================
// Shade detection
// =========================
function detectBaseShade(lightness) {
    let closestShade = 500;
    let minDiff = Infinity;
    for (const [shade, L] of Object.entries(LIGHTNESS_MAP)) {
        const diff = Math.abs(lightness - L);
        if (diff < minDiff) { minDiff = diff; closestShade = Number(shade); }
    }
    return closestShade;
}

// =========================
// Adjustments per mode
// =========================
function adjustSaturation(baseS, shade, mode) {
    if (baseS < 8) return 0;
    let s = baseS;

    switch (mode) {
        case "balanced":
            if (shade <= 100) s += 18;
            else if (shade <= 300) s += 10;
            else if (shade === 400) s += 4;
            else if (shade <= 700) s -= 10;
            else if (shade <= 900) s -= 20;
            else s -= 28;
            break;
        case "vibrant":
            if (shade <= 100) s += 28;
            else if (shade <= 300) s += 20;
            else if (shade === 400) s += 12;
            else if (shade <= 700) s -= 2;
            else if (shade <= 900) s -= 10;
            else s -= 18;
            break;
        case "contrast":
            if (shade <= 100) s += 10;
            else if (shade <= 300) s += 5;
            else if (shade === 400) s += 0;
            else if (shade <= 700) s -= 15;
            else if (shade <= 900) s -= 25;
            else s -= 35;
            break;
    }

    return Math.min(Math.max(s, 0), 100);
}

function adjustHue(baseH, baseS, shade, mode) {
    if (baseS < 10) return baseH;
    const isWarm = baseH < 70 || baseH > 300;
    let h = baseH;

    switch (mode) {
        case "balanced":
            if (shade < 500) h += isWarm ? 2 : -2;
            else if (shade > 500) h += isWarm ? -6 : 4;
            break;
        case "vibrant":
            if (shade < 500) h += isWarm ? 5 : -5;
            else if (shade > 500) h += isWarm ? -8 : 6;
            break;
        case "contrast":
            if (shade < 500) h += 0;
            else if (shade > 500) h += 0;
            break;
    }

    return (h + 360) % 360;
}

function getLightnessForMode(shade, baseL, mode) {
    const baseShade = detectBaseShade(baseL);
    let L = LIGHTNESS_MAP[shade] + (baseL - LIGHTNESS_MAP[baseShade]);
    if (mode === "contrast") {
        if (shade <= 200) L += 5;
        else if (shade >= 700) L -= 5;
    }
    return Math.min(Math.max(L, 4), 96);
}

// =========================
// Palette generator
// =========================
function generatePalette(baseHex, mode = "balanced") {
    const base = hexToHSL(baseHex);
    const palette = {};

    for (const shade of SHADES) {
        const L = getLightnessForMode(shade, base.l, mode);
        const S = adjustSaturation(base.s, shade, mode);
        const H = adjustHue(base.h, base.s, shade, mode);
        const hex = hslToHex(H, S, L);
        const rgb = hslToRGB(H, S, L);
        const cmyk = rgbToCmyk(...rgb);
        palette[shade] = { hex, rgb, hsl: { h: H, s: S, l: L }, cmyk };
    }

    return palette;
}

// =========================
// Render palette
// =========================
function displayPalette(baseHex, mode = "balanced") {
    const container = document.getElementById("palette");
    container.innerHTML = "";
    const palette = generatePalette(baseHex, mode);

    for (const [shade, data] of Object.entries(palette)) {
        const brightness = (data.rgb[0] * 299 + data.rgb[1] * 587 + data.rgb[2] * 114) / 1000;
        const div = document.createElement("div");
        div.className = `color-block${brightness < 60 ? " dark" : ""}`;
        div.innerHTML = `
      <div class="color-swatch" style="background-color:${data.hex}"></div>
      <div class="color-meta${brightness < 60 ? " dark" : ""}">
        <div class="shade"><b>Shade:</b> ${shade}</div>
        <div class="hex"><b>HEX:</b> <code>${data.hex}</code></div>
        <div><b>RGB:</b> <code>${data.rgb.join(', ')}</code></div>
        <div><b>HSL:</b> <code>${data.hsl.h}, ${data.hsl.s}%, ${data.hsl.l}%</code></div>
        <div><b>CMYK:</b> <code>${data.cmyk.join(', ')}</code></div>
        <div><b>Mode:</b> ${mode}</div>
      </div>
    `;
        container.appendChild(div);
    }
}

// =========================
// Events
// =========================
document.addEventListener("DOMContentLoaded", () => {
    const generateBtn = document.getElementById("generate");
    const baseHexInput = document.getElementById("baseHex");
    const baseColorInput = document.getElementById("baseColor");
    const modeSelect = document.getElementById("mode");

    const updatePalette = () => {
        const value = baseHexInput.value.toUpperCase();
        const mode = modeSelect.value;
        if (/^#([0-9A-F]{6})$/.test(value)) displayPalette(value, mode);
    };

    generateBtn.addEventListener("click", updatePalette);
    baseColorInput.addEventListener("input", e => {
        baseHexInput.value = e.target.value.toUpperCase();
        updatePalette();
    });
    modeSelect.addEventListener("change", updatePalette);

    // Initial render
    updatePalette();
});
