# Serves this folder on http://localhost:8708/ and opens the game in the default browser. Close the window to stop.
param([switch]$NoBrowser)
$root = $PSScriptRoot.TrimEnd('\') + '\'
$url = 'http://localhost:8708/'
$l = New-Object System.Net.HttpListener
$l.Prefixes.Add($url)
try { $l.Start() } catch { if (-not $NoBrowser) { Start-Process $url }; exit }
Write-Host "Lantern Rumble (نزال الفوانيس) : $url"
Write-Host 'Keep this window open while playing. Close it to stop.'
if (-not $NoBrowser) { Start-Process $url }
$types = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript'; '.mjs'='text/javascript'; '.css'='text/css'; '.json'='application/json'; '.webmanifest'='application/manifest+json'; '.wasm'='application/wasm'; '.png'='image/png'; '.jpg'='image/jpeg'; '.webp'='image/webp'; '.svg'='image/svg+xml'; '.ico'='image/x-icon'; '.woff2'='font/woff2'; '.mp3'='audio/mpeg'; '.ogg'='audio/ogg'; '.wav'='audio/wav'; '.glb'='model/gltf-binary'; '.ktx2'='image/ktx2'; '.txt'='text/plain' }
while ($l.IsListening) {
  $c = $l.GetContext(); $r = $c.Response
  try {
    if ($c.Request.Url.AbsolutePath -eq '/health') {
      $r.Headers.Add('Access-Control-Allow-Origin', 'http://localhost:3000')
      $r.Headers.Add('Cache-Control', 'no-store')
      $r.ContentType = 'application/json'
      $b = [Text.Encoding]::UTF8.GetBytes('{"ok":true}')
      $r.ContentLength64 = $b.Length; $r.OutputStream.Write($b,0,$b.Length)
      continue
    }
    $p = [Uri]::UnescapeDataString($c.Request.Url.AbsolutePath).TrimStart('/')
    if ($p -eq '' -or $p.EndsWith('/')) { $p += 'index.html' }
    $f = [IO.Path]::GetFullPath([IO.Path]::Combine($root, $p))
    if ($f.StartsWith($root, [StringComparison]::OrdinalIgnoreCase) -and [IO.File]::Exists($f)) {
      $b = [IO.File]::ReadAllBytes($f); $e = [IO.Path]::GetExtension($f).ToLower()
      $r.ContentType = $(if ($types.ContainsKey($e)) { $types[$e] } else { 'application/octet-stream' })
      $r.Headers.Add('Cache-Control', 'no-cache')
      $r.ContentLength64 = $b.Length; $r.OutputStream.Write($b, 0, $b.Length)
    } else { $r.StatusCode = 404 }
  } catch { } finally { try { $r.Close() } catch { } }
}
