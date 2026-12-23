'use strict';

const $ = (id) => document.getElementById(id);

const PREVIEW_COUNT = 3;
const MAX_PHOTO_SIDE = 2400;
const FILE_NAME = 'christmas-party-2026.jpg';

const card = $('card');
const cardContext = card.getContext('2d');
const video = $('video');

const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isInsideAnotherApp = /FBAN|FBAV|Instagram|WhatsApp|Snapchat|Line\/|; wv\)/.test(navigator.userAgent);

const state = {
  view: 'home',
  shape: 'tall', // or 'wide'
  frame: null,
  frameChosen: false, // true once the guest taps a frame
  photo: null, // canvas holding the guest's full photo
  pan: { x: 0.5, y: 0.5 }, // which part of the photo shows, 0 to 1
  facing: 'user',
  stream: null,
  cameraRequest: 0,
  showAll: false,
};

// One frame per design and shape. Both shapes keep the same shuffled order.
const shuffledFrames = shuffle(DESIGNS).flatMap((design) => Object.keys(CARDS)
  .filter((shape) => design[shape])
  .map((shape) => ({ ...design, shape, card: CARDS[shape], window: design[shape], src: design.src?.[shape] })));
const overlays = new Map();
let finishedCard = null; // Promise<File>, cleared whenever the card changes
let finishTimer = 0;

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function say(text) {
  $('message').textContent = text;
}

// ---------- drawing ----------

/** Frames of the chosen shape. Picture frames count once their file has arrived. */
function readyFrames() {
  return shuffledFrames.filter((frame) => frame.shape === state.shape && (frame.paint || overlays.has(frame)));
}

/** The frames the guest can see in the picker right now. */
function visibleFrames() {
  return state.showAll ? readyFrames() : readyFrames().slice(0, PREVIEW_COUNT);
}

async function loadPictureFrame(frame) {
  const image = new Image();
  image.src = frame.src;
  try {
    await image.decode();
  } catch (error) {
    console.warn(`The ${frame.name} frame did not load. Guests will not see it.`, error);
    return;
  }
  overlays.set(frame, image);
  if (state.view !== 'home') {
    // Do not swap the first few frames while a guest is choosing. Just offer the new one under "All".
    if (state.showAll) renderPicker();
    else labelShowAll();
    return;
  }
  if (!state.frameChosen) state.frame = readyFrames()[0];
  render();
  renderPicker();
}

function overlayFor(frame) {
  if (!overlays.has(frame)) {
    const canvas = document.createElement('canvas');
    canvas.width = frame.card.width;
    canvas.height = frame.card.height;
    frame.paint(canvas.getContext('2d'), frame.window);
    overlays.set(frame, canvas);
  }
  return overlays.get(frame);
}

/** Size and place a picture so it fills the frame's window. */
function fitPhoto(source, box) {
  const width = source.videoWidth || source.width;
  const height = source.videoHeight || source.height;
  const scale = Math.max(box.w / width, box.h / height);
  return { w: width * scale, h: height * scale };
}

function drawCard(ctx, frame, source, { mirrored = false } = {}) {
  const box = frame.window;
  const { width, height } = frame.card;
  ctx.save();
  ctx.scale(ctx.canvas.width / width, ctx.canvas.height / height);
  ctx.fillStyle = '#e3d3b4';
  ctx.fillRect(0, 0, width, height);

  if (source) {
    const size = fitPhoto(source, box);
    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x, box.y, box.w, box.h);
    ctx.clip();
    if (mirrored) {
      ctx.translate(box.x * 2 + box.w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(
      source,
      box.x + (box.w - size.w) * state.pan.x,
      box.y + (box.h - size.h) * state.pan.y,
      size.w,
      size.h,
    );
    ctx.restore();
  } else {
    const middle = box.y + box.h / 2;
    const text = { x: box.x + box.w / 2, color: '#6b5533', font: DISPLAY_FONT, weight: 400, size: 92 };
    textLine(ctx, 'Your photo', { ...text, y: middle });
    textLine(ctx, 'goes here', { ...text, y: middle + 100 });
  }
  ctx.drawImage(overlayFor(frame), 0, 0, width, height);
  ctx.restore();
}

function render() {
  drawCard(cardContext, state.frame, state.photo);
  if (state.view === 'review') {
    finishedCard = null;
    clearTimeout(finishTimer);
    // Made ahead of time: phones only allow sharing right after a tap.
    finishTimer = setTimeout(() => {
      getFinishedCard().catch((error) => console.error('Could not prepare the postcard', error));
    }, 250);
  }
}

function renderLive() {
  if (state.view !== 'live') return;
  if (video.videoWidth) drawCard(cardContext, state.frame, video, { mirrored: state.facing === 'user' });
  requestAnimationFrame(renderLive);
}

function renderPicker() {
  $('frames').replaceChildren(...visibleFrames().map((frame) => {
    const button = document.createElement('button');
    const thumbnail = document.createElement('canvas');
    thumbnail.width = frame.card.width * 0.135;
    thumbnail.height = frame.card.height * 0.135;
    drawCard(thumbnail.getContext('2d'), frame, state.photo);
    button.type = 'button';
    button.className = 'frame';
    button.setAttribute('aria-label', `${frame.name} frame`);
    button.setAttribute('aria-pressed', String(frame === state.frame));
    button.append(thumbnail);
    button.addEventListener('click', () => {
      state.frame = frame;
      state.frameChosen = true;
      for (const other of $('frames').children) other.setAttribute('aria-pressed', String(other === button));
      if (state.view !== 'live') render();
    });
    return button;
  }));
  $('show-all').hidden = state.showAll;
  labelShowAll();
}

function labelShowAll() {
  $('show-all').textContent = `All ${readyFrames().length}`;
}

function setShape(shape) {
  if (shape === state.shape) return;
  state.shape = shape;
  document.body.dataset.shape = shape;
  for (const name of Object.keys(CARDS)) $(`shape-${name}`).setAttribute('aria-pressed', String(name === shape));
  card.width = CARDS[shape].width / 1.5;
  card.height = CARDS[shape].height / 1.5;
  // Keep the same design if it comes in this shape.
  const visible = visibleFrames();
  state.frame = visible.find((frame) => frame.name === state.frame.name) ?? visible[0];
  if (state.view === 'live') sayLiveTip();
  else render();
  renderPicker();
}

function sayLiveTip() {
  say(state.shape === 'wide' ? 'Turn your phone sideways to fit more people.' : 'Smile!');
}

function showView(view) {
  state.view = view;
  document.body.dataset.view = view;
}

// ---------- getting a photo ----------

function stopCamera() {
  state.cameraRequest++;
  state.stream?.getTracks().forEach((track) => track.stop());
  state.stream = null;
  video.srcObject = null;
  $('shutter').disabled = true;
}

function cameraProblem(error) {
  if (isInsideAnotherApp) return 'The camera is blocked here. Open this page in Safari or Chrome, or upload a photo.';
  if (error.name === 'NotAllowedError') return 'The camera is blocked. Allow it in your browser settings, or upload a photo.';
  if (error.name === 'NotFoundError') return 'No camera found. Please upload a photo.';
  return 'The camera did not open. Please upload a photo.';
}

async function startCamera() {
  stopCamera();
  const request = state.cameraRequest;
  state.photo = null;
  state.pan = { x: 0.5, y: 0.5 };
  say('Opening the camera…');
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser cannot open a camera');
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: state.facing, width: { ideal: 1920 }, height: { ideal: 1440 } },
    });
    if (request !== state.cameraRequest) {
      stream.getTracks().forEach((track) => track.stop()); // the guest already moved on
      return;
    }
    state.stream = stream;
    video.srcObject = stream;
    await video.play();
    if (request !== state.cameraRequest) return;
    $('shutter').disabled = false;
    sayLiveTip();
    if (state.view !== 'live') {
      showView('live');
      renderPicker();
      renderLive();
    }
  } catch (error) {
    if (request !== state.cameraRequest) return;
    console.error('Camera failed', error);
    goHome();
    say(cameraProblem(error));
  }
}

function goHome() {
  stopCamera();
  state.photo = null;
  showView('home');
  say('');
  render();
  renderPicker();
}

/** Copy a video frame or image, shrinking very large ones to save memory. */
function copyPhoto(source, width, height) {
  const scale = Math.min(1, MAX_PHOTO_SIDE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function reviewPhoto(photo) {
  stopCamera();
  state.photo = photo;
  state.pan = { x: 0.5, y: 0.5 };
  showView('review');
  say('Pick a frame. Drag the photo to move it.');
  render();
  renderPicker();
}

function takePhoto() {
  if (!video.videoWidth) return;
  reviewPhoto(copyPhoto(video, video.videoWidth, video.videoHeight));
  card.classList.add('flash');
}

async function loadUpload(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    reviewPhoto(copyPhoto(image, image.naturalWidth, image.naturalHeight));
  } catch (error) {
    console.error('Upload failed', error);
    say('That file did not open. Please try another photo.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ---------- saving ----------

function makeFinishedCard() {
  const canvas = document.createElement('canvas');
  canvas.width = state.frame.card.width;
  canvas.height = state.frame.card.height;
  drawCard(canvas.getContext('2d'), state.frame, state.photo);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(new File([blob], FILE_NAME, { type: 'image/jpeg' }));
      else reject(new Error('The browser could not make the picture'));
    }, 'image/jpeg', 0.92);
  });
}

function getFinishedCard() {
  finishedCard ??= makeFinishedCard();
  return finishedCard;
}

function canShare(file) {
  return Boolean(navigator.canShare?.({ files: [file] }));
}

function showHoldToSave(file) {
  const reader = new FileReader();
  reader.onload = () => {
    $('hold-image').src = reader.result;
    $('hold').showModal();
  };
  reader.onerror = () => say('Saving did not work. Please take a screenshot.');
  reader.readAsDataURL(file);
}

async function shareFile(file) {
  try {
    await navigator.share({ files: [file] });
  } catch (error) {
    if (error.name === 'AbortError') return; // the guest closed the share menu
    console.error('Share failed', error);
    showHoldToSave(file);
  }
}

function downloadFile(file) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  say('Saved. Look in your Photos or Downloads.');
}

async function savePostcard() {
  const file = await getFinishedCard();
  // On iPhone, only the share menu can put a picture in Photos.
  if (isIOS && canShare(file)) {
    say('Tap "Save Image" in the menu.');
    await shareFile(file);
  } else if (isIOS || isInsideAnotherApp) {
    showHoldToSave(file);
  } else {
    downloadFile(file);
  }
}

async function sharePostcard() {
  await shareFile(await getFinishedCard());
}

function reportingErrors(action) {
  return () => action().catch((error) => {
    console.error(error);
    say('Something went wrong. Please try again.');
  });
}

// ---------- moving the photo inside the frame ----------

let dragStart = null;

card.addEventListener('pointerdown', (event) => {
  if (state.view !== 'review') return;
  card.setPointerCapture(event.pointerId);
  dragStart = { id: event.pointerId, x: event.clientX, y: event.clientY, pan: { ...state.pan } };
});

card.addEventListener('pointermove', (event) => {
  if (dragStart?.id !== event.pointerId || !state.photo) return;
  const box = state.frame.window;
  const size = fitPhoto(state.photo, box);
  const toCard = state.frame.card.width / card.clientWidth;
  const move = (start, distance, room) => (room < 1 ? start : Math.min(1, Math.max(0, start - distance * toCard / room)));
  state.pan = {
    x: move(dragStart.pan.x, event.clientX - dragStart.x, size.w - box.w),
    y: move(dragStart.pan.y, event.clientY - dragStart.y, size.h - box.h),
  };
  render();
});

for (const type of ['pointerup', 'pointercancel']) {
  card.addEventListener(type, () => {
    if (dragStart) renderPicker();
    dragStart = null;
  });
}

// ---------- buttons ----------

$('open-camera').addEventListener('click', startCamera);
$('upload').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', (event) => {
  const [file] = event.target.files;
  event.target.value = ''; // so the same photo can be picked twice
  if (file) loadUpload(file);
});
$('cancel').addEventListener('click', goHome);
$('shutter').addEventListener('click', takePhoto);
$('flip').addEventListener('click', () => {
  state.facing = state.facing === 'user' ? 'environment' : 'user';
  startCamera();
});
$('save').addEventListener('click', reportingErrors(savePostcard));
$('share').addEventListener('click', reportingErrors(sharePostcard));
$('retake').addEventListener('click', goHome);
$('hold-close').addEventListener('click', () => $('hold').close());
for (const shape of Object.keys(CARDS)) $(`shape-${shape}`).addEventListener('click', () => setShape(shape));
$('show-all').addEventListener('click', () => {
  state.showAll = true;
  renderPicker();
});
card.addEventListener('animationend', () => card.classList.remove('flash'));

// Phones cut the camera when the guest switches apps. Open it again on return.
document.addEventListener('visibilitychange', () => {
  if (state.view !== 'live') return;
  if (document.hidden) stopCamera();
  else startCamera();
});

// ---------- start ----------

async function start() {
  state.frame = readyFrames()[0];
  $('share').hidden = isIOS || !canShare(new File([''], FILE_NAME, { type: 'image/jpeg' }));
  if (isIOS) $('save').textContent = 'Save or share';
  goHome();
  if (isInsideAnotherApp) say('For best results, open this page in Safari or Chrome.');

  shuffledFrames.filter((frame) => frame.src).forEach(loadPictureFrame);

  // Draw again once the fonts arrive. Until then, frames use a backup font.
  try {
    await Promise.all([
      document.fonts.load(`400 100px "Berkshire Swash"`, EVENT.title),
      document.fonts.load(`700 50px "Josefin Sans"`, EVENT.group),
    ]);
  } catch (error) {
    console.warn('Fonts did not load. Using the backup font.', error);
  }
  for (const frame of shuffledFrames) if (frame.paint) overlays.delete(frame);
  if (state.view !== 'live') render();
  renderPicker();
}

start();
