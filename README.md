# PiP Lyrics: letra en el reproductor en miniatura de Spotify

Extensión de [Spicetify](https://spicetify.app) que agrega la **letra sincronizada** al **reproductor en miniatura** (miniplayer) de Spotify de escritorio. Funciona en **Linux, macOS y Windows**.

Spotify ya permite abrir el reproductor en una ventanita que queda encima de las demás, pero ahí solo muestra la portada. Con esta extensión, el miniplayer tiene un botón de letra (con el mismo icono que usa Spotify) para ver la letra de la canción mientras trabajas en otra cosa.

![El miniplayer de Spotify con la letra activa y con los controles al pasar el mouse](docs/img/miniplayer-letra.svg)

## Qué hace

- **Botón de letra en el miniplayer.** Aparece en la cabecera, junto a la rueda de configuración, y muestra u oculta la letra. Usa el mismo icono que el botón de letra de Spotify. La tecla `L` hace lo mismo.
- **Letra sincronizada.** La línea que se está cantando se resalta y se mantiene a la vista. Las líneas que ya pasaron quedan en gris claro y las siguientes en gris oscuro.
- **La portada como fondo.** La letra se muestra sobre la portada del disco, difuminada y oscurecida para que se lea bien.
- **Los controles de Spotify siguen ahí.** Al pasar el mouse aparecen play/pausa, anterior, siguiente y la barra de progreso de Spotify, como siempre.
- **Clic en una línea para saltar** a ese momento de la canción.
- **Tamaño de letra ajustable** con los botones `A−` / `A+` (aparecen al pasar el mouse) o con las teclas `+` / `-`.
- **Desplazamiento manual:** con la rueda del mouse puedes leer otras partes de la letra. A los 3 segundos vuelve sola a la línea actual.
- **Recuerda tu preferencia:** si dejas la letra activa, se muestra sola la próxima vez que abras el miniplayer. El tamaño de letra también se guarda.
- **Atajo para abrir el miniplayer:** `Ctrl+Shift+L` (`Cmd+Shift+L` en Mac) desde la ventana principal lo abre con la letra activa, o lo cierra si ya está abierto.

![Cómo se usa: 1. botón del miniplayer en la barra de Spotify, 2. botón de letra en el miniplayer, 3. letra sincronizada](docs/img/como-se-usa.svg)

## De dónde sale la letra

1. **Spotify:** la misma letra que ves en la app, de su proveedor oficial.
2. **[LRCLIB](https://lrclib.net):** si Spotify no tiene la letra o no la tiene sincronizada, se busca en esta base de datos abierta y gratuita.

Si una canción solo tiene letra sin tiempos, se muestra completa con la nota «sin sincronizar». Debajo de la letra siempre se indica de dónde salió. Las letras se guardan en memoria mientras Spotify está abierto, así que volver a una canción no las descarga otra vez.

## Requisitos

- **Spotify de escritorio con el reproductor en miniatura.** Lo reconoces porque la barra inferior tiene el botón «Abrir el reproductor en miniatura». Se probó en Linux con Spotify 1.3.4.
- Haber **abierto Spotify e iniciado sesión** al menos una vez.
- [Spicetify](https://spicetify.app). **No hace falta instalarlo antes:** el instalador lo instala si no lo tienes.

| Sistema | Versión de Spotify que sirve | Versión que **no** sirve |
|---|---|---|
| Linux | APT/.deb, AUR o Flatpak | **Snap** (no se puede modificar; desinstálala con `sudo snap remove spotify` e instala la de APT) |
| Windows | Instalador de spotify.com | **Microsoft Store** |
| macOS | Descarga de spotify.com | — |

## Instalación

El repositorio trae un instalador para cada sistema. Hace todo solo:

1. Comprueba que tienes una versión de Spotify que sirve y que ya la abriste una vez.
2. Instala Spicetify si no lo tienes.
3. En Linux, da permisos de escritura a la carpeta de Spotify si hace falta (te pide la contraseña con `sudo`).
4. Copia `pip-lyrics.js` a la carpeta de extensiones de Spicetify y la activa.
5. Aplica los cambios a Spotify y lo reinicia.

Puedes ejecutarlo todas las veces que quieras: si algo ya está hecho, lo salta.

> **No lo ejecutes como administrador ni con `sudo`.** Spicetify no funciona así. Ejecútalo como tu usuario normal.

### Linux y macOS

**Opción A: con el repositorio descargado.** Descarga el repositorio (botón verde **Code → Download ZIP** en GitHub y descomprímelo, o `git clone`). Abre una terminal en esa carpeta y ejecuta:

```bash
bash install.sh
```

**Opción B: sin descargar nada.** Pega esto en una terminal:

```bash
curl -fsSL https://raw.githubusercontent.com/jpradovillacres/spotify-letra-flotante/main/install.sh | bash
```

### Windows

**Opción A: con el repositorio descargado.** Descarga el repositorio (**Code → Download ZIP** en GitHub) y descomprímelo. Después haz **doble clic en `instalar-windows.cmd`**. Se abre una ventana que muestra cada paso; al terminar, pulsa una tecla para cerrarla.

Si Windows muestra «Windows protegió su PC», pulsa **Más información → Ejecutar de todas formas**. Aparece porque el archivo se descargó de internet.

**Opción B: sin descargar nada.** Abre **PowerShell** (no como administrador) y pega:

```powershell
iwr -useb https://raw.githubusercontent.com/jpradovillacres/spotify-letra-flotante/main/install.ps1 | iex
```

### Desde Spicetify Marketplace

Si ya usas Spicetify con [Marketplace](https://github.com/spicetify/marketplace), abre **Marketplace** en Spotify, busca **PiP Lyrics** en la pestaña de extensiones y pulsa **Install**. Marketplace la mantiene instalada, pero después de una actualización de Spotify igual tienes que ejecutar `spicetify backup apply` (o el instalador).

### Durante la instalación

- Si el instalador tiene que instalar Spicetify, el instalador de Spicetify pregunta si también quieres **Spicetify Marketplace** (una tienda de temas y extensiones). No hace falta para PiP Lyrics: puedes responder que no.
- **En macOS**, la app de terminal necesita permiso para modificar Spotify.app. Si el instalador lo indica, abre **Ajustes del Sistema → Privacidad y seguridad → Gestión de apps**, activa tu terminal (Terminal, iTerm, etc.), ciérrala por completo con `Cmd+Q`, vuelve a abrirla y ejecuta otra vez el instalador.
- Spotify se cierra y se vuelve a abrir solo al final.
- Si algo falla, el instalador se detiene y explica qué hacer (por ejemplo, abrir Spotify una vez o quitar la versión Snap).

## Cuando Spotify se actualiza

Spotify se actualiza solo y, al hacerlo, **borra las modificaciones de Spicetify**: el botón de letra desaparece del miniplayer. Para recuperarlo, **vuelve a ejecutar el instalador**, igual que la primera vez:

| Sistema | Qué hacer |
|---|---|
| Linux / macOS | `bash install.sh` en la carpeta del repositorio, o el comando `curl … \| bash` de arriba |
| Windows | Doble clic en `instalar-windows.cmd`, o el comando `iwr … \| iex` de arriba |

El instalador detecta que Spotify se actualizó y ejecuta por ti:

```bash
spicetify backup apply
```

Si ya tienes Spicetify y prefieres no usar el instalador, puedes ejecutar ese comando tú mismo. Qué hace:

- **`backup`** guarda una copia limpia de la nueva versión de Spotify (la que acaba de instalar la actualización). Sirve para poder deshacer los cambios después.
- **`apply`** vuelve a aplicar Spicetify y las extensiones (entre ellas esta) sobre esa versión y reinicia Spotify.

Si ese comando falla, el instalador prueba también `spicetify restore backup apply` y, como último recurso, actualiza Spicetify (`spicetify update`) y lo intenta otra vez. Puedes hacer lo mismo a mano.

Cuando cambias algo en `pip-lyrics.js` (o descargas una versión nueva de la extensión), vuelve a ejecutar el instalador o, si ya está instalada, copia el archivo a la carpeta de extensiones y ejecuta `spicetify apply`.

## Instalación manual

Si prefieres no usar el instalador, estos son los mismos pasos a mano.

**1. Instalar Spicetify.**

Linux / macOS:
```bash
curl -fsSL https://raw.githubusercontent.com/spicetify/cli/main/install.sh | sh
```

Windows (PowerShell, sin permisos de administrador):
```powershell
iwr -useb https://raw.githubusercontent.com/spicetify/cli/main/install.ps1 | iex
```

Cierra y vuelve a abrir la terminal para que el comando `spicetify` esté disponible.

**2. Solo en Linux: dar permisos de escritura a Spotify.**

APT / .deb:
```bash
sudo chmod a+wr /usr/share/spotify
sudo chmod a+wr /usr/share/spotify/Apps -R
```

Flatpak:
```bash
sudo chmod a+wr /var/lib/flatpak/app/com.spotify.Client/x86_64/stable/active/files/extra/share/spotify
sudo chmod a+wr -R /var/lib/flatpak/app/com.spotify.Client/x86_64/stable/active/files/extra/share/spotify/Apps
```
Con Flatpak también tienes que poner `spotify_path` y `prefs_path` en `~/.config/spicetify/config-xpui.ini`, usando rutas absolutas (sin `~`).

**3. Copiar la extensión** a la carpeta de extensiones de Spicetify:

| Sistema | Carpeta |
|---|---|
| Linux | `~/.config/spicetify/Extensions/` |
| macOS | `~/.config/spicetify/Extensions/` |
| Windows | `%APPDATA%\spicetify\Extensions\` |

Si la carpeta no existe, créala. `spicetify path userdata` muestra la carpeta base.

**4. Activarla:**
```bash
spicetify config extensions pip-lyrics.js
spicetify backup apply
```

## Uso

| Acción | Cómo |
|---|---|
| Abrir / cerrar el miniplayer | Botón «Abrir el reproductor en miniatura» de la barra inferior, o `Ctrl+Shift+L` (`Cmd+Shift+L` en Mac) desde la ventana principal |
| Mostrar / ocultar la letra | Botón de letra en la cabecera del miniplayer, o tecla `L` |
| Agrandar / achicar la letra | `A+` / `A−` (al pasar el mouse) o teclas `+` / `-` |
| Saltar a una parte de la canción | Clic en la línea |
| Leer otra parte de la letra | Rueda del mouse (a los 3 s vuelve a la línea actual) |
| Play, anterior, siguiente, progreso | Los controles de Spotify, al pasar el mouse |

Las teclas funcionan cuando el miniplayer tiene el foco (haz clic en él primero).

**Modo compacto:** si haces el miniplayer muy bajo (una sola franja con la portada pequeña), la letra se oculta porque no cabe. Si activas la letra en ese modo, la ventana se agranda sola.

## Cómo funciona

Para quien quiera entender o modificar el código:

- El miniplayer de Spotify es una ventana [Document Picture-in-Picture](https://developer.chrome.com/docs/web-platform/document-picture-in-picture) de Chromium. La extensión escucha el evento `enter` de `documentPictureInPicture`, que se dispara cada vez que Spotify abre esa ventana, y le agrega sus elementos.
- Para encontrar las partes del miniplayer usa los atributos `data-testid` de Spotify (`document-pip-cover-art`, `document-pip-hover-element`, `pip-toggle-button`), que se mantienen entre versiones. No depende de los nombres de clase, que Spotify cambia en cada actualización.
- La capa de letra se coloca dentro del contenedor de la portada, por debajo de los controles de Spotify, y usa un *shadow DOM* para que sus estilos no choquen con los de Spotify. Mientras la letra está activa, la capa de controles deja pasar los clics a la letra, salvo en sus botones y barras.
- React vuelve a dibujar el miniplayer a menudo, así que un `MutationObserver` vuelve a colocar el botón y la capa cuando hace falta.
- La sincronía se calcula cada 150 ms con un temporizador que corre en la ventana del miniplayer. Así no se frena cuando la ventana principal de Spotify está minimizada.
- La configuración se guarda en el almacenamiento local de Spotify con la clave `pip-lyrics:config`.

Desde la consola de DevTools (ver abajo) tienes disponible `window.PipLyrics` para pruebas, por ejemplo `PipLyrics.toggleLyrics()` o `PipLyrics.config()`.

## Si algo no funciona

- **El botón de letra no aparece en la cabecera:** si Spotify cambió su interfaz, el botón aparece flotando arriba al centro del miniplayer al pasar el mouse. La tecla `L` funciona siempre.
- **El botón desapareció después de una actualización de Spotify:** vuelve a ejecutar el instalador (ver [Cuando Spotify se actualiza](#cuando-spotify-se-actualiza)).
- **Mi Spotify no tiene el botón del reproductor en miniatura:** Spotify activa esta función por versión y por cuenta. Actualiza Spotify y vuelve a ejecutar el instalador.
- **No aparece la letra de una canción:** ni Spotify ni LRCLIB la tienen.
- **No puedo mover la ventana arrastrándola desde la portada:** mientras la letra está activa, los clics sobre la portada van a la letra. Mueve la ventana desde su barra de título u oculta la letra con `L`.
- **Ver mensajes de depuración:** ejecuta `spicetify enable-devtools`, abre la consola en Spotify con `Ctrl+Shift+I` (`Cmd+Option+I` en Mac) y busca los mensajes `[PiP Lyrics]`.

## Desinstalar

Con el instalador:

| Sistema | Qué hacer |
|---|---|
| Linux / macOS | `bash install.sh --uninstall`, o `curl -fsSL https://raw.githubusercontent.com/jpradovillacres/spotify-letra-flotante/main/install.sh \| bash -s -- --uninstall` |
| Windows | Doble clic en `desinstalar-windows.cmd`, o `.\install.ps1 -Uninstall` en PowerShell |

A mano:
```bash
spicetify config extensions pip-lyrics.js-
spicetify apply
```

Esto quita solo PiP Lyrics. Para quitar Spicetify por completo y dejar Spotify como venía:

```bash
spicetify restore
```

## Archivos del repositorio

| Archivo | Qué es |
|---|---|
| [`pip-lyrics.js`](pip-lyrics.js) | La extensión completa (un solo archivo, sin dependencias) |
| [`install.sh`](install.sh) | Instalador para Linux y macOS (instalar, reparar y `--uninstall`) |
| [`install.ps1`](install.ps1) | Instalador para Windows (instalar, reparar y `-Uninstall`) |
| [`instalar-windows.cmd`](instalar-windows.cmd) | Ejecuta `install.ps1` con doble clic |
| [`desinstalar-windows.cmd`](desinstalar-windows.cmd) | Ejecuta `install.ps1 -Uninstall` con doble clic |
| [`manifest.json`](manifest.json) | Datos para que la extensión aparezca en Spicetify Marketplace |
| [`docs/img/`](docs/img) | Ilustraciones de este README y la vista previa de Marketplace |
| [`LICENSE`](LICENSE) | Licencia MIT |

## Licencia

[MIT](LICENSE). Puedes usar, copiar, modificar y distribuir el código libremente, siempre que conserves el aviso de copyright y la licencia.

## Aviso

Spicetify y esta extensión no son oficiales ni están afiliadas a Spotify. Modifican la app localmente y pueden dejar de funcionar cuando Spotify cambie su código interno. Las letras pertenecen a sus autores y se obtienen de Spotify y de LRCLIB solo para mostrarlas mientras escuchas.
