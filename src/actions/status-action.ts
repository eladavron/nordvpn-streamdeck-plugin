import streamDeck, { type Action, type DidReceiveSettingsEvent, SingletonAction, type WillAppearEvent, type WillDisappearEvent } from "@elgato/streamdeck";

import { applyLocationSettings } from "../global";
import { monitor } from "../nordvpn/monitor";
import type { LocationSettings } from "../settings";

export type KeyAppearance = {
	state: 0 | 1;
	title: string;
	/** Image overriding the state's manifest image (e.g. while a connection is pending). */
	image?: string;
};

/**
 * Base class for actions whose appearance reflects the VPN status. Keeps per-key settings and re-renders keys whenever
 * the monitored status changes.
 */
export abstract class StatusAction<T extends LocationSettings> extends SingletonAction<T> {
	protected readonly settingsById = new Map<string, T>();
	readonly #appearanceById = new Map<string, string>();

	constructor() {
		super();
		monitor.onChange(() => this.#renderAll());
	}

	protected abstract getAppearance(settings: T): KeyAppearance;

	override async onWillAppear(ev: WillAppearEvent<T>): Promise<void> {
		let settings = ev.payload.settings;
		if (settings.country && !settings.countryName) {
			settings = await applyLocationSettings(ev.action, settings, settings);
		}
		this.settingsById.set(ev.action.id, settings);
		monitor.retain(ev.action.id);
		await this.#render(ev.action);
	}

	override onWillDisappear(ev: WillDisappearEvent<T>): void {
		this.settingsById.delete(ev.action.id);
		this.#appearanceById.delete(ev.action.id);
		monitor.release(ev.action.id);
	}

	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<T>): Promise<void> {
		const previous = this.settingsById.get(ev.action.id);
		const settings = await applyLocationSettings(ev.action, previous, ev.payload.settings);
		this.settingsById.set(ev.action.id, settings);
		await this.#render(ev.action);
	}

	/**
	 * Runs a VPN operation, showing an alert on the key when it fails (e.g. NordVPN is not installed).
	 */
	protected async run(action: Action<T>, operation: () => Promise<void>): Promise<void> {
		try {
			await operation();
		} catch (error) {
			streamDeck.logger.error("NordVPN command failed.", error);
			if (action.isKey()) {
				await action.showAlert();
			}
		}
	}

	#renderAll(): void {
		for (const action of this.actions) {
			this.#render(action).catch((error) => streamDeck.logger.error("Failed to update key.", error));
		}
	}

	async #render(action: Action<T>): Promise<void> {
		if (!action.isKey() || action.isInMultiAction()) {
			return;
		}

		const appearance = this.getAppearance(this.settingsById.get(action.id) ?? ({} as T));
		const key = JSON.stringify(appearance);
		if (this.#appearanceById.get(action.id) === key) {
			return;
		}
		this.#appearanceById.set(action.id, key);
		await action.setState(appearance.state);
		// Without an image, Stream Deck falls back to the manifest image of the current state.
		await action.setImage(appearance.image);
		await action.setTitle(appearance.title);
	}
}
