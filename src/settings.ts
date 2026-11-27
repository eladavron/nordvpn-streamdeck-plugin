import { type ConnectTarget, TITLE_FORMATS, type TitleFormat } from "./nordvpn/core";

export type GlobalSettings = {
	/** Optional path to NordVPN.exe (or its folder); auto-detected when empty. */
	nordvpnPath?: string;
};

/**
 * A country/city selection. `country` is the ISO country code and `city` is the NordVPN city ID ("" = any city).
 * The names are resolved by the plugin when the selection changes so titles can render without an API call.
 */
export type LocationSettings = {
	country?: string;
	countryName?: string;
	city?: string;
	cityName?: string;
};

export type ToggleSettings = LocationSettings & {
	titleFormat?: TitleFormat;
};

export type WhenActiveBehavior = "disconnect" | "reconnect" | "nothing";

export type PresetSettings = LocationSettings & {
	label?: string;
	whenActive?: WhenActiveBehavior;
};

const DEFAULT_TITLE_FORMAT: TitleFormat = "city-country";
const DEFAULT_WHEN_ACTIVE: WhenActiveBehavior = "disconnect";
const WHEN_ACTIVE_BEHAVIORS: readonly WhenActiveBehavior[] = ["disconnect", "reconnect", "nothing"];

export function getTitleFormat(settings: ToggleSettings): TitleFormat {
	return TITLE_FORMATS.includes(settings.titleFormat as TitleFormat) ? (settings.titleFormat as TitleFormat) : DEFAULT_TITLE_FORMAT;
}

export function getWhenActive(settings: PresetSettings): WhenActiveBehavior {
	return WHEN_ACTIVE_BEHAVIORS.includes(settings.whenActive as WhenActiveBehavior)
		? (settings.whenActive as WhenActiveBehavior)
		: DEFAULT_WHEN_ACTIVE;
}

export function getTarget(settings: LocationSettings): ConnectTarget | undefined {
	if (!settings.country) {
		return undefined;
	}
	return {
		countryCode: settings.country,
		countryName: settings.countryName || settings.country,
		cityId: settings.city || undefined,
		cityName: settings.city ? settings.cityName : undefined
	};
}

export function getPresetLabel(settings: PresetSettings): string {
	return settings.label?.trim() || (settings.city && settings.cityName) || settings.countryName || settings.country || "";
}
