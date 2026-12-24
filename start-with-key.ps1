$ErrorActionPreference = 'Stop'
$previousKey = $env:OPENAI_API_KEY
$secret = Read-Host 'Paste your OpenAI secret API key' -AsSecureString
$key = [System.Net.NetworkCredential]::new('', $secret).Password.Trim()
if (-not $key.StartsWith('sk-')) {
    Write-Error 'This does not look like an OpenAI secret API key. Create one at https://platform.openai.com/api-keys.'
    return
}
Push-Location -LiteralPath $PSScriptRoot
try {
    $env:OPENAI_API_KEY = $key
    Remove-Variable key, secret
    npm start
} finally {
    $env:OPENAI_API_KEY = $previousKey
    Pop-Location
}
