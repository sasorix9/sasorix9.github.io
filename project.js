const $ = (selector, parent = document) => parent.querySelector(selector);

const player = $('#player');
const video = $('#trial');
const toggle = $('#play');
const seek = $('#seek');
const expand = $('#expand');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const tasks = ['apple', 'orange'];
let task = 0;
let shouldPlay = !reducedMotion.matches;
let visible = true;

function playback() {
  if (shouldPlay && visible && !document.hidden) {
    video.play().catch(error => {
      if (error.name !== 'AbortError') updateButton();
    });
  } else {
    video.pause();
  }
}

function updateButton() {
  const paused = video.paused;
  toggle.setAttribute('aria-label', paused ? 'Play demonstration' : 'Pause demonstration');
  $('use', toggle).setAttribute('href', paused ? '#play-icon' : '#pause-icon');
}

function toggleVideo() {
  shouldPlay = video.paused;
  playback();
}

function time(seconds) {
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
}

function updateTime() {
  const duration = video.duration || 12;
  seek.max = duration;
  seek.value = video.currentTime;
  seek.style.setProperty('--played', (100 * video.currentTime / duration) + '%');
  const total = time(Math.round(duration));
  const elapsed = time(Math.min(video.currentTime, Math.round(duration)));
  seek.setAttribute('aria-valuetext', elapsed + ' of ' + total);
  $('#elapsed').textContent = elapsed;
  $('#duration').textContent = total;
}

function pageNumber(element, index, count) {
  const slash = document.createElement('span');
  slash.textContent = '/';
  element.replaceChildren((index + 1) + ' ', slash, ' ' + count);
}

function changeTask(step) {
  task = (task + tasks.length + step) % tasks.length;
  const fruit = tasks[task];
  video.poster = 'assets/' + fruit + '.webp';
  video.src = 'assets/' + fruit + '.mp4';
  video.setAttribute('aria-label', 'The arm moves the book onto a plate, then puts the ' + fruit + ' in the bowl.');
  $('#instruction').textContent = 'Place the ' + fruit + ' in the bowl.';
  pageNumber($('#position'), task, tasks.length);
  updateTime();
  playback();
}

toggle.addEventListener('click', toggleVideo);
video.addEventListener('click', toggleVideo);
video.addEventListener('pause', updateButton);
video.addEventListener('play', updateButton);
video.addEventListener('loadedmetadata', updateTime);
video.addEventListener('timeupdate', updateTime);
seek.addEventListener('input', () => { video.currentTime = Number(seek.value); });
document.querySelectorAll('.demo [data-step]').forEach(button => {
  button.addEventListener('click', () => changeTask(Number(button.dataset.step)));
});

function updateExpandButton() {
  const active = document.fullscreenElement === player || player.classList.contains('expanded');
  expand.setAttribute('aria-label', active ? 'Exit fullscreen' : 'Enter fullscreen');
  $('use', expand).setAttribute('href', active ? '#shrink-icon' : '#expand-icon');
}

// Some embedded browsers expose the fullscreen API but reject requests.
function expandInPage(active) {
  player.classList.toggle('expanded', active);
  document.querySelectorAll('header, .intro, .demo-caption, .metrics, .section, footer')
    .forEach(element => { element.inert = active; });
  updateExpandButton();
  expand.focus({ preventScroll: true });
}

expand.addEventListener('click', async () => {
  if (player.classList.contains('expanded')) return expandInPage(false);
  if (document.fullscreenElement) return document.exitFullscreen();
  try {
    if (document.fullscreenEnabled) return await player.requestFullscreen();
    if (video.webkitEnterFullscreen) return video.webkitEnterFullscreen();
  } catch {
    // Keep playback in the same video element when native fullscreen is unavailable.
  }
  expandInPage(true);
});
document.addEventListener('fullscreenchange', updateExpandButton);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && player.classList.contains('expanded')) expandInPage(false);
});
document.addEventListener('visibilitychange', playback);
reducedMotion.addEventListener('change', () => {
  shouldPlay = !reducedMotion.matches;
  playback();
});
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    playback();
  }).observe(player);
}
video.controls = false;
$('.controls').hidden = false;
$('.demo .pager').hidden = false;
updateTime();
playback();

// Show supplementary material in place so readers keep their position.
const albums = {
  setup: {
    title: 'System setup',
    slides: [
      ['workspace', 'FAIRINO FR5, Lebai LMG90 gripper and Intel RealSense D435i'],
      ['system', 'Data collection, fine-tuning and deployment']
    ]
  },
  real: { title: 'GELLO teleoperation', video: 'teleoperation' },
  sim: { title: 'MuJoCo simulation', video: 'simulation' },
  tactile: {
    title: 'Tactile gripper prototype',
    slides: [
      ['gripper', 'Sensor mounted on the gripper'],
      ['gripper-base', 'Original gripper'],
      ['sensor', 'Assembled fingertip']
    ]
  }
};

const viewer = $('#viewer');
const media = $('#media');
const description = $('#description');
let album, slide;

function showSlide(step) {
  const count = album.slides.length;
  slide = (slide + step + count) % count;
  const [name, caption] = album.slides[slide];
  const image = new Image();
  image.alt = caption;
  image.src = 'assets/' + name + '.webp';
  media.replaceChildren(image);
  description.textContent = caption;
  pageNumber($('#page'), slide, count);
}

function openAlbum(key) {
  album = albums[key];
  viewer.dataset.album = key;
  $('#viewer-title').textContent = album.title;
  $('.pager', viewer).hidden = !album.slides;
  if (album.video) {
    const clip = document.createElement('video');
    clip.controls = true;
    clip.muted = true;
    clip.playsInline = true;
    clip.setAttribute('aria-label', album.title);
    clip.poster = 'assets/' + album.video + '.webp';
    clip.src = 'assets/' + album.video + '.mp4';
    media.replaceChildren(clip);
    description.textContent = '';
    clip.play().catch(() => {});
  } else {
    slide = 0;
    showSlide(0);
  }
  viewer.showModal();
}

document.querySelectorAll('.media-link').forEach(link => {
  link.addEventListener('click', event => {
    if (!viewer.showModal || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    openAlbum(link.dataset.album);
  });
});
viewer.querySelectorAll('[data-step]').forEach(button => {
  button.addEventListener('click', () => showSlide(Number(button.dataset.step)));
});
viewer.addEventListener('keydown', event => {
  if (!album.slides) return;
  if (event.key === 'ArrowRight') showSlide(1);
  if (event.key === 'ArrowLeft') showSlide(-1);
});
$('#close').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', event => {
  if (event.target === viewer) viewer.close();
});
viewer.addEventListener('close', () => media.replaceChildren());

const links = [...document.querySelectorAll('nav a')];
const sections = links.map(link => $(link.hash));
const header = $('.masthead');
function highlightSection() {
  const fromTop = header.offsetHeight + window.innerHeight * 0.24;
  const bottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 3;
  let current = 0;
  sections.forEach((section, index) => {
    if (section.getBoundingClientRect().top <= fromTop) current = index;
  });
  if (bottom) {
    const target = links.findIndex(link => link.hash === location.hash);
    const atLimit = target > 0 && sections[target].getBoundingClientRect().top >= header.offsetHeight - 2;
    current = atLimit ? target : sections.length - 1;
  }
  links.forEach((link, index) => {
    if (current === index) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
window.addEventListener('scroll', highlightSection, { passive: true });
window.addEventListener('resize', highlightSection);
window.addEventListener('hashchange', highlightSection);
window.addEventListener('pageshow', highlightSection);
highlightSection();
