import { action, type KeyDownEvent, type SendToPluginEvent } from "@elgato/streamdeck";
import type { JsonValue } from "@elgato/utils";

import { connect, disconnect, handleDataSourceRequest } from "../global";
import { isSameTarget, wrapTitle } from "../nordvpn/core";
import { monitor } from "../nordvpn/monitor";
import { getPresetLabel, getTarget, getWhenActive, type PresetSettings } from "../settings";
import { type KeyAppearance, StatusAction } from "./status-action";

const PENDING_IMAGE = "imgs/actions/preset-pending.svg";

/**
 * Connects to a preset country (and optionally city). The key is highlighted while connected to that location.
 */
@action({ UUID: "com.eladavron.nordvpn.preset" })
export class PresetAction extends StatusAction<PresetSettings> {
	override async onKeyDown(ev: KeyDownEvent<PresetSettings>): Promise<void> {
		const settings = { ...this.settingsById.get(ev.action.id), ...ev.payload.settings };
		const target = getTarget(settings);
		if (!target) {
			await ev.action.showAlert();
			return;
		}

		const { pending } = monitor.snapshot;
		const connectingHere = pending?.kind === "connect" && !!pending.target && isSameTarget(pending.target, target);
		if (!connectingHere && !monitor.isConnectedTo(target)) {
			await this.run(ev.action, () => connect(target));
			return;
		}

		switch (getWhenActive(settings)) {
			case "disconnect":
				await this.run(ev.action, () => disconnect());
				break;
			case "reconnect":
				await this.run(ev.action, () => connect(target));
				break;
			default:
				await ev.action.showOk();
		}
	}

	override onSendToPlugin(ev: SendToPluginEvent<JsonValue, PresetSettings>): Promise<void> {
		return handleDataSourceRequest(ev);
	}

	protected override getAppearance(settings: PresetSettings): KeyAppearance {
		const target = getTarget(settings);
		if (!target) {
			return { state: 0, title: "Choose\nLocation" };
		}

		const { pending } = monitor.snapshot;
		const active = monitor.isConnectedTo(target);
		if (pending?.kind === "connect" && pending.target && isSameTarget(pending.target, target)) {
			return { state: active ? 1 : 0, title: "Connecting…", image: PENDING_IMAGE };
		}
		if (pending?.kind === "disconnect" && active) {
			return { state: 1, title: "Stopping…", image: PENDING_IMAGE };
		}
		return { state: active ? 1 : 0, title: wrapTitle(getPresetLabel(settings)) };
	}
}
