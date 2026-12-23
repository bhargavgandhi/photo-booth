'use strict';

// Each frame paints a 1200 x 1800 picture with a see-through hole.
// `window` is the box behind that hole. The photo is fitted to fill it.
// A frame has either `paint` (drawn in code) or `src` (a finished picture).

const CARD = { width: 1200, height: 1800 };
const DISPLAY_FONT = '"Berkshire Swash", Georgia, serif';
const BODY_FONT = '"Josefin Sans", "Gill Sans", "Trebuchet MS", sans-serif';
const EVENT = {
  title: 'Christmas Party 2026',
  group: 'HARIPRABODHAM PARIVAR',
  place: 'CLIFTON-PASSAIC',
  date: 'DEC 26, 2026',
};

const INK = {
  cream: '#fff4dc', paper: '#f8ead0', pine: '#174432', fir: '#2f6b4a', mint: '#6f9f79',
  berry: '#b92d1c', red: '#a3241a', gold: '#f0bd55', night: '#1b2c52', kraft: '#c99a66', dark: '#2b211c',
};

// ---------- drawing helpers ----------

/** Same "random" numbers every time, so a frame never changes between draws. */
function seededRandom(seed) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return value / 2147483647;
  };
}

function fillCard(ctx, color) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, CARD.width, CARD.height);
}

function dot(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function boxPath({ x, y, w, h }) {
  const path = new Path2D();
  path.rect(x, y, w, h);
  return path;
}

function archPath({ x, y, w, h }) {
  const radius = w / 2;
  const path = new Path2D();
  path.moveTo(x, y + h);
  path.lineTo(x, y + radius);
  path.arc(x + radius, y + radius, radius, Math.PI, 0);
  path.lineTo(x + w, y + h);
  path.closePath();
  return path;
}

function circlePath({ x, y, w }) {
  const path = new Path2D();
  path.arc(x + w / 2, y + w / 2, w / 2, 0, Math.PI * 2);
  return path;
}

function cutHole(ctx, path) {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000';
  ctx.fill(path);
  ctx.restore();
}

function outline(ctx, path, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(path);
}

/** One centered line of text. Shrinks to fit `maxWidth`. */
function textLine(ctx, text, { x = 600, y, size, color, font = BODY_FONT, weight = 700, spacing = 0, maxWidth = 1040 }) {
  const measure = (fontSize) => {
    ctx.font = `${weight} ${fontSize}px ${font}`;
    return ctx.measureText(text).width + spacing * (text.length - 1);
  };
  const width = measure(size);
  const total = width > maxWidth ? measure(Math.floor(size * maxWidth / width)) : width;

  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  if (!spacing) {
    ctx.fillText(text, x - total / 2, y);
    return;
  }
  let cursor = x - total / 2;
  for (const letter of text) {
    ctx.fillText(letter, cursor, y);
    cursor += ctx.measureText(letter).width + spacing;
  }
}

/** The words every frame must carry. `y` is the title's baseline. */
function eventText(ctx, { x = 600, y, titleColor, color, scale = 1, maxWidth = 1040 }) {
  const shared = { x, color, maxWidth };
  textLine(ctx, EVENT.title, { x, y, size: 112 * scale, color: titleColor, font: DISPLAY_FONT, weight: 400, maxWidth });
  textLine(ctx, EVENT.group, { ...shared, y: y + 78 * scale, size: 50 * scale, spacing: 5 * scale });
  textLine(ctx, `${EVENT.place}  •  ${EVENT.date}`, { ...shared, y: y + 140 * scale, size: 40 * scale, spacing: 4 * scale });
}

function firBranch(ctx, x, y, degrees, length, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(degrees * Math.PI / 180);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(length, 0);
  for (let along = 12; along <= length; along += 13) {
    const needle = 26 + 62 * (1 - along / length);
    ctx.moveTo(along, 0);
    ctx.lineTo(along + needle * 0.75, -needle);
    ctx.moveTo(along, 0);
    ctx.lineTo(along + needle * 0.75, needle);
  }
  ctx.stroke();
  ctx.restore();
}

function berries(ctx, x, y, size = 24) {
  for (const [dx, dy] of [[0, -1], [-0.95, 0.65], [0.95, 0.65]]) {
    dot(ctx, x + dx * size, y + dy * size, size, INK.berry);
    dot(ctx, x + dx * size - size * 0.3, y + dy * size - size * 0.3, size * 0.24, INK.cream);
  }
}

function star(ctx, x, y, radius, color, points = 8) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const reach = i % 2 ? radius * 0.34 : radius;
    const angle = i * Math.PI / points - Math.PI / 2;
    ctx.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
  }
  ctx.fill();
}

function snow(ctx, { count, seed, bottom, color }) {
  const random = seededRandom(seed);
  for (let i = 0; i < count; i++) {
    dot(ctx, random() * CARD.width, random() * bottom, 3 + random() * 8, color);
  }
}

// ---------- frames drawn in code ----------

function paintEvergreen(ctx, photo) {
  const arch = archPath(photo);
  fillCard(ctx, INK.pine);
  snow(ctx, { count: 90, seed: 11, bottom: 1800, color: '#fff4dc2e' });
  cutHole(ctx, arch);
  outline(ctx, arch, INK.gold, 14);

  const sprays = [[-20, 60, 1], [1220, 60, -1]];
  for (const [x, y, side] of sprays) {
    const turn = (degrees) => (side === 1 ? degrees : 180 - degrees);
    firBranch(ctx, x, y + 40, turn(72), 470, INK.fir);
    firBranch(ctx, x, y - 20, turn(8), 520, INK.fir);
    firBranch(ctx, x, y, turn(38), 400, INK.mint);
    berries(ctx, x + side * 130, y + 85, 27);
    berries(ctx, x + side * 330, y + 20, 20);
    berries(ctx, x + side * 85, y + 290, 20);
  }
  eventText(ctx, { y: 1560, titleColor: INK.gold, color: INK.cream });
}

function paintAirmail(ctx, photo) {
  const border = 54;
  const hole = boxPath(photo);
  fillCard(ctx, INK.paper);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, CARD.width, CARD.height);
  ctx.rect(border, border, CARD.width - border * 2, CARD.height - border * 2);
  ctx.clip('evenodd');
  for (let i = 0, x = -CARD.height; x < CARD.width; x += 75, i++) {
    ctx.fillStyle = [INK.berry, INK.paper, INK.pine, INK.paper][i % 4];
    ctx.beginPath();
    ctx.moveTo(x, CARD.height);
    ctx.lineTo(x + 75, CARD.height);
    ctx.lineTo(x + 75 + CARD.height, 0);
    ctx.lineTo(x + CARD.height, 0);
    ctx.fill();
  }
  ctx.restore();

  cutHole(ctx, hole);
  outline(ctx, hole, INK.pine, 6);

  // Stamp, stuck over the photo's corner.
  ctx.save();
  ctx.translate(985, 1300);
  ctx.rotate(0.07);
  ctx.fillStyle = INK.cream;
  ctx.fillRect(-120, -150, 240, 300);
  for (let i = -5; i <= 5; i++) {
    dot(ctx, i * 24, -150, 7, INK.kraft);
    dot(ctx, i * 24, 150, 7, INK.kraft);
  }
  for (let i = -6; i <= 6; i++) {
    dot(ctx, -120, i * 24, 7, INK.kraft);
    dot(ctx, 120, i * 24, 7, INK.kraft);
  }
  ctx.fillStyle = INK.berry;
  ctx.fillRect(-94, -124, 188, 248);
  for (const [top, width] of [[-88, 44], [-46, 62], [-2, 80]]) {
    ctx.fillStyle = INK.cream;
    ctx.beginPath();
    ctx.moveTo(0, top);
    ctx.lineTo(width, top + 78);
    ctx.lineTo(-width, top + 78);
    ctx.fill();
  }
  ctx.fillRect(-11, 74, 22, 28);
  star(ctx, 0, -92, 24, INK.gold, 5);
  ctx.restore();

  // Postmark.
  ctx.save();
  ctx.translate(765, 1330);
  ctx.rotate(-0.16);
  ctx.strokeStyle = INK.dark;
  ctx.fillStyle = '#f8ead0e6';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 112, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 94, 0, Math.PI * 2);
  ctx.stroke();
  textLine(ctx, 'DEC 26', { x: 0, y: 8, size: 50, color: INK.dark, maxWidth: 160 });
  textLine(ctx, '2026', { x: 0, y: 54, size: 42, color: INK.dark });
  star(ctx, 0, -56, 20, INK.dark, 5);
  ctx.restore();

  eventText(ctx, { y: 1572, titleColor: INK.berry, color: INK.pine, maxWidth: 1000 });
}

function paintSnowfall(ctx, photo) {
  const hole = boxPath(photo);
  fillCard(ctx, INK.night);
  cutHole(ctx, hole);
  outline(ctx, hole, INK.cream, 8);
  snow(ctx, { count: 46, seed: 5, bottom: 330, color: INK.cream });

  const hill = (color, start, bend, end) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, start);
    ctx.bezierCurveTo(350, start - bend, 700, end + bend, 1200, end);
    ctx.lineTo(1200, 1800);
    ctx.lineTo(0, 1800);
    ctx.fill();
  };
  const tree = (x, base, height, color) => {
    ctx.fillStyle = color;
    for (let tier = 0; tier < 3; tier++) {
      const top = base - height + tier * height * 0.24;
      const half = height * (0.17 + tier * 0.07);
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x + half, top + height * 0.46);
      ctx.lineTo(x - half, top + height * 0.46);
      ctx.fill();
    }
  };
  const house = (x, base, width, wall) => {
    ctx.fillStyle = wall;
    ctx.fillRect(x, base - width * 0.7, width, width);
    ctx.fillStyle = INK.cream;
    ctx.beginPath();
    ctx.moveTo(x - 22, base - width * 0.68);
    ctx.lineTo(x + width / 2, base - width * 1.25);
    ctx.lineTo(x + width + 22, base - width * 0.68);
    ctx.fill();
    ctx.fillStyle = INK.gold;
    ctx.fillRect(x + width * 0.17, base - width * 0.48, width * 0.24, width * 0.26);
    ctx.fillRect(x + width * 0.59, base - width * 0.48, width * 0.24, width * 0.26);
  };

  hill('#a9bdd6', 1400, 90, 1330);
  tree(70, 1440, 250, INK.pine);
  tree(190, 1430, 180, INK.fir);
  house(285, 1445, 150, INK.berry);
  house(890, 1420, 130, '#8a5a3c');
  tree(1070, 1430, 210, INK.fir);
  tree(1160, 1450, 280, INK.pine);
  hill(INK.cream, 1430, 70, 1400);
  eventText(ctx, { y: 1590, titleColor: INK.berry, color: INK.night });
}

function paintOrnament(ctx, photo) {
  const ball = circlePath(photo);
  const center = photo.x + photo.w / 2;
  fillCard(ctx, INK.red);
  ctx.strokeStyle = '#ffffff12';
  ctx.lineWidth = 26;
  for (let x = 30; x < CARD.width; x += 76) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CARD.height);
    ctx.stroke();
  }

  const hanging = [[95, 215, 58, INK.gold], [265, 110, 42, INK.cream], [945, 120, 46, INK.mint], [1110, 235, 60, INK.gold]];
  for (const [x, y, radius, color] of hanging) {
    ctx.fillStyle = INK.cream;
    ctx.fillRect(x - 2, 0, 4, y);
    ctx.fillStyle = INK.gold;
    ctx.fillRect(x - 13, y - radius - 16, 26, 24);
    dot(ctx, x, y, radius, color);
    dot(ctx, x - radius * 0.35, y - radius * 0.35, radius * 0.18, '#ffffffb0');
  }

  ctx.fillStyle = INK.cream;
  ctx.fillRect(center - 4, 0, 8, photo.y - 90);
  ctx.strokeStyle = INK.gold;
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(center, photo.y - 92, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = INK.gold;
  ctx.fillRect(center - 84, photo.y - 66, 168, 90);
  ctx.fillStyle = '#c98f2c';
  for (let x = center - 66; x < center + 80; x += 34) ctx.fillRect(x, photo.y - 66, 10, 90);

  outline(ctx, ball, INK.gold, 76);
  cutHole(ctx, ball);
  outline(ctx, ball, INK.cream, 10);
  star(ctx, 105, 1330, 62, INK.gold);
  star(ctx, 1100, 1300, 46, INK.cream);
  star(ctx, 1010, 1400, 26, INK.gold);
  eventText(ctx, { y: 1570, titleColor: INK.gold, color: INK.cream });
}

function paintLights(ctx, photo) {
  const hole = boxPath(photo);
  fillCard(ctx, INK.cream);
  cutHole(ctx, hole);

  const colors = [INK.berry, INK.gold, INK.fir, '#e8743b', '#3f78a8'];
  const strand = (points, sag, offset) => {
    points.slice(1).forEach(([endX, endY], section) => {
      const [startX, startY] = points[section];
      const midX = (startX + endX) / 2;
      const midY = (startY + endY) / 2 + sag;
      ctx.strokeStyle = INK.dark;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(midX, midY, endX, endY);
      ctx.stroke();
      for (let i = 0; i < 5; i++) {
        const t = (i + 0.5) / 5;
        const x = (1 - t) ** 2 * startX + 2 * (1 - t) * t * midX + t ** 2 * endX;
        const y = (1 - t) ** 2 * startY + 2 * (1 - t) * t * midY + t ** 2 * endY;
        const color = colors[(i + section * 2 + offset) % colors.length];
        dot(ctx, x, y + 44, 52, `${color}38`);
        ctx.fillStyle = INK.dark;
        ctx.fillRect(x - 11, y - 2, 22, 24);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(x, y + 48, 21, 33, 0, 0, Math.PI * 2);
        ctx.fill();
        dot(ctx, x - 7, y + 37, 5, '#ffffffc0');
      }
    });
  };
  strand([[-10, 30], [430, 45], [820, 30], [1210, 50]], 150, 0);
  strand([[-10, 1385], [600, 1375], [1210, 1385]], 70, 3);
  eventText(ctx, { y: 1615, titleColor: INK.berry, color: INK.pine });
}

function paintParcel(ctx, photo) {
  const hole = boxPath(photo);
  fillCard(ctx, INK.kraft);
  const random = seededRandom(23);
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = i % 2 ? '#ffffff1c' : '#5a371424';
    ctx.fillRect(random() * 1200, random() * 1800, 10 + random() * 34, 3);
  }

  // Ribbon, running behind the photo.
  const ribbon = (x, y, w, h, edgeX, edgeY) => {
    ctx.fillStyle = INK.berry;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = INK.gold;
    ctx.fillRect(x + edgeX, y + edgeY, edgeX ? 6 : w, edgeY ? 6 : h);
    ctx.fillRect(x + (edgeX ? w - edgeX - 6 : 0), y + (edgeY ? h - edgeY - 6 : 0), edgeX ? 6 : w, edgeY ? 6 : h);
  };
  ribbon(545, 0, 110, 1800, 14, 0);
  ribbon(0, 205, 1200, 110, 0, 14);

  // Photo with a white print border.
  ctx.fillStyle = '#00000030';
  ctx.fillRect(photo.x - 20, photo.y - 14, photo.w + 56, photo.h + 56);
  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(photo.x - 28, photo.y - 28, photo.w + 56, photo.h + 56);
  cutHole(ctx, hole);

  // Bow.
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(600, 260);
    ctx.scale(side, 1);
    ctx.fillStyle = INK.red;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(210, 150);
    ctx.lineTo(180, 88);
    ctx.lineTo(262, 92);
    ctx.lineTo(30, -20);
    ctx.fill();
    ctx.fillStyle = INK.berry;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(90, -220, 340, -230, 330, -80);
    ctx.bezierCurveTo(325, 50, 120, 60, 0, 0);
    ctx.fill();
    ctx.fillStyle = '#7f1911';
    ctx.beginPath();
    ctx.moveTo(60, -22);
    ctx.bezierCurveTo(130, -130, 270, -150, 268, -74);
    ctx.bezierCurveTo(264, -4, 140, 10, 60, -22);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = INK.berry;
  ctx.beginPath();
  ctx.ellipse(600, 252, 56, 62, 0, 0, Math.PI * 2);
  ctx.fill();

  // Gift tag.
  ctx.fillStyle = '#00000030';
  ctx.fillRect(92, 1402, 1032, 304);
  ctx.fillStyle = INK.cream;
  ctx.fillRect(84, 1390, 1032, 304);
  ctx.strokeStyle = INK.pine;
  ctx.lineWidth = 5;
  ctx.strokeRect(104, 1410, 992, 264);
  eventText(ctx, { y: 1518, titleColor: INK.berry, color: INK.pine, scale: 0.92, maxWidth: 920 });
}

const FRAMES = [
  { name: 'Evergreen', window: { x: 130, y: 120, w: 940, h: 1300 }, paint: paintEvergreen },
  { name: 'Airmail', window: { x: 110, y: 110, w: 980, h: 1300 }, paint: paintAirmail },
  { name: 'Snowfall', window: { x: 80, y: 80, w: 1040, h: 1400 }, paint: paintSnowfall },
  { name: 'Ornament', window: { x: 110, y: 330, w: 980, h: 980 }, paint: paintOrnament },
  { name: 'Lights', window: { x: 50, y: 50, w: 1100, h: 1390 }, paint: paintLights },
  { name: 'Parcel', window: { x: 90, y: 440, w: 1020, h: 860 }, paint: paintParcel },
  { name: 'Rangoli', window: { x: 150, y: 150, w: 900, h: 1230 }, src: 'frames/rangoli.webp' },
  { name: 'Gingerbread', window: { x: 170, y: 470, w: 860, h: 880 }, src: 'frames/gingerbread.webp' },
  { name: 'Art Deco', window: { x: 120, y: 130, w: 960, h: 1260 }, src: 'frames/art-deco.webp' },
];
