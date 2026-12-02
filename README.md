# NordVPN Commander for Stream Deck

<a href="https://marketplace.elgato.com/product/nordvpn-commander-93e1b5e1-5cfa-40c8-990b-6abbe2645197"><img align="right" src="https://docs.elgato.com/ctfassets/4k4j7vcWz5dgUyMPc8aZG-0b4210d621cf1f69b22002c0d2cf88fc.svg"><a/>

Control the NordVPN Windows app from your Stream Deck.  
Now available on the [StreamDeck Marketplace](https://marketplace.elgato.com/product/nordvpn-commander-93e1b5e1-5cfa-40c8-990b-6abbe2645197).

## Features

- **Connect / Disconnect** – one key that connects when you're disconnected and disconnects when you're connected. While connected, the key turns blue and shows the country/city you're connected to.
- **Connect to Location** – preset keys for specific countries (and optionally cities). A preset is highlighted in blue while you're connected to its location, so a row of presets doubles as a location indicator.
- Live status – keys update automatically when the connection changes, including changes made in the NordVPN app itself. Keys turn yellow while connecting or disconnecting.

## Requirements

- Windows 10 or later (the NordVPN command line interface is only available in the Windows app).
- [NordVPN for Windows](https://nordvpn.com/download/windows/), installed and logged in.
- Stream Deck 7.1 or later.

## Actions

### Connect / Disconnect

| Setting      | Description                                                                                                         |
| ------------ | ------------------------------------------------------------------------------------------------------------------- |
| Connect to   | Where to connect when pressed while disconnected. Defaults to **Quick Connect** (NordVPN's recommended server).     |
| City         | Optional city within the selected country. "Any city" lets NordVPN pick the fastest server in the country.          |
| Show on key  | What to display while connected: city & country, city & country code, country, city, country code, or nothing.      |
| NordVPN path | Optional path to `NordVPN.exe` (or its folder). Shared by all actions; leave empty to auto-detect.                  |

Pressing the key while a connection is in progress cancels it (disconnects).

### Connect to Location

| Setting          | Description                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------ |
| Country          | The country to connect to.                                                                             |
| City             | Optional city; "Any city" connects to the fastest server in the country.                               |
| Label            | Optional text for the key; defaults to the city or country name.                                       |
| If connected here | What pressing the key does when you're already connected to this location: disconnect (default), reconnect to a new server, or nothing. |
| NordVPN path     | Same shared setting as above.                                                                          |

## How it works

- Commands are sent through the NordVPN app's command line: `NordVPN.exe -c` (quick connect), `-c -g "<country>"` (country), `-c -n "<server>"` (specific server) and `-d` (disconnect).
- City presets are resolved to the least loaded standard server in that city using NordVPN's public server API, because the app's command line can only target countries or specific servers.
- Connection status and location come from NordVPN's public IP insights API (`api.nordvpn.com/v1/helpers/ips/insights`), which reports whether your current IP belongs to NordVPN and where it's located. The plugin checks it every 30 seconds, immediately when your network interfaces change, and every 2 seconds while a connect/disconnect is in progress. Monitoring only runs while at least one action is visible.
- For connections made with the plugin, the key shows the location you picked. For connections made elsewhere, it shows the geo-IP location, which for a few servers may differ slightly from the location listed in the NordVPN app.

## Development

```powershell
npm install
./start-debug.ps1   # enables developer mode, links the plugin and rebuilds on changes
npm test            # unit tests
npm run typecheck
./build.ps1         # builds and packs dist/<version>/com.eladavron.nordvpn.streamDeckPlugin
```

Logs are written to `com.eladavron.nordvpn.sdPlugin/logs`.

## Disclaimer

This is an unofficial plugin and is not affiliated with or endorsed by NordVPN or Nord Security.

This plugin was written with the help of AI (GitHub Copilot).
