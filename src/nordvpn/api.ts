const API_BASE = "https://api.nordvpn.com/v1";
const COUNTRIES_TTL_MS = 12 * 60 * 60 * 1000;

export type Insights = {
	ip: string;
	country?: string;
	country_code?: string;
	city?: string;
	protected: boolean;
};

export type ApiCity = {
	id: number;
	name: string;
	serverCount?: number;
};

export type ApiCountry = {
	id: number;
	name: string;
	code: string;
	serverCount?: number;
	cities: ApiCity[];
};

async function getJson<T>(path: string, params?: Record<string, string>, timeoutMs = 8000): Promise<T> {
	const url = new URL(`${API_BASE}${path}`);
	for (const [key, value] of Object.entries(params ?? {})) {
		url.searchParams.append(key, value);
	}

	const response = await fetch(url, {
		headers: { accept: "application/json" },
		signal: AbortSignal.timeout(timeoutMs)
	});
	if (!response.ok) {
		throw new Error(`NordVPN API request failed (${response.status}) for ${url.pathname}`);
	}
	return (await response.json()) as T;
}

/**
 * Gets information about the current public IP, including whether it belongs to NordVPN ("protected").
 */
export function fetchInsights(): Promise<Insights> {
	return getJson<Insights>("/helpers/ips/insights", undefined, 5000);
}

let countriesCache: { fetchedAt: number; data: Promise<ApiCountry[]> } | undefined;

/**
 * Gets all countries (and their cities) that have NordVPN servers, sorted by name. Results are cached.
 */
export function getCountries(): Promise<ApiCountry[]> {
	if (countriesCache && Date.now() - countriesCache.fetchedAt < COUNTRIES_TTL_MS) {
		return countriesCache.data;
	}

	const data = getJson<ApiCountry[]>("/servers/countries").then((countries) =>
		countries
			.map((country) => ({
				...country,
				cities: [...(country.cities ?? [])].sort((a, b) => a.name.localeCompare(b.name))
			}))
			.sort((a, b) => a.name.localeCompare(b.name))
	);
	countriesCache = { fetchedAt: Date.now(), data };
	data.catch(() => {
		if (countriesCache?.data === data) {
			countriesCache = undefined;
		}
	});
	return data;
}

export async function findCountry(code: string | undefined): Promise<ApiCountry | undefined> {
	if (!code) {
		return undefined;
	}
	const countries = await getCountries();
	return countries.find((country) => country.code.toUpperCase() === code.toUpperCase());
}

/**
 * Gets the name of the recommended (least loaded) standard server in the given country/city, e.g. "United States #5867".
 */
export async function getRecommendedServerName(countryId: number, cityId?: string): Promise<string | undefined> {
	const params: Record<string, string> = {
		"filters[country_id]": String(countryId),
		"filters[servers_groups][identifier]": "legacy_standard",
		"fields[servers.name]": "",
		limit: "1"
	};
	if (cityId) {
		params["filters[country_city_id]"] = cityId;
	}
	const servers = await getJson<{ name: string }[]>("/servers/recommendations", params);
	return servers[0]?.name;
}
