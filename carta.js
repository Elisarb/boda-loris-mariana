const wedding = Date.parse(weddingConfig.date);
let countdown = document.querySelector('#countdown');
let units = countdown.dataset.units.split('|');

function updateCountdown() {
  const seconds = Math.max(0, Math.ceil((wedding - Date.now()) / 1000));
  const values = [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
  countdown.textContent = seconds
    ? values.map((value, index) => value + ' ' + units[index]).join(' · ')
    : countdown.dataset.ended;
}
updateCountdown();
setInterval(updateCountdown, 1000);

function initializeLanguageContent() {
  const params = new URLSearchParams(location.search);
  const rawGuest = (params.get('nombre') || '').trim().replace(/^["“](.*)["”]$/u, '$1');
  const guest = Array.from(rawGuest.replace(/\s+/gu, ' ').trim()).slice(0, 150).join('');
  const greeting = document.querySelector('#saludo');
  if (guest) {
    const multiple = /,|&|\s(?:y|e|und|and)\s/iu.test(guest);
    greeting.textContent = (multiple ? greeting.dataset.group : greeting.dataset.single) + ' ' + guest;
    greeting.hidden = false;
    document.querySelector('.hero .scroll').href = '#music';
  }
  const rsvpLink = document.querySelector('#rsvp-link');
  if (weddingConfig.rsvpForm) {
    rsvpLink.href = weddingConfig.rsvpForm;
    rsvpLink.hidden = false;
    document.querySelector('#reply-status').hidden = true;
  }

  for (const link of document.querySelectorAll('.languages a, footer a')) {
    const destination = new URL(link.href);
    for (const key of ['nombre', 'plazas']) {
      if (params.has(key)) destination.searchParams.set(key, params.get(key));
    }
    link.href = destination.href;
  }
}
initializeLanguageContent();
const params = new URLSearchParams(location.search);

// Set this to the filename of the audio clip supplied for the invitation.
const soundtrackFile = 'musica.mp3';
const soundtrack = document.querySelector('#soundtrack');
const musicToggle = document.querySelector('#music-toggle');
// Keep the playing audio outside the content replaced when switching languages.
document.body.append(soundtrack);

if (soundtrackFile) {
  soundtrack.src = soundtrackFile;
  musicToggle.hidden = false;
  const action = musicToggle.querySelector('.music-action');
  function syncMusicButton() {
    musicToggle.setAttribute('aria-pressed', String(!soundtrack.paused));
    action.textContent = soundtrack.paused ? action.dataset.play : action.dataset.pause;
  }
  soundtrack.addEventListener('play', syncMusicButton);
  soundtrack.addEventListener('pause', syncMusicButton);
  soundtrack.addEventListener('ended', syncMusicButton);
  musicToggle.addEventListener('click', () => {
    if (soundtrack.paused) soundtrack.play().catch(() => {});
    else soundtrack.pause();
  });
  if (new URLSearchParams(location.search).get('musica') === '1') {
    soundtrack.play().catch(() => {});
  }
}






const intro = document.querySelector('.intro-cover');
if (intro) {
  const opening = intro.querySelector('.opening');
  const letter = document.querySelector('.letter');
  const destination = new URL(opening.href);
  for (const key of ['nombre', 'plazas']) {
    if (params.has(key)) destination.searchParams.set(key, params.get(key));
  }
  opening.href = destination.href;

  opening.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (document.body.classList.contains('opening-now')) return;

    soundtrack.play().catch(() => {});
    document.body.classList.add('opening-now');
    const reveal = () => {
      if (intro.hidden) return;
      intro.hidden = true;
      letter.hidden = false;
      document.body.classList.remove('cover-page', 'opening-now');
      const heading = letter.querySelector('h1');
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) reveal();
    else setTimeout(reveal, 1340);
  });
}


// Keep one visible image throughout the pose cycle.
const lorenzo = document.querySelector('.dog-pose');
if (lorenzo) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const poses = ['lorenzo-1.png', 'lorenzo-2.png', 'lorenzo-3.png'].map(source => {
    const image = new Image();
    image.src = source;
    return image;
  });
  const durations = [3000, 2000, 2000];
  let pose = 0;
  let poseTimer;

  function showPose() {
    lorenzo.src = poses[pose].src;

    poseTimer = setTimeout(() => {
      pose = (pose + 1) % poses.length;
      showPose();
    }, durations[pose]);
  }

  function restartLorenzo() {
    clearTimeout(poseTimer);
    pose = 0;
    lorenzo.src = poses[0].src;

    if (!reducedMotion.matches) showPose();
  }

  Promise.all(poses.map(image => new Promise((resolve, reject) => {
    if (image.complete) {
      if (image.naturalWidth > 0) resolve();
      else reject(new Error('Image unavailable'));
      return;
    }
    image.addEventListener('load', resolve, { once: true });
    image.addEventListener('error', reject, { once: true });
  })))
    .then(() => {
      if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', restartLorenzo);
      else reducedMotion.addListener(restartLorenzo);
      restartLorenzo();
    })
    .catch(() => {
      // Keep the neutral pose if a variant could not be loaded.
    });
}


if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const revealObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-revealing');
        revealObserver.unobserve(entry.target);
      }
    }
  }, { threshold: 0.12 });
  document.querySelectorAll('.panel').forEach(panel => revealObserver.observe(panel));
}

// Change the invitation language without navigating away from the playing audio.
let languageRequest;
async function changeLanguage(destination, updateHistory = true) {
  if (languageRequest) languageRequest.abort();
  const request = new AbortController();
  languageRequest = request;
  try {
    const response = await fetch(destination.href, { signal: request.signal });
    if (!response.ok) throw new Error('Language unavailable');
    const translated = new DOMParser().parseFromString(await response.text(), 'text/html');
    if (request.signal.aborted) return;
    const nextLetter = translated.querySelector('.letter');
    if (!nextLetter || !nextLetter.querySelector('#countdown') || !nextLetter.querySelector('#music')) {
      throw new Error('Invalid invitation');
    }
    const nextAction = nextLetter.querySelector('.music-action');
    const action = musicToggle.querySelector('.music-action');
    action.dataset.play = nextAction.dataset.play;
    action.dataset.pause = nextAction.dataset.pause;
    action.textContent = soundtrack.paused ? action.dataset.play : action.dataset.pause;
    const music = document.querySelector('#music');
    nextLetter.querySelector('#music').replaceWith(music);
    const currentDog = document.querySelector('.dog-pose');
    const nextDog = nextLetter.querySelector('.dog-pose');
    if (currentDog && nextDog) {
      currentDog.alt = nextDog.alt;
      nextDog.replaceWith(currentDog);
    }
    nextLetter.hidden = false;
    document.querySelector('.letter').replaceWith(nextLetter);
    document.documentElement.lang = translated.documentElement.lang;
    document.title = translated.title;
    document.querySelector('.intro-cover')?.remove();
    document.body.classList.remove('cover-page', 'opening-now');
    if (updateHistory) history.pushState(null, '', destination.href);
    countdown = document.querySelector('#countdown');
    units = countdown.dataset.units.split('|');
    updateCountdown();
    initializeLanguageContent();
  } catch (error) {
    if (error.name !== 'AbortError') location.assign(destination.href);
  }
}
document.addEventListener('click', event => {
  const link = event.target.closest('.languages a');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const destination = new URL(link.href);
  if (destination.origin !== location.origin) return;
  event.preventDefault();
  changeLanguage(destination);
});
window.addEventListener('popstate', () => changeLanguage(new URL(location.href), false));
