$manifestPath = "com.eladavron.nordvpn.sdPlugin/manifest.json"
$manifest = Get-Content $manifestPath | ConvertFrom-Json
$version = $manifest.Version
Write-Host "Version: $version"
npm run build
streamdeck stop com.eladavron.nordvpn
streamdeck pack com.eladavron.nordvpn.sdPlugin --output dist/$version --force
