// Generates Elgato Marketplace assets (app icon 288x288, thumbnail 1920x960) from the plugin's own artwork.
// Usage: node render-marketplace.cjs <repoRoot>   (requires `sharp` to be resolvable)
const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

const root = process.argv[2];
const keysDir = path.join(root, "com.eladavron.nordvpn.sdPlugin", "imgs", "actions");
const outDir = path.join(root, "assets", "marketplace");

const shield = "M128 40 L190 62 V114 C190 158 164 190 128 210 C92 190 66 158 66 114 V62 Z";
const logo = (id) => `
	<path d="${shield}" fill="#ffffff" fill-opacity="0.14" stroke="#ffffff" stroke-width="12" stroke-linejoin="round"/>
	<path d="M109 99 A28 28 0 1 0 147 99" fill="none" stroke="#ffffff" stroke-width="12" stroke-linecap="round"/>
	<line x1="128" y1="82" x2="128" y2="118" stroke="#ffffff" stroke-width="12" stroke-linecap="round"/>`;

// App icon: full-bleed square (Marketplace applies its own corner rounding).
const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="288" height="288" viewBox="0 0 256 256">
	<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4687ff"/><stop offset="1" stop-color="#1b3f9e"/></linearGradient></defs>
	<rect width="256" height="256" fill="url(#bg)"/>
	<g transform="translate(128 132) scale(1.12) translate(-128 -125)">${logo()}</g>
</svg>`;

let uid = 0;
function keySvg(name, title, x, y, size) {
	const n = uid++;
	const inner = fs
		.readFileSync(path.join(keysDir, `${name}.svg`), "utf8")
		.replace(/<svg[^>]*>/, "")
		.replace(/<\/svg>\s*$/, "")
		.replace(/id="g"/g, `id="g${n}"`)
		.replace(/url\(#g\)/g, `url(#g${n})`);
	const lines = title.split("\n");
	const fontSize = Math.round(size * 0.13);
	const lineHeight = fontSize * 1.12;
	const baseY = y + size - size * 0.07 - (lines.length - 1) * lineHeight;
	const text = lines
		.map(
			(line, i) =>
				`<text x="${x + size / 2}" y="${baseY + i * lineHeight}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${fontSize}" fill="#ffffff" stroke="#000000" stroke-width="${fontSize * 0.14}" paint-order="stroke">${line}</text>`
		)
		.join("");
	const r = size * 0.14;
	return `
	<clipPath id="k${n}"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${r}"/></clipPath>
	<rect x="${x - 6}" y="${y - 6}" width="${size + 12}" height="${size + 12}" rx="${r + 6}" fill="#05070d" stroke="#2b3a5c" stroke-width="2"/>
	<g clip-path="url(#k${n})"><rect x="${x}" y="${y}" width="${size}" height="${size}" fill="#000000"/><svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 144 144">${inner}</svg></g>
	${text}`;
}

const keys = [
	["toggle-on", "London\nGB"],
	["preset-on", "London"],
	["preset-off", "Israel"],
	["preset-off", "New York"],
	["preset-off", "Germany"],
	["preset-off", "Japan"]
];
const size = 210;
const gap = 40;
const gridX = 1920 - 120 - (3 * size + 2 * gap);
const gridY = (960 - (2 * size + gap)) / 2;
const keyMarkup = keys.map(([name, title], i) => keySvg(name, title, gridX + (i % 3) * (size + gap), gridY + Math.floor(i / 3) * (size + gap), size)).join("");

const thumbnailSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="960" viewBox="0 0 1920 960">
	<defs>
		<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0a1430"/><stop offset="1" stop-color="#132c66"/></linearGradient>
		<radialGradient id="glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#4687ff" stop-opacity="0.35"/><stop offset="1" stop-color="#4687ff" stop-opacity="0"/></radialGradient>
		<linearGradient id="logoBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4687ff"/><stop offset="1" stop-color="#1b3f9e"/></linearGradient>
	</defs>
	<rect width="1920" height="960" fill="url(#bg)"/>
	<ellipse cx="${gridX + (3 * size + 2 * gap) / 2}" cy="480" rx="620" ry="460" fill="url(#glow)"/>
	<g transform="translate(130 190) scale(0.62)"><rect width="256" height="256" rx="56" fill="url(#logoBg)"/>${logo()}</g>
	<text x="130" y="470" font-family="Segoe UI, Arial, sans-serif" font-weight="700" font-size="78" fill="#ffffff">NordVPN Commander</text>
	<text font-family="Segoe UI, Arial, sans-serif" font-size="40" fill="#b9c9ef">
		<tspan x="132" y="550">Connect, disconnect and switch</tspan>
		<tspan x="132" y="606">VPN locations from your Stream Deck.</tspan>
	</text>
	<g font-family="Segoe UI, Arial, sans-serif" font-size="32" font-weight="600">
		<rect x="130" y="680" width="236" height="64" rx="32" fill="#4687ff" fill-opacity="0.18" stroke="#4687ff" stroke-width="2"/>
		<text x="248" y="723" text-anchor="middle" fill="#cfe0ff">Live status</text>
		<rect x="386" y="680" width="300" height="64" rx="32" fill="#4687ff" fill-opacity="0.18" stroke="#4687ff" stroke-width="2"/>
		<text x="536" y="723" text-anchor="middle" fill="#cfe0ff">Country &amp; city</text>
		<rect x="706" y="680" width="200" height="64" rx="32" fill="#4687ff" fill-opacity="0.18" stroke="#4687ff" stroke-width="2"/>
		<text x="806" y="723" text-anchor="middle" fill="#cfe0ff">Presets</text>
	</g>
	<text x="130" y="880" font-family="Segoe UI, Arial, sans-serif" font-size="22" fill="#9fb3de">Unofficial plugin. Not affiliated with or endorsed by NordVPN or Nord Security.</text>
	${keyMarkup}
</svg>`;

const background = `
	<defs>
		<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0a1430"/><stop offset="1" stop-color="#132c66"/></linearGradient>
		<radialGradient id="glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#4687ff" stop-opacity="0.3"/><stop offset="1" stop-color="#4687ff" stop-opacity="0"/></radialGradient>
	</defs>
	<rect width="1920" height="960" fill="url(#bg)"/>`;
const heading = (title, subtitle) => `
	<text x="960" y="150" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-weight="700" font-size="64" fill="#ffffff">${title}</text>
	<text x="960" y="214" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="36" fill="#b9c9ef">${subtitle}</text>`;
const arrow = (x, y) =>
	`<path d="M${x - 34} ${y} H${x + 30} M${x + 8} ${y - 22} L${x + 32} ${y} L${x + 8} ${y + 22}" fill="none" stroke="#4687ff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`;

// Gallery 1: the three states of the Connect / Disconnect key.
const g1Size = 300;
const g1Gap = 190;
const g1X = (1920 - (3 * g1Size + 2 * g1Gap)) / 2;
const g1Y = 330;
const g1States = [
	["toggle-off", "Not\nConnected", "Disconnected"],
	["toggle-pending", "Connecting…", "Connecting"],
	["toggle-on", "Tel Aviv\nIsrael", "Connected"]
];
const gallery1Svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="960" viewBox="0 0 1920 960">${background}
	<ellipse cx="960" cy="${g1Y + g1Size / 2}" rx="900" ry="330" fill="url(#glow)"/>
	${heading("One key to connect and disconnect", "See your connection status and location at a glance.")}
	${g1States
		.map(([name, title, label], i) => {
			const x = g1X + i * (g1Size + g1Gap);
			return `${keySvg(name, title, x, g1Y, g1Size)}
	<text x="${x + g1Size / 2}" y="${g1Y + g1Size + 80}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-weight="600" font-size="38" fill="#cfe0ff">${label}</text>
	${i < 2 ? arrow(x + g1Size + g1Gap / 2, g1Y + g1Size / 2) : ""}`;
		})
		.join("")}
</svg>`;

// Gallery 2: switching between presets (toggle, London preset, Japan preset) in three steps.
const g2Size = 170;
const g2Gap = 44;
const g2RowGap = 34;
const g2X = 1040;
const g2Y = 290;
const g2Rows = [
	["Connected to London", [["toggle-on", "London\nGB"], ["preset-on", "London"], ["preset-off", "Japan"]]],
	["Press the Japan preset", [["toggle-pending", "Connecting…"], ["preset-on", "London"], ["preset-pending", "Connecting…"]]],
	["Connected to Japan", [["toggle-on", "Tokyo\nJP"], ["preset-off", "London"], ["preset-on", "Japan"]]]
];
const gallery2Svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="960" viewBox="0 0 1920 960">${background}
	<ellipse cx="${g2X + (3 * g2Size + 2 * g2Gap) / 2}" cy="${g2Y + (3 * g2Size + 2 * g2RowGap) / 2}" rx="560" ry="420" fill="url(#glow)"/>
	${heading("Jump to preset countries and cities", "The active location lights up, so your presets double as a status display.")}
	${g2Rows
		.map(([label, rowKeys], row) => {
			const y = g2Y + row * (g2Size + g2RowGap);
			const pressed = row === 1 ? `<rect x="${g2X + 2 * (g2Size + g2Gap) - 16}" y="${y - 16}" width="${g2Size + 32}" height="${g2Size + 32}" rx="${g2Size * 0.14 + 16}" fill="none" stroke="#ffd84d" stroke-width="5" stroke-dasharray="14 10"/>` : "";
			return `
	<circle cx="360" cy="${y + g2Size / 2}" r="34" fill="#4687ff"/>
	<text x="360" y="${y + g2Size / 2 + 14}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-weight="700" font-size="38" fill="#ffffff">${row + 1}</text>
	<text x="420" y="${y + g2Size / 2 + 14}" font-family="Segoe UI, Arial, sans-serif" font-weight="600" font-size="40" fill="#cfe0ff">${label}</text>
	${rowKeys.map(([name, title], i) => keySvg(name, title, g2X + i * (g2Size + g2Gap), y, g2Size)).join("")}
	${pressed}`;
		})
		.join("")}
	<g font-family="Segoe UI, Arial, sans-serif" font-size="26" fill="#9fb3de" text-anchor="middle">
		<text x="${g2X + g2Size / 2}" y="${g2Y + 3 * g2Size + 2 * g2RowGap + 50}">Toggle</text>
		<text x="${g2X + g2Size + g2Gap + g2Size / 2}" y="${g2Y + 3 * g2Size + 2 * g2RowGap + 50}">London preset</text>
		<text x="${g2X + 2 * (g2Size + g2Gap) + g2Size / 2}" y="${g2Y + 3 * g2Size + 2 * g2RowGap + 50}">Japan preset</text>
	</g>
</svg>`;

const outputs = { "icon": iconSvg, "thumbnail": thumbnailSvg, "gallery-1-states": gallery1Svg, "gallery-2-presets": gallery2Svg };

// Gallery 3: a real Stream Deck screenshot of the plugin's settings, cropped to the keys and settings panel.
async function renderGallery3() {
	const source = path.join(outDir, "source", "stream-deck-toggle-settings.png");
	if (!fs.existsSync(source)) {
		console.log("gallery-3-settings.png: skipped (no source screenshot)");
		return;
	}
	const crop = { left: 60, top: 210, width: 880, height: 1188 };
	const shotHeight = 760;
	const shotWidth = Math.round((crop.width * shotHeight) / crop.height);
	const shotX = 1920 - 150 - shotWidth;
	const shotY = (960 - shotHeight) / 2;
	const shot = await sharp(source).extract(crop).resize(shotWidth, shotHeight).png().toBuffer();
	const r = 22;
	const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${shotWidth}" height="${shotHeight}"><rect width="${shotWidth}" height="${shotHeight}" rx="${r}" fill="#fff"/></svg>`);
	const rounded = await sharp(shot).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();

	const bullets = ["Use Quick Connect, or pick a country", "Narrow it down to a specific city", "Choose what the key shows while connected"];
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="960" viewBox="0 0 1920 960">${background}
	<ellipse cx="${shotX + shotWidth / 2}" cy="480" rx="560" ry="460" fill="url(#glow)"/>
	<text font-family="Segoe UI, Arial, sans-serif" font-weight="700" font-size="64" fill="#ffffff">
		<tspan x="130" y="330">Set it up in seconds</tspan>
	</text>
	<text x="132" y="400" font-family="Segoe UI, Arial, sans-serif" font-size="36" fill="#b9c9ef">Everything is configured right in Stream Deck.</text>
	${bullets
		.map(
			(text, i) => `
	<circle cx="152" cy="${500 + i * 84}" r="12" fill="#4687ff"/>
	<text x="184" y="${512 + i * 84}" font-family="Segoe UI, Arial, sans-serif" font-size="34" fill="#cfe0ff">${text}</text>`
		)
		.join("")}
	<rect x="${shotX - 2}" y="${shotY - 2}" width="${shotWidth + 4}" height="${shotHeight + 4}" rx="${r + 2}" fill="#000" stroke="#2b3a5c" stroke-width="3"/>
</svg>`;
	const file = path.join(outDir, "gallery-3-settings.png");
	await sharp(Buffer.from(svg)).composite([{ input: rounded, left: shotX, top: shotY }]).png().toFile(file);
	const meta = await sharp(file).metadata();
	console.log(`gallery-3-settings.png: ${meta.width}x${meta.height} ${meta.format}`);
}

(async () => {
	fs.mkdirSync(outDir, { recursive: true });
	for (const [name, svg] of Object.entries(outputs)) {
		fs.writeFileSync(path.join(outDir, `${name}.svg`), svg);
		await sharp(Buffer.from(svg)).png().toFile(path.join(outDir, `${name}.png`));
		const meta = await sharp(path.join(outDir, `${name}.png`)).metadata();
		console.log(`${name}.png: ${meta.width}x${meta.height} ${meta.format}`);
	}
	await renderGallery3();
})();








