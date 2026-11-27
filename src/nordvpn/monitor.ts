import streamDeck from "@elgato/streamdeck";
import os from "node:os";
import { setTimeout as delay } from "node:timers/promises";

import { fetchInsights } from "./api";
import { type ConnectTarget, isPendingSatisfied, isSameCity, isSameCountry, type PendingOperation, type VpnStatus } from "./core";

const TICK_MS = 2000;
const IDLE_REFRESH_MS = 30_000;
const PENDING_TIMEOUT_MS = 45_000;
const INTERFACE_CHANGE_DELAYS_MS = [1500, 6000];
const TUNNEL_INTERFACE_PATTERN = /nordlynx|nordvpn|nordtun/i;

export type MonitorSnapshot = {
	status: VpnStatus;
	pending?: PendingOperation;
	/** `true` once at least one status check has completed. */
	checked: boolean;
};

/**
 * Tracks the NordVPN connection status. The public-IP insights API is authoritative (it reports whether the IP belongs
 * to NordVPN, plus its country/city); local network interface changes trigger an early refresh so the keys update
 * quickly when the connection is changed from outside Stream Deck.
 */
class VpnMonitor {
	#status: VpnStatus = { state: "unknown" };
	#checked = false;
	#pending?: PendingOperation;
	#lastTarget?: { target: ConnectTarget; ip?: string };
	#listeners = new Set<() => void>();
	#holders = new Set<string>();
	#timer?: NodeJS.Timeout;
	#scheduled = new Set<NodeJS.Timeout>();
	#fingerprint = "";
	#lastRefreshAt = 0;
	#inflight?: Promise<void>;

	get snapshot(): MonitorSnapshot {
		return { status: this.#status, pending: this.#pending, checked: this.#checked };
	}

	/**
	 * The location to display. When the plugin initiated the current connection, the names of the requested location
	 * are preferred over geo-IP data, which can differ for some servers.
	 */
	get location(): Pick<VpnStatus, "country" | "countryCode" | "city"> {
		const target = this.#currentTarget();
		if (target) {
			return { country: target.countryName, countryCode: target.countryCode, city: target.cityName ?? this.#status.city };
		}
		return { country: this.#status.country, countryCode: this.#status.countryCode, city: this.#status.city };
	}

	isConnectedTo(target: ConnectTarget): boolean {
		if (this.#status.state !== "connected" || !isSameCountry(this.#status, target)) {
			return false;
		}
		if (!target.cityId) {
			return true;
		}
		const current = this.#currentTarget();
		return current ? current.cityId === target.cityId : isSameCity(this.#status, target);
	}

	onChange(listener: () => void): () => void {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	}

	/**
	 * Starts monitoring while at least one holder (visible action) is registered.
	 */
	retain(holderId: string): void {
		this.#holders.add(holderId);
		if (!this.#timer) {
			this.#start();
		}
	}

	release(holderId: string): void {
		this.#holders.delete(holderId);
		if (this.#holders.size === 0) {
			this.#stop();
		}
	}

	beginConnect(target?: ConnectTarget): void {
		this.#pending = {
			kind: "connect",
			target,
			fromIp: this.#status.ip,
			fromState: this.#status.state,
			startedAt: Date.now()
		};
		this.#lastTarget = undefined;
		this.#emit();
		this.#scheduleRefresh(1000);
	}

	beginDisconnect(): void {
		this.#pending = { kind: "disconnect", fromIp: this.#status.ip, fromState: this.#status.state, startedAt: Date.now() };
		this.#emit();
		this.#scheduleRefresh(1000);
	}

	cancelPending(): void {
		this.#pending = undefined;
		this.#emit();
	}

	refresh(): Promise<void> {
		this.#inflight ??= this.#doRefresh().finally(() => (this.#inflight = undefined));
		return this.#inflight;
	}

	#currentTarget(): ConnectTarget | undefined {
		return this.#status.state === "connected" ? this.#lastTarget?.target : undefined;
	}

	#start(): void {
		this.#fingerprint = interfaceFingerprint();
		this.#timer = setInterval(() => this.#tick(), TICK_MS);
		void this.refresh();
	}

	#stop(): void {
		clearInterval(this.#timer);
		this.#timer = undefined;
		this.#scheduled.forEach((timeout) => clearTimeout(timeout));
		this.#scheduled.clear();
	}

	#tick(): void {
		const fingerprint = interfaceFingerprint();
		if (fingerprint !== this.#fingerprint) {
			this.#fingerprint = fingerprint;
			streamDeck.logger.debug("Network interfaces changed; scheduling status refresh.");
			INTERFACE_CHANGE_DELAYS_MS.forEach((delay) => this.#scheduleRefresh(delay));
		}

		if (this.#pending) {
			if (Date.now() - this.#pending.startedAt > PENDING_TIMEOUT_MS) {
				this.#timeoutPending();
			} else {
				void this.refresh();
			}
		} else if (Date.now() - this.#lastRefreshAt >= IDLE_REFRESH_MS) {
			void this.refresh();
		}
	}

	#scheduleRefresh(delayMs: number): void {
		const timeout = setTimeout(() => {
			this.#scheduled.delete(timeout);
			void this.refresh();
		}, delayMs);
		this.#scheduled.add(timeout);
	}

	async #doRefresh(): Promise<void> {
		this.#lastRefreshAt = Date.now();
		const status = await this.#readStatus();
		const changed = JSON.stringify(status) !== JSON.stringify(this.#status) || !this.#checked;
		this.#status = status;
		this.#checked = true;

		let pendingResolved = false;
		if (this.#pending && isPendingSatisfied(this.#pending, status)) {
			const { kind, target } = this.#pending;
			streamDeck.logger.info(`NordVPN ${kind} completed.`, status);
			this.#lastTarget = kind === "connect" && target ? { target, ip: status.ip } : undefined;
			this.#pending = undefined;
			pendingResolved = true;
		}

		// Forget the requested location once the connection changes outside of the plugin.
		if (status.state === "disconnected" || (this.#lastTarget && status.ip && this.#lastTarget.ip && status.ip !== this.#lastTarget.ip)) {
			this.#lastTarget = undefined;
		}

		if (changed || pendingResolved) {
			this.#emit();
		}
	}

	async #readStatus(): Promise<VpnStatus> {
		for (let attempt = 1; ; attempt++) {
			try {
				const insights = await fetchInsights();
				return {
					state: insights.protected ? "connected" : "disconnected",
					ip: insights.ip,
					country: insights.country,
					countryCode: insights.country_code,
					city: insights.city
				};
			} catch (error) {
				// Requests commonly fail for a moment while the VPN tunnel is being torn down or brought up.
				if (attempt < 2) {
					await delay(1000);
					continue;
				}
				streamDeck.logger.warn("Unable to fetch NordVPN IP insights.", error);
				// Without internet access we can only tell whether a NordVPN tunnel is up (e.g. kill switch blocking traffic).
				if (hasTunnelInterface()) {
					return this.#status.state === "connected" ? this.#status : { state: "connected" };
				}
				return { state: "unknown" };
			}
		}
	}

	#timeoutPending(): void {
		const pending = this.#pending;
		if (!pending) {
			return;
		}
		streamDeck.logger.warn(`NordVPN ${pending.kind} did not complete within ${PENDING_TIMEOUT_MS / 1000}s.`);
		if (pending.kind === "connect" && pending.target && this.#status.state === "connected" && isSameCountry(this.#status, pending.target)) {
			this.#lastTarget = { target: pending.target, ip: this.#status.ip };
		}
		this.#pending = undefined;
		this.#emit();
	}

	#emit(): void {
		for (const listener of this.#listeners) {
			try {
				listener();
			} catch (error) {
				streamDeck.logger.error("VPN status listener failed.", error);
			}
		}
	}
}

function interfaceFingerprint(): string {
	return Object.entries(os.networkInterfaces())
		.map(([name, addresses]) => `${name}=${(addresses ?? []).map((address) => address.address).sort().join(",")}`)
		.sort()
		.join("|");
}

function hasTunnelInterface(): boolean {
	return Object.entries(os.networkInterfaces()).some(
		([name, addresses]) => TUNNEL_INTERFACE_PATTERN.test(name) && (addresses ?? []).some((address) => !address.internal)
	);
}

export const monitor = new VpnMonitor();
