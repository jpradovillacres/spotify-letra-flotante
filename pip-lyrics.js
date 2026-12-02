// NAME: PiP Lyrics
// AUTHOR: (tu nombre)
// VERSION: 2.0.0
// DESCRIPTION: Agrega la letra sincronizada al reproductor en miniatura (miniplayer)
//              de Spotify. Funciona en Linux, macOS y Windows (Spicetify).
//
// Instalación: copia este archivo a la carpeta Extensions de Spicetify y ejecuta
//   spicetify config extensions pip-lyrics.js && spicetify apply
//
// Uso:
//   Abre el miniplayer de Spotify (botón "Abrir el reproductor en miniatura" de la barra
//   o Ctrl+Shift+L / Cmd+Shift+L). En el miniplayer aparece un botón de letra arriba.
//   Dentro del miniplayer:
//     L        mostrar / ocultar la letra
//     + / -    tamaño de letra
//   Clic en una línea de la letra: salta a ese momento de la canción.

(function PipLyrics() {
  const S = window.Spicetify;
  if (!S || !S.Player || !S.CosmosAsync || !S.LocalStorage) {
    setTimeout(PipLyrics, 300);
    return;
  }

  // ───────────────────────── Configuración persistente ─────────────────────────
  const CFG_KEY = "pip-lyrics:config";
  const DEFAULTS = { lyricsOn: true, fontSize: 18 };
  let cfg = { ...DEFAULTS };
  try {
    const saved = JSON.parse(S.LocalStorage.get(CFG_KEY) || "{}");
    cfg = { ...DEFAULTS, ...saved };
    if (saved.lyricsOn === undefined) cfg.fontSize = DEFAULTS.fontSize; // config de la v1
  } catch (_) {}
  const saveCfg = () => S.LocalStorage.set(CFG_KEY, JSON.stringify(cfg));

  const LEAD_MS = 250; // adelanta un poco el resaltado para que se lea a tiempo
  const FOCUS = 0.4; // altura (0–1) donde se coloca la línea activa; deja libre el centro para los controles
  const MIN_HEIGHT = 200; // alto mínimo del miniplayer para mostrar la letra
  const log = (...a) => console.log("[PiP Lyrics]", ...a);

  // Selectores estables (data-testid) del miniplayer de Spotify
  const SEL = {
    openButton: '[data-testid="pip-toggle-button"]',
    cover:
      '[data-testid="document-pip-cover-art-animation-container"],' +
      '[data-testid="document-pip-cover-art"],' +
      '[data-testid="document-pip-cover-art-placeholder"]',
    hover: '[data-testid="document-pip-hover-element"]',
  };

  // ───────────────────────── Datos de la canción ─────────────────────────
  function currentTrack() {
    const d = S.Player.data;
    const item = d && (d.item || d.track);
    if (!item || !item.uri) return null;
    const m = item.metadata || {};
    const artists = (item.artists || []).map((a) => a.name).filter(Boolean);
    return {
      uri: item.uri,
      title: item.name || m.title || "",
      artist: artists.join(", ") || m.artist_name || "",
      mainArtist: artists[0] || m.artist_name || "",
      album: (item.album && item.album.name) || m.album_title || "",
      durationMs: (S.Player.getDuration && S.Player.getDuration()) || Number(m.duration) || 0,
    };
  }

  // ───────────────────────── Letras ─────────────────────────
  /** @typedef {{t:number,text:string}} Line */
  /** @typedef {{source:string,synced:boolean,lines:Line[]}} Lyrics */

  /** @type {Map<string, Lyrics|null>} */
  const cache = new Map();

  /** Convierte texto LRC ("[mm:ss.xx] texto") a líneas con tiempo en ms. */
  function parseLrc(lrc) {
    const out = [];
    for (const raw of String(lrc).split(/\r?\n/)) {
      const tags = [...raw.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
      if (!tags.length) continue;
      const text = raw.replace(/\[[^\]]*\]/g, "").trim() || "♪";
      for (const m of tags) {
        out.push({ t: Math.round((Number(m[1]) * 60 + Number(m[2])) * 1000), text });
      }
    }
    return out.sort((a, b) => a.t - b.t);
  }

  /** Letra oficial de Spotify (la misma que ves en la app). */
  async function fromSpotify(t) {
    if (!t.uri.startsWith("spotify:track:")) return null;
    const id = t.uri.split(":")[2];
    const res = await S.CosmosAsync.get(
      `https://spclient.wg.spotify.com/color-lyrics/v2/track/${id}?format=json&vocalRemoval=false&market=from_token`
    );
    const l = res && res.lyrics;
    if (!l || !Array.isArray(l.lines) || !l.lines.length) return null;
    return {
      source: "Spotify",
      synced: l.syncType === "LINE_SYNCED",
      lines: l.lines.map((x) => ({
        t: Number(x.startTimeMs) || 0,
        text: String(x.words || "").trim() || "♪",
      })),
    };
  }

  /** GET JSON: primero fetch normal; si falla (CORS/CSP), por el puente nativo de Spotify. */
  async function getJson(url) {
    try {
      const r = await fetch(url);
      if (r.status === 404) return null;
      if (r.ok) return await r.json();
    } catch (_) {}
    try {
      return await S.CosmosAsync.get(url);
    } catch (_) {
      return null;
    }
  }

  /** Respaldo: LRCLIB (base de datos abierta de letras sincronizadas). */
  async function fromLrclib(t) {
    if (!t.title || !t.mainArtist) return null;
    const base = "https://lrclib.net/api";
    let data = null;
    try {
      const p = new URLSearchParams({
        track_name: t.title,
        artist_name: t.mainArtist,
        album_name: t.album,
        duration: String(Math.round(t.durationMs / 1000)),
      });
      data = await getJson(`${base}/get?${p}`);
    } catch (_) {}

    if (!data || (!data.syncedLyrics && !data.plainLyrics && !data.instrumental)) {
      try {
        const p = new URLSearchParams({ track_name: t.title, artist_name: t.mainArtist });
        const list = await getJson(`${base}/search?${p}`);
        if (Array.isArray(list)) {
          const secs = t.durationMs / 1000;
          const near = list.filter((x) => !secs || Math.abs((x.duration || 0) - secs) <= 5);
          data = near.find((x) => x.syncedLyrics) || near[0] || list.find((x) => x.syncedLyrics) || null;
        }
      } catch (_) {}
    }

    if (!data) return null;
    if (data.instrumental) return { source: "LRCLIB", synced: false, lines: [{ t: 0, text: "♪ Instrumental ♪" }] };
    if (data.syncedLyrics) return { source: "LRCLIB", synced: true, lines: parseLrc(data.syncedLyrics) };
    if (data.plainLyrics) {
      return {
        source: "LRCLIB",
        synced: false,
        lines: String(data.plainLyrics).split(/\r?\n/).map((text) => ({ t: 0, text })),
      };
    }
    return null;
  }

  /** Prioridad: Spotify sincronizada → LRCLIB sincronizada → cualquier letra sin sincronizar. */
  async function getLyrics(t) {
    if (cache.has(t.uri)) return cache.get(t.uri);
    let spotify = null;
    try {
      spotify = await fromSpotify(t);
    } catch (e) {
      console.warn("[PiP Lyrics] Spotify lyrics:", e);
    }
    let result = spotify;
    if (!spotify || !spotify.synced) {
      let lrclib = null;
      try {
        lrclib = await fromLrclib(t);
      } catch (e) {
        console.warn("[PiP Lyrics] LRCLIB:", e);
      }
      if (lrclib && lrclib.synced) result = lrclib;
      else result = spotify || lrclib;
    }
    cache.set(t.uri, result);
    return result;
  }

  /** Índice de la última línea cuyo tiempo ya pasó (búsqueda binaria). */
  function activeIndex(lines, ms) {
    let lo = 0, hi = lines.length - 1, ans = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (lines[mid].t <= ms) { ans = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return ans;
  }

  // ───────────────────────── Estilos ─────────────────────────
  // Mismo icono de letra que usa Spotify en su barra de reproducción (16 px)
  const LYRICS_ICON =
    '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">' +
    '<path d="M13.426 2.574a2.831 2.831 0 0 0-4.797 1.55l3.247 3.247a2.831 2.831 0 0 0 1.55-4.797M10.5 8.118l-2.619-2.62L4.74 9.075 2.065 12.12a1.287 1.287 0 0 0 1.816 1.816l3.06-2.688 3.56-3.129zM7.12 4.094a4.331 4.331 0 1 1 4.786 4.786l-3.974 3.493-3.06 2.689a2.787 2.787 0 0 1-3.933-3.933l2.676-3.045z"/>' +
    "</svg>";

  /** CSS que se añade al documento del miniplayer (afecta a elementos de Spotify). */
  const PAGE_CSS = `
  .pl-btn { display: inline-flex !important; align-items: center; justify-content: center; }
  .pl-btn.pl-on { color: #1ed760 !important; }
  .pl-btn-fallback {
    all: unset; position: fixed; top: 6px; left: 50%; transform: translateX(-50%); z-index: 2147483000;
    width: 28px; height: 28px; border-radius: 50%; display: grid !important; place-items: center; cursor: pointer;
    color: #fff; background: #000000a0; opacity: 0; transition: opacity .2s;
  }
  body:hover .pl-btn-fallback, .pl-btn-fallback:focus-visible { opacity: 1; }
  .pl-btn-fallback.pl-on { color: #1ed760; }

  /* Con la letra activa: la capa de controles de Spotify deja pasar los clics a la letra
     (salvo sus botones y barras) y se aclara para que la letra se siga leyendo. */
  html.pl-lyrics-on ${SEL.hover} { pointer-events: none !important; }
  html.pl-lyrics-on ${SEL.hover} :is(button, a, input, [role="slider"], [role="progressbar"],
    [data-testid*="progress"], [class*="progress"], [data-hold-to-double-speed-interactive]) { pointer-events: auto !important; }
  html.pl-lyrics-on body:hover ${SEL.hover} { opacity: 1 !important; }
  html.pl-lyrics-on ${SEL.hover} { background: linear-gradient(#0000 45%, #000000c0 100%) !important; }
  `;

  /** CSS de la capa de letra (vive en un shadow root, aislado de Spotify). */
  const LAYER_CSS = `
  :host { all: initial; position: absolute; inset: 0; z-index: 0; display: block; border-radius: inherit; overflow: hidden; }
  :host([hidden]) { display: none; }
  * { box-sizing: border-box; }
  .wrap {
    --fs: 18px; position: absolute; inset: 0; color: #fff;
    font-family: system-ui, -apple-system, "Segoe UI", Roboto, Ubuntu, "Helvetica Neue", Arial, sans-serif;
    background: rgba(12, 12, 12, .72); -webkit-backdrop-filter: blur(18px) saturate(1.2); backdrop-filter: blur(18px) saturate(1.2);
  }
  .lyrics {
    position: absolute; inset: 0; overflow-y: auto; padding: 0 14px; scroll-behavior: smooth;
    scrollbar-width: none; -webkit-mask-image: linear-gradient(#0000 0, #000 12%, #000 82%, #0000 100%);
    mask-image: linear-gradient(#0000 0, #000 12%, #000 82%, #0000 100%);
  }
  .lyrics::-webkit-scrollbar { display: none; }
  .line { font-size: var(--fs); font-weight: 700; line-height: 1.3; margin: 0 0 calc(var(--fs) * .5);
          color: #ffffff59; text-align: center; transition: color .25s, transform .25s; cursor: pointer; user-select: none; }
  .line:hover { color: #ffffffb0; }
  .line.past { color: #ffffff8c; }
  .line.active { color: #fff; transform: scale(1.04); }
  .unsynced .line { color: #ffffffd0; cursor: default; transform: none; }
  .msg { position: absolute; inset: 0; display: grid; place-items: center; padding: 16px; text-align: center;
         color: #b3b3b3; font-size: 13px; }
  .src { text-align: center; color: #ffffff40; font-size: 10px; margin-top: 14px; }
  .tools { position: absolute; top: 6px; left: 6px; display: flex; gap: 2px; opacity: 0; transition: opacity .2s; z-index: 1; }
  .wrap:hover .tools { opacity: 1; }
  .tools button { all: unset; cursor: pointer; font: 700 11px system-ui, sans-serif; color: #ddd; background: #00000080;
                  border-radius: 12px; padding: 3px 7px; }
  .tools button:hover { color: #fff; background: #000000c0; }
  `;

  // ───────────────────────── Integración con el miniplayer ─────────────────────────
  /** @type {null | {win: Window, toggleLyrics: (on?: boolean) => void, destroy: () => void}} */
  let mini = null;

  /** Se ejecuta cada vez que Spotify abre una ventana Document Picture-in-Picture. */
  function attachToPip(win) {
    if (!win || win.__pipLyrics) return;
    win.__pipLyrics = true;
    const doc = win.document;
    log("miniplayer detectado");

    const style = doc.createElement("style");
    style.id = "pip-lyrics-style";
    style.textContent = PAGE_CSS;
    (doc.head || doc.documentElement).append(style);

    // ── Capa de letra (shadow DOM) ──
    const layer = doc.createElement("div");
    layer.id = "pip-lyrics-layer";
    const shadow = layer.attachShadow({ mode: "open" });
    shadow.innerHTML = `<style>${LAYER_CSS}</style>
      <div class="wrap">
        <div class="tools">
          <button data-act="font-" title="Letra más pequeña (-)">A−</button>
          <button data-act="font+" title="Letra más grande (+)">A+</button>
        </div>
        <div class="lyrics"></div>
      </div>`;
    const wrap = shadow.querySelector(".wrap");
    const box = /** @type {HTMLElement} */ (shadow.querySelector(".lyrics"));

    // Los clics en la letra no deben llegar a Spotify (que enfocaría la ventana principal)
    for (const ev of ["click", "pointerdown", "pointerup", "mousedown", "mouseup", "dblclick"]) {
      layer.addEventListener(ev, (e) => e.stopPropagation());
    }
    shadow.addEventListener("click", (e) => {
      const b = /** @type {HTMLElement} */ (e.target).closest("button[data-act]");
      if (b) fontAct(b.getAttribute("data-act"));
    });

    // ── Botón para mostrar/ocultar la letra ──
    const btn = doc.createElement("button");
    btn.type = "button";
    btn.innerHTML = LYRICS_ICON;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleLyrics();
    });

    let lyrics = /** @type {Lyrics|null} */ (null);
    let lineEls = /** @type {HTMLElement[]} */ ([]);
    let lastIdx = -2;
    let loadToken = 0;
    let userScrollUntil = 0;

    function setMessage(text) {
      lineEls = [];
      lastIdx = -2;
      box.replaceChildren();
      const msg = doc.createElement("div");
      msg.className = "msg";
      msg.textContent = text;
      box.append(msg);
    }

    function renderLyrics() {
      lineEls = [];
      lastIdx = -2;
      box.replaceChildren();
      box.classList.toggle("unsynced", !!lyrics && !lyrics.synced);
      box.style.paddingTop = box.style.paddingBottom = "";
      delete box.dataset.pad;
      if (!lyrics || !lyrics.lines.length) return setMessage("No hay letra disponible para esta canción.");
      for (const ln of lyrics.lines) {
        const p = doc.createElement("p");
        p.className = "line";
        p.textContent = ln.text;
        if (lyrics.synced) p.addEventListener("click", () => S.Player.seek(Math.max(1, ln.t)));
        box.append(p);
        lineEls.push(p);
      }
      const src = doc.createElement("div");
      src.className = "src";
      src.textContent = `Letra: ${lyrics.source}${lyrics.synced ? "" : " · sin sincronizar"}`;
      box.append(src);
      box.scrollTop = 0;
    }

    async function loadTrack() {
      const t = currentTrack();
      const token = ++loadToken;
      lyrics = null;
      if (!t) return setMessage("Nada en reproducción");
      setMessage("Buscando letra…");
      const res = await getLyrics(t);
      if (token !== loadToken) return; // cambió la canción mientras se descargaba
      lyrics = res;
      renderLyrics();
    }

    function tick() {
      if (!cfg.lyricsOn || !layer.isConnected || !lyrics || !lyrics.synced) return;
      const h = box.clientHeight;
      if (!h) return;
      // Espacio arriba/abajo para que la primera y la última línea puedan quedar en el punto de foco
      const pad = `${Math.round(h * FOCUS)}:${Math.round(h * (1 - FOCUS))}`;
      if (box.dataset.pad !== pad) {
        box.dataset.pad = pad;
        box.style.paddingTop = `${Math.round(h * FOCUS)}px`;
        box.style.paddingBottom = `${Math.round(h * (1 - FOCUS))}px`;
        lastIdx = -2;
      }
      const idx = activeIndex(lyrics.lines, (S.Player.getProgress() || 0) + LEAD_MS);
      if (idx === lastIdx) return;
      lineEls.forEach((p, i) => {
        p.classList.toggle("active", i === idx);
        p.classList.toggle("past", i < idx);
      });
      const target = lineEls[Math.max(0, idx)];
      if (target && Date.now() > userScrollUntil) {
        box.scrollTop = target.offsetTop - h * FOCUS + target.clientHeight / 2;
      }
      lastIdx = idx;
    }

    // Si el usuario desplaza la letra con la rueda, se pausa el auto-centrado unos segundos
    box.addEventListener("wheel", () => { userScrollUntil = Date.now() + 3000; lastIdx = -2; }, { passive: true });

    function applyCfg() {
      wrap.style.setProperty("--fs", `${cfg.fontSize}px`);
      // En el modo compacto (ventana muy baja) la portada es una miniatura: no se muestra la letra
      const show = cfg.lyricsOn && win.innerHeight >= MIN_HEIGHT;
      layer.hidden = !show;
      doc.documentElement.classList.toggle("pl-lyrics-on", show && layer.isConnected);
      btn.classList.toggle("pl-on", cfg.lyricsOn);
      const label = cfg.lyricsOn ? "Ocultar letra (L)" : "Mostrar letra (L)";
      btn.title = label;
      btn.setAttribute("aria-label", label);
      btn.setAttribute("aria-pressed", String(cfg.lyricsOn));
      lastIdx = -2;
    }

    function fontAct(a) {
      if (a === "font+") cfg.fontSize = Math.min(48, cfg.fontSize + 2);
      else if (a === "font-") cfg.fontSize = Math.max(10, cfg.fontSize - 2);
      saveCfg();
      applyCfg();
    }

    function toggleLyrics(on) {
      cfg.lyricsOn = typeof on === "boolean" ? on : !cfg.lyricsOn;
      saveCfg();
      applyCfg();
      // En el modo compacto (ventana muy baja) no hay espacio: se agranda la ventana
      if (cfg.lyricsOn && win.innerHeight < MIN_HEIGHT) {
        try {
          const w = Math.max(win.innerWidth, 300);
          win.resizeTo(w + (win.outerWidth - win.innerWidth), Math.max(w, 320) + (win.outerHeight - win.innerHeight));
        } catch (_) {}
      }
    }

    /** Coloca (o recoloca) la capa sobre la portada y el botón en la cabecera del miniplayer. */
    function place() {
      // Capa: dentro del contenedor de la portada, debajo de los controles de Spotify
      const cover = doc.querySelector(SEL.cover);
      const anchor = cover && (cover.closest('[role="button"]') || cover.parentElement);
      if (anchor && layer.parentElement !== anchor) {
        if (win.getComputedStyle(anchor).position === "static") anchor.style.position = "relative";
        anchor.append(layer);
        lastIdx = -2;
        delete box.dataset.pad;
      } else if (!anchor && layer.isConnected) {
        layer.remove();
      }

      // Botón: junto al botón de configuración del miniplayer; si no se encuentra, flotante arriba
      const settingsLabel = S.Locale && S.Locale.get && S.Locale.get("desktop.settings.settings");
      let settings = null;
      if (settingsLabel && typeof settingsLabel === "string") {
        settings = [...doc.querySelectorAll("button[aria-label]")].find(
          (b) => b !== btn && b.getAttribute("aria-label") === settingsLabel
        );
      }
      if (settings && settings.parentElement) {
        if (btn.nextElementSibling !== settings) {
          btn.className = `${settings.className} pl-btn`;
          settings.parentElement.insertBefore(btn, settings);
        }
      } else if (btn.parentElement !== doc.body) {
        btn.className = "pl-btn-fallback";
        doc.body && doc.body.append(btn);
      }
      applyCfg();
    }

    // React vuelve a pintar el miniplayer a menudo: se recoloca todo cuando cambia el DOM
    let raf = 0;
    const mo = new win.MutationObserver(() => {
      if (raf) return;
      raf = win.requestAnimationFrame(() => {
        raf = 0;
        place();
      });
    });
    mo.observe(doc.body || doc.documentElement, { childList: true, subtree: true });

    const onKey = (e) => {
      const tag = /** @type {HTMLElement} */ (e.target).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "l" || e.key === "L") toggleLyrics();
      else if (cfg.lyricsOn && (e.key === "+" || e.key === "=")) fontAct("font+");
      else if (cfg.lyricsOn && e.key === "-") fontAct("font-");
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    win.addEventListener("keydown", onKey, true);
    win.addEventListener("resize", applyCfg);

    const onSong = () => loadTrack();
    S.Player.addEventListener("songchange", onSong);

    // El intervalo corre en la ventana del miniplayer (siempre visible) para que la
    // sincronía no se frene cuando la ventana principal de Spotify está minimizada.
    const timer = win.setInterval(tick, 150);

    function destroy() {
      win.clearInterval(timer);
      mo.disconnect();
      S.Player.removeEventListener("songchange", onSong);
      if (mini && mini.win === win) mini = null;
    }
    win.addEventListener("pagehide", destroy);

    mini = { win, toggleLyrics, destroy };
    place();
    loadTrack();
  }

  // ───────────────────────── Detección del miniplayer ─────────────────────────
  const dpip = window.documentPictureInPicture;
  if (dpip) {
    dpip.addEventListener("enter", (e) => attachToPip(/** @type {any} */ (e).window));
    if (dpip.window) attachToPip(dpip.window); // ya estaba abierto al cargar la extensión
  } else {
    log("esta versión de Spotify no tiene Document Picture-in-Picture; el miniplayer no está disponible");
  }

  /** Abre el miniplayer con la letra visible, o lo cierra si ya está abierto. */
  function toggleMiniplayer() {
    const b = /** @type {HTMLElement|null} */ (document.querySelector(SEL.openButton));
    if (!b) {
      S.showNotification && S.showNotification("No encuentro el botón del reproductor en miniatura de Spotify.", true);
      return;
    }
    if (!mini) {
      cfg.lyricsOn = true;
      saveCfg();
    }
    b.click();
  }

  if (S.Mousetrap) S.Mousetrap.bind("mod+shift+l", () => { toggleMiniplayer(); return false; });

  // Expuesto para pruebas desde la consola de DevTools
  window.PipLyrics = {
    toggleMiniplayer,
    toggleLyrics: (on) => mini && mini.toggleLyrics(on),
    parseLrc,
    getLyrics,
    currentTrack,
    config: () => cfg,
  };
})();
