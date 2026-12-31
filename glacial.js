/* ==========================================================================
   ZAPHY — GLACIAL FREQUENCY | Motor interactivo, WebGL, Scrollytelling y Pulso
   ========================================================================== */
(() => {
    'use strict';

    const DATA = window.ZAPHY_DATA || {};
    const I18N = DATA.i18n || {};
    const THEME_MEDIA = DATA.themeMedia || {};
    const VIDEOS = DATA.videos || [];
    const TOP_TRACKS = DATA.topTracks || [];
    const ARCHIVE_ITEMS = DATA.archive || [];
    const OFFICIAL_LINKS = DATA.links || [];

    const reducedMQ = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    const prefersReducedMotion = () => !!(reducedMQ && reducedMQ.matches);

    let currentLang = 'es';
    let currentTheme = 'hielo';
    let motionPaused = false;
    let lenisInstance = null;
    let toastTimer = null;

    const THEME_ORDER = ['hielo', 'cromo', 'flash', 'club'];
    const dict = () => I18N[currentLang] || I18N.es || {};

    function showToast(msg) {
        const el = document.getElementById('toast');
        if (!el) return;
        el.textContent = msg;
        el.classList.add('is-visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('is-visible'), 3000);
    }

    function copyText(text, successMsg) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(
                () => showToast(successMsg),
                () => legacyCopy(text, successMsg)
            );
        } else {
            legacyCopy(text, successMsg);
        }
    }

    function legacyCopy(text, successMsg) {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        try {
            document.execCommand('copy');
            showToast(successMsg);
        } catch (e) {
            showToast(text);
        }
        document.body.removeChild(ta);
    }

    function hexToRgb01(hex) {
        const clean = hex.replace('#', '');
        const num = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
        if (Number.isNaN(num)) return [0.141, 0.349, 0.922];
        return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
    }

    function hexToRgbStr(hex) {
        const [r, g, b] = hexToRgb01(hex);
        return `${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}`;
    }

    function scheduleScrollRefresh() {
        if (typeof ScrollTrigger === 'undefined') return;
        clearTimeout(scheduleScrollRefresh._t);
        scheduleScrollRefresh._t = setTimeout(() => ScrollTrigger.refresh(), 120);
    }

    /* ========================================================================
       1. MARCOS FRACTURADOS Y FOTOGRAFÍA REACTIVA AL ESTILO
       ======================================================================== */
    function buildFractureStrips(frame, photo) {
        const stripsHost = frame.querySelector('.fracture-strips');
        if (!photo.naturalWidth) return;
        const strips = document.createDocumentFragment();
        for (let index = 0; index < 4; index++) {
            const strip = document.createElement('div');
            strip.className = 'fracture-strip';
            strip.style.setProperty('--strip-index', String(index));
            const image = document.createElement('img');
            image.className = 'fracture-img';
            image.alt = '';
            image.src = photo.currentSrc || photo.src;
            strip.appendChild(image);
            strips.appendChild(strip);
        }
        stripsHost.replaceChildren(strips);
    }

    function initMetallicSpecularHover() {
        if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
        document.querySelectorAll('.metal-surface').forEach((el) => {
            el.addEventListener('mousemove', (e) => {
                const r = el.getBoundingClientRect();
                el.style.setProperty('--mx', `${(e.clientX - r.left).toFixed(0)}px`);
                el.style.setProperty('--my', `${(e.clientY - r.top).toFixed(0)}px`);
            }, { passive: true });
        });
    }

    /* ========================================================================
       2. ESTUDIO DE ESTILO, MOVIMIENTO Y MOTOR TRILINGÜE (ES / EN / DE)
       ======================================================================== */
    function applyAccentColor(hex, save = true) {
        if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) return;
        document.documentElement.style.setProperty('--accent', hex);
        document.documentElement.style.setProperty('--accent-rgb', hexToRgbStr(hex));
        const picker = document.getElementById('custom-accent-picker');
        if (picker) picker.value = hex;
        GLACIAL_WEBGL.setCustomAccent(hexToRgb01(hex));
        if (save) {
            try { localStorage.setItem('zaphy_custom_accent', hex); } catch (e) {}
        }
    }

    function applyMetalSheen(val, save = true) {
        const clamped = Math.max(0.7, Math.min(2.2, parseFloat(val) || 1.35));
        document.documentElement.style.setProperty('--metal-sheen', clamped.toFixed(2));
        const slider = document.getElementById('metal-sheen-slider');
        const readout = document.getElementById('sheen-readout');
        if (slider) slider.value = String(clamped);
        if (readout) readout.textContent = `${Math.round(clamped * 100)}%`;
        GLACIAL_WEBGL.setMetalSheen(clamped);
        if (save) {
            try { localStorage.setItem('zaphy_metal_sheen', String(clamped)); } catch (e) {}
        }
    }

    function updateMotionUI() {
        const d = dict();
        document.documentElement.setAttribute('data-motion', motionPaused ? 'off' : 'on');
        const btn = document.getElementById('motion-toggle-btn');
        const label = document.getElementById('motion-toggle-label');
        const svg = document.getElementById('motion-toggle-svg');
        if (btn) {
            btn.setAttribute('aria-pressed', String(!motionPaused));
            btn.classList.toggle('is-active', !motionPaused);
        }
        if (label) {
            label.textContent = motionPaused
                ? (d.dock_motion_play || 'Activar pulso')
                : (d.dock_motion_pause || 'Pausar pulso');
        }
        if (svg) {
            svg.innerHTML = motionPaused
                ? '<polygon points="6,4 20,12 6,20"></polygon>'
                : '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>';
        }

        const vid = document.getElementById('aftermovie-loop');
        const vidBtn = document.getElementById('aftermovie-toggle-btn');
        if (vid) {
            if (motionPaused && !vid.paused) vid.pause();
            else if (!motionPaused && vid.paused) vid.play().catch(() => {});
            if (vidBtn) {
                vidBtn.textContent = vid.paused
                    ? (d.live_aftermovie_play || 'Reproducir')
                    : (d.live_aftermovie_pause || 'Pausar');
            }
        }
        GLACIAL_WEBGL.setMotionPaused(motionPaused);
    }

    function applyTheme(name, announce = true, resetAccent = true) {
        const valid = THEME_ORDER.includes(name) ? name : 'hielo';
        currentTheme = valid;
        const scrollY = window.scrollY;
        document.documentElement.setAttribute('data-theme', valid);

        const cfg = THEME_MEDIA[valid] || THEME_MEDIA.hielo;
        const themeMeta = document.querySelector('meta[name="theme-color"]');
        if (themeMeta && cfg && cfg.tint) themeMeta.content = cfg.tint;

        document.querySelectorAll('[data-theme-set]').forEach((btn) => {
            btn.setAttribute('aria-pressed', String(btn.getAttribute('data-theme-set') === valid));
        });

        const d = dict();
        const themeLabel = d['preset_' + valid] || valid;
        const dockActiveTheme = document.getElementById('dock-active-theme');
        if (dockActiveTheme) dockActiveTheme.textContent = themeLabel;

        try { localStorage.setItem('zaphy_theme', valid); } catch (e) {}
        GLACIAL_WEBGL.setTheme(valid);

        if (resetAccent && cfg) {
            applyAccentColor(cfg.accent, false);
            try { localStorage.removeItem('zaphy_custom_accent'); } catch (e) {}
        }

        if (window.scrollY !== scrollY) window.scrollTo(0, scrollY);
        if (announce) showToast(`${d.btn_style || 'Estilo'}: ${themeLabel}`);
    }

    function applyLang(lang, announce = false) {
        currentLang = ['es', 'en', 'de'].includes(lang) ? lang : 'es';
        const d = dict();
        document.documentElement.lang = currentLang;
        if (d.meta_title) document.title = d.meta_title;
        const metaDesc = document.querySelector('meta[name="description"]');
        if (metaDesc && d.meta_desc) metaDesc.content = d.meta_desc;

        document.querySelectorAll('[data-i18n]').forEach((el) => {
            const k = el.getAttribute('data-i18n');
            if (d[k]) el.textContent = d[k];
        });
        document.querySelectorAll('[data-i18n-html]').forEach((el) => {
            const k = el.getAttribute('data-i18n-html');
            if (d[k]) el.innerHTML = d[k];
        });
        document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
            const k = el.getAttribute('data-i18n-placeholder');
            if (d[k]) el.setAttribute('placeholder', d[k]);
        });
        document.querySelectorAll('[data-lang-set]').forEach((btn) => {
            btn.setAttribute('aria-pressed', String(btn.getAttribute('data-lang-set') === currentLang));
        });

        const pdfHref = (DATA.profile && DATA.profile.presskitFiles && DATA.profile.presskitFiles[currentLang]) || 'presskit/Zaphy-ES.pdf';
        document.querySelectorAll('.js-presskit-link').forEach((link) => {
            link.href = pdfHref;
        });

        const relList = document.getElementById('releases-list');
        if (relList && Array.isArray(d.releases_list)) {
            relList.innerHTML = d.releases_list.map((item) => `<li>${item}</li>`).join('');
        }

        const dockActiveTheme = document.getElementById('dock-active-theme');
        if (dockActiveTheme) dockActiveTheme.textContent = d['preset_' + currentTheme] || currentTheme;

        try { localStorage.setItem('zaphy_lang', currentLang); } catch (e) {}

        MEDIA_HUB.refreshLanguage();
        DATES_MODULE.render();
        ARCHIVE_MODULE.refreshLanguage();
        BEAT_ENGINE.updateDockUI();
        updateMotionUI();
        LIGHTBOX.refreshLanguage();
        if (announce) showToast(currentLang.toUpperCase());
    }

    /* ========================================================================
       3. VIDEOS (PÓSTER CLICABLE + API YOUTUBE + STOP GLOBAL)
       ======================================================================== */
    let ytPlayer = null;
    let ytPlaying = false;
    let activeVideoGlobal = VIDEOS[0] || { id: 'pv7jjT8bJOk', title: 'Anyone Can See Me', kind: 'music', time: '4:48', year: 2026, bpm: 146 };

    function setYouTubeThumbnail(image, id, fallback) {
        if (image.dataset.videoId === id) return;
        image.dataset.videoId = id;
        image.onerror = () => {
            image.onerror = null;
            image.src = fallback;
        };
        image.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
    }

    const MEDIA_HUB = (() => {
        let filter = 'all';
        let activeVideo = activeVideoGlobal;
        let ytApiPromise;
        let playerRequest = 0;
        let readyTimer;

        const playlistEl = document.getElementById('video-playlist');
        const iframeHost = document.getElementById('yt-iframe-host');
        const posterBtn = document.getElementById('yt-poster-btn');
        const posterImg = document.getElementById('yt-poster-img');
        const fallbackMessage = document.getElementById('yt-fallback-message');
        const externalLink = document.getElementById('yt-external-link');
        const counterLabel = document.getElementById('video-counter-label');
        const currentTitleEl = document.getElementById('current-video-title');
        const ytStatusEl = document.getElementById('yt-status-label');
        const stopBtn = document.getElementById('header-stop-btn');

        const visibleVideos = () => VIDEOS.filter((v) => filter === 'all' || v.kind === filter);

        function syncHeaderStopVisibility() {
            if (!stopBtn) return;
            const active = ytPlaying || (iframeHost && iframeHost.children.length > 0);
            stopBtn.hidden = !active;
        }

        function updateVideoStatus(playing) {
            ytPlaying = playing;
            const d = dict();
            if (ytStatusEl) {
                if (posterBtn.hasAttribute('aria-busy')) ytStatusEl.textContent = d.yt_loading;
                else if (playing) ytStatusEl.textContent = d.yt_playing;
                else ytStatusEl.textContent = iframeHost.children.length ? d.yt_paused : d.yt_ready;
            }
            syncHeaderStopVisibility();
        }

        function updateVideoHeader() {
            const list = visibleVideos();
            const idx = Math.max(0, list.findIndex((v) => v.id === activeVideo.id));
            const d = dict();
            const kindLabel = (d.kind_labels && d.kind_labels[activeVideo.kind]) || activeVideo.kind;
            if (counterLabel) {
                counterLabel.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(list.length).padStart(2, '0')} · ${kindLabel} · ${activeVideo.year}`;
            }
            if (currentTitleEl) currentTitleEl.textContent = activeVideo.title;
            const watchUrl = `https://www.youtube.com/watch?v=${activeVideo.id}`;
            if (externalLink) externalLink.href = watchUrl;
            if (posterImg) {
                setYouTubeThumbnail(posterImg, activeVideo.id, 'imagenes/zaphy-techno-dj-hero.webp');
            }
            if (posterBtn) {
                posterBtn.setAttribute('aria-label', `${d.hero_listen || 'Reproducir'} · ${activeVideo.title}`);
            }
        }

        function renderPlaylist() {
            if (!playlistEl) return;
            const list = visibleVideos();
            const d = dict();
            playlistEl.innerHTML = '';

            list.forEach((v, idx) => {
                const isActive = v.id === activeVideo.id;
                const kindLabel = (d.kind_labels && d.kind_labels[v.kind]) || v.kind;
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'playlist-item';
                btn.setAttribute('aria-pressed', String(isActive));
                btn.innerHTML = `
                    <span class="playlist-idx tabular">${String(idx + 1).padStart(2, '0')}</span>
                    <img class="playlist-thumb" alt="" loading="lazy" decoding="async">
                    <span class="playlist-text">
                        <span class="playlist-title" style="display:block;"></span>
                        <span class="playlist-meta" style="display:block;">${kindLabel} · ${v.year}</span>
                    </span>
                    <span class="playlist-time tabular">${v.time}</span>
                `;
                setYouTubeThumbnail(btn.querySelector('.playlist-thumb'), v.id, 'imagenes/zaphy-techno-dj-hero.webp');
                btn.querySelector('.playlist-title').textContent = v.title;
                btn.addEventListener('click', () => selectVideo(v, true));
                playlistEl.appendChild(btn);
            });
            updateVideoHeader();
        }

        function destroyYouTube() {
            playerRequest++;
            clearTimeout(readyTimer);
            if (ytPlayer && typeof ytPlayer.destroy === 'function') {
                try { ytPlayer.destroy(); } catch (e) {}
            }
            ytPlayer = null;
            iframeHost.replaceChildren();
            posterBtn.classList.remove('is-hidden');
            posterBtn.removeAttribute('aria-busy');
            fallbackMessage.hidden = true;
            updateVideoStatus(false);
            BEAT_ENGINE.onYouTubeStop();
        }

        function loadYouTubeApi() {
            if (window.YT?.Player) return Promise.resolve();
            if (!ytApiPromise) {
                ytApiPromise = new Promise((resolve, reject) => {
                    const script = document.createElement('script');
                    script.src = 'https://www.youtube.com/iframe_api';
                    const fail = () => {
                        clearTimeout(timeout);
                        script.remove();
                        ytApiPromise = null;
                        reject(new Error('YouTube API unavailable'));
                    };
                    const timeout = setTimeout(fail, 8000);
                    script.onerror = fail;
                    window.onYouTubeIframeAPIReady = () => {
                        clearTimeout(timeout);
                        resolve();
                    };
                    document.head.appendChild(script);
                });
            }
            return ytApiPromise;
        }

        async function mountAndPlayYouTube(video) {
            if (posterBtn.classList.contains('is-hidden') && typeof ytPlayer?.loadVideoById === 'function') {
                updateVideoStatus(false);
                BEAT_ENGINE.onYouTubeStop();
                ytPlayer.loadVideoById(video.id);
                return;
            }

            destroyYouTube();
            const request = playerRequest;
            function showUnavailable() {
                if (request !== playerRequest) return;
                destroyYouTube();
                fallbackMessage.hidden = false;
            }

            if (location.protocol === 'file:') {
                showUnavailable();
                return;
            }
            const mount = document.createElement('div');
            iframeHost.appendChild(mount);
            posterBtn.setAttribute('aria-busy', 'true');
            updateVideoStatus(false);
            try {
                await loadYouTubeApi();
                if (request !== playerRequest) return;
                readyTimer = setTimeout(showUnavailable, 8000);
                ytPlayer = new YT.Player(mount, {
                    videoId: video.id,
                    host: 'https://www.youtube-nocookie.com',
                    playerVars: { autoplay: 1, playsinline: 1, rel: 0, hl: currentLang, origin: location.origin },
                    events: {
                        onReady: ({ target }) => {
                            if (request !== playerRequest) return;
                            clearTimeout(readyTimer);
                            posterBtn.removeAttribute('aria-busy');
                            posterBtn.classList.add('is-hidden');
                            updateVideoStatus(false);
                            target.playVideo();
                        },
                        onStateChange: ({ data }) => {
                            if (request !== playerRequest) return;
                            const playing = data === YT.PlayerState.PLAYING;
                            updateVideoStatus(playing);
                            if (playing) BEAT_ENGINE.onYouTubePlay(activeVideo);
                            else BEAT_ENGINE.onYouTubeStop();
                        },
                        onError: showUnavailable
                    }
                });
            } catch {
                showUnavailable();
            }
        }

        function selectVideo(video, autoplay = false) {
            if (!video) return;
            activeVideo = video;
            activeVideoGlobal = video;
            if (video.bpm) BEAT_ENGINE.suggestBpm(video.bpm);
            renderPlaylist();
            if (autoplay) {
                mountAndPlayYouTube(video);
            } else if (ytPlaying) {
                mountAndPlayYouTube(video);
            } else {
                destroyYouTube();
            }
        }

        function stepVideo(delta) {
            const list = visibleVideos();
            if (!list.length) return;
            const cur = list.findIndex((v) => v.id === activeVideo.id);
            const next = list[(cur + delta + list.length) % list.length];
            selectVideo(next, true);
        }

        function setFilter(nextFilter) {
            filter = nextFilter || 'all';
            document.querySelectorAll('[data-video-filter]').forEach((btn) => {
                btn.setAttribute('aria-pressed', String(btn.getAttribute('data-video-filter') === filter));
            });
            const list = visibleVideos();
            if (list.length && !list.some((v) => v.id === activeVideo.id)) {
                selectVideo(list[0], false);
            } else {
                renderPlaylist();
            }
        }

        function renderTopTracks() {
            const grid = document.getElementById('top-tracks-grid');
            grid.replaceChildren();
            TOP_TRACKS.forEach(track => {
                const link = document.createElement('a');
                link.className = 'cell track-chip';
                link.href = `https://www.youtube.com/watch?v=${track.ytId}`;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                link.setAttribute('aria-label', `${track.title} · ${dict().btn_open_yt}`);

                const title = document.createElement('strong');
                title.textContent = track.title;
                const duration = document.createElement('span');
                duration.className = 'track-duration tabular';
                duration.textContent = `${track.duration} ↗`;
                duration.setAttribute('aria-hidden', 'true');
                link.append(title, duration);
                grid.appendChild(link);
            });
        }

        function init() {
            document.querySelectorAll('[data-video-filter]').forEach((btn) => {
                btn.addEventListener('click', () => setFilter(btn.getAttribute('data-video-filter')));
            });
            const prevBtn = document.getElementById('video-prev-btn');
            const nextBtn = document.getElementById('video-next-btn');
            if (prevBtn) prevBtn.addEventListener('click', () => stepVideo(-1));
            if (nextBtn) nextBtn.addEventListener('click', () => stepVideo(1));
            if (posterBtn) posterBtn.addEventListener('click', () => mountAndPlayYouTube(activeVideo));
            if (stopBtn) stopBtn.addEventListener('click', destroyYouTube);

            renderPlaylist();
            renderTopTracks();
            syncHeaderStopVisibility();
        }

        return {
            init,
            setFilter,
            playAftermovie: () => { setFilter('film'); selectVideo(VIDEOS.find(v => v.id === DATA.profile.aftermovieId), true); document.getElementById('news').scrollIntoView({behavior: motionPaused ? 'auto' : 'smooth'}); },
            playHero: () => {
                const newsSection = document.getElementById('news');
                if (newsSection) {
                    if (lenisInstance) lenisInstance.scrollTo(newsSection, { duration: 0.95 });
                    else newsSection.scrollIntoView({ behavior: motionPaused || prefersReducedMotion() ? 'auto' : 'smooth' });
                }
                mountAndPlayYouTube(activeVideo);
            },
            refreshLanguage: () => {
                renderPlaylist();
                renderTopTracks();
                updateVideoStatus(ytPlaying);
            }
        };
    })();

    /* ========================================================================
       4. RELOJ DE PULSO MUSICAL BPM Y SINCRONÍA CON YOUTUBE
       ======================================================================== */
    const BEAT_ENGINE = (() => {
        let mode = 'stopped';
        let bpm = 146;
        let beatOrigin = performance.now();
        let smoothKick = 0;

        function updateDockUI() {
            const readout = document.getElementById('beat-readout');
            if (!readout) return;
            if (mode === 'yt_sync' && activeVideoGlobal && activeVideoGlobal.title) {
                readout.textContent = `${activeVideoGlobal.title} · ${Math.round(bpm)} BPM`;
            } else {
                readout.textContent = `${Math.round(bpm)} BPM`;
            }
        }

        function suggestBpm(nextBpm) {
            bpm = Math.max(120, Math.min(160, Math.round(nextBpm)));
            updateDockUI();
        }

        function sample(now) {
            if (motionPaused || prefersReducedMotion() || mode !== 'yt_sync' || !ytPlaying || !ytPlayer || typeof ytPlayer.getCurrentTime !== 'function' || !activeVideoGlobal.bpm || activeVideoGlobal.kind !== 'music') {
                smoothKick = 0;
                return 0;
            }
            const beatSec = 60 / bpm;
            const ytTime = Math.max(0, ytPlayer.getCurrentTime());
            const phase = (ytTime % beatSec) / beatSec;
            const energy = Math.pow(1.0 - phase, 4.2);
            smoothKick += (energy - smoothKick) * 0.34;
            return smoothKick;
        }

        return {
            updateDockUI,
            suggestBpm,
            sample,
            onYouTubePlay: (video) => {
                if (video && video.bpm) bpm = video.bpm;
                mode = 'yt_sync';
                updateDockUI();
            },
            onYouTubeStop: () => {
                mode = 'stopped';
                updateDockUI();
            }
        };
    })();

    /* ========================================================================
       5. CAPA THREE.JS WEBGL (CÁUSTICAS FBM + 5 HACES + FERROFLUIDO CROMADO)
       ======================================================================== */
    const GLACIAL_WEBGL = (() => {
        const PALETTES = {
            hielo: { bg: [0.027, 0.047, 0.082], mid: [0.063, 0.114, 0.208], ice: [0.784, 0.902, 0.961], accent: [0.204, 0.420, 1.000] },
            cromo: { bg: [0.035, 0.047, 0.067], mid: [0.102, 0.137, 0.188], ice: [0.878, 0.933, 0.968], accent: [0.478, 0.843, 0.941] },
            flash: { bg: [0.071, 0.039, 0.063], mid: [0.141, 0.075, 0.118], ice: [0.961, 0.835, 0.878], accent: [0.902, 0.224, 0.388] },
            club: { bg: [0.027, 0.020, 0.031], mid: [0.118, 0.027, 0.051], ice: [0.886, 0.851, 0.867], accent: [0.851, 0.016, 0.161] }
        };

        let renderer, scene, camera, bgUniforms;
        let beamsGroup, beamMeshes = [], beamUniforms = [];
        let ferroGroup, ferroMesh, ferroRimMesh, ferroGeo, ferroBasePos, ferroMat, rimUniforms;
        let dirLight, accentLight, rimLight;
        let webglReady = false;
        let rafId = 0;
        let settledWhenPaused = false;
        let tmpBg, tmpMid, tmpIce, tmpAccent, tmpColdColor, tmpClubColor, tmpActiveBeam, tmpAccentCold;

        const state = {
            clubMix: 0,
            targetClubMix: 0,
            mouseX: 0,
            mouseY: 0,
            targetMouseX: 0,
            targetMouseY: 0,
            lastScrollY: 0,
            scrollVel: 0,
            metalSheen: 1.35,
            palette: {
                bg: [...PALETTES.hielo.bg],
                mid: [...PALETTES.hielo.mid],
                ice: [...PALETTES.hielo.ice],
                accent: [...PALETTES.hielo.accent]
            }
        };

        const BG_VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.999, 1.0); }`;
        const BG_FRAG = `
            precision highp float;
            varying vec2 vUv;
            uniform float uTime, uClubMix, uVelocity, uKick;
            uniform vec2 uMouse, uResolution;
            uniform vec3 uBg, uMid, uIce, uAccent;
            float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
            float noise(vec2 p) {
                vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
                return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
            }
            float fbm(vec2 p) {
                float v = 0.0; float a = 0.5; mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
                for (int i = 0; i < 4; i++) { v += a * noise(p); p = rot * p * 2.04; a *= 0.5; }
                return v;
            }
            void main() {
                vec2 uv = vUv;
                float aspect = uResolution.x / max(uResolution.y, 1.0);
                vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
                p.y += sin(p.x * 5.0 + uTime) * clamp(uVelocity * 0.0022, -0.05, 0.05);
                float t = uTime * 0.15;
                vec2 m = uMouse * vec2(aspect, 1.0) * 0.45;
                float n1 = fbm(p * 2.1 + vec2(t, -t * 0.65));
                float n2 = fbm(p * 3.1 - vec2(t * 0.5, t * 0.8) + n1 * 0.9);
                float caustics = pow(smoothstep(0.28, 0.86, n2), 2.2);
                float mGlow = smoothstep(0.75, 0.0, length(p - m)) * 0.16;
                float kickGlow = uKick * 0.18;
                vec3 coldCol = mix(uBg, uMid, smoothstep(0.1, 0.9, n1));
                coldCol += uIce * (caustics * (0.28 + kickGlow) + mGlow);
                coldCol += uAccent * pow(caustics, 2.4) * (0.26 + uKick * 0.28);
                float haze = fbm(p * 1.85 + vec2(-t * 0.35, t * 0.28));
                vec3 clubCol = mix(vec3(0.039, 0.016, 0.024), vec3(0.361, 0.024, 0.086), haze * (0.72 + kickGlow));
                clubCol += vec3(0.851, 0.016, 0.161) * pow(haze, 2.1) * (0.22 + uKick * 0.36);
                vec3 col = mix(coldCol, clubCol, clamp(uClubMix, 0.0, 1.0));
                float grain = (hash(uv * uResolution * 0.5 + uTime) - 0.5) * 0.02;
                float vig = smoothstep(1.38, 0.22, length(p));
                gl_FragColor = vec4(col * mix(0.70, 1.0, vig) + grain, 1.0);
            }
        `;
        const BEAM_VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
        const BEAM_FRAG = `
            precision highp float; varying vec2 vUv;
            uniform vec3 uColor; uniform float uOpacity, uKick, uTime;
            void main() {
                float centerDist = abs(vUv.x - 0.5) * 2.0;
                float core = pow(max(0.0, 1.0 - centerDist), 2.8);
                float vFade = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
                float shimmer = 0.92 + 0.08 * sin(vUv.y * 8.0 - uTime * 1.4);
                float alpha = core * vFade * shimmer * (uOpacity + uKick * 0.20);
                gl_FragColor = vec4(uColor * (1.0 + uKick * 0.42), alpha);
            }
        `;
        const FRESNEL_VERT = `
            varying vec3 vNormalW, vViewDir;
            void main() {
                vec4 wp = modelMatrix * vec4(position, 1.0);
                vNormalW = normalize(mat3(modelMatrix) * normal);
                vViewDir = normalize(cameraPosition - wp.xyz);
                gl_Position = projectionMatrix * viewMatrix * wp;
            }
        `;
        const FRESNEL_FRAG = `
            precision highp float; varying vec3 vNormalW, vViewDir;
            uniform vec3 uRimColor, uAccentColor; uniform float uKick, uSheen;
            void main() {
                float ndv = clamp(dot(normalize(vNormalW), normalize(vViewDir)), 0.0, 1.0);
                float fresnel = pow(1.0 - ndv, 3.1);
                vec3 col = mix(uAccentColor, uRimColor, fresnel * 0.72);
                float alpha = fresnel * (0.52 + uKick * 0.42) * clamp(uSheen * 0.78, 0.5, 1.6);
                gl_FragColor = vec4(col * (1.15 + uKick * 0.55), alpha);
            }
        `;

        function buildChromeEnvMap(webglRenderer) {
            const c = document.createElement('canvas');
            c.width = 512;
            c.height = 256;
            const ctx = c.getContext('2d');
            const g = ctx.createLinearGradient(0, 0, 0, 256);
            g.addColorStop(0.0, '#FFFFFF');
            g.addColorStop(0.11, '#DDF1FB');
            g.addColorStop(0.24, '#13223C');
            g.addColorStop(0.47, '#050911');
            g.addColorStop(0.52, '#0A1324');
            g.addColorStop(0.68, '#7195B2');
            g.addColorStop(0.84, '#091120');
            g.addColorStop(1.0, '#04070E');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, 512, 256);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
            ctx.fillRect(36, 28, 124, 18);
            ctx.fillRect(280, 38, 148, 14);
            ctx.fillStyle = 'rgba(200, 230, 245, 0.85)';
            ctx.fillRect(140, 114, 180, 9);
            ctx.fillStyle = 'rgba(242, 248, 252, 0.72)';
            ctx.fillRect(48, 174, 96, 12);
            ctx.fillRect(356, 162, 112, 10);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
            for (let x = 24; x < 512; x += 96) ctx.fillRect(x, 0, 4, 256);

            const tex = new THREE.CanvasTexture(c);
            tex.mapping = THREE.EquirectangularReflectionMapping;
            const pmrem = new THREE.PMREMGenerator(webglRenderer);
            const envRT = pmrem.fromEquirectangular(tex);
            tex.dispose();
            pmrem.dispose();
            return envRT.texture;
        }

        const lerp = (a, b, t) => a + (b - a) * t;
        const smoothstep01 = (x) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
        function sampleKeyframes(progress, keys) {
            if (progress <= keys[0][0]) return keys[0][1];
            for (let i = 0; i < keys.length - 1; i++) {
                const [p0, v0] = keys[i];
                const [p1, v1] = keys[i + 1];
                if (progress <= p1) return lerp(v0, v1, smoothstep01((progress - p0) / Math.max(0.0001, p1 - p0)));
            }
            return keys[keys.length - 1][1];
        }

        /* Escultura 3D en portada fuera del rostro (x = 2.08), alternando lados en cada sección */
        const BEAM_ANGLE_KEYS = [[0.0, 0.16], [0.22, 0.22], [0.45, 0.08], [0.68, 0.20], [0.88, 0.10], [1.0, 0.08]];
        const BEAM_X_KEYS = [[0.0, 1.50], [0.22, 1.95], [0.45, 1.40], [0.68, 1.55], [0.88, 1.62], [1.0, 1.65]];
        const BEAM_SWAY_KEYS = [[0.0, 0.03], [0.45, 0.04], [0.68, 0.11], [0.88, 0.04], [1.0, 0.03]];
        const FERRO_X_DESKTOP = [[0.0, 2.08], [0.20, -1.85], [0.40, 1.90], [0.62, -1.65], [0.80, 1.55], [0.95, 0.0], [1.0, 0.0]];
        const FERRO_X_MOBILE = [[0.0, 0.82], [0.20, -0.42], [0.40, 0.42], [0.62, -0.36], [0.80, 0.32], [0.95, 0.0], [1.0, 0.0]];
        const FERRO_Y_KEYS = [[0.0, 0.22], [0.20, 0.10], [0.40, -0.06], [0.62, 0.12], [0.80, -0.04], [1.0, 0.0]];
        const FERRO_SCALE_DESKTOP = [[0.0, 0.84], [0.20, 0.78], [0.40, 0.76], [0.62, 0.82], [0.92, 0.96], [1.0, 0.98]];
        const FERRO_SCALE_MOBILE = [[0.0, 0.48], [0.20, 0.46], [0.40, 0.45], [0.62, 0.48], [0.92, 0.58], [1.0, 0.60]];

        function tick(now) {
            rafId = 0;
            if (document.hidden) return;

            const isPaused = motionPaused || prefersReducedMotion();
            if (!isPaused || !settledWhenPaused) {
                if (!isPaused) rafId = requestAnimationFrame(tick);
                else settledWhenPaused = true;
            } else {
                return;
            }

            const t = isPaused ? 0 : now * 0.001;
            const sy = window.scrollY || 0;
            const rawVel = Math.max(-40, Math.min(40, sy - state.lastScrollY));
            state.lastScrollY = sy;
            state.scrollVel = isPaused ? 0 : lerp(state.scrollVel, rawVel, 0.08);

            const kick = BEAT_ENGINE.sample(now);
            document.body.style.setProperty('--beat-energy', kick.toFixed(3));
            const beatLed = document.getElementById('beat-led');
            if (beatLed) beatLed.style.transform = `scale(${(1 + kick * 0.55).toFixed(2)})`;
            const hudDot = document.getElementById('hud-bpm-dot');
            if (hudDot) hudDot.style.transform = `scale(${(1 + kick * 0.62).toFixed(2)})`;

            const vuBars = document.querySelectorAll('.vu-bar');
            if (vuBars.length) {
                const weights = [0.68, 1.0, 0.84, 0.56];
                for (let i = 0; i < vuBars.length; i++) {
                    const h = Math.min(1, 0.16 + kick * weights[i] * (0.85 + 0.15 * Math.sin(t * 9 + i)));
                    vuBars[i].style.transform = `scaleY(${h.toFixed(2)})`;
                }
            }

            const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
            const progress = Math.min(1, Math.max(0, sy / docH));
            const hudFill = document.getElementById('hud-fill');
            if (hudFill) hudFill.style.transform = `scaleY(${Math.max(0.08, progress)})`;
            const hdrProg = document.getElementById('header-progress');
            if (hdrProg) hdrProg.style.transform = `scaleX(${progress.toFixed(4)})`;

            state.clubMix = isPaused ? state.targetClubMix : lerp(state.clubMix, state.targetClubMix, 0.08);
            document.body.style.setProperty('--club-thermal', state.clubMix.toFixed(3));

            if (!webglReady) return;

            state.mouseX = isPaused ? 0 : lerp(state.mouseX, state.targetMouseX, 0.06);
            state.mouseY = isPaused ? 0 : lerp(state.mouseY, state.targetMouseY, 0.06);

            if (bgUniforms) {
                const p = state.palette;
                bgUniforms.uTime.value = t;
                bgUniforms.uClubMix.value = state.clubMix;
                bgUniforms.uVelocity.value = state.scrollVel;
                bgUniforms.uKick.value = kick;
                bgUniforms.uMouse.value.set(state.mouseX, state.mouseY);
                tmpBg.set(...p.bg); tmpMid.set(...p.mid); tmpIce.set(...p.ice); tmpAccent.set(...p.accent);
                bgUniforms.uBg.value.lerp(tmpBg, isPaused ? 1 : 0.08);
                bgUniforms.uMid.value.lerp(tmpMid, isPaused ? 1 : 0.08);
                bgUniforms.uIce.value.lerp(tmpIce, isPaused ? 1 : 0.08);
                bgUniforms.uAccent.value.lerp(tmpAccent, isPaused ? 1 : 0.08);
            }

            tmpColdColor.setRGB(...state.palette.ice);
            tmpAccentCold.setRGB(...state.palette.accent);
            tmpActiveBeam.copy(tmpColdColor).lerp(tmpAccentCold, 0.28).lerp(tmpClubColor, state.clubMix);

            const angleSpread = sampleKeyframes(progress, BEAM_ANGLE_KEYS);
            const xSpread = sampleKeyframes(progress, BEAM_X_KEYS);
            const swayAmp = sampleKeyframes(progress, BEAM_SWAY_KEYS);

            for (let i = 0; i < beamMeshes.length; i++) {
                const mesh = beamMeshes[i];
                const u = beamUniforms[i];
                u.uTime.value = t;
                u.uKick.value = kick;
                u.uColor.value.copy(tmpActiveBeam);
                const spread = i - 2;
                const kLerp = isPaused ? 1 : 0.055;
                mesh.position.x = lerp(mesh.position.x, spread * xSpread + state.mouseX * 0.28, kLerp);
                mesh.rotation.z = lerp(mesh.rotation.z, spread * angleSpread + Math.sin(t * 0.45 + i) * swayAmp, kLerp);
                mesh.scale.x = lerp(mesh.scale.x, 1.0 + kick * 0.34, isPaused ? 1 : 0.22);
            }

            if (ferroGroup && ferroGeo && ferroBasePos) {
                const isMobile = window.innerWidth < 768;
                const targetX = sampleKeyframes(progress, isMobile ? FERRO_X_MOBILE : FERRO_X_DESKTOP);
                const targetY = sampleKeyframes(progress, FERRO_Y_KEYS);
                const targetScale = sampleKeyframes(progress, isMobile ? FERRO_SCALE_MOBILE : FERRO_SCALE_DESKTOP);
                const velTwist = isPaused ? 0 : Math.max(-0.28, Math.min(0.28, state.scrollVel * 0.0055));
                const fLerp = isPaused ? 1 : 0.05;

                ferroGroup.position.x = lerp(ferroGroup.position.x, targetX + state.mouseX * 0.25, fLerp);
                ferroGroup.position.y = lerp(ferroGroup.position.y, targetY + Math.sin(t * 0.7) * 0.08 + state.mouseY * 0.16, fLerp);

                const s = lerp(ferroGroup.scale.x, targetScale * (1.0 + kick * 0.15), isPaused ? 1 : 0.22);
                ferroGroup.scale.set(s, s * (1.0 + Math.abs(velTwist) * 0.3), s);
                ferroGroup.rotation.y = t * 0.24 + progress * Math.PI * 3.0 + state.mouseX * 0.35;
                ferroGroup.rotation.x = t * 0.12 + progress * 1.2 + velTwist;

                const posAttr = ferroGeo.attributes.position;
                const spikeAmp = 0.11 + kick * 0.34 + Math.abs(velTwist) * 0.20;
                const freq = 2.6 + kick * 1.05;

                for (let i = 0; i < posAttr.count; i++) {
                    const bx = ferroBasePos[i * 3];
                    const by = ferroBasePos[i * 3 + 1];
                    const bz = ferroBasePos[i * 3 + 2];
                    const wave = Math.sin(bx * freq + t * 2.1) * Math.cos(by * freq - t * 1.7) * Math.sin(bz * freq + t * 1.4);
                    const disp = 1.0 + wave * spikeAmp;
                    posAttr.setXYZ(i, bx * disp, by * disp, bz * disp);
                }
                posAttr.needsUpdate = true;
                ferroGeo.computeVertexNormals();

                if (ferroMat) ferroMat.envMapIntensity = state.metalSheen * (1.25 + kick * 0.52);
                if (rimUniforms) {
                    rimUniforms.uKick.value = kick;
                    rimUniforms.uSheen.value = state.metalSheen;
                    rimUniforms.uRimColor.value.copy(tmpColdColor).lerp(tmpClubColor, state.clubMix * 0.55);
                    rimUniforms.uAccentColor.value.copy(tmpAccentCold).lerp(tmpClubColor, state.clubMix);
                }
                if (accentLight) {
                    accentLight.color.copy(tmpAccentCold).lerp(tmpClubColor, state.clubMix);
                    accentLight.intensity = (2.6 + kick * 3.4) * (state.metalSheen / 1.35);
                }
            }
            renderer.render(scene, camera);
        }

        function requestDraw() {
            settledWhenPaused = false;
            if (!rafId && !document.hidden) rafId = requestAnimationFrame(tick);
        }

        function init() {
            const canvas = document.getElementById('glacial-webgl');
            const isMobile = window.innerWidth < 768;

            if (canvas && typeof THREE !== 'undefined') {
                try {
                    renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, alpha: false, powerPreference: isMobile ? 'low-power' : 'high-performance' });
                    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.35 : 1.85));
                    renderer.setSize(window.innerWidth, window.innerHeight);
                    renderer.toneMapping = THREE.ACESFilmicToneMapping;
                    renderer.toneMappingExposure = 1.15;

                    scene = new THREE.Scene();
                    camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
                    camera.position.z = 5.8;

                    tmpBg = new THREE.Vector3(); tmpMid = new THREE.Vector3(); tmpIce = new THREE.Vector3(); tmpAccent = new THREE.Vector3();
                    tmpColdColor = new THREE.Color(); tmpClubColor = new THREE.Color(0xD90429); tmpActiveBeam = new THREE.Color(); tmpAccentCold = new THREE.Color();

                    const pal = state.palette;
                    bgUniforms = {
                        uTime: { value: 0 }, uClubMix: { value: 0 }, uVelocity: { value: 0 }, uKick: { value: 0 },
                        uMouse: { value: new THREE.Vector2(0, 0) },
                        uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
                        uBg: { value: new THREE.Vector3(...pal.bg) }, uMid: { value: new THREE.Vector3(...pal.mid) },
                        uIce: { value: new THREE.Vector3(...pal.ice) }, uAccent: { value: new THREE.Vector3(...pal.accent) }
                    };

                    const bgMesh = new THREE.Mesh(
                        new THREE.PlaneGeometry(2, 2),
                        new THREE.ShaderMaterial({ vertexShader: BG_VERT, fragmentShader: BG_FRAG, uniforms: bgUniforms, depthWrite: false, depthTest: false })
                    );
                    bgMesh.frustumCulled = false;
                    bgMesh.renderOrder = -2;
                    scene.add(bgMesh);

                    beamsGroup = new THREE.Group();
                    const beamGeo = new THREE.PlaneGeometry(1.45, 13.0);
                    for (let i = 0; i < 5; i++) {
                        const u = { uColor: { value: new THREE.Color(...pal.ice) }, uOpacity: { value: i === 2 ? 0.20 : 0.13 }, uKick: { value: 0 }, uTime: { value: 0 } };
                        const mat = new THREE.ShaderMaterial({ vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, uniforms: u, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
                        const mesh = new THREE.Mesh(beamGeo, mat);
                        mesh.position.set((i - 2) * 1.5, 0.5, -1.8 - Math.abs(i - 2) * 0.35);
                        mesh.renderOrder = -1;
                        beamsGroup.add(mesh);
                        beamMeshes.push(mesh);
                        beamUniforms.push(u);
                    }
                    scene.add(beamsGroup);

                    const envMap = buildChromeEnvMap(renderer);
                    scene.environment = envMap;

                    ferroGroup = new THREE.Group();
                    ferroGeo = new THREE.SphereGeometry(1.38, isMobile ? 32 : 44, isMobile ? 26 : 36);
                    ferroBasePos = new Float32Array(ferroGeo.attributes.position.array);
                    ferroMat = new THREE.MeshStandardMaterial({
                        color: 0xDDEBF5, metalness: 0.96, roughness: 0.11, envMap, envMapIntensity: 1.75, emissive: 0x091326, emissiveIntensity: 0.22
                    });
                    ferroMesh = new THREE.Mesh(ferroGeo, ferroMat);
                    ferroGroup.add(ferroMesh);

                    rimUniforms = { uRimColor: { value: new THREE.Color(...pal.ice) }, uAccentColor: { value: new THREE.Color(...pal.accent) }, uKick: { value: 0 }, uSheen: { value: state.metalSheen } };
                    ferroRimMesh = new THREE.Mesh(ferroGeo, new THREE.ShaderMaterial({ vertexShader: FRESNEL_VERT, fragmentShader: FRESNEL_FRAG, uniforms: rimUniforms, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
                    ferroRimMesh.scale.set(1.012, 1.012, 1.012);
                    ferroGroup.add(ferroRimMesh);
                    scene.add(ferroGroup);

                    scene.add(new THREE.AmbientLight(0xD8ECF8, 0.52));
                    dirLight = new THREE.DirectionalLight(0xFFFFFF, 2.2);
                    dirLight.position.set(4, 6, 6);
                    scene.add(dirLight);
                    accentLight = new THREE.PointLight(0x2459EB, 3.0, 24);
                    accentLight.position.set(-4, -2, 4);
                    scene.add(accentLight);
                    rimLight = new THREE.PointLight(0xE2F4FC, 2.4, 22);
                    rimLight.position.set(3, -4, -3);
                    scene.add(rimLight);

                    window.addEventListener('resize', () => {
                        if (!renderer || !camera) return;
                        const mob = window.innerWidth < 768;
                        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mob ? 1.35 : 1.85));
                        camera.aspect = window.innerWidth / window.innerHeight;
                        camera.updateProjectionMatrix();
                        renderer.setSize(window.innerWidth, window.innerHeight);
                        bgUniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
                        requestDraw();
                    });

                    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
                        window.addEventListener('mousemove', (e) => {
                            state.targetMouseX = (e.clientX / window.innerWidth - 0.5) * 2;
                            state.targetMouseY = -(e.clientY / window.innerHeight - 0.5) * 2;
                        }, { passive: true });
                    }
                    document.addEventListener('visibilitychange', () => { if (!document.hidden) requestDraw(); });
                    window.addEventListener('scroll', () => { if (motionPaused || prefersReducedMotion()) requestDraw(); }, { passive: true });
                    webglReady = true;
                } catch (err) {
                    webglReady = false;
                    if (canvas) canvas.style.display = 'none';
                }
            } else if (canvas) {
                canvas.style.display = 'none';
            }
            requestDraw();
        }

        return {
            init,
            setTheme: (name) => {
                const p = PALETTES[name] || PALETTES.hielo;
                state.palette.bg = [...p.bg]; state.palette.mid = [...p.mid]; state.palette.ice = [...p.ice]; state.palette.accent = [...p.accent];
                requestDraw();
            },
            setCustomAccent: (rgb01) => { state.palette.accent = [...rgb01]; requestDraw(); },
            setMetalSheen: (v) => { state.metalSheen = v; requestDraw(); },
            setClubMix: (val) => { state.targetClubMix = Math.max(0, Math.min(1, val)); },
            setMotionPaused: () => requestDraw()
        };
    })();

    /* ========================================================================
       6. GALERÍA (17 FOTOS CON RAIL DE PROGRESO) & LIGHTBOX ACCESIBLE
       ======================================================================== */
    let archiveFilter = 'all';
    const filteredArchive = () => ARCHIVE_ITEMS.filter((it) => archiveFilter === 'all' || it.group === archiveFilter);

    const LIGHTBOX = (() => {
        let items = ARCHIVE_ITEMS;
        let currentIdx = 0;
        let openerEl = null;
        let touchStartX = null;

        const modal = document.getElementById('lightbox');
        const stage = document.getElementById('lightbox-stage');
        const imgEl = document.getElementById('lightbox-img');
        const titleEl = document.getElementById('lightbox-title');
        const counterEl = document.getElementById('lightbox-counter');
        const downloadEl = document.getElementById('lightbox-download');
        const thumbsEl = document.getElementById('lightbox-thumbs');
        const closeBtn = document.getElementById('lightbox-close');
        const prevBtn = document.getElementById('lightbox-prev');
        const nextBtn = document.getElementById('lightbox-next');
        const fbFile = document.getElementById('lb-fb-file');
        const fbTitle = document.getElementById('lb-fb-title');
        const fbPlate = document.getElementById('lightbox-fallback');

        function renderThumbs() {
            if (!thumbsEl) return;
            thumbsEl.innerHTML = '';
            items.forEach((it, i) => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'lb-thumb-btn';
                b.setAttribute('aria-label', `${it.id} · ${it.title}`);
                b.setAttribute('aria-pressed', String(i === currentIdx));
                b.innerHTML = `<img src="${it.thumb}" alt="" loading="lazy">`;
                b.addEventListener('click', () => {
                    currentIdx = i;
                    render();
                });
                thumbsEl.appendChild(b);
            });
        }

        function render() {
            const item = items[currentIdx];
            if (!item) return;
            titleEl.textContent = `${item.id} · ${item.title}`;
            counterEl.textContent = `${String(currentIdx + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')}`;
            if (downloadEl) {
                const extMatch = item.fullSrc.match(/\.([a-z0-9]+)$/i);
                const ext = extMatch ? extMatch[1].toLowerCase() : 'webp';
                downloadEl.href = item.fullSrc;
                downloadEl.setAttribute('download', `ZAPHY-${item.id}.${ext}`);
            }
            if (fbTitle) fbTitle.textContent = item.title;
            if (fbFile) fbFile.textContent = item.fullSrc;
            if (fbPlate) fbPlate.classList.toggle('is-club', item.group === 'club');

            if (thumbsEl) {
                Array.from(thumbsEl.children).forEach((btn, i) => {
                    btn.setAttribute('aria-pressed', String(i === currentIdx));
                    if (i === currentIdx) btn.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
                });
            }

            stage.classList.add('is-fallback');
            imgEl.alt = `ZAPHY — ${item.title}`;
            imgEl.onload = () => { if (imgEl.naturalWidth > 0) stage.classList.remove('is-fallback'); };
            imgEl.onerror = () => stage.classList.add('is-fallback');
            imgEl.src = item.fullSrc;
        }

        function open(itemList, index, trigger) {
            items = itemList && itemList.length ? itemList : ARCHIVE_ITEMS;
            currentIdx = (index + items.length) % items.length;
            openerEl = trigger || document.activeElement;
            renderThumbs();
            render();
            modal.classList.add('is-open');
            modal.setAttribute('aria-hidden', 'false');
            document.body.style.overflow = 'hidden';
            if (lenisInstance) lenisInstance.stop();
            closeBtn.focus();
        }

        function close() {
            if (!modal.classList.contains('is-open')) return;
            modal.classList.remove('is-open');
            modal.setAttribute('aria-hidden', 'true');
            document.body.style.overflow = '';
            if (lenisInstance) lenisInstance.start();
            if (openerEl && typeof openerEl.focus === 'function') openerEl.focus();
        }

        function step(delta) {
            currentIdx = (currentIdx + delta + items.length) % items.length;
            render();
        }

        closeBtn.addEventListener('click', close);
        prevBtn.addEventListener('click', () => step(-1));
        nextBtn.addEventListener('click', () => step(1));
        modal.addEventListener('click', (e) => { if (e.target === modal) close(); });

        stage.addEventListener('touchstart', (e) => {
            touchStartX = e.touches.length === 1 ? e.touches[0].clientX : null;
        }, { passive: true });
        stage.addEventListener('touchend', (e) => {
            if (touchStartX === null) return;
            const dx = e.changedTouches[0].clientX - touchStartX;
            if (Math.abs(dx) > 48) step(dx < 0 ? 1 : -1);
            touchStartX = null;
        }, { passive: true });

        window.addEventListener('keydown', (e) => {
            if (!modal.classList.contains('is-open')) return;
            if (e.key === 'Escape') close();
            if (e.key === 'ArrowRight') step(1);
            if (e.key === 'ArrowLeft') step(-1);
        });

        return { open, close, refreshLanguage: () => {} };
    })();

    const ARCHIVE_MODULE = (() => {
        function renderCards() {
            const collage = document.getElementById('collage');
            if (!collage) return;
            collage.replaceChildren();
            (DATA.collage || []).forEach(id => {
                const index = ARCHIVE_ITEMS.findIndex(item => item.id === id);
                if (index < 0) return;
                const item = ARCHIVE_ITEMS[index];
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'tile ' + (item.aspect === 'landscape' ? 'tile-l' : 'tile-p');
                button.setAttribute('aria-label', (currentLang === 'es' ? 'Ampliar foto · ' : 'View photo · ') + item.title);
                const image = document.createElement('img');
                image.src = item.cardSrc;
                image.alt = item.alt || item.title;
                image.loading = 'lazy';
                image.decoding = 'async';
                image.style.setProperty('--pos', item.pos || 'center');
                if (item.thumb && item.thumb !== item.cardSrc) {
                    image.addEventListener('error', () => { image.src = item.thumb; }, { once: true });
                }
                button.appendChild(image);
                button.addEventListener('click', () => LIGHTBOX.open(ARCHIVE_ITEMS, index, button));
                collage.appendChild(button);
            });
        }
        function init() {
            renderCards();
            const button = document.getElementById('gallery-open-btn');
            if (button) button.addEventListener('click', () => LIGHTBOX.open(ARCHIVE_ITEMS, 0, button));
        }
        return { init, setupPinnedGallery: () => {}, refreshLanguage: renderCards };
    })();

    const DATES_MODULE = (() => {
        const agenda = window.ZaphyAgenda;
        let dates = [];

        function buildTableHeader() {
            const d = dict();
            const head = document.createElement('div');
            head.className = 'dates-thead';
            head.setAttribute('aria-hidden', 'true');
            const cols = [
                ['th-date', d.dates_col_date || 'Fecha'],
                ['th-event', d.dates_col_event || 'Evento'],
                ['th-loc', d.dates_col_location || 'Lugar'],
                ['th-act', d.dates_col_action || 'Acceso']
            ];
            cols.forEach(([cls, text]) => {
                const span = document.createElement('span');
                span.className = cls;
                span.textContent = text;
                head.append(span);
            });
            return head;
        }

        function buildDateRow(item, past = false) {
            const d = dict();
            const hasTicket = Boolean(item.ticketUrl);
            const stateClass = past ? 'is-past' : (hasTicket ? 'is-sale' : 'is-request');
            const row = document.createElement('div');
            row.className = `date-row ${stateClass}`;

            const date = document.createElement('time');
            date.className = 't-date tabular';
            date.dateTime = item.date;
            date.textContent = agenda.formatDate(item.date, currentLang);

            const event = document.createElement('div');
            event.className = 't-event';
            const title = document.createElement('span');
            title.className = 't-event-title';
            title.textContent = item.event;
            const badge = document.createElement('span');
            badge.className = `t-badge ${stateClass}`;
            badge.textContent = past
                ? (d.dates_status_past || 'Realizado')
                : (hasTicket ? d.dates_status_sale : d.dates_status_request);
            event.append(title, badge);

            const location = document.createElement('span');
            location.className = 't-loc';
            location.textContent = item.location;

            const actionWrap = document.createElement('div');
            actionWrap.className = 't-act';
            const action = document.createElement('a');
            if (hasTicket) {
                action.className = past ? 'btn' : 'btn btn-accent';
                action.href = item.ticketUrl;
                action.target = '_blank';
                action.rel = 'noopener noreferrer';
                action.textContent = past ? d.date_info : d.date_tickets;
            } else {
                action.className = 'btn';
                action.href = '#contact';
                action.textContent = d.date_inquire;
            }
            actionWrap.append(action);

            row.append(date, event, location, actionWrap);
            return row;
        }

        function render() {
            const rowsBox = document.getElementById('dates-rows-container');
            const upcoming = dates.filter(item => agenda.isUpcoming(item));
            const recent = upcoming.length ? [] : dates.filter(item => !agenda.isUpcoming(item)).slice(-5).reverse();
            const state = JSON.stringify([currentLang, upcoming, recent]);
            if (rendered === state) return;
            rendered = state;
            if (upcoming.length) {
                rowsBox.replaceChildren(buildTableHeader(), ...upcoming.map(item => buildDateRow(item, false)));
                return;
            }
            const notice = document.createElement('div');
            notice.className = 'dates-notice';
            const empty = document.createElement('p');
            empty.className = 'dates-empty';
            empty.textContent = dict().dates_empty;
            if (!recent.length) {
                notice.append(empty);
                rowsBox.replaceChildren(notice);
                return;
            }
            const heading = document.createElement('h3');
            heading.className = 'dates-history-title';
            heading.textContent = dict().dates_recent;
            notice.append(heading, empty);
            rowsBox.replaceChildren(notice, buildTableHeader(), ...recent.map(item => buildDateRow(item, true)));
        }

        let source = null;
        let syncPending = false;
        let sheetLoaded = false;
        let rendered = '';
        let syncMessage = '';
        let lastSuccess = 0;

        function showSyncStatus(key) {
            syncMessage = key;
            document.getElementById('dates-sync-status').textContent = key ? dict()[key] : '';
        }

        function setDates(records) {
            dates = records.map(agenda.normalizeEvent).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date));
            render();
        }

        async function loadLocalDates() {
            try {
                const response = await fetch('dates.json', { cache: 'no-cache' });
                const records = response.ok ? await response.json() : [];
                if (Array.isArray(records)) setDates(records);
            } catch {
                render();
            }
        }

        function storageKey() {
            return 'zaphy-agenda-google:' + source;
        }

        async function refreshSheet(showProgress = false) {
            if (syncPending || (!showProgress && document.hidden)) return;
            syncPending = true;
            const button = document.getElementById('dates-refresh-btn');
            button.disabled = true;
            if (showProgress) showSyncStatus('dates_loading');
            try {
                const records = await window.ZaphyGoogleAgenda.load(source);
                sheetLoaded = true;
                lastSuccess = Date.now();
                setDates(records);
                try { localStorage.setItem(storageKey(), JSON.stringify(records)); } catch { /* El almacenamiento puede estar bloqueado. */ }
                showSyncStatus(showProgress ? 'dates_updated' : '');
            } catch {
                if (!sheetLoaded) {
                    await loadLocalDates();
                    showSyncStatus(dates.length ? 'dates_cached' : 'dates_unavailable');
                } else {
                    render();
                    showSyncStatus('dates_cached');
                }
            } finally {
                syncPending = false;
                button.disabled = false;
            }
        }

        async function init() {
            const button = document.getElementById('dates-refresh-btn');
            button.disabled = true;
            showSyncStatus('dates_loading');
            window.addEventListener('pageshow', () => {
                render();
                if (source && (!sheetLoaded || Date.now() - lastSuccess > 5000)) refreshSheet();
            });
            try { source = await window.ZaphyGoogleAgenda.getSource(); } catch { source = null; }
            if (!source) {
                await loadLocalDates();
                showSyncStatus('');
                button.disabled = false;
                button.hidden = true;
                return;
            }
            try {
                const cached = JSON.parse(localStorage.getItem(storageKey()));
                if (Array.isArray(cached)) {
                    sheetLoaded = true;
                    dates = cached.map(agenda.normalizeEvent).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date));
                }
            } catch { /* Continuar con la lectura de la hoja. */ }
            button.addEventListener('click', () => refreshSheet(true));
            document.addEventListener('visibilitychange', () => {
                if (!document.hidden && (!sheetLoaded || Date.now() - lastSuccess > 5000)) refreshSheet();
            });
            window.addEventListener('focus', () => {
                if (!sheetLoaded || Date.now() - lastSuccess > 5000) refreshSheet();
            });
            window.setInterval(() => refreshSheet(), 30000);
            await refreshSheet(true);
        }

        return { init, render: () => { render(); showSyncStatus(syncMessage); } };
    })();

    function renderOfficialLinks() {
        const container = document.getElementById('official-links-list');
        if (!container) return;
        container.innerHTML = '';
        OFFICIAL_LINKS.forEach((item) => {
            const a = document.createElement('a');
            a.href = item.url;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.className = 'net-row';
            const label = document.createElement('span');
            label.textContent = item.label;
            const arrow = document.createElement('span');
            arrow.setAttribute('aria-hidden', 'true');
            arrow.textContent = '↗';
            a.append(label, arrow);
            container.appendChild(a);
        });
    }

    function initBookingForm() {
        const form = document.getElementById('booking-form');
        const feedback = document.getElementById('booking-feedback');
        const fallback = document.getElementById('booking-copy-fallback');
        const copyTextArea = document.getElementById('booking-copy-text');
        const fields = form.elements;
        const requiredFields = [fields.name, fields.email];

        function validateField(field) {
            const valid = Boolean(field.value.trim()) && field.validity.valid;
            document.getElementById(field.getAttribute('aria-describedby')).hidden = valid;
            if (valid) field.removeAttribute('aria-invalid');
            else field.setAttribute('aria-invalid', 'true');
            return valid;
        }

        function prepareRequest() {
            const invalid = requiredFields.filter(field => !validateField(field));
            if (invalid.length) {
                invalid[0].focus();
                return null;
            }
            const d = dict();
            const body = ['ZAPHY · Booking'];
            for (const [name, label] of [['name', d.form_name], ['email', d.form_email], ['date', d.form_date], ['city', d.form_city], ['message', d.form_msg]]) {
                const value = fields[name].value.trim();
                if (value) body.push(`${label}: ${value}`);
            }
            return body.join('\n');
        }

        form.addEventListener('input', ({ target }) => {
            if (target.hasAttribute('aria-invalid')) validateField(target);
            feedback.textContent = '';
            fallback.hidden = true;
        });

        form.addEventListener('submit', event => {
            event.preventDefault();
            const body = prepareRequest();
            if (!body) return;
            const subject = ['Booking · ZAPHY', fields.date.value, fields.city.value.trim()].filter(Boolean).join(' · ');
            feedback.textContent = dict().form_ready;
            window.location.href = `mailto:info@zaphy.cl?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        });

        document.getElementById('copy-brief-btn').addEventListener('click', async () => {
            const body = prepareRequest();
            if (!body) return;
            try {
                await navigator.clipboard.writeText(body);
                fallback.hidden = true;
                feedback.textContent = dict().form_copied;
            } catch {
                feedback.textContent = '';
                copyTextArea.value = body;
                fallback.hidden = false;
                copyTextArea.focus();
                copyTextArea.select();
            }
        });
    }

    /* ========================================================================
       8. GSAP + SCROLLTRIGGER + LENIS + ALIASES DE ANCLA
       ======================================================================== */
    const ANCHOR_ALIASES = {
        '#opening': '#home',
        '#frequencies': '#news',
        '#videos': '#news',
        '#artist': '#presskit',
        '#dates': '#tours',
        '#booking': '#contact'
    };

    function resolveAnchorSelector(href) {
        if (!href || !href.startsWith('#') || href === '#') return null;
        return ANCHOR_ALIASES[href] || href;
    }

    function initSceneObserverFallback() {
        const hudCode = document.getElementById('hud-scene-code');
        const navLinks = document.querySelectorAll('.nav-link');
        const scenes = document.querySelectorAll('.scene[data-scene-code]');
        if (!('IntersectionObserver' in window)) return;

        const obs = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                const code = entry.target.getAttribute('data-scene-code');
                const navId = entry.target.getAttribute('data-nav-id');
                if (hudCode && code) hudCode.textContent = code;
                navLinks.forEach((l) => {
                    const target = l.getAttribute('data-nav');
                    const isNewsGroup = navId === 'news' && target === 'news';
                    const isBioGroup = navId === 'presskit' && target === 'presskit';
                    const isLiveGroup = navId === 'live' && target === 'live';
                    l.classList.toggle('is-active', target === navId || isNewsGroup || isBioGroup || isLiveGroup);
                });
                if (navId === 'live') GLACIAL_WEBGL.setClubMix(1);
                else GLACIAL_WEBGL.setClubMix(0);
            });
        }, { threshold: 0.25 });

        scenes.forEach((s) => obs.observe(s));
    }

    function initScrollytelling() {
        initSceneObserverFallback();

        const hashTarget = resolveAnchorSelector(window.location.hash);
        if (hashTarget) {
            const el = document.querySelector(hashTarget);
            if (el) el.scrollIntoView({ behavior: 'auto' });
        }
        window.addEventListener('hashchange', () => {
            const nextSel = resolveAnchorSelector(window.location.hash);
            if (nextSel) {
                const el = document.querySelector(nextSel);
                if (el) el.scrollIntoView({ behavior: 'auto' });
            }
        });

        if (prefersReducedMotion() || typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;

        gsap.registerPlugin(ScrollTrigger);

        if (typeof Lenis !== 'undefined') {
            lenisInstance = new Lenis({
                lerp: 0.085,
                smoothWheel: true,
                wheelMultiplier: 0.95,
                syncTouch: false
            });
            lenisInstance.on('scroll', ScrollTrigger.update);
            gsap.ticker.add((time) => {
                if (!motionPaused) lenisInstance.raf(time * 1000);
            });
            gsap.ticker.lagSmoothing(0);
        }

        // Registrar galería primero para alinear exactamente ScrollTrigger aguas abajo (#contact)
        ARCHIVE_MODULE.setupPinnedGallery();

        gsap.from('.bp-v', { scaleY: 0, duration: 1.05, stagger: 0.1, ease: 'power3.out' });
        gsap.from('.bp-h', { scaleX: 0, duration: 1.05, ease: 'power3.out' });

        const heroImg = document.getElementById('hero-photo-img');
        if (heroImg) {
            gsap.to(heroImg, {
                yPercent: 12,
                scale: 1.10,
                ease: 'none',
                scrollTrigger: { trigger: '#home', start: 'top top', end: 'bottom top', scrub: 1.1 }
            });
        }

        document.querySelectorAll('.editorial-rule').forEach((rule) => {
            gsap.from(rule, {
                scaleX: 0,
                duration: 0.85,
                ease: 'power3.out',
                scrollTrigger: { trigger: rule, start: 'top 88%', toggleActions: 'play none none reverse' }
            });
        });

        document.querySelectorAll('.slit-title').forEach((title) => {
            gsap.from(title, {
                yPercent: 100,
                letterSpacing: '0.08em',
                duration: 0.9,
                ease: 'power3.out',
                scrollTrigger: { trigger: title.parentElement, start: 'top 88%', toggleActions: 'play none none reverse' }
            });
        });

        document.querySelectorAll('.fracture-frame').forEach((frame) => {
            const photo = frame.querySelector('.frame-photo');
            const stripsHost = frame.querySelector('.fracture-strips');
            const offsets = [-7, 6, -5, 8];
            function draw(progress) {
                const intensity = motionPaused ? 0 : 1 - progress;
                stripsHost.style.opacity = String(intensity);
                Array.from(stripsHost.children).forEach((strip, index) => {
                    strip.style.transform = `translateY(${offsets[index] * intensity}%)`;
                });
            }
            const trigger = ScrollTrigger.create({
                trigger: frame,
                start: 'top 92%',
                end: 'center 55%',
                onUpdate: self => draw(self.progress)
            });

            function enhancePhoto() {
                buildFractureStrips(frame, photo);
                draw(trigger.progress);
            }
            photo.addEventListener('load', enhancePhoto);
            if (photo.complete && photo.naturalWidth) enhancePhoto();
        });

        // Transición térmica sobre En Vivo y Fechas (#live), enfriando al llegar a #archive y #contact
        ScrollTrigger.create({
            trigger: '#live',
            start: 'top 78%',
            end: 'bottom 20%',
            scrub: 1.0,
            onUpdate: (self) => {
                const p = self.progress;
                GLACIAL_WEBGL.setClubMix(p < 0.25 ? p / 0.25 : 1);
            },
            onLeaveBack: () => GLACIAL_WEBGL.setClubMix(0)
        });

        ScrollTrigger.create({
            trigger: '#archive',
            start: 'top 85%',
            end: 'top 30%',
            scrub: 1.0,
            onUpdate: (self) => GLACIAL_WEBGL.setClubMix(1 - self.progress)
        });

        gsap.to('.live-plane-left', {
            y: -20, ease: 'none',
            scrollTrigger: { trigger: '#live', start: 'top bottom', end: 'bottom top', scrub: 1.2 }
        });
        gsap.to('.live-plane-right', {
            y: 20, ease: 'none',
            scrollTrigger: { trigger: '#live', start: 'top bottom', end: 'bottom top', scrub: 1.2 }
        });

        ScrollTrigger.sort();
        ScrollTrigger.refresh();

        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(scheduleScrollRefresh);
        }
        window.addEventListener('load', scheduleScrollRefresh);
    }

    /* ========================================================================
       9. CONTROLES E INICIALIZACIÓN
       ======================================================================== */
    function initControls() {
        document.querySelectorAll('[data-theme-set]').forEach((btn) => {
            btn.addEventListener('click', () => applyTheme(btn.getAttribute('data-theme-set'), true, true));
        });

        const dockCycleBtn = document.getElementById('dock-theme-cycle-btn');
        if (dockCycleBtn) {
            dockCycleBtn.addEventListener('click', () => {
                const nextIdx = (THEME_ORDER.indexOf(currentTheme) + 1) % THEME_ORDER.length;
                applyTheme(THEME_ORDER[nextIdx], true, true);
            });
        }

        document.querySelectorAll('[data-lang-set]').forEach((btn) => {
            btn.addEventListener('click', () => applyLang(btn.getAttribute('data-lang-set'), true));
        });

        document.addEventListener('click', (e) => {
            const anchor = e.target.closest('a[href^="#"]');
            if (!anchor) return;
            const targetId = resolveAnchorSelector(anchor.getAttribute('href'));
            if (!targetId) return;
            const targetEl = document.querySelector(targetId);
            if (!targetEl) return;
            e.preventDefault();
            if (lenisInstance && !motionPaused) {
                lenisInstance.scrollTo(targetEl, { duration: 1.0 });
            } else {
                targetEl.scrollIntoView({ behavior: motionPaused || prefersReducedMotion() ? 'auto' : 'smooth' });
            }
        });

        // Popover Estilo & Color
        const styleBtn = document.getElementById('style-studio-btn');
        const stylePop = document.getElementById('style-popover');
        const styleClose = document.getElementById('style-close-btn');
        function toggleStylePop(force) {
            const next = typeof force === 'boolean' ? force : !stylePop.classList.contains('is-open');
            stylePop.classList.toggle('is-open', next);
            styleBtn.setAttribute('aria-expanded', String(next));
        }
        if (styleBtn && stylePop) {
            styleBtn.addEventListener('click', () => toggleStylePop());
            styleClose.addEventListener('click', () => toggleStylePop(false));
            document.addEventListener('click', (e) => {
                if (stylePop.classList.contains('is-open') && !stylePop.contains(e.target) && !styleBtn.contains(e.target)) {
                    toggleStylePop(false);
                }
            });
        }

        document.querySelectorAll('[data-accent-swatch]').forEach((sw) => {
            sw.addEventListener('click', () => {
                const hex = sw.getAttribute('data-accent-swatch');
                applyAccentColor(hex, true);
                showToast(hex);
            });
        });
        const picker = document.getElementById('custom-accent-picker');
        if (picker) picker.addEventListener('input', (e) => applyAccentColor(e.target.value, true));

        const sheenSlider = document.getElementById('metal-sheen-slider');
        if (sheenSlider) sheenSlider.addEventListener('input', (e) => applyMetalSheen(e.target.value, true));

        const resetBtn = document.getElementById('style-reset-btn');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                applyTheme('hielo', false, true);
                applyMetalSheen(1.35, true);
                showToast(dict().style_reset || 'Estilo Hielo restaurado');
            });
        }

        const motionBtn = document.getElementById('motion-toggle-btn');
        if (motionBtn) {
            motionBtn.addEventListener('click', () => {
                motionPaused = !motionPaused;
                try { localStorage.setItem('zaphy_motion', motionPaused ? 'off' : 'on'); } catch (e) {}
                updateMotionUI();
            });
        }

        // Menú móvil
        const menuBtn = document.getElementById('mobile-menu-btn');
        const drawer = document.getElementById('mobile-drawer');
        function setDrawer(open) {
            const d = dict();
            drawer.classList.toggle('is-open', open);
            drawer.setAttribute('aria-hidden', String(!open));
            menuBtn.setAttribute('aria-expanded', String(open));
            menuBtn.textContent = open ? (d.btn_close_menu || 'Cerrar') : (d.btn_menu || 'Menú');
            if (lenisInstance) {
                if (open) lenisInstance.stop();
                else lenisInstance.start();
            }
        }
        if (menuBtn && drawer) {
            menuBtn.addEventListener('click', () => setDrawer(!drawer.classList.contains('is-open')));
            drawer.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setDrawer(false)));
        }

        // Disparadores de reproducción y navegación interna
        const heroPlayBtn = document.getElementById('hero-play-btn');
        if (heroPlayBtn) heroPlayBtn.addEventListener('click', MEDIA_HUB.playHero);

        const liveSetsJump = document.getElementById('live-sets-jump-btn');
        if (liveSetsJump) {
            liveSetsJump.addEventListener('click', () => {
                MEDIA_HUB.setFilter('set');
                const newsEl = document.getElementById('news');
                if (newsEl) {
                    if (lenisInstance && !motionPaused) lenisInstance.scrollTo(newsEl, { duration: 0.9 });
                    else newsEl.scrollIntoView({ behavior: motionPaused || prefersReducedMotion() ? 'auto' : 'smooth' });
                }
            });
        }

        const afterPoster = document.getElementById('after-poster-btn');
        const afterImage = document.getElementById('after-poster-img');
        if (afterImage) setYouTubeThumbnail(afterImage, DATA.profile.aftermovieId, 'fotos/club-booth.webp');
        if (afterPoster) afterPoster.addEventListener('click', MEDIA_HUB.playAftermovie);

        const aftermovieVid = document.getElementById('aftermovie-loop');
        const aftermovieBtn = document.getElementById('aftermovie-toggle-btn');
        if (aftermovieVid && aftermovieBtn) {
            aftermovieBtn.addEventListener('click', () => {
                const d = dict();
                if (aftermovieVid.paused) {
                    aftermovieVid.play().catch(() => {});
                    aftermovieBtn.textContent = d.live_aftermovie_pause || 'Pausar';
                } else {
                    aftermovieVid.pause();
                    aftermovieBtn.textContent = d.live_aftermovie_play || 'Reproducir';
                }
            });
        }

        const copyBioBtn = document.getElementById('copy-bio-btn');
        if (copyBioBtn) {
            copyBioBtn.addEventListener('click', () => {
                const p1 = document.getElementById('bio-p1').textContent.trim();
                const p2 = document.getElementById('bio-p2').textContent.trim();
                copyText(`${p1}\n\n${p2}`, dict().bio_copied || 'Biografía copiada');
            });
        }

        document.getElementById('copy-email-btn').addEventListener('click', () => copyText('info@zaphy.cl', 'info@zaphy.cl'));
        document.getElementById('back-to-top-btn').addEventListener('click', () => {
            if (lenisInstance && !motionPaused) lenisInstance.scrollTo(0, { duration: 1.0 });
            else window.scrollTo({ top: 0, behavior: motionPaused || prefersReducedMotion() ? 'auto' : 'smooth' });
        });

        const heroLogo = document.getElementById('hero-logo-svg');
        if (heroLogo) heroLogo.addEventListener('error', () => heroLogo.classList.add('is-fallback'));

        const yearEl = document.getElementById('footer-year');
        if (yearEl) yearEl.textContent = String(new Date().getFullYear());
    }

    window.addEventListener('DOMContentLoaded', () => {
        initMetallicSpecularHover();
        renderOfficialLinks();
        initBookingForm();
        initControls();
        MEDIA_HUB.init();
        ARCHIVE_MODULE.init();
        DATES_MODULE.init();

        let savedTheme = 'hielo';
        let savedAccent = null;
        let savedSheen = 1.35;
        let savedLang = 'es';
        let savedMotion = null;
        const urlLang = new URLSearchParams(window.location.search).get('lang');
        try {
            savedTheme = 'hielo';
            savedAccent = null;
            savedSheen = 1.35;
            savedLang = urlLang || localStorage.getItem('zaphy_lang') || localStorage.getItem('zaphy-language') || 'es';
            savedMotion = localStorage.getItem('zaphy_motion');
        } catch (e) {
            if (urlLang) savedLang = urlLang;
        }

        motionPaused = prefersReducedMotion() || savedMotion === 'off';

        applyLang(savedLang, false);
        applyTheme(savedTheme, false, !savedAccent);
        if (savedAccent) applyAccentColor(savedAccent, false);
        applyMetalSheen(savedSheen, false);
        updateMotionUI();

        GLACIAL_WEBGL.init();
        initScrollytelling();
    });
})();
