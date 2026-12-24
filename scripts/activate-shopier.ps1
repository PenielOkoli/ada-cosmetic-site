# Run in PowerShell on the GARDIN merchant's laptop. The access token is entered privately.
[CmdletBinding()]
param([switch]$Direct)

$ErrorActionPreference = 'Stop'
$store = 'https://gardinbodycare.com'
$callback = "$store/api/shopier/notifications"
$api = 'https://api.shopier.com/v1'
$scope = 'penielokolis-projects'
$project = 'gardin-cosmetics'
$ids = @('53087027', '53085814', '53086867', '54443832', '54443736')
$events = [ordered]@{
    'product.updated' = 'SHOPIER_PRODUCT_WEBHOOK_TOKEN'
    'order.created' = 'SHOPIER_ORDER_WEBHOOK_TOKEN'
}

function Invoke-VercelDirect($method, $path, $data = $null) {
    $separator = if ($path.Contains('?')) { '&' } else { '?' }
    $params = @{
        Uri = "https://api.vercel.com${path}${separator}slug=$scope"
        Method = $method
        Headers = $vercelHeaders
        TimeoutSec = 30
        MaximumRedirection = 0
        ErrorAction = 'Stop'
    }
    if ($null -ne $data) {
        $params.Body = $data | ConvertTo-Json -Depth 5 -Compress
        $params.ContentType = 'application/json'
    }
    try { Invoke-RestMethod @params }
    catch {
        $response = $_.Exception.Response
        if ($null -eq $response) { throw "PowerShell could not reach api.vercel.com for $method $path. No HTTP response was received." }
        throw "Vercel $method $path returned HTTP $([int]$response.StatusCode)."
    }
}

function Vercel-Json($path) {
    if ($Direct) { return Invoke-VercelDirect GET $path }
    $data = & vercel.cmd api $path --scope $scope
    if ($LASTEXITCODE -ne 0) { throw "Vercel could not read $path. Check the signed-in team." }
    return (($data -join [Environment]::NewLine) | ConvertFrom-Json)
}

function Save-ProductionSecret($key, $value) {
    $body = @{ key = $key; value = $value; type = 'sensitive'; target = @('production') }
    if ($Direct) {
        $saved = Invoke-VercelDirect POST "/v10/projects/$projectId/env?upsert=true" $body
        if ($saved.failed) { throw "Vercel reported a failure saving $key." }
        return
    }
    $body | ConvertTo-Json -Compress | & vercel.cmd api "/v10/projects/$projectId/env?upsert=true" -X POST --input - --silent --scope $scope
    if ($LASTEXITCODE -ne 0) { throw "Vercel could not save $key." }
}

function Merchant-Request($method, $path, $data) {
    $params = @{ Uri = "$api/$path"; Headers = $headers; Method = $method; TimeoutSec = 20; MaximumRedirection = 0; ErrorAction = 'Stop' }
    if ($null -ne $data) { $params.Body = ($data | ConvertTo-Json -Compress); $params.ContentType = 'application/json' }
    try { Invoke-RestMethod @params }
    catch { throw "Shopier $method $path failed (HTTP $([int]$_.Exception.Response.StatusCode))." }
}

function Rows($response) {
    if ($null -ne $response -and $response.PSObject.Properties['data']) { return $response.data }
    return $response
}

function Get-Catalog {
    $rows = @(Rows (Merchant-Request GET 'products?limit=50' $null))
    foreach ($id in $ids) {
        $row = @($rows | Where-Object { [string]$_.id -eq $id })
        if ($row.Count -ne 1 -or ($null -eq $row[0].stockQuantity -and $row[0].stockStatus -notin @('inStock', 'outOfStock'))) {
            throw "Shopier did not return stock for GARDIN product $id. Check the merchant account and product API access."
        }
    }
    return $rows
}

if ($Direct) {
    $temporaryToken = Read-Host 'VERCEL: paste the temporary access token for the GARDIN team, then press Enter' -AsSecureString
    try {
        $value = [Net.NetworkCredential]::new('', $temporaryToken).Password.Trim()
        if (-not $value -or $value -match '\s') { throw 'A Vercel access token is required.' }
        $vercelHeaders = @{ Authorization = "Bearer $value" }
    } finally {
        $temporaryToken.Dispose()
        $value = $null
    }
}
if (-not $Direct -and -not (Get-Command vercel.cmd -ErrorAction SilentlyContinue)) { throw 'The signed-in Vercel CLI is required on this laptop.' }
Write-Host 'Checking the GARDIN production project before requesting the Shopier key...'
$info = Vercel-Json "/v9/projects/$project"
if ($info.name -ne $project -or -not $info.id) { throw 'Could not confirm the GARDIN project.' }
$projectId = $info.id
$existingEnv = (Vercel-Json "/v10/projects/$projectId/env").envs
$envNames = @($existingEnv | Where-Object { $_.target -contains 'production' } | ForEach-Object { $_.key })
$knownTokens = @{}
$secret = Read-Host 'Paste the Shopier personal access token from the original merchant page, then press Enter' -AsSecureString
try {
    $pat = [System.Net.NetworkCredential]::new('', $secret).Password.Trim()
    if (-not $pat -or $pat -match '\s') { throw 'The token contains whitespace or is empty. Use the original Copy button in Shopier.' }
    $headers = @{ Authorization = "Bearer $pat"; Accept = 'application/json' }
    $null = Get-Catalog
    $subscriptions = @()
    for ($page = 1; ; $page++) {
        $batch = @(Rows (Merchant-Request GET "webhooks?limit=50&page=$page" $null))
        $subscriptions += $batch
        if ($batch.Count -lt 50) { break }
    }
    foreach ($eventName in $events.Keys) {
        $matching = @($subscriptions | Where-Object { $_.event -eq $eventName -and $_.url -eq $callback })
        if ($matching.Count -gt 1 -or ($matching.Count -eq 1 -and
            ($envNames -notcontains $events[$eventName] -or $matching[0].status -eq 'paused'))) {
            throw "Existing $eventName registration needs attention. Its signing key or active status could not be confirmed."
        }
    }
    Save-ProductionSecret 'SHOPIER_ACCESS_TOKEN' $pat
    foreach ($eventName in $events.Keys) {
        if ($subscriptions | Where-Object { $_.event -eq $eventName -and $_.url -eq $callback }) {
            Write-Host "$eventName is already registered."
            continue
        }
        $hook = Rows (Merchant-Request POST 'webhooks' @{ event = $eventName; url = $callback })
        if (-not $hook.id -or -not $hook.token) { throw "Shopier returned an incomplete $eventName registration. Inspect the merchant before retrying." }
        try { Save-ProductionSecret $events[$eventName] $hook.token }
        catch {
            $null = Merchant-Request DELETE ('webhooks/' + [uri]::EscapeDataString([string]$hook.id)) $null
            throw "Saving the $eventName signing key failed. Its newly created subscription was rolled back."
        }
        $knownTokens[$eventName] = $hook.token
        Write-Host "$eventName registered and its signing key saved in Vercel."
    }
    $release = Vercel-Json '/v13/deployments/gardinbodycare.com'
    if ($release.projectId -ne $projectId -or $release.target -ne 'production' -or -not $release.id) { throw 'Could not identify the active GARDIN production deployment.' }
    if ($Direct) {
        Write-Host 'Waiting for Vercel to publish the current GARDIN release with the new settings...'
        $newRelease = Invoke-VercelDirect POST '/v13/deployments?forceNew=1' @{ name = $project; deploymentId = $release.id; target = 'production' }
        if (-not $newRelease.id) { throw 'Vercel did not return a deployment ID.' }
        $deadline = [DateTime]::UtcNow.AddMinutes(10)
        do {
            $status = Vercel-Json ("/v13/deployments/" + $newRelease.id)
            if ($status.readyState -in @('ERROR', 'CANCELED')) { throw "Vercel deployment ended in $($status.readyState)." }
            if ($status.readyState -eq 'READY' -and (Vercel-Json '/v13/deployments/gardinbodycare.com').id -eq $newRelease.id) { break }
            if ([DateTime]::UtcNow -ge $deadline) { throw 'Vercel has not confirmed the new live deployment yet. Check the GARDIN deployment dashboard.' }
            Start-Sleep -Seconds 5
        } while ($true)
    } else {
        & vercel.cmd redeploy $release.id --target production --scope $scope
        if ($LASTEXITCODE -ne 0) { throw 'Vercel did not complete the production redeployment. The saved registrations can be reused.' }
    }
    foreach ($eventName in $knownTokens.Keys) {
        $bytes = [Text.Encoding]::UTF8.GetBytes('{}')
        $mac = [Security.Cryptography.HMACSHA256]::new([Text.Encoding]::UTF8.GetBytes($knownTokens[$eventName]))
        try { $signature = [Convert]::ToBase64String($mac.ComputeHash($bytes)) } finally { $mac.Dispose() }
        $null = Invoke-RestMethod -Uri $callback -Method POST -ContentType 'application/json' -Headers @{
            'Shopier-Event' = $eventName; 'Shopier-Signature' = $signature
        } -Body $bytes -MaximumRedirection 0 -TimeoutSec 20
        Write-Host "Production accepted the signed $eventName check."
    }
    $catalog = @(Get-Catalog)
    $live = Invoke-RestMethod -Uri "$store/api/inventory?checkout=1" -TimeoutSec 20
    foreach ($id in $ids) {
        $item = $catalog | Where-Object { [string]$_.id -eq $id }
        $soldOut = $item.stockStatus -eq 'outOfStock' -or ($null -ne $item.stockQuantity -and [long]$item.stockQuantity -eq 0)
        $expected = if ($soldOut) { 'sold-out' } else { 'available' }
        if ($live.items.$id -ne $expected) { throw "The public stock status for $id differs from Shopier." }
        if ($null -ne $item.stockQuantity) {
            $expectedCount = if ($soldOut) { 0 } else { [long]$item.stockQuantity }
            if ($null -eq $live.quantities.$id -or [long]$live.quantities.$id -ne $expectedCount) { throw "The public quantity for $id differs from Shopier." }
        }
        Write-Host "$($item.title): $expected"
    }
    Write-Host 'Verified GARDIN production stock for all five products.'
} finally {
    $secret.Dispose()
    $pat = $null
    $headers = $null
    $hook = $null
    $knownTokens.Clear()
    $vercelHeaders = $null
}
