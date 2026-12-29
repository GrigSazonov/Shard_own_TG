import { Assets, Container, Graphics, Sprite, Texture } from 'pixi.js';

// ── Настройки эффекта кристалла (всё крутится отсюда) ─────────────────────────
export const CRYSTAL_VFX_CONFIG = {
  // Таймлайн, секунды от старта
  time: {
    portalIn: 0.35,        // появление бордового портала
    crystalIn: 0.3,        // появление кристалла
    buildupEnd: 2.3,       // конец накопления энергии = момент ударной волны
    shockwave: 0.48,       // длительность расходящегося кольца
    flashDelay: 0.1,     // задержка белой вспышки после начала ударной волны (~4–5 кадров)
    flashIn: 0.05,         // набор белого
    flashHold: 0.1,        // удержание белого (80–120 мс)
    flashOut: 0.55,        // спад белого
    outro: 0.6,            // спад портала и остатков после вспышки
  },

  crystal: {
    url: 'assets/vfx/crystal_yellow_v1.webp',
    heightRatio: 0.56,     // высота кристалла относительно высоты сцены
    centerY: 0.55,         // центр эффекта по высоте сцены
    shakeStart: 0.96,      // амплитуда тряски в начале, px
    shakeEnd: 10.4,        // амплитуда тряски перед кульминацией, px
    shakeFreq: 47,         // Гц «дрожания»
    shakeJitter: 0.55,     // доля случайного дребезга (0..1)
    zoomStart: 0.024,      // амплитуда зумов в камеру в начале (доля масштаба)
    zoomEnd: 0.225,        // амплитуда зумов в камеру перед кульминацией
    zoomFreq: 7,           // Гц толчков зума
    zoomJitter: 0.35,
    endGlow: 0.65,         // нарастающее свечение самого кристалла перед расколом
    endGlowWindow: 0.7,    // за сколько секунд до взрыва начинает разгораться кристалл      // доля неравномерности толчков зума (0..1)
  },

  portal: {
    center: 0x4a0a06,      // тёмно-бордовый центр
    mid: 0x1c0709,
    edge: 0x070d22,        // тёмно-синие края
    outer: 0x02040c,
    radiusRatio: 0.5,      // радиус бордового круга относительно ширины сцены
    alpha: 1,
    swirlAlpha: 0.055,      // тёмно-синие вихревые полосы по краям
    swirlSpeed: 0.35,      // рад/с
    vignetteColor: 0xd98a18,  // рваная оттеночная виньетка сверху и снизу
    vignetteAlpha: 0.14,
  },

  embers: {
    rate: 55,              // частиц в секунду в начале
    rateEnd: 150,          // частиц в секунду перед кульминацией
    sizeMin: 0.05,
    sizeMax: 0.16,
    speedMin: 40,
    speedMax: 170,
    lifeMin: 0.7,
    lifeMax: 1.6,
    upward: 35,            // дополнительный подъём, px/с²
    color: 0xffc24a,
    hotColor: 0xfff1b0,
    max: 420,
  },

  // Наклон кристалла по Z (градусы, + по часовой = вершина вправо).
  // Ключи сняты с референса и растянуты на накопление до ударной волны (2.3 с).
  tilt: {
    keys: [
      { t: 0.00, deg: -2 },
      { t: 0.08, deg: -10 },
      { t: 0.26, deg: -8 },
      { t: 0.40, deg: -4 },
      { t: 0.55, deg: 12 },
      { t: 0.66, deg: 8 },
      { t: 0.83, deg: -12 },
      { t: 0.96, deg: -10 },
      { t: 1.10, deg: 13 },
      { t: 1.24, deg: 5 },
      { t: 1.36, deg: 12 },
      { t: 1.53, deg: -2 },
      { t: 1.75, deg: -8 },
      { t: 2.08, deg: -5 },
      { t: 2.30, deg: -11 },
    ],
    wobble: 1.4,           // мелкий угловой дребезг поверх качания, градусы
  },

  // Лучи с граней. Живут внутри crystalRig, поэтому наклоняются и трясутся вместе с кристаллом.
  // x, y — якорь в долях высоты кристалла от его центра (y вниз).
  // angleDeg — направление луча: 0 вверх, + по часовой.
  // startTime — секунды эффекта. length — длина в высотах кристалла. width — ширина, px.
  // layer: 'back' — луч ЗА спрайтом кристалла (выходит из-за силуэта),
  //        'front' — луч ПОВЕРХ кристалла (кромка силуэта или внутренняя грань).
  // interior: true — луч из грани внутри тела кристалла: яркая аддитивная вспышка прямо на внутренней грани.
  facetRays: {
    attack: 0.09,          // насколько резко луч выстреливает
    flicker: 0.1,          // мерцание яркости
    grow: 0.22,            // удлинение к кульминации
    color: 0xffd58a,
    coreColor: 0xfff6dc,
    flareColor: 0xfff8e4,
    interiorFlare: 1.25,   // размер вспышки на внутренней грани относительно ширины луча
    baseScaleMin: 6.24,       // во сколько раз толще основание луча (мин)
    baseScaleMax: 12.48,       // во сколько раз толще основание луча (макс)
    collapseCount: 4,      // сколько случайных лучей схлопываются до взрыва
    collapseWindow: 2.0,   // за сколько секунд до взрыва начинается окно схлопывания
    collapseMinLife: 0.35, // минимум жизни луча перед схлопыванием, с
    collapseDuration: 0.22,// длительность схлопывания луча, с
    list: [
      // ── 3 луча ЗА кристаллом (из-за силуэта) ──
      { name: 'backLeft',   layer: 'back',  x: -0.03, y: -0.14, angleDeg: -74,  startTime: 0.03, width: 120, length: 1.95, alpha: 0.95 },
      { name: 'backRight',  layer: 'back',  x: 0.03,  y: -0.18, angleDeg: 60,   startTime: 0.20, width: 125, length: 2.0,  alpha: 0.95 },
      { name: 'backDown',   layer: 'back',  x: 0.00,  y: 0.12,  angleDeg: 176,  startTime: 0.80, width: 135, length: 1.9,  alpha: 0.95 },
      // ── 3 луча по кромке силуэта (поверх кристалла) ──
      { name: 'edgeLeft',   layer: 'front', x: -0.198, y: -0.03, angleDeg: -104, startTime: 0.10, width: 88,  length: 1.55, alpha: 0.85 },
      { name: 'edgeTop',    layer: 'front', x: 0.00,  y: -0.46, angleDeg: -20,  startTime: 0.40, width: 115, length: 2.0,  alpha: 1 },
      { name: 'edgeRight',  layer: 'front', x: 0.21,  y: 0.04,  angleDeg: 88,   startTime: 1.12, width: 112, length: 1.7,  alpha: 1 },
      // ── 4 луча из внутренних граней внутри силуэта (поверх кристалла, со вспышкой на грани) ──
      // верхняя левая внутренняя грань (ребро центральной грани)
      { name: 'innerUL',      layer: 'front', interior: true, x: -0.048, y: -0.24, angleDeg: -50,  startTime: 0.30, width: 74, length: 1.7,  alpha: 0.95 },
      // верхняя правая внутренняя грань
      { name: 'innerUR',      layer: 'front', interior: true, x: 0.052,  y: -0.15, angleDeg: 44,   startTime: 0.58, width: 72, length: 1.65, alpha: 0.92 },
      // левая щель у золотой эмблемы
      { name: 'innerEmblemL', layer: 'front', interior: true, x: -0.11,  y: 0.235, angleDeg: -126, startTime: 0.96, width: 80, length: 1.55, alpha: 0.95 },
      // нижняя центральная грань под эмблемой
      { name: 'innerLower',   layer: 'front', interior: true, x: 0.032,  y: 0.28,  angleDeg: 148,  startTime: 1.38, width: 76, length: 1.5,  alpha: 0.9 },
    ],
  },

  // Разлёт осколков в момент взрыва. Тайл кристалла разрезан вдоль линий молний (9 связей дерева + 2 доп.).
  // ox, oy — центр куска относительно центра кристалла, в высотах кристалла (y вниз).
  // dx, dy — направление разлёта от центра. spin — направление и сила вращения.
  shatter: {
    travel: 0.33,           // дистанция разлёта к концу duration, в высотах кристалла
    spreadX: 1.4,           // множитель разлёта в стороны по X
    duration: 0.11,        // за сколько набирается разлёт, с
    punch: 1,              // 1 — линейный разлёт без ease
    // Направленный motion blur осколков в полёте: за осколком рисуются его полупрозрачные копии
    // («призраки») назад вдоль вектора скорости. Длина смаза = скорость × exposure (с), поэтому смаз
    // сильный на разлёте и пропадает, когда осколок останавливается. Без фильтров и render-texture.
    motionBlur: {
      ghosts: 12,          // число копий-призраков за осколком (дальше при falloff 0.5 alpha < 0.001)
      exposure: 0.09,      // длина смаза = текущая скорость × это время, с
      maxLength: 0.36,     // ограничение длины смаза, в высотах кристалла
      alpha: 0.9,          // прозрачность ближней к осколку копии, к хвосту спадает
      falloff: 0.5,        // каждый следующий отпечаток вдвое прозрачнее предыдущего: alpha_i = alpha × falloff^i
      spacingSteps: 32,    // шаг между отпечатками = длина смаза / spacingSteps (плотность как при 32 копиях)
    },
    // Стоп-кадр разлёта: в момент holdAt (секунд после взрыва, поза из превью motion blur) осколки
    // и их смаз замирают на holdFrames кадров (1 кадр ≈ 1/60 с), затем полёт продолжается с той же позы.
    // Если кадр перескочил окно удержания, поза всё равно показывается на одном отрисованном кадре.
    holdAt: 0.0833,
    holdFrames: 1,
    // Золотая «пряжка» (шлем-маска с боковыми клинками) жёлтого кристалла: вырезана из арта ПОКАЗАННОГО
    // варианта с изломанными краями (assets/vfx/buckle_yellow_v1/v2.webp, холст того же размера, что и кристалл,
    // поэтому спрайт с anchor 0.5 совпадает с кристаллом). При взрыве летит в сторону камеры: быстро
    // увеличивается и уходит вбок (и чуть вверх) за кадр мимо зрителя, поверх осколков и белой вспышки.
    // Старт — вместе с осколками, время полёта то же, что у осколков (со стоп-кадром holdAt), смаз — те же
    // призраки с falloff 0.5. side: 1 — вправо, -1 — влево, 0 — случайно на каждое открытие.
    buckle: {
      duration: 0.30,      // длительность полёта пряжки, с после взрыва (осколки живут до flashFull ≈ 0.15 с)
      scaleEnd: 1.8,       // во сколько раз пряжка вырастает к концу полёта
      scalePow: 1.35,      // разгон роста (>1 — сначала медленнее, потом резко крупнее)
      dx: 1.85,            // смещение вбок к концу полёта, в высотах кристалла
      dy: -0.3,            // смещение по вертикали к концу полёта (минус — вверх), в высотах кристалла
      movePow: 1.0,        // разгон смещения
      rot: 0.32,           // поворот к концу полёта, рад (в сторону полёта)
      side: 0,
      fadeStart: 0.15,     // с какой доли полёта пряжка начинает таять
      fadeEnd: 0.45,       // к какой доле полёта пряжка полностью исчезает (до выхода за кадр)
    },
    spinSpeed: 0,       // максимальный поворот осколка, рад
    glowStart: 0.65,       // начальная яркость свечения осколков в момент раскола (стыкуется с endGlow)
    glowEnd: 1.0,          // итоговая яркость разгорания осколков к пику вспышки
    haloEnd: 0.75,         // мягкий золотисто-белый ореол вокруг каждого осколка
    shards: [
      { url: 'assets/vfx/shards_yellow_v1/shard_0.webp', ox: -0.0723, oy: 0.2231, dx: -0.3808, dy: 0.9247, speedMul: 1.0, spin: -1 },
      { url: 'assets/vfx/shards_yellow_v1/shard_1.webp', ox: -0.0029, oy: -0.0298, dx: 0.2913, dy: -0.9566, speedMul: 0.9, spin: 0.6 },
      { url: 'assets/vfx/shards_yellow_v1/shard_2.webp', ox: 0.0747, oy: 0.1763, dx: 0.4658, dy: 0.8849, speedMul: 1.0, spin: 1 },
      { url: 'assets/vfx/shards_yellow_v1/shard_3.webp', ox: 0.0811, oy: -0.207, dx: 0.2633, dy: -0.9647, speedMul: 1.1, spin: -0.7 },
      { url: 'assets/vfx/shards_yellow_v1/shard_4.webp', ox: -0.085, oy: -0.2417, dx: -0.3642, dy: -0.9313, speedMul: 1.05, spin: -0.5 },
      { url: 'assets/vfx/shards_yellow_v1/shard_5.webp', ox: 0.1191, oy: -0.2285, dx: 0.3603, dy: -0.9328, speedMul: 1.2, spin: 0.8 },
      { url: 'assets/vfx/shards_yellow_v1/shard_6.webp', ox: -0.0796, oy: -0.3091, dx: -0.2248, dy: -0.9744, speedMul: 1.2, spin: -0.9 },
      { url: 'assets/vfx/shards_yellow_v1/shard_7.webp', ox: 0.2197, oy: 0.0737, dx: 0.959, dy: 0.2834, speedMul: 1.1, spin: 1.1 },
      { url: 'assets/vfx/shards_yellow_v1/shard_8.webp', ox: -0.1807, oy: -0.0835, dx: -0.8908, dy: -0.4544, speedMul: 1.1, spin: -1.1 },
    ],
  },

  // Задний пак лучей за кристаллом — вспыхивает в момент начала схлопывания части лучей.
  // По консистенции: плотный веер лучей разной толщины и разной резкости/затухания градиента.
  backBurst: {
    count: 20,             // сколько лучей в паке
    startDelay: 1.0,       // задержка после начала схлопывания первого луча, с
    fadeIn: 0.22,          // скорость вспышки пака, с
    pullBack: 0.12,        // насколько кристалл отдаляется от камеры при вспышке пака (доля масштаба)
    pullBackTime: 0.28,    // длительность отдаления, с
    stagger: 0.14,         // разброс старта лучей внутри пака, с
    widthMin: 26,          // ширина самого тонкого луча, px
    widthMax: 155,         // ширина самого широкого луча, px
    lengthMin: 1.25,       // минимальная длина (в высотах кристалла)
    lengthMax: 2.2,        // максимальная длина (строго в пределах кадра)
    edgeMargin: 1.12,      // макс. доля расстояния до края экрана (с учётом затухающего хвоста градиента)
    alphaMin: 0.36,
    alphaMax: 0.96,
    color: 0xffa626,       // насыщенный янтарно-золотой край
    midColor: 0xffd778,    // тёплое золото
    coreColor: 0xfff8e2,   // горячее белое ядро
    flicker: 0.12,
  },

  // Глаза бронзового шлема: разгораются перед самым взрывом и гаснут в момент раскола.
  // x, y — центр глазницы в долях ВЫСОТЫ кристалла от его центра (y вниз), как у facetRays.list.
  // width, height — полный размер миндалевидной глазницы, в долях высоты кристалла.
  // angleDeg — наклон длинной оси миндалины (экранные координаты, + по часовой).
  eyes: {
    window: 2.3,
    fullBefore: 1.5,       // за сколько секунд до взрыва выходить на 100% сияние          // за сколько секунд до взрыва глаза начинают тлеть
    peakWindow: 1.15,      // финальный отрезок перед взрывом: белое ядро и горизонтальный блик
    curve: 1.75,            // степень разгона яркости (больше — дольше тлеет и резче вспыхивает)
    haloColor: 0xffaa18,   // внешний тёплый золотисто-янтарный ореол
    coreColor: 0xfff3b0,   // раскалённое золотисто-белое миндалевидное ядро
    hotColor: 0xffffff,    // бело-горячий центр в финале
    flareColor: 0xffe066,  // золотисто-белый горизонтальный блик-линза
    haloScale: 5.6,        // ореол относительно ширины глазницы
    coreScale: 1.5,        // ядро относительно размера глазницы
    hotScale: 1.0,         // бело-горячий центр относительно размера глазницы
    flareWidth: 7.2,       // длина блика относительно ширины глазницы
    flareHeight: 0.4,      // толщина блика относительно высоты глазницы
    haloAlpha: 1,
    coreAlpha: 1,
    hotAlpha: 1,
    flareAlpha: 1,
    flicker: 0.06,         // лёгкое мерцание пламени
    list: [
      { name: 'left',  x: -0.0513, y: 0.1259, angleDeg: 29.5,  width: 0.0653, height: 0.0365 },
      { name: 'right', x: 0.0413,  y: 0.1258, angleDeg: -26.9, width: 0.0673, height: 0.0373 },
    ],
  },

  // Два варианта арта жёлтого (священного) кристалла: при каждом открытии случайно (50/50) выбирается один.
  // v1 — прежний арт, v2 — новый арт с бронзовым крылатым шлемом-маской. У каждого свои осколки,
  // свои смещения осколков ox/oy и свои параметры свечения глаз. Остальное (лучи, молнии, тайминг) общее.
  // Оба варианта грузятся заранее в load().
  variants: [
    {
      name: 'v1',
      url: 'assets/vfx/crystal_yellow_v1.webp',
      buckle: 'assets/vfx/buckle_yellow_v1.webp',
      shards: [
        { url: 'assets/vfx/shards_yellow_v1/shard_0.webp', ox: -0.0723, oy: 0.2231 },
        { url: 'assets/vfx/shards_yellow_v1/shard_1.webp', ox: -0.0029, oy: -0.0298 },
        { url: 'assets/vfx/shards_yellow_v1/shard_2.webp', ox: 0.0747, oy: 0.1763 },
        { url: 'assets/vfx/shards_yellow_v1/shard_3.webp', ox: 0.0811, oy: -0.207 },
        { url: 'assets/vfx/shards_yellow_v1/shard_4.webp', ox: -0.085, oy: -0.2417 },
        { url: 'assets/vfx/shards_yellow_v1/shard_5.webp', ox: 0.1191, oy: -0.2285 },
        { url: 'assets/vfx/shards_yellow_v1/shard_6.webp', ox: -0.0796, oy: -0.3091 },
        { url: 'assets/vfx/shards_yellow_v1/shard_7.webp', ox: 0.2197, oy: 0.0737 },
        { url: 'assets/vfx/shards_yellow_v1/shard_8.webp', ox: -0.1807, oy: -0.0835 },
      ],
      eyes: [
        { name: 'left',  x: -0.0513, y: 0.1259, angleDeg: 29.5,  width: 0.0653, height: 0.0365 },
        { name: 'right', x: 0.0413,  y: 0.1258, angleDeg: -26.9, width: 0.0673, height: 0.0373 },
      ],
    },
    {
      name: 'v2',
      url: 'assets/vfx/crystal_yellow_v2.webp',
      buckle: 'assets/vfx/buckle_yellow_v2.webp',
      shards: [
        { url: 'assets/vfx/shards_yellow_v2/shard_0.webp', ox: -0.0723, oy: 0.2231 },
        { url: 'assets/vfx/shards_yellow_v2/shard_1.webp', ox: -0.0029, oy: -0.0298 },
        { url: 'assets/vfx/shards_yellow_v2/shard_2.webp', ox: 0.0737, oy: 0.1758 },
        { url: 'assets/vfx/shards_yellow_v2/shard_3.webp', ox: 0.0811, oy: -0.207 },
        { url: 'assets/vfx/shards_yellow_v2/shard_4.webp', ox: -0.085, oy: -0.2417 },
        { url: 'assets/vfx/shards_yellow_v2/shard_5.webp', ox: 0.1177, oy: -0.228 },
        { url: 'assets/vfx/shards_yellow_v2/shard_6.webp', ox: -0.0796, oy: -0.3086 },
        { url: 'assets/vfx/shards_yellow_v2/shard_7.webp', ox: 0.2192, oy: 0.0737 },
        { url: 'assets/vfx/shards_yellow_v2/shard_8.webp', ox: -0.1807, oy: -0.0835 },
      ],
      eyes: [
        { name: 'left',  x: -0.0513, y: 0.1259, angleDeg: 29.5,  width: 0.0653, height: 0.0365 },
        { name: 'right', x: 0.0413,  y: 0.1258, angleDeg: -26.9, width: 0.0673, height: 0.0373 },
      ],
    },
  ],

  glow: {
    color: 0xffb23a,
    hotColor: 0xfff4cf,
    radiusStart: 0.28,     // относительно высоты кристалла
    radiusEnd: 1.15,
    alphaStart: 0.25,
    alphaEnd: 1,
    pulse: 0.08,           // пульсация яркости
  },

  // Молнии между якорями лучей. Каждая новая связь появляется вслед за формированием очередного луча
  // (через delayAfterRay после его startTime) и «потрескивает» до взрыва.
  // Связи строятся как дерево без пересечений: новый луч соединяется с ближайшим уже активным
  // лучом так, чтобы отрезок не пересекал уже существующие связи.
  lightning: {
    delayAfterRay: 0.06,   // задержка появления трещины-молнии после нового луча, с
    growTime: 0.12,        // за сколько трещина прорезается от точки к точке, с
    widthStart: 0.35,      // начальная толщина (тонкая трещина)
    widthEnd: 2.3,         // финальная толщина перед взрывом
    alphaStart: 0.72,      // начальная яркость
    alphaEnd: 1,           // яркость перед взрывом
    birthGlow: 2.0,        // усиление свечения при появлении трещины (2×)
    birthGlowTime: 0.28,   // за сколько стартовое свечение спадает к обычному, с
    extraLinks: 2,         // дополнительные короткие связи без пересечений ближе к кульминации
    extraLinkAt: [1.7, 1.95], // когда появляются дополнительные связи, с
    color: 0x3f8cff,
    glowColor: 0x7fd4ff,
    coreColor: 0xf2fbff,
    jagged: 0.14,          // изломанность трещины-молнии (доля её длины)
    branchChance: 0.4,     // шанс короткого ответвления-микротрещины
    branchLength: 0.09,    // длина ответвления, в высотах кристалла
    sparkSize: 0,      // радиус светящейся точки в якоре, в высотах кристалла
  },

  shockwave: {
    color: 0xfff3cf,
    edgeColor: 0xffb347,
    width: 26,
    endRadiusRatio: 0.85,  // конечный радиус относительно диагонали сцены
  },

  flash: {
    color: 0xffffff,
  },
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeIn = (t) => t * t;
const easeOut = (t) => 1 - (1 - t) * (1 - t);

function sampleTilt(keys, t) {
  if (!keys.length) return 0;
  if (t <= keys[0].t) return keys[0].deg;
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i].t) {
      const a = keys[i - 1], b = keys[i];
      const u = (t - a.t) / Math.max(1e-4, b.t - a.t);
      const s = u * u * (3 - 2 * u);
      return lerp(a.deg, b.deg, s);
    }
  }
  return keys[keys.length - 1].deg;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function rgba(hex, a) {
  return `rgba(${(hex >> 16) & 255}, ${(hex >> 8) & 255}, ${hex & 255}, ${a})`;
}

function makeRadialTexture(size, stops) {
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col, a] of stops) grad.addColorStop(o, rgba(col, a));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return Texture.from(c);
}

/** Миндалевидное ядро глаза: белый центр, мягко гаснущий к краям эллипса (текстура тянется под размер глазницы). */
function makeEyeCoreTexture(coreColor) {
  const s = 256;
  const c = makeCanvas(s, s);
  const g = c.getContext('2d');
  const img = g.createImageData(s, s);
  const cc = [(coreColor >> 16) & 255, (coreColor >> 8) & 255, coreColor & 255];
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const nx = (x + 0.5 - s / 2) / (s / 2);
      const ny = (y + 0.5 - s / 2) / (s / 2);
      // миндалина: к концам по X сужается чуть сильнее обычного эллипса
      const d = Math.sqrt(Math.pow(Math.abs(nx), 2.3) + ny * ny);
      const i = (y * s + x) * 4;
      if (d >= 1) continue;
      const a = Math.pow(1 - d, 1.35);
      const white = Math.pow(Math.max(0, 1 - d / 0.55), 1.6);
      img.data[i] = lerp(cc[0], 255, white);
      img.data[i + 1] = lerp(cc[1], 255, white);
      img.data[i + 2] = lerp(cc[2], 255, white);
      img.data[i + 3] = 255 * Math.min(1, a * 1.25);
    }
  }
  g.putImageData(img, 0, 0);
  return Texture.from(c);
}

/** Тонкий горизонтальный блик-линза: резкая белая нить с мягким ореолом, гаснет к концам. */
function makeEyeFlareTexture(color) {
  const w = 512, h = 64;
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  const img = g.createImageData(w, h);
  const fc = [(color >> 16) & 255, (color >> 8) & 255, color & 255];
  for (let y = 0; y < h; y++) {
    const ny = Math.abs(y + 0.5 - h / 2) / (h / 2);
    for (let x = 0; x < w; x++) {
      const nx = Math.abs(x + 0.5 - w / 2) / (w / 2);
      const along = Math.pow(Math.max(0, 1 - nx), 1.8);
      const halo = Math.exp(-Math.pow(ny / 0.42, 2)) * 0.45;
      const line = Math.exp(-Math.pow(ny / 0.07, 2));
      const a = Math.min(1, (halo + line) * along);
      const white = Math.min(1, line * 1.2);
      const i = (y * w + x) * 4;
      img.data[i] = lerp(fc[0], 255, white);
      img.data[i + 1] = lerp(fc[1], 255, white);
      img.data[i + 2] = lerp(fc[2], 255, white);
      img.data[i + 3] = 255 * a;
    }
  }
  g.putImageData(img, 0, 0);
  return Texture.from(c);
}

function makePortalTexture(w, h, P, cxOverride, cyOverride, refW) {
  const c = makeCanvas(Math.max(2, Math.round(w)), Math.max(2, Math.round(h)));
  const g = c.getContext('2d');
  const cx = cxOverride ?? c.width / 2;
  const cy = cyOverride ?? c.height * 0.56;
  const R = Math.hypot(c.width, c.height) * 0.75;
  const k = ((refW ?? c.width) * P.radiusRatio) / R;
  const grad = g.createRadialGradient(cx, cy, 0, cx, cy, R);
  grad.addColorStop(0, rgba(P.center, 1));
  grad.addColorStop(Math.min(0.99, k * 0.75), rgba(P.center, 1));
  grad.addColorStop(Math.min(0.99, k), rgba(P.mid, 1));
  grad.addColorStop(Math.min(0.99, k * 1.25), rgba(P.edge, 1));
  grad.addColorStop(1, rgba(P.outer, 1));
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  if (P.vignetteColor != null && P.vignetteAlpha > 0) {
    g.save();
    g.globalCompositeOperation = 'screen';
    const va = P.vignetteAlpha;
    const vc = P.vignetteColor;
    // Рваная оттеночная виньетка сверху и снизу: набор разноразмерных мягких пятен
    const topBlobs = [
      [0.02, 0.24, 0.20, 0.85],
      [0.16, 0.18, 0.12, 0.55],
      [0.29, 0.26, 0.25, 0.95],
      [0.44, 0.17, 0.14, 0.50],
      [0.57, 0.25, 0.22, 0.85],
      [0.71, 0.16, 0.11, 0.48],
      [0.83, 0.27, 0.26, 1.00],
      [0.97, 0.22, 0.17, 0.78],
    ];
    const botBlobs = [
      [0.04, 0.26, 0.24, 0.95],
      [0.19, 0.17, 0.13, 0.52],
      [0.34, 0.24, 0.21, 0.82],
      [0.48, 0.28, 0.27, 1.00],
      [0.62, 0.16, 0.12, 0.48],
      [0.75, 0.25, 0.23, 0.88],
      [0.89, 0.18, 0.14, 0.58],
      [0.99, 0.24, 0.21, 0.85],
    ];
    const drawEdge = (edgeY, blobs) => {
      for (const [xf, rxf, ryf, amp] of blobs) {
        const bx = c.width * xf;
        const rx = c.width * rxf;
        const ry = c.height * ryf;
        const a = va * amp;
        g.save();
        g.translate(bx, edgeY);
        g.scale(1, ry / rx);
        const vg = g.createRadialGradient(0, 0, 0, 0, 0, rx);
        vg.addColorStop(0, rgba(vc, a));
        vg.addColorStop(0.45, rgba(vc, a * 0.42));
        vg.addColorStop(1, rgba(vc, 0));
        g.fillStyle = vg;
        g.fillRect(-rx, -rx, rx * 2, rx * 2);
        g.restore();
      }
    };
    drawEdge(0, topBlobs);
    drawEdge(c.height, botBlobs);
    g.restore();
  }
  return Texture.from(c);
}

/** Луч: узкий у основания, расширяется и гаснет к концу. Рисуется вверх от низа текстуры. */
function makeBeamTexture(color, core, baseScale = 1) {
  const w = 128, h = 512;
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  const img = g.createImageData(w, h);
  const cr = [(color >> 16) & 255, (color >> 8) & 255, color & 255];
  const cc = [(core >> 16) & 255, (core >> 8) & 255, core & 255];
  const rawBase = 0.18 * baseScale;
  const widthBoost = Math.max(1, rawBase / 0.95);
  const baseFrac = Math.min(0.95, rawBase / widthBoost);
  const tipFrac = 1 / widthBoost;
  for (let y = 0; y < h; y++) {
    const t = 1 - y / h; // 0 у основания (низ), 1 у конца (верх)
    const halfW = (w / 2) * (baseFrac + (tipFrac - baseFrac) * t);
    const along = Math.pow(1 - t, 1.3) * Math.min(1, t * 12 + 0.35);
    for (let x = 0; x < w; x++) {
      const d = Math.abs(x - w / 2) / halfW;
      const across = d >= 1 ? 0 : Math.pow(1 - d, 1.6);
      const coreK = d >= 0.35 ? 0 : 1 - d / 0.35;
      const i = (y * w + x) * 4;
      img.data[i] = lerp(cr[0], cc[0], coreK);
      img.data[i + 1] = lerp(cr[1], cc[1], coreK);
      img.data[i + 2] = lerp(cr[2], cc[2], coreK);
      img.data[i + 3] = 255 * across * along;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = Texture.from(c);
  tex._widthBoost = widthBoost;
  return tex;
}

function makeBurstBeamTexture(color, midColor, coreColor, sharpness, falloff, baseFrac) {
  const w = 128, h = 512;
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  const img = g.createImageData(w, h);
  const c0 = [(color >> 16) & 255, (color >> 8) & 255, color & 255];
  const c1 = [(midColor >> 16) & 255, (midColor >> 8) & 255, midColor & 255];
  const c2 = [(coreColor >> 16) & 255, (coreColor >> 8) & 255, coreColor & 255];
  for (let y = 0; y < h; y++) {
    const t = 1 - y / h; // 0 у основания (за кристаллом), 1 у края экрана
    const halfW = (w / 2) * (baseFrac + (1 - baseFrac) * Math.pow(t, 0.85));
    const along = Math.pow(1 - t, falloff) * Math.min(1, t * 14 + 0.25);
    for (let x = 0; x < w; x++) {
      const d = Math.abs(x - w / 2) / halfW;
      if (d >= 1) continue;
      const across = Math.pow(1 - d, sharpness);
      const midK = Math.pow(1 - d, 1.4);
      const coreK = d >= 0.32 ? 0 : Math.pow(1 - d / 0.32, 1.4);
      const r0 = lerp(c0[0], c1[0], midK);
      const g0 = lerp(c0[1], c1[1], midK);
      const b0 = lerp(c0[2], c1[2], midK);
      const i = (y * w + x) * 4;
      img.data[i] = lerp(r0, c2[0], coreK);
      img.data[i + 1] = lerp(g0, c2[1], coreK);
      img.data[i + 2] = lerp(b0, c2[2], coreK);
      img.data[i + 3] = 255 * across * along;
    }
  }
  g.putImageData(img, 0, 0);
  return Texture.from(c);
}

function makeSparkTexture() {
  const s = 64;
  return makeRadialTexture(s, [
    [0, 0xffffff, 1],
    [0.25, 0xffffff, 0.9],
    [0.5, 0xffffff, 0.35],
    [1, 0xffffff, 0],
  ]);
}

function makeRingTexture(color, edge) {
  const s = 512;
  const c = makeCanvas(s, s);
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, rgba(color, 0));
  grad.addColorStop(0.78, rgba(color, 0));
  grad.addColorStop(0.88, rgba(edge, 0.55));
  grad.addColorStop(0.93, rgba(color, 1));
  grad.addColorStop(0.97, rgba(edge, 0.5));
  grad.addColorStop(1, rgba(edge, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  return Texture.from(c);
}

function boltPoints(x0, y0, x1, y1, depth, jagged = 0.22) {
  let pts = [[x0, y0], [x1, y1]];
  let spread = Math.hypot(x1 - x0, y1 - y0) * jagged;
  for (let d = 0; d < depth; d++) {
    const next = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const off = (Math.random() - 0.5) * spread;
      next.push([(ax + bx) / 2 + (-(by - ay) / len) * off, (ay + by) / 2 + ((bx - ax) / len) * off], pts[i]);
    }
    pts = next;
    spread *= 0.55;
  }
  return pts;
}


function orient(ax, ay, bx, by, cx, cy) {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

/** Пересекаются ли отрезки AB и CD. Общий конец пересечением не считается. */
function segmentsCross(a, b, c, d) {
  const eps = 1e-6;
  const same = (p, q) => Math.abs(p.x - q.x) < eps && Math.abs(p.y - q.y) < eps;
  if (same(a, c) || same(a, d) || same(b, c) || same(b, d)) return false;
  const d1 = orient(c.x, c.y, d.x, d.y, a.x, a.y);
  const d2 = orient(c.x, c.y, d.x, d.y, b.x, b.y);
  const d3 = orient(a.x, a.y, b.x, b.y, c.x, c.y);
  const d4 = orient(a.x, a.y, b.x, b.y, d.x, d.y);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
  return false;
}

export class CrystalEffect extends Container {
  constructor(w, h) {
    super();
    this.w = w;
    this.h = h;
    this.playing = false;
    this.t = 0;
    this.skipped = false;
    this.timeScale = 1;
    this.skipQueued = false;
    this.visible = false;
    this.eventMode = 'none';
    this.crystalTex = null;
    this.embers = [];
    this.emberClock = 0;
    this.boltClock = 0;

    const C = CRYSTAL_VFX_CONFIG;
    this.sparkTex = makeSparkTexture();
    const bMin = C.facetRays.baseScaleMin ?? 2;
    const bMax = C.facetRays.baseScaleMax ?? 4;
    this.beamTextures = [0, 0.25, 0.5, 0.75, 1].map((u) =>
      makeBeamTexture(C.facetRays.color, C.facetRays.coreColor, lerp(bMin, bMax, u))
    );
    this.beamTex = this.beamTextures[2];
    const BB = C.backBurst;
    // 6 разных профилей градиента: от резких тонких «лезвий» до мягких широких конусов
    const burstProfiles = [
      [1.25, 0.75, 0.14],
      [1.65, 1.05, 0.11],
      [2.15, 0.85, 0.09],
      [2.75, 1.25, 0.08],
      [3.35, 0.95, 0.07],
      [1.45, 1.55, 0.18],
    ];
    this.burstTextures = burstProfiles.map(([sh, fo, bf]) =>
      makeBurstBeamTexture(BB.color, BB.midColor, BB.coreColor, sh, fo, bf)
    );
    this.glowTex = makeRadialTexture(256, [[0, 0xffffff, 1], [0.3, 0xffffff, 0.7], [0.65, 0xffffff, 0.2], [1, 0xffffff, 0]]);
    this.ringTex = makeRingTexture(C.shockwave.color, C.shockwave.edgeColor);

    // 1. Портал
    this.portal = new Sprite(Texture.EMPTY);
    this.addChild(this.portal);
    this.swirl = new Graphics();
    this.swirl.blendMode = 'add';
    this.addChild(this.swirl);

    // 2. Искры
    this.emberLayer = new Container();
    this.addChild(this.emberLayer);

    // 4. Свечение портала (за кристаллом)
    this.glowOuter = new Sprite(this.glowTex);
    this.glowInner = new Sprite(this.glowTex);
    for (const s of [this.glowOuter, this.glowInner]) {
      s.anchor.set(0.5);
      s.blendMode = 'add';
      this.addChild(s);
    }

    // 5. Общий риг: наклон + тряска. Кристалл и лучи с граней — его дети.
    this.crystalRig = new Container();
    this.crystalHolder = this.crystalRig;
    this.addChild(this.crystalRig);

    this.backGlow = new Sprite(this.glowTex);
    this.backGlow.anchor.set(0.5);
    this.backGlow.blendMode = 'add';
    this.crystalRig.addChild(this.backGlow);

    // Задний пак лучей за кристаллом (вспыхивает при начале схлопывания части основных лучей)
    this.backBurstLayer = new Container();
    this.crystalRig.addChild(this.backBurstLayer);
    this.backBurstRays = [];
    for (let i = 0; i < C.backBurst.count; i++) {
      const sp = new Sprite(this.burstTextures[i % this.burstTextures.length]);
      sp.anchor.set(0.5, 1);
      sp.blendMode = 'add';
      sp.visible = false;
      this.backBurstLayer.addChild(sp);
      this.backBurstRays.push(sp);
    }
    this.collapsePackStart = Infinity;

    // Лучи ЗА кристаллом — контейнер до спрайта кристалла.
    this.backRaysLayer = new Container();
    this.crystalRig.addChild(this.backRaysLayer);

    this.crystal = new Sprite(Texture.EMPTY);
    this.crystal.anchor.set(0.5);
    this.crystalGlow = new Sprite(Texture.EMPTY);
    this.crystalGlow.anchor.set(0.5);
    this.crystalGlow.blendMode = 'add';
    this.crystalGlow.tint = 0xfff7dc;
    this.crystalGlow.alpha = 0;
    this.crystalRig.addChild(this.crystal, this.crystalGlow);

    // Осколки кристалла — в том же crystalRig, поэтому в момент раскола совпадают с целым кристаллом.
    this.shatterLayer = new Container();
    this.shatterLayer.visible = false;
    this.crystalRig.addChild(this.shatterLayer);
    this.shards = [];
    for (const spec of C.shatter.shards) {
      const halo = new Sprite(this.glowTex);
      halo.anchor.set(0.5);
      halo.blendMode = 'add';
      halo.tint = 0xffe8a3;
      const s = new Sprite(Texture.EMPTY);
      s.anchor.set(0.5);
      const flash = new Sprite(Texture.EMPTY);
      flash.anchor.set(0.5);
      flash.blendMode = 'add';
      flash.tint = 0xfff7dc;
      const flash2 = new Sprite(Texture.EMPTY);
      flash2.anchor.set(0.5);
      flash2.blendMode = 'add';
      flash2.tint = 0xffffff;
      s.halo = halo;
      s.flash = flash;
      s.flash2 = flash2;
      s.spec = spec;
      const MB = C.shatter.motionBlur;
      s.ghosts = [];
      for (let g = 0; g < ((MB && MB.ghosts) || 0); g++) {
        const ghost = new Sprite(Texture.EMPTY);
        ghost.anchor.set(0.5);
        ghost.visible = false;
        s.ghosts.push(ghost);
      }
      this.shards.push(s);
      this.shatterLayer.addChild(halo, ...s.ghosts, s, flash, flash2);
    }

    // Лучи ПОВЕРХ кристалла (кромка + внутренние грани), additive — вспышка выходит из грани и заливает золото.
    this.frontRaysLayer = new Container();
    this.crystalRig.addChild(this.frontRaysLayer);

    this.facetRays = [];
    for (const spec of C.facetRays.list) {
      const ray = new Container();
      const tex = this.beamTextures[Math.floor(Math.random() * this.beamTextures.length)];
      const soft = new Sprite(tex);
      soft.anchor.set(0.5, 1);
      soft.blendMode = 'add';
      const sharp = new Sprite(tex);
      sharp.anchor.set(0.5, 1);
      sharp.blendMode = 'add';
      const flare = new Sprite(this.glowTex);
      flare.anchor.set(0.5);
      flare.blendMode = 'add';
      flare.tint = C.facetRays.flareColor;
      // белое ядро вспышки — только для лучей из внутренних граней
      const hot = new Sprite(this.glowTex);
      hot.anchor.set(0.5);
      hot.blendMode = 'add';
      hot.tint = 0xffffff;
      hot.visible = spec.interior === true;
      ray.addChild(soft, sharp, flare, hot);
      ray.rotation = spec.angleDeg * Math.PI / 180;
      ray.soft = soft;
      ray.sharp = sharp;
      ray.flare = flare;
      ray.hot = hot;
      ray.spec = spec;
      ray.visible = false;
      this.facetRays.push(ray);
      (spec.layer === 'back' ? this.backRaysLayer : this.frontRaysLayer).addChild(ray);
    }

    // 6. Молнии — внутри crystalRig поверх лучей, поэтому наклоняются и трясутся вместе с кристаллом
    this.bolts = new Graphics();
    this.bolts.blendMode = 'add';
    // Глаза бронзового шлема — поверх кристалла, его свечения, лучей и молний, внутри crystalRig
    // (наклоняются, трясутся и зумятся вместе с кристаллом). Гаснут в момент раскола.
    const EY = C.eyes;
    this.eyeHaloTex = makeRadialTexture(256, [
      [0, EY.haloColor, 0.95],
      [0.25, EY.haloColor, 0.7],
      [0.55, EY.haloColor, 0.28],
      [1, EY.haloColor, 0],
    ]);
    this.eyeCoreTex = makeEyeCoreTexture(EY.coreColor);
    this.eyeHotTex = makeRadialTexture(128, [
      [0, EY.hotColor, 1],
      [0.35, EY.hotColor, 0.85],
      [0.7, EY.coreColor, 0.3],
      [1, EY.coreColor, 0],
    ]);
    this.eyeFlareTex = makeEyeFlareTexture(EY.flareColor);
    this.eyesLayer = new Container();
    this.eyesLayer.visible = false;
    this.eyes = [];
    for (const spec of EY.list) {
      const eye = new Container();
      const halo = new Sprite(this.eyeHaloTex);
      const core = new Sprite(this.eyeCoreTex);
      const hot = new Sprite(this.eyeHotTex);
      const flare = new Sprite(this.eyeFlareTex);
      for (const sp of [halo, core, hot, flare]) {
        sp.anchor.set(0.5);
        sp.blendMode = 'add';
        eye.addChild(sp);
      }
      eye.halo = halo;
      eye.core = core;
      eye.hot = hot;
      eye.flare = flare;
      eye.spec = spec;
      eye.phase = Math.random() * Math.PI * 2;
      this.eyes.push(eye);
      this.eyesLayer.addChild(eye);
    }
    this.crystalRig.addChild(this.bolts);
    // глаза — самым верхним слоем рига, чтобы молнии и лучи их не перекрывали
    this.crystalRig.addChild(this.eyesLayer);
    this.boltLinks = this.buildBoltLinks();

    // 7. Ударная волна
    this.ring = new Sprite(this.ringTex);
    this.ring.anchor.set(0.5);
    this.ring.blendMode = 'add';
    this.addChild(this.ring);
    this.ring2 = new Sprite(this.glowTex);
    this.ring2.anchor.set(0.5);
    this.ring2.blendMode = 'add';
    this.addChild(this.ring2);

    // 8. Белая вспышка
    this.flash = new Sprite(Texture.WHITE);
    this.flash.tint = C.flash.color;
    this.addChild(this.flash);

    // Пряжка — поверх белой вспышки (ближе всего к камере). Слой повторяет
    // трансформацию crystalRig, чтобы в момент взрыва пряжка совпадала с кристаллом.
    this.buckleLayer = new Container();
    this.buckleLayer.visible = false;
    this.addChild(this.buckleLayer);
    this.buckleGhosts = [];
    const MBB = C.shatter.motionBlur;
    for (let g = 0; g < ((MBB && MBB.ghosts) || 0); g++) {
      const ghost = new Sprite(Texture.EMPTY);
      ghost.anchor.set(0.5);
      ghost.visible = false;
      this.buckleGhosts.push(ghost);
      this.buckleLayer.addChild(ghost);
    }
    this.buckle = new Sprite(Texture.EMPTY);
    this.buckle.anchor.set(0.5);
    this.buckleLayer.addChild(this.buckle);
    this.buckleSide = 1;

    this.rebuildPortal();
    this.layout();
  }

  get crystalUrl() {
    return import.meta.env.BASE_URL + CRYSTAL_VFX_CONFIG.crystal.url;
  }

  get isLoaded() {
    return !!this.crystalTex;
  }

  load() {
    if (this.crystalTex) return Promise.resolve();
    if (this._loadPromise) return this._loadPromise;
    const base = import.meta.env.BASE_URL;
    const variants = CRYSTAL_VFX_CONFIG.variants;
    // Грузим оба варианта арта (кристалл + осколки), чтобы смена варианта не давала заминки.
    this._loadPromise = Promise.all(variants.map((v) => Promise.all([
      Assets.load(base + v.url),
      ...v.shards.map((sh) => Assets.load(base + sh.url)),
      Assets.load(base + v.buckle),
    ]))).then((loaded) => {
      this.variantTextures = loaded.map(([crystalTex, ...rest]) => ({ crystal: crystalTex, shards: rest.slice(0, -1), buckle: rest[rest.length - 1] }));
      this.crystalTex = loaded[0][0];
      this.applyVariant(Math.floor(Math.random() * variants.length));
      this.layout();
    }).catch((err) => {
      this._loadPromise = null;
      throw err;
    });
    return this._loadPromise;
  }

  /** Ставит вариант арта: текстуру кристалла, текстуры осколков, их ox/oy и параметры глаз. */
  applyVariant(index) {
    const variants = CRYSTAL_VFX_CONFIG.variants;
    const v = variants[index];
    const tex = this.variantTextures && this.variantTextures[index];
    if (!v || !tex) return;
    this.variantIndex = index;
    this.crystalTex = tex.crystal;
    this.crystal.texture = tex.crystal;
    this.crystalGlow.texture = tex.crystal;
    // При взрыве разлетаются осколки ДРУГОГО варианта арта (v1 -> осколки v2, v2 -> осколки v1),
    // со своими ox/oy этого набора осколков. Сам кристалл и свечение глаз остаются от выбранного варианта.
    const shardIdx = variants.length > 1 ? (index + 1) % variants.length : index;
    const sv = variants[shardIdx];
    const stex = this.variantTextures[shardIdx];
    this.shardVariantIndex = shardIdx;
    this.shards.forEach((s, i) => {
      const t = stex.shards[i];
      s.texture = t;
      if (s.ghosts) for (const g of s.ghosts) g.texture = t;
      s.flash.texture = t;
      s.flash2.texture = t;
      // ox/oy — положение куска в цельном кристалле; направления разлёта dx/dy общие.
      s.spec.ox = sv.shards[i].ox;
      s.spec.oy = sv.shards[i].oy;
    });
    this.eyes.forEach((eye, i) => { if (v.eyes[i]) eye.spec = v.eyes[i]; });
    // Пряжка — из арта ПОКАЗАННОГО варианта (в отличие от осколков, которые берутся от другого),
    // чтобы улетающая пряжка была той же, что зритель видел на кристалле.
    if (this.buckle && tex.buckle) {
      this.buckle.texture = tex.buckle;
      for (const g of this.buckleGhosts) g.texture = tex.buckle;
    }
  }

  /** Случайный выбор варианта 50/50 на каждое открытие. */
  rollVariant() {
    const n = CRYSTAL_VFX_CONFIG.variants.length;
    this.applyVariant(Math.floor(Math.random() * n));
    this.layout();
  }

  rebuildPortal() {
    const cov = this.cover || { x: 0, y: 0, w: this.w, h: this.h };
    const cx = this.w / 2 - cov.x;
    const cy = this.h * (this.cfg ? this.cfg.crystal.centerY + 0.01 : 0.56) - cov.y;
    const old = this.portal.texture;
    this.portal.texture = makePortalTexture(cov.w, cov.h, CRYSTAL_VFX_CONFIG.portal, cx, cy, this.w);
    if (old && old !== Texture.EMPTY) old.destroy(true);
  }

  setCoverBounds(x, y, w, h) {
    const nx = Math.floor(x);
    const ny = Math.floor(y);
    const nw = Math.ceil(w);
    const nh = Math.ceil(h);
    if (this.cover && this.cover.x === nx && this.cover.y === ny && this.cover.w === nw && this.cover.h === nh) return;
    this.cover = { x: nx, y: ny, w: nw, h: nh };
    this.rebuildPortal();
    this.layout();
  }

  resize(w, h) {
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    this.rebuildPortal();
    this.layout();
  }

  layout() {
    const C = CRYSTAL_VFX_CONFIG;
    this.cx = this.w / 2;
    this.cy = this.h * C.crystal.centerY;
    const cov = this.cover || { x: 0, y: 0, w: this.w, h: this.h };
    this.portal.position.set(cov.x, cov.y);
    this.portal.width = cov.w;
    this.portal.height = cov.h;
    this.glowOuter.position.set(this.cx, this.cy);
    this.glowInner.position.set(this.cx, this.cy);
    this.crystalRig.position.set(this.cx, this.cy);
    this.bolts.position.set(0, 0);
    this.ring.position.set(this.cx, this.cy);
    this.ring2.position.set(this.cx, this.cy);
    this.flash.position.set(cov.x, cov.y);
    this.flash.width = cov.w;
    this.flash.height = cov.h;
    if (this.crystalTex) {
      this.crystalH = this.h * C.crystal.heightRatio;
      const cScale = this.crystalH / this.crystalTex.height;
      this.crystal.scale.set(cScale);
      this.crystalGlow.scale.set(cScale);
    } else {
      this.crystalH = this.h * C.crystal.heightRatio;
    }
    this.diag = Math.hypot(this.w, this.h);
  }

  clearEmbers() {
    for (const p of this.embers) p.destroy();
    this.embers.length = 0;
  }

  /** Запуск (или перезапуск) эффекта. */
  /**
   * Запуск (или перезапуск) эффекта.
   * onComplete вызывается один раз, когда анимация доиграла до конца и эффект скрыт;
   * при stop() / перезапуске до конца колбэк сбрасывается и не вызывается.
   */
  async play(onComplete, onStart) {
    const id = (this.playId = (this.playId || 0) + 1);
    this.onComplete = null;
    this.skipQueued = false;
    if (!this.crystalTex) await this.load();
    if (id !== this.playId) return;
    // Кристалл до клика не виден (эффект скрыт), поэтому вариант выбираем в начале каждого открытия.
    this.rollVariant();
    const BS = CRYSTAL_VFX_CONFIG.shatter.buckle;
    this.buckleSide = BS && BS.side ? Math.sign(BS.side) : (Math.random() < 0.5 ? -1 : 1);
    this.reset();
    this.onComplete = typeof onComplete === 'function' ? onComplete : null;
    this.playing = true;
    this.visible = true;
    this.skipped = false;
    this.timeScale = 1;
    if (typeof onStart === 'function') onStart();
    if (this.skipQueued) {
      this.skipQueued = false;
      this.skipToExplosion();
    }
  }

  /**
   * Скип нагнетания по клику: сразу переходим к моменту взрыва (shockStart),
   * взрыв, вспышка и затухание доигрываются ускоренно (timeScale),
   * а onComplete получает { skipped: true }.
   */
  skipToExplosion() {
    if (this.skipped) return;
    if (!this.playing) {
      // Текстуры ещё грузятся — применим скип сразу после старта.
      this.skipQueued = true;
      return;
    }
    this.skipped = true;
    const shockStart = CRYSTAL_VFX_CONFIG.time.buildupEnd;
    if (this.t < shockStart) this.t = shockStart;
    this.timeScale = 1.0;
  }

  /** Немедленно остановить и скрыть эффект (например, при запуске другого VFX). */
  stop() {
    this.playId = (this.playId || 0) + 1;
    this.onComplete = null;
    this.skipQueued = false;
    this.reset();
  }

  reset() {
    this.t = 0;
    this.skipped = false;
    this.timeScale = 1;
    this._holdStartAge = null;
    this._holdShown = 0;
    this._holdShift = 0;
    this._shardFlightAgeKey = null;
    this.emberClock = 0;
    this.boltClock = 0;
    this.clearEmbers();
    this.bolts.clear();
    for (const link of this.boltLinks) link.reset();
    this.crystal.position.set(0, 0);
    this.crystalGlow.position.set(0, 0);
    this.crystalGlow.alpha = 0;
    this.crystalRig.position.set(this.cx, this.cy);
    this.crystalRig.rotation = 0;
    this.crystalRig.scale.set(1);
    const FR = CRYSTAL_VFX_CONFIG.facetRays;
    const endT = CRYSTAL_VFX_CONFIG.time.buildupEnd;
    const winStart = Math.max(0, endT - (FR.collapseWindow ?? 2.0));
    const dur = FR.collapseDuration ?? 0.22;
    const minLife = FR.collapseMinLife ?? 0.35;
    for (const ray of this.facetRays) {
      ray.visible = false;
      ray.collapseAt = Infinity;
      const tex = this.beamTextures[Math.floor(Math.random() * this.beamTextures.length)];
      ray.soft.texture = tex;
      ray.sharp.texture = tex;
    }
    // Выбираем collapseCount случайных лучей по кругу и задаём им разрозненные моменты схлопывания
    const candidates = this.facetRays
      .filter((r) => Math.max(winStart, r.spec.startTime + minLife) < endT - dur - 0.06)
      .sort((a, b) => a.spec.angleDeg - b.spec.angleDeg);
    const want = Math.min(FR.collapseCount ?? 4, candidates.length);
    if (want > 0) {
      // Раскидываем выбор по секторам круга, чтобы схлопывались равномерно по окружности, но случайно
      const picked = [];
      const offset = Math.floor(Math.random() * candidates.length);
      const step = candidates.length / want;
      for (let m = 0; m < want; m++) {
        const idx = Math.floor(offset + m * step + Math.random() * Math.max(0.5, step * 0.6)) % candidates.length;
        const cand = candidates[idx];
        if (!picked.includes(cand)) picked.push(cand);
      }
      for (const cand of candidates) {
        if (picked.length >= want) break;
        if (!picked.includes(cand)) picked.push(cand);
      }
      this.collapsePackStart = Infinity;
      for (const ray of picked) {
        const lo = Math.max(winStart, ray.spec.startTime + minLife);
        const hi = endT - dur - 0.06;
        ray.collapseAt = lerp(lo, hi, Math.random());
        if (ray.collapseAt < this.collapsePackStart) this.collapsePackStart = ray.collapseAt;
      }
    } else {
      this.collapsePackStart = Math.max(0, endT - 1.2);
    }
    const BB = CRYSTAL_VFX_CONFIG.backBurst;
    const baseOff = Math.random() * Math.PI * 2;
    for (let i = 0; i < this.backBurstRays.length; i++) {
      const sp = this.backBurstRays[i];
      sp.visible = false;
      sp.texture = this.burstTextures[Math.floor(Math.random() * this.burstTextures.length)];
      // Неравномерные пучки по кругу с тёмными просветами, как на референсе
      const sector = (i / this.backBurstRays.length) * Math.PI * 2;
      const jitter = (Math.random() - 0.5) * (Math.PI * 2 / this.backBurstRays.length) * 0.85;
      sp.rotation = baseOff + sector + jitter;
      sp.position.set(0, 0);
      // Распределение толщины: больше тонких/средних и несколько жирных лучей
      const wRand = Math.pow(Math.random(), 1.45);
      sp.baseW = lerp(BB.widthMin, BB.widthMax, wRand);
      sp.baseLen = lerp(BB.lengthMin, BB.lengthMax, Math.random());
      sp.baseAlpha = lerp(BB.alphaMin, BB.alphaMax, Math.random());
      sp.delay = Math.random() * BB.stagger;
      sp.phase = Math.random() * Math.PI * 2;
    }
    this.eyesLayer.visible = false;
    for (const eye of this.eyes) { eye.halo.alpha = 0; eye.core.alpha = 0; eye.hot.alpha = 0; eye.flare.alpha = 0; }
    this.shatterLayer.visible = false;
    if (this.buckleLayer) {
      this.buckleLayer.visible = false;
      for (const g of this.buckleGhosts) g.visible = false;
    }
    for (const s of this.shards) { if (s.ghosts) for (const g of s.ghosts) { g.visible = false; } s.rotation = 0; s.flash.rotation = 0; s.flash.alpha = 0; s.flash2.rotation = 0; s.flash2.alpha = 0; s.halo.alpha = 0; }
    this.playing = false;
    this.visible = false;
  }

  spawnEmber(intensity) {
    const E = CRYSTAL_VFX_CONFIG.embers;
    if (this.embers.length >= E.max) return;
    const p = new Sprite(this.sparkTex);
    p.anchor.set(0.5);
    p.blendMode = 'add';
    p.tint = Math.random() < 0.35 ? E.hotColor : E.color;
    const a = Math.random() * Math.PI * 2;
    const r = this.crystalH * (0.1 + Math.random() * 0.35);
    p.x = this.cx + Math.cos(a) * r * 0.7;
    p.y = this.cy + Math.sin(a) * r;
    const sp = lerp(E.speedMin, E.speedMax, Math.random()) * (0.6 + 0.8 * intensity);
    // чаще вверх и в стороны
    const dir = a - Math.PI / 2 * 0.0;
    p.vx = Math.cos(dir) * sp;
    p.vy = Math.sin(dir) * sp * 0.8 - sp * 0.35;
    p.life = p.maxLife = lerp(E.lifeMin, E.lifeMax, Math.random());
    p.size = lerp(E.sizeMin, E.sizeMax, Math.random());
    p.scale.set(p.size);
    this.embers.push(p);
    this.emberLayer.addChild(p);
  }

  updateEmbers(dt, intensity, spawn) {
    const E = CRYSTAL_VFX_CONFIG.embers;
    if (spawn) {
      this.emberClock += dt * lerp(E.rate, E.rateEnd, intensity);
      while (this.emberClock >= 1) {
        this.emberClock -= 1;
        this.spawnEmber(intensity);
      }
    }
    for (let i = this.embers.length - 1; i >= 0; i--) {
      const p = this.embers[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.destroy();
        this.embers.splice(i, 1);
        continue;
      }
      p.vy -= E.upward * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const k = p.life / p.maxLife;
      p.alpha = Math.min(1, k * 1.6) * (0.6 + 0.4 * Math.random());
      p.scale.set(p.size * (0.5 + 0.5 * k));
    }
  }

  drawSwirl(time, alpha) {
    const P = CRYSTAL_VFX_CONFIG.portal;
    const g = this.swirl;
    g.clear();
    if (alpha <= 0) return;
    const base = Math.min(this.w, this.h) * 0.42;
    for (let i = 0; i < 7; i++) {
      const a0 = time * P.swirlSpeed + (i / 7) * Math.PI * 2;
      const r = base * (1.05 + (i % 3) * 0.22);
      g.moveTo(this.cx + Math.cos(a0) * r, this.cy + Math.sin(a0) * r);
      g.arc(this.cx, this.cy, r, a0, a0 + 0.9 + (i % 2) * 0.5);
      g.stroke({ width: 30 + (i % 3) * 25, color: 0x1d3a78, alpha: P.swirlAlpha * alpha, cap: 'round' });
    }
  }

  /**
   * Топология молний: лучи по порядку появления; каждый следующий луч соединяется
   * с ближайшим из уже появившихся так, чтобы связь не пересекала уже выбранные.
   * Если без пересечений нельзя — берётся вариант с минимумом пересечений.
   */
  buildBoltLinks() {
    const L = CRYSTAL_VFX_CONFIG.lightning;
    const rays = this.facetRays.map((r) => r.spec).slice().sort((a, b) => a.startTime - b.startTime);
    const pairs = [];
    const countCross = (a, b, list) => list.reduce((n, [c, d]) => n + (segmentsCross(a, b, c, d) ? 1 : 0), 0);
    for (let i = 1; i < rays.length; i++) {
      const order = [];
      for (let j = 0; j < i; j++) order.push(j);
      order.sort((p, q) => Math.hypot(rays[i].x - rays[p].x, rays[i].y - rays[p].y) - Math.hypot(rays[i].x - rays[q].x, rays[i].y - rays[q].y));
      let best = order[0];
      let bestCross = Infinity;
      for (const j of order) {
        const c = countCross(rays[i], rays[j], pairs.map(([p, q]) => [rays[p], rays[q]]));
        if (c === 0) { best = j; break; }
        if (c < bestCross) { bestCross = c; best = j; }
      }
      pairs.push([best, i]);
    }
    // дополнительные короткие связи без пересечений ближе к кульминации
    const extras = [];
    const has = (p, q) => pairs.some(([a, b]) => (a === p && b === q) || (a === q && b === p)) || extras.some(([a, b]) => (a === p && b === q) || (a === q && b === p));
    for (let n = 0; n < (L.extraLinks || 0); n++) {
      let pick = null;
      let pickD = -1;
      const existing = [...pairs, ...extras].map(([p, q]) => [rays[p], rays[q]]);
      for (let p = 0; p < rays.length; p++) {
        for (let q = p + 1; q < rays.length; q++) {
          if (has(p, q)) continue;
          if (countCross(rays[p], rays[q], existing) > 0) continue;
          const d = Math.hypot(rays[p].x - rays[q].x, rays[p].y - rays[q].y);
          // предпочитаем связи по краям кристалла — длиннее, но без пересечений
          if (d > pickD) { pickD = d; pick = [p, q]; }
        }
      }
      if (pick) extras.push(pick);
    }
    const mk = (p, q, unlock) => {
      const link = {
        a: rays[p], b: rays[q], unlock,
        clock: 0, on: true, level: 1, pts: null, branch: null,
      };
      link.reset = () => { link.clock = 0; link.on = true; link.level = 1; link.pts = null; link.branch = null; };
      return link;
    };
    const links = pairs.map(([p, q]) => mk(p, q, rays[q].startTime + L.delayAfterRay));
    extras.forEach(([p, q], n) => links.push(mk(p, q, (L.extraLinkAt && L.extraLinkAt[n]) ?? 1.8)));
    return links;
  }

  rerollLink(link) {
    const L = CRYSTAL_VFX_CONFIG.lightning;
    // Нормализованные координаты — фиксированная форма трещины без вибрации
    link.pts = boltPoints(link.a.x, link.a.y, link.b.x, link.b.y, 5, L.jagged);
    link.branch = null;
    link.branchAt = 0.5;
    if (Math.random() < L.branchChance) {
      const idx = Math.floor(link.pts.length * (0.32 + Math.random() * 0.36));
      const m = link.pts[idx];
      const ba = Math.random() * Math.PI * 2;
      const bl = L.branchLength * (0.6 + Math.random() * 0.8);
      link.branch = boltPoints(m[0], m[1], m[0] + Math.cos(ba) * bl, m[1] + Math.sin(ba) * bl, 3, L.jagged);
      link.branchAt = idx / Math.max(1, link.pts.length - 1);
    }
  }

  /** Трещины-молнии от точки к точке: фиксированная геометрия, появляются тонкими и расширяются до взрыва. */
  updateBolts(dt, t, k, after) {
    const C = CRYSTAL_VFX_CONFIG;
    const L = C.lightning;
    const g = this.bolts;
    g.clear();
    if (after) return;
    const H = this.crystalH;
    const sparkR = H * L.sparkSize;
    const endT = C.time.buildupEnd;

    const strokePartial = (pts, frac, wMul, fade, glowMul) => {
      const segs = pts.length - 1;
      if (segs <= 0 || frac <= 0) return;
      const exact = Math.min(segs, frac * segs);
      const whole = Math.floor(exact);
      const rem = exact - whole;
      for (const [width, color, alpha] of [
        [10 * glowMul, L.color, Math.min(1, 0.24 * glowMul)],
        [5 * (0.55 + 0.45 * glowMul), L.glowColor, Math.min(1, 0.58 * glowMul)],
        [1.9, L.coreColor, 1],
      ]) {
        g.moveTo(pts[0][0] * H, pts[0][1] * H);
        for (let q = 1; q <= whole; q++) g.lineTo(pts[q][0] * H, pts[q][1] * H);
        if (rem > 0 && whole < segs) {
          const p0 = pts[whole], p1 = pts[whole + 1];
          g.lineTo(lerp(p0[0], p1[0], rem) * H, lerp(p0[1], p1[1], rem) * H);
        }
        g.stroke({ width: width * wMul, color, alpha: Math.min(1, alpha * fade), cap: 'round', join: 'round' });
      }
    };

    for (const link of this.boltLinks) {
      if (t < link.unlock) continue;
      if (!link.pts) this.rerollLink(link);
      const age = t - link.unlock;
      const grow = easeOut(clamp01(age / Math.max(0.01, L.growTime)));
      const p = clamp01(age / Math.max(0.15, endT - link.unlock));
      const wMul = lerp(L.widthStart, L.widthEnd, easeIn(p));
      const fade = lerp(L.alphaStart, L.alphaEnd, p);
      const glowMul = 1 + (L.birthGlow - 1) * (1 - clamp01(age / Math.max(0.01, L.birthGlowTime)));

      strokePartial(link.pts, grow, wMul, fade, glowMul);
      if (link.branch && grow > link.branchAt) {
        const bFrac = clamp01((grow - link.branchAt) / Math.max(0.05, 1 - link.branchAt));
        strokePartial(link.branch, bFrac, wMul * 0.7, fade * 0.85, glowMul);
      }

      const endMul = 0.55 + 0.55 * easeIn(p);
      for (let ei = 0; ei < 2; ei++) {
        if (ei === 1 && grow < 0.95) continue;
        const sp = ei === 0 ? link.a : link.b;
        const sx = sp.x * H, sy = sp.y * H;
        g.circle(sx, sy, sparkR * endMul * (0.65 + 0.35 * glowMul)).fill({ color: L.glowColor, alpha: Math.min(1, 0.28 * glowMul * fade) });
        g.circle(sx, sy, sparkR * 0.42 * endMul).fill({ color: L.coreColor, alpha: Math.min(1, 0.92 * fade) });
      }
    }
  }

  /** Раскол кристалла на осколки вдоль линий молний и их разлёт после shockStart. */
  updateShatter(t, shockStart, flashFull) {
    const SH = CRYSTAL_VFX_CONFIG.shatter;
    const layer = this.shatterLayer;
    if (t < shockStart || t >= flashFull || !this.crystalTex) {
      layer.visible = false;
      for (const s of this.shards) if (s.ghosts) for (const g of s.ghosts) g.visible = false;
      return;
    }
    layer.visible = true;
    const H = this.crystalH;
    const scale = H / this.crystalTex.height;
    const age = t - shockStart;
    // Полёт осколков: время с удержанием стоп-кадра (вспышка/свечение ниже идут по обычному age).
    const flightAge = this.shardFlightAge(age, SH);
    this._shardFlightAge = flightAge;
    this._shardFlightAgeKey = age;
    const u = clamp01(flightAge / SH.duration);
    const e = 1 - Math.pow(1 - u, SH.punch);
    const glowU = clamp01(age / Math.max(0.02, flashFull - shockStart));
    const glowA = lerp(SH.glowStart ?? 0.25, SH.glowEnd ?? 1.0, easeOut(glowU));
    const hotA = Math.pow(glowU, 1.35) * 0.9;
    const haloA = (SH.haloEnd ?? 0.75) * easeOut(glowU);
    for (const s of this.shards) {
      const sp = s.spec;
      const dist = SH.travel * sp.speedMul * e * H;
      const px = sp.ox * H + sp.dx * dist * (SH.spreadX ?? 1);
      const py = sp.oy * H + sp.dy * dist;
      const rot = sp.spin * SH.spinSpeed * e;
      s.scale.set(scale);
      s.position.set(px, py);
      s.rotation = rot;
      s.flash.scale.set(scale);
      s.flash.position.set(px, py);
      s.flash.rotation = rot;
      s.flash.alpha = glowA;
      s.flash2.scale.set(scale * (1 + 0.04 * glowU));
      s.flash2.position.set(px, py);
      s.flash2.rotation = rot;
      s.flash2.alpha = hotA;
      s.halo.position.set(px, py);
      const haloSize = H * (0.28 + 0.26 * glowU);
      s.halo.width = s.halo.height = haloSize;
      s.halo.alpha = haloA;
      this.updateShardMotionBlur(s, px, py, rot, scale, u, H, SH);
    }
  }

  /**
   * Поза пряжки в момент полёта fa (секунды полёта, уже с учётом стоп-кадра).
   * Рост масштаба и смещение вбок разгоняются степенными кривыми.
   */
  bucklePose(fa, B, H, baseScale) {
    const u = clamp01(fa / Math.max(0.001, B.duration));
    const side = this.buckleSide || 1;
    const grow = Math.pow(u, B.scalePow ?? 1.35);
    const mv = Math.pow(u, B.movePow ?? 1.2);
    const fadeStart = B.fadeStart ?? 0.7;
    return {
      u,
      scale: baseScale * lerp(1, B.scaleEnd ?? 3.8, grow),
      x: side * (B.dx ?? 0.95) * mv * H,
      y: (B.dy ?? -0.3) * mv * H,
      rot: side * (B.rot ?? 0.32) * mv,
      alpha: u <= fadeStart ? 1 : 1 - clamp01((u - fadeStart) / Math.max(0.001, (B.fadeEnd ?? 1) - fadeStart)),
    };
  }


  /**
   * Пряжка летит в сторону камеры после взрыва: поверх осколков и белой вспышки.
   * Время полёта — то же, что у осколков (shardFlightAge со стоп-кадром holdAt).
   */
  updateBuckle(t, shockStart, end) {
    const SH = CRYSTAL_VFX_CONFIG.shatter;
    const B = SH.buckle;
    const layer = this.buckleLayer;
    if (!layer) return;
    const age = t - shockStart;
    if (!B || t < shockStart || t >= end || !this.buckle.texture || this.buckle.texture === Texture.EMPTY) {
      layer.visible = false;
      for (const g of this.buckleGhosts) g.visible = false;
      return;
    }
    const H = this.crystalH;
    const baseScale = H / this.buckle.texture.height;
    // shardFlightAge хранит состояние стоп-кадра, поэтому за кадр его можно вызывать только один раз:
    // пока осколки обновляются, берём уже посчитанное ими время полёта.
    const flightAge = this._shardFlightAgeKey === age ? this._shardFlightAge : this.shardFlightAge(age, SH);
    if (flightAge >= B.duration) {
      layer.visible = false;
      for (const g of this.buckleGhosts) g.visible = false;
      return;
    }
    // Повторяем трансформ crystalRig (он уже обновлён для этого кадра).
    layer.position.copyFrom(this.crystalRig.position);
    layer.rotation = this.crystalRig.rotation;
    layer.scale.copyFrom(this.crystalRig.scale);
    const p = this.bucklePose(flightAge, B, H, baseScale);
    layer.visible = true;
    const b = this.buckle;
    b.position.set(p.x, p.y);
    b.scale.set(p.scale);
    b.rotation = p.rot;
    b.alpha = p.alpha;

    // Смаз: те же призраки, что у осколков. Прошлые позы берутся назад по времени полёта
    // на exposure, поэтому в смаз попадают и смещение, и рост масштаба (пряжка летит на камеру).
    const ghosts = this.buckleGhosts;
    const MB = SH.motionBlur;
    if (!ghosts.length) return;
    const exposure = (MB && MB.exposure) ?? 0.09;
    const a0 = (MB && MB.alpha) ?? 0.9;
    const falloff = (MB && MB.falloff) ?? 0.5;
    const steps = Math.max(ghosts.length, (MB && MB.spacingSteps) || ghosts.length);
    const span = Math.min(exposure, flightAge);
    const back = this.bucklePose(flightAge - span, B, H, baseScale);
    const moved = Math.hypot(p.x - back.x, p.y - back.y) + Math.abs(p.scale - back.scale) * b.texture.height * 0.25;
    if (!(span > 0) || moved < 1.5) {
      for (const g of ghosts) g.visible = false;
      return;
    }
    for (let i = 0; i < ghosts.length; i++) {
      const g = ghosts[i];
      const k = (i + 1) / steps;
      const q = this.bucklePose(flightAge - span * k, B, H, baseScale);
      const a = a0 * Math.pow(falloff, i) * p.alpha;
      if (a < 0.001) { g.visible = false; continue; }
      g.visible = true;
      g.position.set(q.x, q.y);
      g.scale.set(q.scale);
      g.rotation = q.rot;
      g.alpha = a;
    }
  }

  /**
   * Время полёта осколков с учётом стоп-кадра. До holdAt совпадает с age. Начиная с holdAt
   * поза держится holdAt, пока не пройдёт holdFrames/60 с и пока поза не была показана
   * хотя бы на holdFrames отрисованных кадрах после первого кадра удержания (сам кадр holdAt
   * плюс holdFrames дополнительных). Потом полёт продолжается, сдвинутый на фактическую
   * длительность удержания, без скачка.
   */
  shardFlightAge(age, SH) {
    const holdAt = SH.holdAt;
    const holdFrames = SH.holdFrames ?? 0;
    if (holdAt == null || !(holdFrames > 0) || age < holdAt) {
      this._holdStartAge = null;
      this._holdShown = 0;
      this._holdShift = 0;
      return age;
    }
    const holdDur = holdFrames / 60;
    if (this._holdStartAge == null) {
      // Первый отрисованный кадр на holdAt или позже: поза holdAt.
      this._holdStartAge = age;
      this._holdShown = 0;
      return holdAt;
    }
    if (this._holdShift == null || this._holdShift === 0) {
      const elapsed = age - this._holdStartAge;
      if (this._holdShown < holdFrames || elapsed < holdDur - 1e-6) {
        this._holdShown = (this._holdShown || 0) + 1;
        this._holdLastAge = age;
        return holdAt;
      }
      // Удержание закончилось: сдвиг = время от начала удержания до последнего удержанного кадра,
      // но не меньше holdDur, чтобы следующий кадр уже ушёл дальше позы holdAt.
      const lastHeld = (this._holdLastAge ?? this._holdStartAge) - this._holdStartAge;
      this._holdShift = Math.max(holdDur, lastHeld + 1e-6) + (this._holdStartAge - holdAt);
    }
    return Math.max(holdAt, age - this._holdShift);
  }

  /**
   * Направленный motion blur одного осколка: копии ставятся назад вдоль вектора скорости
   * на длину «скорость × exposure», их прозрачность спадает к хвосту. Когда осколок стоит
   * (разлёт закончился) или смаз короче ~1.5 px, копии скрываются.
   */
  updateShardMotionBlur(s, px, py, rot, scale, u, H, SH) {
    const ghosts = s.ghosts;
    if (!ghosts || !ghosts.length) return;
    const MB = SH.motionBlur;
    const sp = s.spec;
    // de/dt: производная кривой разлёта e = 1 - (1 - u)^punch по времени.
    const punch = SH.punch ?? 1;
    const de = u < 1 ? (punch * Math.pow(1 - u, punch - 1)) / Math.max(0.001, SH.duration) : 0;
    const vBase = SH.travel * sp.speedMul * H * de;
    const vx = sp.dx * (SH.spreadX ?? 1) * vBase;
    const vy = sp.dy * vBase;
    const speed = Math.hypot(vx, vy);
    let len = speed * ((MB && MB.exposure) ?? 0.09);
    const maxLen = ((MB && MB.maxLength) ?? 0.36) * H;
    if (len > maxLen) len = maxLen;
    if (!(speed > 0) || len < 1.5) {
      for (const g of ghosts) g.visible = false;
      return;
    }
    const nx = vx / speed, ny = vy / speed;
    const a0 = (MB && MB.alpha) ?? 0.9;
    const falloff = (MB && MB.falloff) ?? 0.5;
    const steps = Math.max(ghosts.length, (MB && MB.spacingSteps) || ghosts.length);
    const n = ghosts.length;
    for (let i = 0; i < n; i++) {
      const g = ghosts[i];
      const k = (i + 1) / steps;
      g.visible = true;
      g.position.set(px - nx * len * k, py - ny * len * k);
      g.rotation = rot;
      g.scale.set(scale);
      const a = a0 * Math.pow(falloff, i);
      if (a < 0.001) { g.visible = false; continue; }
      g.alpha = a;
    }
  }

  /** Глаза шлема: тлеют с buildupEnd - window, разгоняются и вспыхивают к самому взрыву, гаснут при расколе. */
  updateEyes(t, buildupEnd, after) {
    const E = CRYSTAL_VFX_CONFIG.eyes;
    const layer = this.eyesLayer;
    const win = Math.max(0.05, E.window ?? 0.72);
    const start = buildupEnd - win;
    if (after || t < start || t >= buildupEnd) {
      layer.visible = false;
      return;
    }
    layer.visible = true;
    const fullAt = Math.max(start + 0.05, buildupEnd - (E.fullBefore ?? 0));
    const rampDur = Math.max(0.05, fullAt - start);
    const u = clamp01((t - start) / rampDur);
    const ignite = Math.pow(u, E.curve ?? 2.6);                 // разгон до fullAt и удержание пика до взрыва
    const ember = Math.pow(u, 1.2);                              // слабый золотой уголёк в начале
    const peakWin = Math.min(rampDur, E.peakWindow ?? 0.35);
    const p = clamp01((t - (fullAt - peakWin)) / Math.max(0.01, peakWin));
    const peak = Math.pow(p, 1.8);                               // белое ядро и блик — только в финале
    const H = this.crystalH;
    for (const eye of this.eyes) {
      const spec = eye.spec;
      eye.position.set(spec.x * H, spec.y * H);
      const ew = spec.width * H;
      const eh = spec.height * H;
      const rot = (spec.angleDeg || 0) * Math.PI / 180;
      const flick = 1 + (E.flicker ?? 0.06) * Math.sin(t * 41 + eye.phase) * Math.sin(t * 23 + eye.phase * 1.7) * (0.4 + 0.6 * ignite);

      eye.halo.rotation = rot;
      eye.halo.width = ew * (E.haloScale ?? 2.8) * (0.45 + 0.55 * ignite + 0.15 * peak);
      eye.halo.height = ew * (E.haloScale ?? 2.8) * 0.8 * (0.45 + 0.55 * ignite + 0.15 * peak);
      eye.halo.alpha = Math.min(1, (E.haloAlpha ?? 1) * (0.22 * ember + 0.78 * ignite) * flick);

      eye.core.rotation = rot;
      eye.core.width = ew * (E.coreScale ?? 1) * (0.55 + 0.45 * ignite);
      eye.core.height = eh * (E.coreScale ?? 1) * (0.5 + 0.5 * ignite);
      eye.core.alpha = Math.min(1, (E.coreAlpha ?? 1) * (0.3 * ember + 0.7 * ignite) * flick);

      eye.hot.rotation = rot;
      eye.hot.width = ew * (E.hotScale ?? 0.5) * (0.5 + 0.5 * peak);
      eye.hot.height = eh * (E.hotScale ?? 0.5) * (0.4 + 0.6 * peak);
      eye.hot.alpha = Math.min(1, (E.hotAlpha ?? 1) * peak);

      // горизонтальный блик — не наклоняется вместе с миндалиной
      eye.flare.rotation = 0;
      eye.flare.width = ew * (E.flareWidth ?? 3.6) * (0.3 + 0.7 * peak);
      eye.flare.height = Math.max(1.5, eh * (E.flareHeight ?? 0.2) * (0.7 + 0.6 * peak));
      eye.flare.alpha = Math.min(1, (E.flareAlpha ?? 0.95) * peak);
    }
  }

  update(dt) {
    if (!this.playing) return;
    const C = CRYSTAL_VFX_CONFIG;
    const T = C.time;
    this.t += dt * (this.timeScale || 1);
    const t = this.t;

    const buildupEnd = T.buildupEnd;
    const shockStart = buildupEnd;
    const flashStart = shockStart + T.flashDelay;
    const flashFull = flashStart + T.flashIn;
    const flashHoldEnd = flashFull + T.flashHold;
    const flashEnd = flashHoldEnd + T.flashOut;
    const end = flashEnd + T.outro * 0.2;

    const k = clamp01(t / buildupEnd);          // прогресс накопления
    const after = t >= shockStart;              // кульминация началась
    const outK = clamp01((t - flashHoldEnd) / Math.max(0.001, flashEnd - flashHoldEnd + T.outro * 0.2));

    // 1. Портал
    const portalIn = clamp01(t / T.portalIn);
    this.portal.alpha = C.portal.alpha * easeOut(portalIn) * (1 - outK);
    this.drawSwirl(t, this.portal.alpha);

    // 2. Искры
    this.updateEmbers(dt, k, !after && portalIn > 0.2);
    this.emberLayer.alpha = 1 - outK;

    // 3. Лучи с граней — последовательно, привязаны к crystalRig
    const FR = C.facetRays;
    const H = this.crystalH;
    const rayFade = after ? 0 : (1 - outK);

    // 3a. Задний пак лучей за кристаллом — вспыхивает в момент начала схлопывания
    const BB = C.backBurst;
    const packBase = Math.min(T.buildupEnd - 0.35, this.collapsePackStart + (BB.startDelay || 0));
    for (let i = 0; i < this.backBurstRays.length; i++) {
      const sp = this.backBurstRays[i];
      const bAge = t - (packBase + (sp.delay || 0));
      if (bAge < 0 || rayFade <= 0) {
        sp.visible = false;
        continue;
      }
      sp.visible = true;
      const pop = easeOut(clamp01(bAge / Math.max(0.02, BB.fadeIn)));
      const flick = 1 + BB.flicker * Math.sin(t * 23 + sp.phase) * Math.sin(t * 13 + i);
      sp.position.set(0, 0);
      const a = sp.rotation + this.crystalRig.rotation;
      const dx = Math.sin(a);
      const dy = -Math.cos(a);
      const tx = dx > 1e-4 ? (this.w - this.cx) / dx : dx < -1e-4 ? this.cx / -dx : Infinity;
      const ty = dy > 1e-4 ? (this.h - this.cy) / dy : dy < -1e-4 ? this.cy / -dy : Infinity;
      const rigScale = Math.max(0.5, this.crystalRig.scale.x);
      const maxLen = Math.min(tx, ty) * (BB.edgeMargin ?? 0.86) / rigScale;
      const targetLen = Math.min(H * sp.baseLen * (0.9 + 0.18 * k), maxLen);
      sp.height = targetLen * (0.28 + 0.72 * pop);
      sp.width = sp.baseW * (0.65 + 0.35 * pop) * (0.9 + 0.2 * k);
      sp.alpha = Math.min(1, sp.baseAlpha * pop * flick * rayFade);
    }
    for (let i = 0; i < this.facetRays.length; i++) {
      const ray = this.facetRays[i];
      const spec = ray.spec;
      const age = t - spec.startTime;
      if (age < 0 || rayFade <= 0) {
        ray.visible = false;
        continue;
      }
      ray.visible = true;
      const colDur = FR.collapseDuration ?? 0.22;
      const colAge = t - (ray.collapseAt ?? Infinity);
      if (colAge >= colDur) {
        ray.visible = false;
        continue;
      }
      const colK = colAge > 0 ? 1 - easeIn(clamp01(colAge / colDur)) : 1;
      const shoot = easeOut(clamp01(age / FR.attack));
      const flick = 1 + FR.flicker * Math.sin(t * 31 + i * 1.7) * Math.sin(t * 17 + i);
      const len = H * spec.length * (0.18 + 0.82 * shoot) * (1 + FR.grow * k) * colK;
      ray.position.set(spec.x * H, spec.y * H);
      ray.soft.height = len;
      ray.sharp.height = len;
      const wb = ray.soft.texture._widthBoost || 1;
      ray.soft.width = spec.width * wb * (0.55 + 0.45 * shoot) * (0.85 + 0.25 * k) * (0.25 + 0.75 * colK);
      ray.sharp.width = spec.width * wb * 0.28 * (0.7 + 0.3 * shoot) * colK;
      const a = spec.alpha * shoot * flick * rayFade * colK;
      ray.soft.alpha = Math.min(1, a * 0.72);
      ray.sharp.alpha = Math.min(1, a);
      ray.flare.visible = false;
      ray.hot.visible = false;
    }

    // 4. Свечение
    const G = C.glow;
    const gk = easeIn(k);
    const pulse = 1 + G.pulse * Math.sin(t * 18) * k;
    const gr = this.crystalH * lerp(G.radiusStart, G.radiusEnd, gk) * (after ? 1.8 : 1);
    this.glowOuter.width = this.glowOuter.height = gr * 2.6;
    this.glowInner.width = this.glowInner.height = gr * 1.3;
    this.glowOuter.tint = G.color;
    this.glowInner.tint = G.hotColor;
    const gA = lerp(G.alphaStart, G.alphaEnd, gk) * clamp01(t / C.time.crystalIn) * pulse;
    this.glowOuter.alpha = Math.min(1, gA * 0.75) * (1 - outK);
    this.glowInner.alpha = Math.min(1, gA) * (1 - outK);

    // 5. Кристалл + наклон и тряска на общем crystalRig
    const cIn = clamp01(t / T.crystalIn);
    this.crystal.alpha = cIn * (after ? 0 : 1);
    const cgWin = C.crystal.endGlowWindow ?? 0.7;
    const cgU = clamp01((t - (buildupEnd - cgWin)) / Math.max(0.05, cgWin));
    this.crystalGlow.alpha = after ? 0 : (C.crystal.endGlow ?? 0.65) * easeIn(cgU) * cIn;
    this.updateEyes(t, buildupEnd, after);
    this.updateShatter(t, shockStart, flashFull);
    this.backGlow.alpha = cIn * (after ? 0 : 0.45) * (0.4 + 0.6 * k);
    this.backGlow.width = this.backGlow.height = this.crystalH * 1.35;
    this.backGlow.tint = C.glow.color;
    const amp = lerp(C.crystal.shakeStart, C.crystal.shakeEnd, easeIn(k));
    const ph = t * C.crystal.shakeFreq * Math.PI * 2;
    const j = C.crystal.shakeJitter;
    const sx = Math.sin(ph) * (1 - j) + (Math.random() * 2 - 1) * j;
    const sy = Math.sin(ph * 1.31 + 1.7) * (1 - j) + (Math.random() * 2 - 1) * j;
    this.crystal.position.set(0, 0);
    if (!after) {
      this.shatterOx = sx * amp;
      this.shatterOy = sy * amp;
    }
    this.crystalRig.position.set(this.cx + (this.shatterOx || 0), this.cy + (this.shatterOy || 0));
    // Keep the rig tilt and scale from the explosion moment so shards do not pop.
    const rigT = after ? buildupEnd : t;
    const rigK = clamp01(rigT / buildupEnd);
    const rigPh = rigT * C.crystal.shakeFreq * Math.PI * 2;
    const tiltDeg = sampleTilt(C.tilt.keys, rigT) + C.tilt.wobble * Math.sin(rigPh * 0.37) * (0.35 + 0.65 * rigK);
    this.crystalRig.rotation = tiltDeg * Math.PI / 180;
    const zAmp = lerp(C.crystal.zoomStart, C.crystal.zoomEnd, easeIn(rigK));
    const zPh = rigT * C.crystal.zoomFreq * Math.PI * 2;
    const zj = C.crystal.zoomJitter;
    const sz = Math.sin(zPh + 0.9) * (1 - zj) + Math.sin(zPh * 1.73 + 2.1) * zj;
    const pbK = easeOut(clamp01((rigT - packBase) / Math.max(0.05, BB.pullBackTime || 0.28)));
    this.crystalRig.scale.set((1 + sz * zAmp) * (1 - (BB.pullBack || 0) * pbK));
    // общая тряска сцены усиливается к кульминации
    const sceneAmp = amp * 0.35;
    const cov = this.cover || { x: 0, y: 0 };
    this.portal.position.set(cov.x + (Math.random() - 0.5) * sceneAmp, cov.y + (Math.random() - 0.5) * sceneAmp);

    // 6. Молнии — связи появляются вслед за лучами и потрескивают до взрыва
    this.updateBolts(dt, t, k, after);

    // 7. Ударная волна
    const S = C.shockwave;
    if (after && t < shockStart + T.shockwave + 0.1) {
      const sk = clamp01((t - shockStart) / T.shockwave);
      const rr = lerp(this.crystalH * 0.15, this.diag * S.endRadiusRatio, sk);
      this.ring.width = this.ring.height = rr * 2;
      this.ring.alpha = 1 - sk;
      this.ring2.width = this.ring2.height = rr * 1.2;
      this.ring2.alpha = (1 - sk) * 0.8;
      // кристалл «взрывается» светом
      this.glowInner.alpha = 1;
    } else {
      this.ring.alpha = 0;
      this.ring2.alpha = 0;
    }

    // 8. Белая вспышка
    let fa = 0;
    if (t >= flashStart && t < flashFull) fa = (t - flashStart) / T.flashIn;
    else if (t >= flashFull && t < flashHoldEnd) fa = 1;
    else if (t >= flashHoldEnd && t < flashEnd) fa = 1 - easeOut((t - flashHoldEnd) / T.flashOut);
    this.flash.alpha = clamp01(fa);
    this.updateBuckle(t, shockStart, end);

    if (t >= end) {
      const done = this.onComplete;
      const skipped = !!this.skipped;
      this.onComplete = null;
      this.reset();
      if (done) done({ skipped });
    }
  }
}
