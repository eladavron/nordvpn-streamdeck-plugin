import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
	buildConnectArgs,
	formatLocation,
	formatLocationTitle,
	isPendingSatisfied,
	type PendingOperation,
	wrapTitle
} from "../src/nordvpn/core.ts";

const us = { countryCode: "US", countryName: "United States", cityId: "8761958", cityName: "Los Angeles" };

function pending(overrides: Partial<PendingOperation>): PendingOperation {
	return { kind: "connect", fromState: "disconnected", startedAt: 0, ...overrides };
}

describe("isPendingSatisfied", () => {
	it("completes a quick connect once connected anywhere", () => {
		assert.equal(isPendingSatisfied(pending({}), { state: "disconnected" }), false);
		assert.equal(isPendingSatisfied(pending({}), { state: "connected", countryCode: "IL" }), true);
	});

	it("requires the target country for a targeted connect", () => {
		const op = pending({ target: us });
		assert.equal(isPendingSatisfied(op, { state: "connected", ip: "1.1.1.1", countryCode: "IL" }), false);
		assert.equal(isPendingSatisfied(op, { state: "connected", ip: "2.2.2.2", countryCode: "us" }), true);
	});

	it("waits for the exit IP to change when switching servers within the same country", () => {
		const op = pending({ target: us, fromState: "connected", fromIp: "1.1.1.1" });
		assert.equal(isPendingSatisfied(op, { state: "connected", ip: "1.1.1.1", countryCode: "US" }), false);
		assert.equal(isPendingSatisfied(op, { state: "connected", ip: "3.3.3.3", countryCode: "US" }), true);
	});

	it("completes a disconnect once no longer connected, including when offline", () => {
		const op = pending({ kind: "disconnect", fromState: "connected" });
		assert.equal(isPendingSatisfied(op, { state: "connected" }), false);
		assert.equal(isPendingSatisfied(op, { state: "disconnected" }), true);
		assert.equal(isPendingSatisfied(op, { state: "unknown" }), true);
	});
});

describe("buildConnectArgs", () => {
	it("builds quick connect, group and server arguments", () => {
		assert.deepEqual(buildConnectArgs(), ["-c"]);
		assert.deepEqual(buildConnectArgs({ group: "United States" }), ["-c", "-g", "United States"]);
		assert.deepEqual(buildConnectArgs({ group: "United States", serverName: "United States #5867" }), ["-c", "-n", "United States #5867"]);
	});
});

describe("formatLocation", () => {
	const location = { country: "United Kingdom", countryCode: "GB", city: "London" };

	it("formats each title option", () => {
		assert.equal(formatLocation(location, "city-country"), "London\nUnited Kingdom");
		assert.equal(formatLocation(location, "city-code"), "London\nGB");
		assert.equal(formatLocation(location, "country"), "United Kingdom");
		assert.equal(formatLocation(location, "code"), "GB");
		assert.equal(formatLocation(location, "none"), "");
	});

	it("falls back to the country when the city is unknown", () => {
		assert.equal(formatLocation({ country: "Israel", countryCode: "IL" }, "city"), "Israel");
		assert.equal(formatLocation({ country: "Israel", countryCode: "IL" }, "city-country"), "Israel");
	});
});

describe("wrapTitle", () => {
	it("wraps long lines on word boundaries and keeps existing line breaks", () => {
		assert.equal(wrapTitle("Bosnia and Herzegovina"), "Bosnia and\nHerzegovina");
		assert.equal(wrapTitle("Los Angeles\nUnited States"), "Los\nAngeles\nUnited\nStates");
		assert.equal(wrapTitle("Tel Aviv\nIL"), "Tel Aviv\nIL");
	});
});

describe("formatLocationTitle", () => {
	it("falls back to the country code when city and country would not fit", () => {
		const location = { country: "United States", countryCode: "US", city: "Los Angeles" };
		assert.equal(formatLocationTitle(location, "city-country"), "Los\nAngeles\nUS");
		assert.equal(formatLocationTitle({ country: "Israel", countryCode: "IL", city: "Tel Aviv" }, "city-country"), "Tel Aviv\nIsrael");
	});
});
