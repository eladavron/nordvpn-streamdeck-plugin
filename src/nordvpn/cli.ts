import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

export class NordVpnNotFoundError extends Error {
	constructor(searched: string[]) {
		super(`NordVPN.exe was not found. Searched: ${searched.join(", ")}`);
		this.name = "NordVpnNotFoundError";
	}
}

function candidatePaths(override?: string): string[] {
	const candidates = [
		override,
		process.env.ProgramFiles && path.join(process.env.ProgramFiles, "NordVPN", "NordVPN.exe"),
		process.env["ProgramFiles(x86)"] && path.join(process.env["ProgramFiles(x86)"], "NordVPN", "NordVPN.exe"),
		process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Programs", "NordVPN", "NordVPN.exe")
	];
	return candidates.filter((candidate): candidate is string => !!candidate?.trim()).map((candidate) => normalizeOverride(candidate));
}

function normalizeOverride(value: string): string {
	const trimmed = value.trim().replace(/^"(.*)"$/, "$1");
	// Accept either the executable itself or the folder containing it.
	return trimmed.toLowerCase().endsWith(".exe") ? trimmed : path.join(trimmed, "NordVPN.exe");
}

export function resolveExecutable(override?: string): string {
	const candidates = candidatePaths(override);
	const found = candidates.find((candidate) => existsSync(candidate));
	if (!found) {
		throw new NordVpnNotFoundError(candidates);
	}
	return found;
}

/**
 * Runs the NordVPN Windows app with the given command-line arguments. When the app is already running it forwards
 * the command to the running instance and exits; otherwise it starts the app, so we never wait for it to exit.
 */
export function runNordVpn(args: string[], executableOverride?: string): Promise<void> {
	const executable = resolveExecutable(executableOverride);
	return new Promise((resolve, reject) => {
		const child = spawn(executable, args, {
			// The NordVPN CLI must be invoked from its installation directory.
			cwd: path.dirname(executable),
			detached: true,
			stdio: "ignore"
		});
		child.once("error", reject);
		child.once("spawn", () => {
			child.unref();
			resolve();
		});
	});
}
