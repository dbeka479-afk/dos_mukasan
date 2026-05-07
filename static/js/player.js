/**
 * Дос-Мукасан · Аудиоплеер
 * ─────────────────────────
 * Возможности:
 *   • Глобальная панель, прикреплённая снизу
 *   • Плейлист с прокруткой к активному треку
 *   • Прогресс-бар с перемоткой по клику и перетаскиванием
 *   • Shuffle / Repeat / Mute
 *   • Анимация «виниловой» крутящейся обложки
 *   • Keyboard shortcuts
 *   • MediaSession API (управление из шторки телефона/OS)
 *   • localStorage: запоминает трек и позицию
 */

const DosPlayer = (() => {

  // ── DOM ──────────────────────────────────────────────────────────────
  const audio     = document.getElementById('audio-element');
  const panel     = document.getElementById('global-player');
  const btnPlay   = document.getElementById('btn-play');
  const btnPrev   = document.getElementById('btn-prev');
  const btnNext   = document.getElementById('btn-next');
  const btnShuffle= document.getElementById('btn-shuffle');
  const btnRepeat = document.getElementById('btn-repeat');
  const btnMute   = document.getElementById('btn-mute');
  const volSlider = document.getElementById('vol-slider');
  const progBar   = document.getElementById('progress-bar');
  const progFill  = document.getElementById('progress-fill');
  const timeCur   = document.getElementById('time-current');
  const timeTotal = document.getElementById('time-total');
  const titleEl   = document.getElementById('player-title');
  const albumEl   = document.getElementById('player-album');
  const coverEl   = document.getElementById('player-cover');
  const vinylEl   = document.getElementById('player-vinyl');
  const listEl    = document.getElementById('player-playlist');

  // ── Состояние ────────────────────────────────────────────────────────
  let playlist   = [];
  let curIdx     = 0;
  let isPlaying  = false;
  let isShuffle  = false;
  let isRepeat   = false;
  let isDragging = false;
  let vinylAngle = 0;
  let rafId      = null;

  // ── Утилиты ──────────────────────────────────────────────────────────
  const fmt = sec => {
    if (!sec || isNaN(sec)) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

  // ── Загрузка трека ───────────────────────────────────────────────────
  function load(idx, autoplay = false) {
    const song = playlist[idx];
    if (!song) return;

    curIdx = idx;

    // Аудио
    audio.src = song.url;
    audio.volume = volSlider ? volSlider.value / 100 : 0.8;

    // UI — обложка и мета
    titleEl.textContent = song.title  || '—';
    albumEl.textContent = song.album  || '';

    if (song.cover) {
      coverEl.src = song.cover;
      coverEl.style.display = '';
    }

    timeTotal.textContent = song.duration || '0:00';
    progFill.style.width  = '0%';
    timeCur.textContent   = '0:00';
    progBar.value         = 0;

    // Обновить список
    renderPlaylist();
    scrollToActive();

    // MediaSession API — управление из шторки Android/iOS
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title:  song.title,
        artist: 'Дос-Мукасан',
        album:  song.album,
        artwork: song.cover
          ? [{ src: song.cover, sizes: '512x512', type: 'image/jpeg' }]
          : [],
      });
    }

    // Сохранить позицию в localStorage
    try {
      localStorage.setItem('dm_track_idx', idx);
      localStorage.setItem('dm_track_id',  song.id);
    } catch (_) {}

    if (autoplay) startPlay();
  }

  // ── Воспроизведение ──────────────────────────────────────────────────
  function startPlay() {
    audio.play().then(() => {
      isPlaying = true;
      updatePlayBtn();
      panel.classList.remove('hidden');
      animateVinyl();
      renderPlaylist();

      // MediaSession handlers
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'playing';
        navigator.mediaSession.setActionHandler('play',           () => startPlay());
        navigator.mediaSession.setActionHandler('pause',          () => pausePlay());
        navigator.mediaSession.setActionHandler('previoustrack',  () => prevTrack());
        navigator.mediaSession.setActionHandler('nexttrack',      () => nextTrack());
        navigator.mediaSession.setActionHandler('seekbackward',   () => { audio.currentTime -= 10; });
        navigator.mediaSession.setActionHandler('seekforward',    () => { audio.currentTime += 10; });
      }
    }).catch(err => console.warn('Autoplay blocked:', err));
  }

  function pausePlay() {
    audio.pause();
    isPlaying = false;
    updatePlayBtn();
    stopVinyl();
    renderPlaylist();
    if ('mediaSession' in navigator)
      navigator.mediaSession.playbackState = 'paused';
  }

  function togglePlay() {
    isPlaying ? pausePlay() : startPlay();
  }

  // ── Навигация ────────────────────────────────────────────────────────
  function nextTrack() {
    if (isRepeat) {
      audio.currentTime = 0;
      startPlay();
      return;
    }
    const next = isShuffle
      ? randomIdx()
      : (curIdx + 1) % playlist.length;
    load(next, isPlaying);
  }

  function prevTrack() {
    // Если прошло > 3 сек — перемотать в начало; иначе — предыдущий трек
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    const prev = isShuffle
      ? randomIdx()
      : (curIdx - 1 + playlist.length) % playlist.length;
    load(prev, isPlaying);
  }

  function randomIdx() {
    if (playlist.length <= 1) return 0;
    let idx;
    do { idx = Math.floor(Math.random() * playlist.length); }
    while (idx === curIdx);
    return idx;
  }

  function jumpTo(idx) {
    load(idx, true);
  }

  // ── Прогресс-бар ─────────────────────────────────────────────────────
  function updateProgress() {
    if (!audio.duration || isDragging) return;
    const pct = (audio.currentTime / audio.duration) * 100;
    progFill.style.width = pct.toFixed(2) + '%';
    progBar.value        = pct;
    timeCur.textContent  = fmt(audio.currentTime);
  }

  // Клик / перетаскивание
  function seekTo(pct) {
    if (!audio.duration) return;
    audio.currentTime = clamp(pct, 0, 100) / 100 * audio.duration;
    progFill.style.width = clamp(pct, 0, 100).toFixed(2) + '%';
    timeCur.textContent  = fmt(audio.currentTime);
  }

  progBar.addEventListener('input',  () => { isDragging = true;  seekTo(+progBar.value); });
  progBar.addEventListener('change', () => { isDragging = false; seekTo(+progBar.value); });

  // Клик по прогресс-треку (альтернатива range)
  document.getElementById('progress-track')
    ?.addEventListener('click', e => {
      const rect = e.currentTarget.getBoundingClientRect();
      seekTo((e.clientX - rect.left) / rect.width * 100);
    });

  // ── Громкость ─────────────────────────────────────────────────────────
  volSlider?.addEventListener('input', () => {
    audio.volume = volSlider.value / 100;
    audio.muted  = false;
    updateMuteBtn();
  });

  function toggleMute() {
    audio.muted = !audio.muted;
    updateMuteBtn();
  }

  function updateMuteBtn() {
    if (!btnMute) return;
    btnMute.textContent = audio.muted ? '🔇' : '🔉';
    btnMute.classList.toggle('active', audio.muted);
  }

  // ── Shuffle / Repeat ─────────────────────────────────────────────────
  btnShuffle?.addEventListener('click', () => {
    isShuffle = !isShuffle;
    btnShuffle.classList.toggle('player__btn--active', isShuffle);
    btnShuffle.title = isShuffle ? 'Перемешивание вкл.' : 'Перемешивание';
  });

  btnRepeat?.addEventListener('click', () => {
    isRepeat = !isRepeat;
    btnRepeat.classList.toggle('player__btn--active', isRepeat);
    btnRepeat.title = isRepeat ? 'Повтор вкл.' : 'Повтор';
  });

  // ── Анимация винила ──────────────────────────────────────────────────
  function animateVinyl() {
    if (!isPlaying || !vinylEl) return;
    vinylAngle = (vinylAngle + 0.5) % 360;
    vinylEl.style.transform = `rotate(${vinylAngle}deg)`;
    rafId = requestAnimationFrame(animateVinyl);
  }

  function stopVinyl() {
    cancelAnimationFrame(rafId);
  }

  // ── Рендер плейлиста ─────────────────────────────────────────────────
  function renderPlaylist() {
    if (!listEl || !playlist.length) return;

    listEl.innerHTML = playlist.map((song, i) => `
      <li class="pl-item ${i === curIdx ? 'pl-item--active' : ''}
                         ${i === curIdx && isPlaying ? 'pl-item--playing' : ''}"
          data-idx="${i}"
          role="button"
          tabindex="0"
          aria-label="${song.title}${i === curIdx ? ' (воспроизводится)' : ''}">

        <span class="pl-num" aria-hidden="true">
          <span class="pl-bars">
            <span class="pl-bar"></span>
            <span class="pl-bar"></span>
            <span class="pl-bar"></span>
          </span>
          <span class="pl-num-text">${i + 1}</span>
        </span>

        <span class="pl-title">${song.title}</span>

        <span class="pl-duration" aria-label="длительность">
          ${song.duration || ''}
        </span>

      </li>
    `).join('');

    // Клики по трекам
    listEl.querySelectorAll('.pl-item').forEach(el => {
      const handler = () => jumpTo(+el.dataset.idx);
      el.addEventListener('click',   handler);
      el.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handler();
        }
      });
    });
  }

  function scrollToActive() {
    const active = listEl?.querySelector('.pl-item--active');
    active?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  // ── Внешний API: клик по треку на странице альбома ───────────────────
  function initPageTracks() {
    document.querySelectorAll('[data-track-url]').forEach(el => {
      el.addEventListener('click', e => {
        // Находим кнопку Play или сам элемент с data-атрибутами
        const target = e.target.closest('[data-track-url]');
        if (!target) return;

        const url = target.dataset.trackUrl;
        if (!url) return;

        // Если в window.PLAYLIST есть данные страницы альбома — используем
        if (window.PLAYLIST?.length) {
          const idx = window.PLAYLIST.findIndex(s => s.url === url);
          if (idx >= 0) {
            setPlaylist(window.PLAYLIST, window.ALBUM_COVER);
            jumpTo(idx);
            return;
          }
        }

        // Иначе — одиночный трек
        setPlaylist([{
          id:       target.dataset.trackId    || '',
          title:    target.dataset.trackTitle || 'Трек',
          album:    target.dataset.trackAlbum || '',
          url,
          cover:    target.dataset.trackCover || '',
          duration: target.dataset.trackDur   || '',
        }]);
        jumpTo(0);
      });
    });
  }

  // ── Событийная модель audio ──────────────────────────────────────────
  audio.addEventListener('timeupdate', updateProgress);

  audio.addEventListener('ended', nextTrack);

  audio.addEventListener('loadedmetadata', () => {
    timeTotal.textContent = fmt(audio.duration);
    progBar.max = 100;
  });

  audio.addEventListener('error', () => {
    console.error('Ошибка аудио:', audio.error);
    titleEl.textContent += ' (ошибка загрузки)';
  });

  // ── Обновление кнопки Play/Pause ─────────────────────────────────────
  function updatePlayBtn() {
    if (!btnPlay) return;
    btnPlay.innerHTML  = isPlaying ? '⏸' : '▶';
    btnPlay.title      = isPlaying ? 'Пауза' : 'Воспроизвести';
    btnPlay.setAttribute('aria-label', isPlaying ? 'Пауза' : 'Воспроизвести');
  }

  // ── Кнопки управления ────────────────────────────────────────────────
  btnPlay?.addEventListener('click',  togglePlay);
  btnPrev?.addEventListener('click',  prevTrack);
  btnNext?.addEventListener('click',  nextTrack);
  btnMute?.addEventListener('click',  toggleMute);

  // ── Клавиатурные сокращения ──────────────────────────────────────────
  document.addEventListener('keydown', e => {
    // Не срабатывает в полях ввода
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    switch (e.key) {
      case ' ':
        e.preventDefault();
        togglePlay();
        break;
      case 'ArrowRight':
        e.preventDefault();
        audio.currentTime = clamp(audio.currentTime + 10, 0, audio.duration || 0);
        break;
      case 'ArrowLeft':
        e.preventDefault();
        audio.currentTime = clamp(audio.currentTime - 10, 0, audio.duration || 0);
        break;
      case 'ArrowUp':
        e.preventDefault();
        audio.volume = clamp(audio.volume + 0.05, 0, 1);
        if (volSlider) volSlider.value = Math.round(audio.volume * 100);
        break;
      case 'ArrowDown':
        e.preventDefault();
        audio.volume = clamp(audio.volume - 0.05, 0, 1);
        if (volSlider) volSlider.value = Math.round(audio.volume * 100);
        break;
      case 'n': case 'N': nextTrack(); break;
      case 'p': case 'P': prevTrack(); break;
      case 'm': case 'M': toggleMute(); break;
    }
  });

  // ── Восстановление состояния ─────────────────────────────────────────
  function restoreState() {
    try {
      const savedIdx = parseInt(localStorage.getItem('dm_track_idx') || '0', 10);
      if (playlist.length && savedIdx < playlist.length) {
        load(savedIdx);
        // Позицию не восстанавливаем — пусть начинает сначала
      }
    } catch (_) {}
  }

  // ── Публичный API ────────────────────────────────────────────────────
  function setPlaylist(songs, defaultCover = '') {
    playlist = songs.map(s => ({
      ...s,
      cover: s.cover || defaultCover,
    }));
    renderPlaylist();
  }

  // Инициализация при загрузке страницы
  function init() {
    updatePlayBtn();
    initPageTracks();

    // Если страница альбома передала плейлист через window.PLAYLIST
    if (window.PLAYLIST?.length) {
      setPlaylist(window.PLAYLIST, window.ALBUM_COVER || '');
      restoreState();
    }
  }

  document.readyState === 'loading'
    ? document.addEventListener('DOMContentLoaded', init)
    : init();

  return { setPlaylist, jumpTo, togglePlay, nextTrack, prevTrack };

})();