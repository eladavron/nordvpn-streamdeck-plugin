import { action, type KeyDownEvent, type SendToPluginEvent } from "@elgato/streamdeck";
import type { JsonValue } from "@elgato/utils";

import { connect, disconnect, handleDataSourceRequest } from "../global";
import { formatLocationTitle } from "../nordvpn/core";
import { monitor } from "../nordvpn/monitor";
import { getTarget, getTitleFormat, type ToggleSettings } from "../settings";
import { type KeyAppearance, StatusAction } from "./status-action";

const PENDING_IMAGE = "imgs/actions/toggle-pending.svg";

/**
 * Connects when disconnected and disconnects when connected. While connected, the key shows the current location.
 */
@action({ UUID: "com.eladavron.nordvpn.toggle" })
export class ToggleAction extends StatusAction<ToggleSettings> {
	override async onKeyDown(ev: KeyDownEvent<ToggleSettings>): Promise<void> {
		const { status, pending } = monitor.snapshot;
		// Pressing while a connection is in progress cancels it.
		const shouldDisconnect = pending ? pending.kind === "connect" : status.state === "connected";
		await this.run(ev.action, () => (shouldDisconnect ? disconnect() : connect(getTarget(ev.payload.settings))));
	}

	override onSendToPlugin(ev: SendToPluginEvent<JsonValue, ToggleSettings>): Promise<void> {
		return handleDataSourceRequest(ev, { anyCountryLabel: "Quick Connect (recommended)" });
	}

	protected override getAppearance(settings: ToggleSettings): KeyAppearance {
		const { status, pending, checked } = monitor.snapshot;
		const state = status.state === "connected" ? 1 : 0;
		if (pending) {
			return { state, title: pending.kind === "connect" ? "Connecting…" : "Stopping…", image: PENDING_IMAGE };
		}

		const format = getTitleFormat(settings);
		if (format === "none" || !checked) {
			return { state, title: "" };
		}
		if (status.state === "connected") {
			return { state, title: formatLocationTitle(monitor.location, format) || "Connected" };
		}
		return { state, title: status.state === "disconnected" ? "Not\nConnected" : "Offline" };
	}
}
