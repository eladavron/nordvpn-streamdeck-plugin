/**
 * Pure helpers and types shared by the monitor and actions. This module intentionally has no runtime imports so
 * it can be unit tested directly with Node.js.
 */

export type ConnectionState = "connected" | "disconnected" | "unknown";

export type VpnStatus = {
	state: ConnectionState;
	ip?: string;
	country?: string;
	countryCode?: string;
	city?: string;
};

export type ConnectTarget = {
	countryCode: string;
	countryName: string;
	cityId?: string;
	cityName?: string;
};

export type PendingOperation = {
	kind: "connect" | "disconnect";
	target?: ConnectTarget;
	/** The IP reported before the operation started; used to detect that a server switch actually happened. */
	fromIp?: string;
	fromState: ConnectionState;
	startedAt: number;
};

export type TitleFormat = "city-country" | "city-code" | "country" | "city" | "code" | "none";

export const TITLE_FORMATS: readonly TitleFormat[] = ["city-country", "city-code", "country", "city", "code", "none"];

export function isSameCountry(status: VpnStatus, target: ConnectTarget): boolean {
	return !!status.countryCode && status.countryCode.toUpperCase() === target.countryCode.toUpperCase();
}

export function isSameCity(status: VpnStatus, target: ConnectTarget): boolean {
	return !target.cityName || (!!status.city && normalize(status.city) === normalize(target.cityName));
}

export function isSameTarget(a: ConnectTarget, b: ConnectTarget): boolean {
	return a.countryCode.toUpperCase() === b.countryCode.toUpperCase() && (a.cityId ?? "") === (b.cityId ?? "");
}

/**
 * Determines whether a pending connect/disconnect has completed given the latest observed status.
 */
export function isPendingSatisfied(pending: PendingOperation, status: VpnStatus): boolean {
	if (pending.kind === "disconnect") {
		return status.state !== "connected";
	}

	if (status.state !== "connected") {
		return false;
	}

	if (!pending.target) {
		return true;
	}

	// While switching servers the old exit IP is briefly still reported, so require the IP to change when we were
	// already connected; otherwise a same-country switch would be considered complete before it happened.
	const switched = pending.fromState !== "connected" || !pending.fromIp || status.ip !== pending.fromIp;
	return switched && isSameCountry(status, pending.target);
}

/**
 * Builds the NordVPN Windows CLI arguments for a connection request.
 * @param target Either a group (country name) or an explicit server name; when omitted a quick connect is issued.
 */
export function buildConnectArgs(target?: { group?: string; serverName?: string }): string[] {
	if (target?.serverName) {
		return ["-c", "-n", target.serverName];
	}
	if (target?.group) {
		return ["-c", "-g", target.group];
	}
	return ["-c"];
}

export function formatLocation(location: Pick<VpnStatus, "country" | "countryCode" | "city">, format: TitleFormat): string {
	const { country, countryCode, city } = location;
	switch (format) {
		case "none":
			return "";
		case "code":
			return countryCode ?? country ?? "";
		case "country":
			return country ?? countryCode ?? "";
		case "city":
			return city ?? country ?? countryCode ?? "";
		case "city-code":
			return joinLines(city, countryCode ?? country);
		case "city-country":
		default:
			return joinLines(city, country ?? countryCode);
	}
}

/**
 * Formats and wraps a location for display on a key, falling back to the country code when the full country name
 * would make the title too tall.
 */
export function formatLocationTitle(location: Pick<VpnStatus, "country" | "countryCode" | "city">, format: TitleFormat, maxLines = 3): string {
	const title = wrapTitle(formatLocation(location, format));
	if (format === "city-country" && title.split("\n").length > maxLines) {
		return wrapTitle(formatLocation(location, "city-code"));
	}
	return title;
}

/**
 * Word-wraps each line of a title so it fits on a key; Stream Deck does not wrap titles automatically.
 */
export function wrapTitle(text: string, maxLineLength = 10): string {
	return text
		.split("\n")
		.flatMap((line) => wrapLine(line.trim(), maxLineLength))
		.join("\n");
}

function wrapLine(line: string, max: number): string[] {
	const lines: string[] = [];
	let current = "";
	for (const word of line.split(/\s+/).filter(Boolean)) {
		if (!current) {
			current = word;
		} else if (current.length + 1 + word.length <= max) {
			current += ` ${word}`;
		} else {
			lines.push(current);
			current = word;
		}
	}
	if (current) {
		lines.push(current);
	}
	return lines;
}

function joinLines(...parts: (string | undefined)[]): string {
	return parts.filter((part): part is string => !!part).join("\n");
}

function normalize(value: string): string {
	return value
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.trim();
}
