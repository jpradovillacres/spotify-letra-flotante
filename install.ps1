# PiP Lyrics: instalador para Windows
#
# Instala (o repara despues de una actualizacion de Spotify) la extension PiP Lyrics.
#
#   Doble clic en instalar-windows.cmd        instalar o reparar
#   Doble clic en desinstalar-windows.cmd     quitar la extension
#
# O desde PowerShell (sin permisos de administrador):
#   .\install.ps1                instalar o reparar
#   .\install.ps1 -Uninstall     quitar la extension
#
# Sin descargar el repositorio:
#   iwr -useb https://raw.githubusercontent.com/jpradovillacres/spotify-letra-flotante/main/install.ps1 | iex
#
# Nota: este archivo usa solo caracteres ASCII a proposito, para que se lea bien en
# cualquier version de PowerShell.

param([switch]$Uninstall)

& {
  $ErrorActionPreference = 'Stop'

  # Repositorio de GitHub de donde se descarga la extension si no esta junto a este script.
  $Repo   = if ($env:PIP_LYRICS_REPO)   { $env:PIP_LYRICS_REPO }   else { 'jpradovillacres/spotify-letra-flotante' }
  $Branch = if ($env:PIP_LYRICS_BRANCH) { $env:PIP_LYRICS_BRANCH } else { 'main' }
  $Ext    = 'pip-lyrics.js'
  $RawUrl = "https://raw.githubusercontent.com/$Repo/$Branch/$Ext"

  function Step($m) { Write-Host ''; Write-Host "==> $m" -ForegroundColor Cyan }
  function Ok($m)   { Write-Host "  [OK] $m" -ForegroundColor Green }
  function Warn($m) { Write-Host "  [!]  $m" -ForegroundColor Yellow }
  function Die($m)  { Write-Host ''; Write-Host "[ERROR] $m" -ForegroundColor Red; throw 'PIP_LYRICS_ABORT' }

  function Find-Spicetify {
    $cmd = Get-Command spicetify -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    $p = Join-Path $env:LOCALAPPDATA 'spicetify\spicetify.exe'
    if (Test-Path $p) { return $p }
    return $null
  }

  # Ejecuta spicetify y devuelve $true si termino bien
  # (La salida va a la pantalla y no al valor de retorno; con 'Continue' para que los
  # mensajes de spicetify en stderr no se traten como errores de PowerShell.)
  function Sp {
    $ErrorActionPreference = 'Continue'
    & $script:Spicetify @args | Out-Host
    return ($LASTEXITCODE -eq 0)
  }
  function SpOut {
    $ErrorActionPreference = 'Continue'
    $out = & $script:Spicetify @args 2>$null
    # La primera vez Spicetify genera config-xpui.ini y lo anuncia con una linea extra:
    # se devuelve solo la ultima linea no vacia.
    $lines = @(($out | Out-String) -split "`r?`n" | Where-Object { $_.Trim() -ne '' })
    if ($lines.Count -eq 0) { return '' }
    return $lines[-1].Trim()
  }

  try {
    Write-Host 'PiP Lyrics: letra en el reproductor en miniatura de Spotify' -ForegroundColor White

    # Spicetify se niega a funcionar como administrador
    $isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
      [Security.Principal.WindowsBuiltInRole]::Administrator)
    if ($isAdmin) {
      Die 'No ejecutes el instalador como administrador. Cierra esta ventana y abrelo con doble clic normal (o desde un PowerShell normal).'
    }

    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    $script:Spicetify = Find-Spicetify

    # ----------------------------- Desinstalar -----------------------------
    if ($Uninstall) {
      if (-not $script:Spicetify) { Die 'Spicetify no esta instalado; no hay nada que quitar.' }
      Step 'Quitando PiP Lyrics'
      $null = Sp config extensions "$Ext-"
      $userdata = SpOut path userdata
      $file = Join-Path $userdata "Extensions\$Ext"
      if ($userdata -and (Test-Path $file)) { Remove-Item $file -Force; Ok "Archivo eliminado de $userdata\Extensions" }
      if (-not (Sp apply)) { Warn 'spicetify apply fallo; puedes ejecutarlo a mano mas tarde.' }
      Ok 'PiP Lyrics desinstalado.'
      Write-Host ''
      Write-Host 'Para dejar Spotify exactamente como venia (sin Spicetify): spicetify restore'
      return
    }

    # ----------------------------- Spotify -----------------------------
    Step 'Comprobando Spotify'
    $storeApp = $null
    try { $storeApp = Get-AppxPackage -Name 'SpotifyAB.SpotifyMusic' -ErrorAction SilentlyContinue } catch {}
    $spotifyExe = Join-Path $env:APPDATA 'Spotify\Spotify.exe'
    if (-not (Test-Path $spotifyExe)) {
      if ($storeApp) {
        Die ("Tienes la version de Spotify de Microsoft Store, que no se puede modificar.`n" +
             "  1. Desinstalala desde Configuracion > Aplicaciones.`n" +
             "  2. Instala la version de https://www.spotify.com/download/windows/`n" +
             "  3. Abre Spotify, inicia sesion y vuelve a ejecutar este instalador.")
      }
      Die 'No encontre Spotify. Instalalo desde https://www.spotify.com/download/windows/, abrelo una vez y vuelve a ejecutar este instalador.'
    }
    Ok "Spotify encontrado en $spotifyExe"
    if ($storeApp) { Warn 'Tambien tienes la version de Microsoft Store; la extension solo funcionara en la de spotify.com.' }

    # ----------------------------- Spicetify -----------------------------
    if (-not $script:Spicetify) {
      Step 'Instalando Spicetify'
      Invoke-WebRequest -UseBasicParsing 'https://raw.githubusercontent.com/spicetify/cli/main/install.ps1' | Invoke-Expression
      $env:PATH = "$env:PATH;$(Join-Path $env:LOCALAPPDATA 'spicetify')"
      $script:Spicetify = Find-Spicetify
      if (-not $script:Spicetify) { Die 'No se pudo instalar Spicetify. Revisa https://spicetify.app/docs/getting-started' }
    }
    Ok "Spicetify $(SpOut -v) en $($script:Spicetify)"

    # Crea la configuracion de Spicetify si es la primera vez y lee las rutas de Spotify
    $null = SpOut config spotify_path
    $spotifyPath = SpOut config spotify_path
    $prefsPath = SpOut config prefs_path
    if (-not $spotifyPath -or -not (Test-Path $spotifyPath)) {
      Die "Spicetify no encuentra la carpeta de Spotify. Ejecuta 'spicetify config-dir' y ajusta spotify_path en config-xpui.ini."
    }
    if (-not $prefsPath -or -not (Test-Path $prefsPath)) {
      Die 'Spotify todavia no ha creado su configuracion. Abre Spotify, inicia sesion, cierralo y vuelve a ejecutar este instalador.'
    }

    # ----------------------------- Copiar la extension -----------------------------
    Step 'Copiando la extension'
    $userdata = SpOut path userdata
    $extDir = Join-Path $userdata 'Extensions'
    New-Item -ItemType Directory -Force -Path $extDir | Out-Null
    $dest = Join-Path $extDir $Ext

    $local = if ($PSScriptRoot) { Join-Path $PSScriptRoot $Ext } else { $null }
    if ($local -and (Test-Path $local)) {
      Copy-Item $local $dest -Force
      Ok "Usando $local"
    } else {
      $tmp = [IO.Path]::GetTempFileName()
      try {
        Invoke-WebRequest -UseBasicParsing $RawUrl -OutFile $tmp
      } catch {
        Die "No se pudo descargar $RawUrl"
      }
      if (-not (Select-String -Path $tmp -Pattern 'PipLyrics' -Quiet)) { Die "El archivo descargado no parece ser PiP Lyrics ($RawUrl)" }
      Copy-Item $tmp $dest -Force
      Remove-Item $tmp -Force
      Ok "Descargado de $RawUrl"
    }
    Ok "Copiado a $dest"

    if ((SpOut config extensions) -match [regex]::Escape($Ext)) {
      Ok 'La extension ya estaba activada'
    } else {
      $null = Sp config extensions $Ext
      Ok 'Extension activada en Spicetify'
    }

    # ----------------------------- Aplicar -----------------------------
    # Si Spotify tiene su archivo original xpui.spa, es una instalacion nueva o se acaba de
    # actualizar: hace falta "backup apply". Si no, ya esta modificado y basta con "apply".
    function Apply-All {
      if (Test-Path (Join-Path $spotifyPath 'Apps\xpui.spa')) {
        if (Sp backup apply) { return $true }
      } else {
        if (Sp apply) { return $true }
      }
      return (Sp restore backup apply)
    }

    Step 'Aplicando los cambios a Spotify (se reiniciara)'
    if (-not (Apply-All)) {
      Warn 'No funciono; actualizo Spicetify y lo intento otra vez.'
      $null = Sp update
      if (-not (Apply-All)) { Die "Spicetify no pudo aplicar los cambios. Ejecuta 'spicetify backup apply' y revisa el mensaje de error." }
    }

    Write-Host ''
    Write-Host 'Listo. Abre el reproductor en miniatura de Spotify y pulsa el boton de letra (o la tecla L).' -ForegroundColor Green
    Write-Host 'Cuando Spotify se actualice y el boton desaparezca, vuelve a ejecutar este instalador.'
  } catch {
    if ("$_" -ne 'PIP_LYRICS_ABORT') { Write-Host ''; Write-Host "[ERROR] $_" -ForegroundColor Red }
    $global:LASTEXITCODE = 1
  }
}
