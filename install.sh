#!/usr/bin/env bash
# PiP Lyrics: instalador para Linux y macOS
#
# Instala (o repara después de una actualización de Spotify) la extensión PiP Lyrics.
#
#   bash install.sh               instalar o reparar
#   bash install.sh --uninstall   quitar la extensión
#
# También se puede ejecutar sin descargar el repositorio:
#   curl -fsSL https://raw.githubusercontent.com/jpradovillacres/spotify-letra-flotante/main/install.sh | bash
#   curl -fsSL https://raw.githubusercontent.com/jpradovillacres/spotify-letra-flotante/main/install.sh | bash -s -- --uninstall

# Todo va dentro de main() para que bash lea el script completo antes de ejecutarlo
# (necesario con "curl | bash").
main() {
  set -euo pipefail

  # Repositorio de GitHub de donde se descarga la extensión si no está junto a este script.
  local REPO="${PIP_LYRICS_REPO:-jpradovillacres/spotify-letra-flotante}"
  local BRANCH="${PIP_LYRICS_BRANCH:-main}"
  local EXT="pip-lyrics.js"
  local RAW_URL="https://raw.githubusercontent.com/$REPO/$BRANCH/$EXT"

  # ───────────── Mensajes ─────────────
  if [ -t 1 ]; then
    B=$'\033[1m'; G=$'\033[32m'; Y=$'\033[33m'; R=$'\033[31m'; C=$'\033[36m'; N=$'\033[0m'
  else
    B=""; G=""; Y=""; R=""; C=""; N=""
  fi
  step() { printf '\n%s==>%s %s%s%s\n' "$C" "$N" "$B" "$*" "$N"; }
  ok()   { printf '  %s✔%s %s\n' "$G" "$N" "$*"; }
  warn() { printf '  %s!%s %s\n' "$Y" "$N" "$*"; }
  die()  { printf '\n%s✖ %s%s\n' "$R" "$*" "$N" >&2; exit 1; }

  # ───────────── Argumentos ─────────────
  local MODE="install"
  for arg in "$@"; do
    case "$arg" in
      -u|--uninstall|--desinstalar) MODE="uninstall" ;;
      -h|--help|--ayuda)
        sed -n '2,12p' "${BASH_SOURCE[0]:-/dev/null}" 2>/dev/null | sed 's/^# \{0,1\}//'
        exit 0 ;;
      *) die "Opción desconocida: $arg (usa --uninstall o --help)" ;;
    esac
  done

  local OS
  case "$(uname -s)" in
    Linux) OS="linux" ;;
    Darwin) OS="mac" ;;
    *) die "Este instalador es para Linux y macOS. En Windows usa install.ps1 o instalar-windows.cmd." ;;
  esac

  if [ "$(id -u)" = "0" ]; then
    die "No ejecutes el instalador con sudo ni como root. Ejecútalo como tu usuario normal; pedirá la contraseña solo si hace falta."
  fi

  # Los comandos de Spicetify pueden hacer preguntas: que lean del teclado, no del script.
  local TTY="/dev/null"
  if { : </dev/tty; } 2>/dev/null; then TTY="/dev/tty"; fi

  printf '%sPiP Lyrics%s: letra en el reproductor en miniatura de Spotify\n' "$B" "$N"

  # ───────────── Spicetify ─────────────
  local SPICETIFY=""
  find_spicetify() {
    if command -v spicetify >/dev/null 2>&1; then SPICETIFY="$(command -v spicetify)"
    elif [ -x "$HOME/.spicetify/spicetify" ]; then SPICETIFY="$HOME/.spicetify/spicetify"
    else SPICETIFY=""
    fi
  }
  sp() { "$SPICETIFY" "$@" <"$TTY"; }

  find_spicetify

  # ───────────── Desinstalar ─────────────
  if [ "$MODE" = "uninstall" ]; then
    [ -n "$SPICETIFY" ] || die "Spicetify no está instalado; no hay nada que quitar."
    step "Quitando PiP Lyrics"
    sp config extensions "$EXT-" >/dev/null 2>&1 || true
    local userdata
    userdata="$(sp path userdata 2>/dev/null || true)"
    if [ -n "$userdata" ] && [ -f "$userdata/Extensions/$EXT" ]; then
      rm -f "$userdata/Extensions/$EXT"
      ok "Archivo eliminado de $userdata/Extensions"
    fi
    sp apply || warn "spicetify apply falló; puedes ejecutarlo a mano más tarde."
    ok "PiP Lyrics desinstalado."
    printf '\nPara dejar Spotify exactamente como venía (sin Spicetify): %sspicetify restore%s\n' "$B" "$N"
    exit 0
  fi

  step "Comprobando Spotify"
  local flatpak_dir="" native=""
  if [ "$OS" = "linux" ]; then
    for d in /var/lib/flatpak/app/com.spotify.Client/x86_64/stable/active/files/extra/share/spotify \
             "$HOME/.local/share/flatpak/app/com.spotify.Client/x86_64/stable/active/files/extra/share/spotify"; do
      if [ -d "$d" ]; then flatpak_dir="$d"; break; fi
    done
    for d in /usr/share/spotify /opt/spotify /usr/lib/spotify; do
      if [ -d "$d" ]; then native="$d"; break; fi
    done
    if [ -z "$native" ] && [ -z "$flatpak_dir" ]; then
      if [ -d /snap/spotify ]; then
        die "Tienes Spotify instalado con Snap, que no se puede modificar.
  Desinstálalo con:  sudo snap remove spotify
  e instala la versión APT: https://www.spotify.com/download/linux/
  Después abre Spotify, inicia sesión y vuelve a ejecutar este instalador."
      fi
      die "No encontré Spotify. Instálalo desde https://www.spotify.com/download/linux/ (APT o Flatpak), ábrelo una vez y vuelve a ejecutar este instalador."
    fi
    ok "Spotify encontrado en ${native:-$flatpak_dir}"
  else
    [ -d /Applications/Spotify.app ] || [ -d "$HOME/Applications/Spotify.app" ] ||
      die "No encontré Spotify.app. Instálalo desde https://www.spotify.com/download/mac/, ábrelo una vez y vuelve a ejecutar este instalador."
    ok "Spotify encontrado"
  fi

  if [ -z "$SPICETIFY" ]; then
    step "Instalando Spicetify"
    command -v curl >/dev/null 2>&1 || die "Necesito curl para descargar Spicetify. Instálalo (por ejemplo: sudo apt install curl) y vuelve a intentarlo."
    curl -fsSL https://raw.githubusercontent.com/spicetify/cli/main/install.sh | sh
    find_spicetify
    [ -n "$SPICETIFY" ] || die "No se pudo instalar Spicetify. Revisa https://spicetify.app/docs/getting-started"
  fi
  ok "Spicetify $("$SPICETIFY" -v 2>/dev/null || echo) en $SPICETIFY"

  # Crea la configuración de Spicetify si es la primera vez y lee las rutas de Spotify
  # (La primera vez Spicetify genera config-xpui.ini y lo anuncia con una línea extra;
  # por eso se llama una vez antes y luego se toma solo la última línea.)
  local spotify_path prefs_path
  sp config spotify_path >/dev/null 2>&1 || true
  spotify_path="$(sp config spotify_path 2>/dev/null | tail -n 1 || true)"

  # Flatpak: Spicetify no siempre detecta las rutas por sí solo
  if [ "$OS" = "linux" ] && [ -z "$native" ] && [ -n "$flatpak_dir" ] && [ "$spotify_path" != "$flatpak_dir" ]; then
    sp config spotify_path "$flatpak_dir" prefs_path "$HOME/.var/app/com.spotify.Client/config/spotify/prefs" >/dev/null
    spotify_path="$flatpak_dir"
    ok "Configuradas las rutas de Spotify Flatpak"
  fi
  prefs_path="$(sp config prefs_path 2>/dev/null | tail -n 1 || true)"

  [ -n "$spotify_path" ] && [ -d "$spotify_path" ] ||
    die "Spicetify no encuentra la carpeta de Spotify. Ábrela con 'spicetify config-dir' y ajusta spotify_path en config-xpui.ini."
  if [ -z "$prefs_path" ] || [ ! -f "$prefs_path" ]; then
    die "Spotify todavía no ha creado su configuración. Abre Spotify, inicia sesión, ciérralo y vuelve a ejecutar este instalador."
  fi

  # Linux: Spicetify necesita poder escribir en la carpeta de Spotify
  if [ "$OS" = "linux" ]; then
    if [ ! -w "$spotify_path" ] || [ ! -w "$spotify_path/Apps" ] || [ -n "$(find "$spotify_path/Apps" ! -writable -print -quit 2>/dev/null)" ]; then
      step "Dando permisos de escritura a la carpeta de Spotify (pide tu contraseña)"
      sudo chmod a+wr "$spotify_path" </dev/tty
      sudo chmod -R a+wr "$spotify_path/Apps" </dev/tty
      ok "Permisos listos"
    fi
  fi

  # macOS: la terminal necesita el permiso «Gestión de apps» para modificar Spotify.app
  if [ "$OS" = "mac" ]; then
    local probe="$spotify_path/.pip-lyrics-write-test-$$"
    if mkdir "$probe" 2>/dev/null; then
      rmdir "$probe"
    else
      die "macOS no deja que esta terminal modifique Spotify.app.
  1. Abre Ajustes del Sistema > Privacidad y seguridad > Gestión de apps.
  2. Activa la app de terminal que estás usando (Terminal, iTerm, etc.).
  3. Cierra esa app por completo (Cmd+Q), vuelve a abrirla y ejecuta otra vez este instalador."
    fi
  fi

  # ───────────── Copiar la extensión ─────────────
  step "Copiando la extensión"
  local userdata ext_dir src="" tmp=""
  userdata="$(sp path userdata)"
  ext_dir="$userdata/Extensions"
  mkdir -p "$ext_dir"

  local script_dir=""
  if [ -n "${BASH_SOURCE[0]:-}" ] && [ -f "${BASH_SOURCE[0]}" ]; then
    script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  fi
  if [ -n "$script_dir" ] && [ -f "$script_dir/$EXT" ]; then
    src="$script_dir/$EXT"
    ok "Usando $src"
  else
    tmp="$(mktemp)"
    curl -fsSL "$RAW_URL" -o "$tmp" || { rm -f "$tmp"; die "No se pudo descargar $RAW_URL"; }
    grep -q "PipLyrics" "$tmp" || { rm -f "$tmp"; die "El archivo descargado no parece ser PiP Lyrics ($RAW_URL)"; }
    src="$tmp"
    ok "Descargado de $RAW_URL"
  fi
  cp "$src" "$ext_dir/$EXT"
  if [ -n "$tmp" ]; then rm -f "$tmp"; fi
  ok "Copiado a $ext_dir/$EXT"

  if sp config extensions 2>/dev/null | grep -q "$EXT"; then
    ok "La extensión ya estaba activada"
  else
    sp config extensions "$EXT" >/dev/null
    ok "Extensión activada en Spicetify"
  fi

  # ───────────── Aplicar ─────────────
  # Si Spotify tiene su archivo original xpui.spa, es una instalación nueva o se acaba de
  # actualizar: hace falta "backup apply". Si no, ya está modificado y basta con "apply".
  apply_all() {
    if [ -f "$spotify_path/Apps/xpui.spa" ]; then
      sp backup apply || sp restore backup apply
    else
      sp apply || sp restore backup apply
    fi
  }

  step "Aplicando los cambios a Spotify (se reiniciará)"
  if ! apply_all; then
    warn "No funcionó; actualizo Spicetify y lo intento otra vez."
    sp update || true
    apply_all || die "Spicetify no pudo aplicar los cambios. Ejecuta 'spicetify backup apply' y revisa el mensaje de error."
  fi

  printf '\n%s✔ Listo.%s Abre el reproductor en miniatura de Spotify y pulsa el botón de letra (o la tecla L).\n' "$G$B" "$N"
  printf 'Cuando Spotify se actualice y el botón desaparezca, vuelve a ejecutar este instalador.\n'
}

main "$@"
