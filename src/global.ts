import streamDeck, { type Action, type SendToPluginEvent } from "@elgato/streamdeck";
import type { JsonValue } from "@elgato/utils";

import { findCountry, getCountries, getRecommendedServerName } from "./nordvpn/api";
import { runNordVpn } from "./nordvpn/cli";
import { buildConnectArgs, type ConnectTarget } from "./nordvpn/core";
import { monitor } from "./nordvpn/monitor";
import { type DataSourcePayload, type DataSourceResultItem, isDataSourceRequest } from "./sdpi";
import type { GlobalSettings, LocationSettings } from "./settings";

async function getNordVpnPath(): Promise<string | undefined> {
	const settings = await streamDeck.settings.getGlobalSettings<GlobalSettings>();
	return settings.nordvpnPath?.trim() || undefined;
}

/**
 * Connects to the given location, or to the best available server (Quick Connect) when no target is specified.
 */
export async function connect(target?: ConnectTarget): Promise<void> {
	monitor.beginConnect(target);
	try {
		const args = await resolveConnectArgs(target);
		streamDeck.logger.info("Connecting NordVPN.", args);
		await runNordVpn(args, await getNordVpnPath());
	} catch (error) {
		monitor.cancelPending();
		throw error;
	}
}

export async function disconnect(): Promise<void> {
	monitor.beginDisconnect();
	try {
		streamDeck.logger.info("Disconnecting NordVPN.");
		await runNordVpn(["-d"], await getNordVpnPath());
	} catch (error) {
		monitor.cancelPending();
		throw error;
	}
}

async function resolveConnectArgs(target?: ConnectTarget): Promise<string[]> {
	if (!target) {
		return buildConnectArgs();
	}

	const country = await findCountry(target.countryCode).catch((error) => {
		streamDeck.logger.warn("Unable to load NordVPN countries.", error);
		return undefined;
	});

	// The CLI can only target countries (groups) or specific servers, so cities are resolved to their best server.
	if (target.cityId && country) {
		try {
			const serverName = await getRecommendedServerName(country.id, target.cityId);
			if (serverName) {
				return buildConnectArgs({ serverName });
			}
		} catch (error) {
			streamDeck.logger.warn(`Unable to find a server in ${target.cityName ?? target.cityId}; falling back to the country.`, error);
		}
	}

	return buildConnectArgs({ group: country?.name ?? target.countryName });
}

/**
 * Responds to sdpi-components data source requests for the country/city drop-downs.
 */
export async function handleDataSourceRequest(
	ev: SendToPluginEvent<JsonValue, LocationSettings>,
	options: { anyCountryLabel?: string } = {}
): Promise<void> {
	if (!isDataSourceRequest(ev.payload)) {
		return;
	}

	let items: DataSourceResultItem[];
	try {
		switch (ev.payload.event) {
			case "getCountries":
				items = await countryItems(options.anyCountryLabel);
				break;
			case "getCities":
				items = await cityItems((await ev.action.getSettings()).country);
				break;
			default:
				return;
		}
	} catch (error) {
		streamDeck.logger.error(`Unable to load data source "${ev.payload.event}".`, error);
		items = [{ label: "Unable to load locations", value: "", disabled: true }];
	}

	await streamDeck.ui.sendToPropertyInspector({ event: ev.payload.event, items } satisfies DataSourcePayload);
}

async function countryItems(anyCountryLabel?: string): Promise<DataSourceResultItem[]> {
	const countries = await getCountries();
	const items: DataSourceResultItem[] = countries.map((country) => ({ label: country.name, value: country.code }));
	return anyCountryLabel ? [{ label: anyCountryLabel, value: "" }, ...items] : items;
}

async function cityItems(countryCode: string | undefined): Promise<DataSourceResultItem[]> {
	const country = await findCountry(countryCode);
	const cities = country?.cities.map((city) => ({ label: city.name, value: String(city.id) })) ?? [];
	return [{ label: "Any city (fastest server)", value: "" }, ...cities];
}

/**
 * Normalizes a changed location selection: resolves display names, resets the city when it does not belong to the
 * selected country, and refreshes the city drop-down when the country changes.
 */
export async function applyLocationSettings<T extends LocationSettings>(
	action: Action<T>,
	previous: T | undefined,
	settings: T
): Promise<T> {
	const next: T = { ...settings };
	if (!settings.country) {
		next.city = "";
		delete next.countryName;
		delete next.cityName;
	} else {
		const country = await findCountry(settings.country).catch(() => undefined);
		if (country) {
			const city = country.cities.find((candidate) => String(candidate.id) === settings.city);
			next.countryName = country.name;
			next.city = city ? String(city.id) : "";
			next.cityName = city?.name ?? "";
		}
	}

	if (JSON.stringify(next) !== JSON.stringify(settings)) {
		await action.setSettings(next);
	}

	if (previous?.country !== settings.country) {
		await streamDeck.ui.sendToPropertyInspector({ event: "getCities", items: await cityItems(next.country).catch(() => []) } satisfies DataSourcePayload);
	}

	return next;
}
