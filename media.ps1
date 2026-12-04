# Reads active Windows media sessions (Spotify, Apple Music, CloudMusic, Yandex Music,
# Tidal, Deezer, AIMP, foobar2000, Chrome/Edge/YouTube, etc.) and prints JSON per second.
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Runtime.WindowsRuntime

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]

function Await($op, $type) {
  $task = $asTaskGeneric.MakeGenericMethod($type).Invoke($null, @($op))
  if (-not $task.Wait(1500)) { return $null }
  $task.Result
}

$mgrType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
$propType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType = WindowsRuntime]
$mgr = Await ($mgrType::RequestAsync()) $mgrType
$cmdFile = Join-Path $env:TEMP 'lyricbox-cmd.txt'
$tick = 0
$script:lastAppId = ''

$musicApps = 'spotify|applemusic|apple\.music|cloudmusic|netease|yandex|aimp|foobar|musicbee|tidal|deezer|qobuz|amazon|winamp|vlc|zune|itunes'
$browsers  = 'chrome|msedge|brave|firefox|opera|vivaldi'

function Pick-MusicSession {
  $best = $null
  $bestScore = -1
  $sessions = $mgr.GetSessions()
  foreach ($s in $sessions) {
    try {
      $app = ([string]$s.SourceAppUserModelId).ToLower()
      $pb = $s.GetPlaybackInfo()
      $isPlaying = ($pb.PlaybackStatus -eq 4)
      $p = Await ($s.TryGetMediaPropertiesAsync()) $propType
      $hasTitle = -not [string]::IsNullOrWhiteSpace($p.Title)
      $score = 0
      if ($isPlaying) { $score += 100 }
      if ($hasTitle)  { $score += 30 }
      if ($app -match $musicApps) { $score += 20 }
      elseif ($app -match $browsers) { $score += 10 }
      if ($app -eq $script:lastAppId -and $hasTitle) { $score += 5 }
      if ($score -gt $bestScore) {
        $bestScore = $score
        $best = $s
      }
    } catch { }
  }
  if (-not $best) { $best = $mgr.GetCurrentSession() }
  if ($best) { $script:lastAppId = ([string]$best.SourceAppUserModelId).ToLower() }
  return $best
}

while ($true) {
  if (Test-Path $cmdFile) {
    try {
      $cmds = Get-Content $cmdFile -ErrorAction SilentlyContinue
      Remove-Item $cmdFile -Force -ErrorAction SilentlyContinue
      $s = Pick-MusicSession
      if ($s -and $cmds) {
        foreach ($c in $cmds) {
          $cmd = ($c + '').Trim()
          if ($cmd -eq 'toggle') { Await ($s.TryTogglePlayPauseAsync()) ([bool]) | Out-Null }
          elseif ($cmd -eq 'next') { Await ($s.TrySkipNextAsync()) ([bool]) | Out-Null }
          elseif ($cmd -eq 'prev') { Await ($s.TrySkipPreviousAsync()) ([bool]) | Out-Null }
        }
      }
    } catch { }
  }

  if (($tick % 4) -eq 0) {
    $out = @{ title = ''; artist = ''; album = ''; position = 0; duration = 0; playing = $false; source = '' }
    try {
      $s = Pick-MusicSession
      if ($s) {
        $p = Await ($s.TryGetMediaPropertiesAsync()) $propType
        $tl = $s.GetTimelineProperties()
        $playing = ($s.GetPlaybackInfo().PlaybackStatus -eq 4)  # 4 = Playing
        $pos = $tl.Position.TotalSeconds
        if ($playing) { $pos += ([DateTimeOffset]::UtcNow - $tl.LastUpdatedTime).TotalSeconds }
        if ($p) {
          $out.title = [string]$p.Title
          $out.artist = [string]$p.Artist
          $out.album = [string]$p.AlbumTitle
        }
        $out.position = [math]::Round($pos, 2)
        $out.duration = [math]::Round($tl.EndTime.TotalSeconds, 2)
        $out.playing = $playing
        $out.source = [string]$s.SourceAppUserModelId
      }
      # Fallback: read Spotify desktop window title if SMTC didn't catch it
      if (-not $out.playing -or [string]::IsNullOrWhiteSpace($out.title)) {
        $sp = Get-Process -Name Spotify -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -match '\s-\s' } | Select-Object -First 1
        if ($sp) {
          $parts = $sp.MainWindowTitle -split '\s-\s', 2
          $out.artist = $parts[0].Trim()
          $out.title = $parts[1].Trim()
          $out.playing = $true
          $out.source = 'SpotifyWindow'
        }
      }
    } catch { }
    Write-Output ($out | ConvertTo-Json -Compress)
  }
  $tick++
  Start-Sleep -Milliseconds 250
}
