// nabil.ami.bd: the line (Chapter IV · The automation)
// gsap core + ScrollTrigger (cdnjs 3.12.5) are the only libraries.

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const HAS_GSAP = typeof window.gsap !== 'undefined';

// Shared heat vocabulary (family spec 1.3a): status text -> cold | heating | forged.
function heatOf(status) {
  if (!status) return 'forged';
  if (/in (progress|development|revision)|prepar(ing|ation)|draft|prototyp|building|wip|under review|submitted/i.test(status)) return 'heating';
  if (/archiv|retired|deprecated|planning|planned|upcoming|idea/i.test(status)) return 'cold';
  return 'forged';
}
// Journey dates: an open end ("Present", "Expected") is still on the anvil.
function heatOfDates(dates) {
  return /present|expected/i.test(dates) ? 'heating' : 'forged';
}

// Scroll progress rail (one rAF per frame)
(function scrollProgress() {
  const bar = document.getElementById('scroll-indicator');
  if (!bar) return;
  let ticking = false;
  function update() {
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? (window.scrollY / docHeight) * 100 : 0;
    bar.style.height = `${pct}%`;
    ticking = false;
  }
  window.addEventListener('scroll', () => {
    if (!ticking) { requestAnimationFrame(update); ticking = true; }
  }, { passive: true });
  update();
})();

// Loader: the name letters warm to purple, then the curtain lifts (max ~1.2s). Skipped under reduced motion.
(function loader() {
  const loading = document.getElementById('loading');
  if (!loading) return;
  if (REDUCED || !HAS_GSAP) { loading.style.display = 'none'; return; }
  const glows = [...document.querySelectorAll('.loading-text span')];
  const tl = gsap.timeline({ onComplete: () => { loading.style.display = 'none'; } });
  glows.forEach((el, i) => {
    tl.to(el, { color: '#EDE7DA', duration: .18 }, i * .12);
    tl.add(() => el.classList.add('is-warm'), .3 + i * .12);
  });
  tl.to(loading, { opacity: 0, duration: .4, ease: 'power2.out' }, .8);
})();

// Reveals: armed only for elements below the fold at load (family rule 1.4.2), never re-hidden.
(function reveals() {
  if (REDUCED || !HAS_GSAP || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  const targets = [
    ...document.querySelectorAll('#about-img, #about-text, .journey-card, .reveal-section, .project-card, .upcoming-card, .github-stat-card, .ln-head, #blog .ln-blog, .ln-contact__info, .ln-form')
  ];
  const fold = window.innerHeight;
  targets.forEach((el) => {
    if (el.getBoundingClientRect().top < fold) return; // already in view: shown as is
    gsap.from(el, {
      opacity: 0,
      y: el.matches('.project-card, .upcoming-card, .journey-card') ? 16 : 32,
      duration: .7,
      ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 88%', toggleActions: 'play none none none', once: true }
    });
  });
  // Layout shifts below the fold (GitHub stats resolving, fonts) move every trigger: keep them in sync.
  if ('ResizeObserver' in window) {
    let t = 0;
    new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => ScrollTrigger.refresh(), 120); }).observe(document.body);
  }
})();

// HERO SECTION LINE WAVES BACKGROUND
function initLineWaves(containerId, options = {}) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const {
    speed = 0.3,
    innerLineCount = 32.0,
    outerLineCount = 40.0,
    warpIntensity = 1.0,
    rotation = -23,
    edgeFadeWidth = 0.0,
    colorCycleSpeed = 1.0,
    brightness = 0.2,
    color1 = '#1DCD9F',
    color2 = '#1DCD9F',
    color3 = '#1DCD9F',
    enableMouseInteraction = true,
    mouseInfluence = 2.0
  } = options;

  function hexToVec3(hex) {
    const h = hex.replace('#', '');
    return [
      parseInt(h.slice(0, 2), 16) / 255,
      parseInt(h.slice(2, 4), 16) / 255,
      parseInt(h.slice(4, 6), 16) / 255
    ];
  }

  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;display:block;';
  container.appendChild(canvas);

  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false });
  if (!gl) return;

  const vertexShaderSrc = `
    attribute vec2 aPosition;
    void main() {
      gl_Position = vec4(aPosition, 0.0, 1.0);
    }
  `;

  const fragmentShaderSrc = `
    precision highp float;

    uniform float uTime;
    uniform vec2 uResolution;
    uniform float uSpeed;
    uniform float uInnerLines;
    uniform float uOuterLines;
    uniform float uWarpIntensity;
    uniform float uRotation;
    uniform float uEdgeFadeWidth;
    uniform float uColorCycleSpeed;
    uniform float uBrightness;
    uniform vec3 uColor1;
    uniform vec3 uColor2;
    uniform vec3 uColor3;
    uniform vec2 uMouse;
    uniform float uMouseInfluence;
    uniform bool uEnableMouse;

    #define HALF_PI 1.5707963

    float hashF(float n) {
      return fract(sin(n * 127.1) * 43758.5453123);
    }

    float smoothNoise(float x) {
      float i = floor(x);
      float f = fract(x);
      float u = f * f * (3.0 - 2.0 * f);
      return mix(hashF(i), hashF(i + 1.0), u);
    }

    float displaceA(float coord, float t) {
      float result = sin(coord * 2.123) * 0.2;
      result += sin(coord * 3.234 + t * 4.345) * 0.1;
      result += sin(coord * 0.589 + t * 0.934) * 0.5;
      return result;
    }

    float displaceB(float coord, float t) {
      float result = sin(coord * 1.345) * 0.3;
      result += sin(coord * 2.734 + t * 3.345) * 0.2;
      result += sin(coord * 0.189 + t * 0.934) * 0.3;
      return result;
    }

    vec2 rotate2D(vec2 p, float angle) {
      float c = cos(angle);
      float s = sin(angle);
      return vec2(p.x * c - p.y * s, p.x * s + p.y * c);
    }

    void main() {
      vec2 coords = gl_FragCoord.xy / uResolution;
      coords = coords * 2.0 - 1.0;
      coords.x *= uResolution.x / uResolution.y;
      coords = rotate2D(coords, uRotation);

      float halfT = uTime * uSpeed * 0.5;
      float fullT = uTime * uSpeed;

      float mouseWarp = 0.0;
      if (uEnableMouse) {
        vec2 mPos = rotate2D(uMouse * 2.0 - 1.0, uRotation);
        mPos.x *= uResolution.x / uResolution.y;
        float mDist = length(coords - mPos);
        mouseWarp = uMouseInfluence * exp(-mDist * mDist * 4.0);
      }

      float warpAx = coords.x + displaceA(coords.y, halfT) * uWarpIntensity + mouseWarp;
      float warpAy = coords.y - displaceA(coords.x * cos(fullT) * 1.235, halfT) * uWarpIntensity;
      float warpBx = coords.x + displaceB(coords.y, halfT) * uWarpIntensity + mouseWarp;
      float warpBy = coords.y - displaceB(coords.x * sin(fullT) * 1.235, halfT) * uWarpIntensity;

      vec2 fieldA = vec2(warpAx, warpAy);
      vec2 fieldB = vec2(warpBx, warpBy);
      vec2 blended = mix(fieldA, fieldB, mix(fieldA, fieldB, 0.5));

      float fadeTop = smoothstep(uEdgeFadeWidth, uEdgeFadeWidth + 0.4, blended.y);
      float fadeBottom = smoothstep(-uEdgeFadeWidth, -(uEdgeFadeWidth + 0.4), blended.y);
      float vMask = 1.0 - max(fadeTop, fadeBottom);

      float tileCount = mix(uOuterLines, uInnerLines, vMask);
      float scaledY = blended.y * tileCount;
      float nY = smoothNoise(abs(scaledY));

      float ridge = pow(
        step(abs(nY - blended.x) * 2.0, HALF_PI) * cos(2.0 * (nY - blended.x)),
        5.0
      );

      float lines = 0.0;
      for (float i = 1.0; i < 3.0; i += 1.0) {
        lines += pow(max(fract(scaledY), fract(-scaledY)), i * 2.0);
      }

      float pattern = vMask * lines;

      float cycleT = fullT * uColorCycleSpeed;
      float rChannel = (pattern + lines * ridge) * (cos(blended.y + cycleT * 0.234) * 0.5 + 1.0);
      float gChannel = (pattern + vMask * ridge) * (sin(blended.x + cycleT * 1.745) * 0.5 + 1.0);
      float bChannel = (pattern + lines * ridge) * (cos(blended.x + cycleT * 0.534) * 0.5 + 1.0);

      vec3 col = (rChannel * uColor1 + gChannel * uColor2 + bChannel * uColor3) * uBrightness;
      float alpha = clamp(length(col), 0.0, 1.0);

      gl_FragColor = vec4(col, alpha);
    }
  `;

  function createShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  const vs = createShader(gl.VERTEX_SHADER, vertexShaderSrc);
  const fs = createShader(gl.FRAGMENT_SHADER, fragmentShaderSrc);
  if (!vs || !fs) return;

  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('Program link error:', gl.getProgramInfoLog(program));
    return;
  }
  gl.useProgram(program);

  // Fullscreen quad
  const quadVerts = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);

  const aPosition = gl.getAttribLocation(program, 'aPosition');
  gl.enableVertexAttribArray(aPosition);
  gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);

  // Uniform locations
  const uTimeLoc = gl.getUniformLocation(program, 'uTime');
  const uResLoc = gl.getUniformLocation(program, 'uResolution');
  const uSpeedLoc = gl.getUniformLocation(program, 'uSpeed');
  const uInnerLoc = gl.getUniformLocation(program, 'uInnerLines');
  const uOuterLoc = gl.getUniformLocation(program, 'uOuterLines');
  const uWarpLoc = gl.getUniformLocation(program, 'uWarpIntensity');
  const uRotLoc = gl.getUniformLocation(program, 'uRotation');
  const uFadeLoc = gl.getUniformLocation(program, 'uEdgeFadeWidth');
  const uCycleLoc = gl.getUniformLocation(program, 'uColorCycleSpeed');
  const uBrightLoc = gl.getUniformLocation(program, 'uBrightness');
  const uC1Loc = gl.getUniformLocation(program, 'uColor1');
  const uC2Loc = gl.getUniformLocation(program, 'uColor2');
  const uC3Loc = gl.getUniformLocation(program, 'uColor3');
  const uMouseLoc = gl.getUniformLocation(program, 'uMouse');
  const uMouseInfLoc = gl.getUniformLocation(program, 'uMouseInfluence');
  const uEnableMouseLoc = gl.getUniformLocation(program, 'uEnableMouse');

  // Set static uniforms
  const rotRad = (rotation * Math.PI) / 180;
  gl.uniform1f(uSpeedLoc, speed);
  gl.uniform1f(uInnerLoc, innerLineCount);
  gl.uniform1f(uOuterLoc, outerLineCount);
  gl.uniform1f(uWarpLoc, warpIntensity);
  gl.uniform1f(uRotLoc, rotRad);
  gl.uniform1f(uFadeLoc, edgeFadeWidth);
  gl.uniform1f(uCycleLoc, colorCycleSpeed);
  gl.uniform1f(uBrightLoc, brightness);
  gl.uniform3fv(uC1Loc, hexToVec3(color1));
  gl.uniform3fv(uC2Loc, hexToVec3(color2));
  gl.uniform3fv(uC3Loc, hexToVec3(color3));
  gl.uniform1f(uMouseInfLoc, mouseInfluence);
  gl.uniform1i(uEnableMouseLoc, enableMouseInteraction ? 1 : 0);

  gl.clearColor(0, 0, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  let currentMouse = [0.5, 0.5];
  let targetMouse = [0.5, 0.5];

  function handleMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    targetMouse = [
      (e.clientX - rect.left) / rect.width,
      1.0 - (e.clientY - rect.top) / rect.height
    ];
  }

  function handleMouseLeave() {
    targetMouse = [0.5, 0.5];
  }

  if (enableMouseInteraction) {
    canvas.addEventListener('mousemove', handleMouseMove);
    canvas.addEventListener('mouseleave', handleMouseLeave);
  }

  function resize() {
    const w = container.clientWidth || container.offsetWidth || window.innerWidth;
    const h = container.clientHeight || container.offsetHeight || window.innerHeight;
    canvas.width = w;
    canvas.height = h;
    gl.viewport(0, 0, w, h);
    gl.uniform2f(uResLoc, w, h);
  }

  window.addEventListener('resize', resize);

  let animationFrameId = null;
  let visible = true;

  function render(time) {
    if (!visible) { animationFrameId = null; return; }
    animationFrameId = requestAnimationFrame(render);
    gl.uniform1f(uTimeLoc, time * 0.001);

    if (enableMouseInteraction) {
      currentMouse[0] += 0.05 * (targetMouse[0] - currentMouse[0]);
      currentMouse[1] += 0.05 * (targetMouse[1] - currentMouse[1]);
      gl.uniform2f(uMouseLoc, currentMouse[0], currentMouse[1]);
    }

    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // Ensure layout is settled before first render
  requestAnimationFrame(() => {
    resize();
    animationFrameId = requestAnimationFrame(render);
  });

  // Only draw while the hero is on screen.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      if (visible && animationFrameId === null) animationFrameId = requestAnimationFrame(render);
    }).observe(container);
  }

  return {
    destroy: () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', resize);
      if (enableMouseInteraction) {
        canvas.removeEventListener('mousemove', handleMouseMove);
        canvas.removeEventListener('mouseleave', handleMouseLeave);
      }
      if (container.contains(canvas)) {
        container.removeChild(canvas);
      }
    }
  };
}


// Hero line waves: the site's signature backdrop (kept, retuned to the purple temper; off under reduced motion).
if (!REDUCED) {
  initLineWaves('line-waves-container', {
    speed: 0.22,
    innerLineCount: 32,
    outerLineCount: 36,
    warpIntensity: 1.0,
    rotation: -45,
    brightness: 0.16,
    color1: '#B98BC6',
    color2: '#8A90A0',
    color3: '#B98BC6',
    enableMouseInteraction: true,
    mouseInfluence: 2.0
  });
}

// The conveyor: wires drawn between node ports, like an n8n canvas made of forge steel.
// A run is a [data-conveyor-run] wrapper (projects -> upcoming) or a lone [data-conveyor] list (journey).
(function conveyor() {
  const SVGNS = 'http://www.w3.org/2000/svg';
  const PORT_Y = 42;  // port centre, level with the stamp
  const R = 10;       // corner radius for orthogonal wires

  // Apply the heat vocabulary from each node's stated status.
  document.querySelectorAll('.cv-node[data-status]').forEach((node) => {
    const inJourney = !!node.closest('#journey');
    const heat = inJourney ? heatOfDates(node.dataset.status) : heatOf(node.dataset.status);
    node.classList.remove('is-cold', 'is-heating', 'is-forged');
    node.classList.add(`is-${heat}`);
    const pill = node.querySelector('.gs-pill');
    if (pill) { pill.classList.remove('is-cold', 'is-heating', 'is-forged'); pill.classList.add(`is-${heat}`); }
  });

  const roots = [
    ...document.querySelectorAll('[data-conveyor-run]'),
    ...[...document.querySelectorAll('[data-conveyor]')].filter((el) => !el.closest('[data-conveyor-run]'))
  ];
  if (!roots.length) return;
  document.documentElement.classList.add('cv-ready');

  // Offsets ignore transforms, so wires sit where nodes land, even mid-reveal.
  function offsetIn(el, root) {
    let x = 0, y = 0, n = el;
    while (n && n !== root) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight };
  }

  // Orthogonal polyline with rounded corners.
  function ortho(pts) {
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const [px, py] = pts[i - 1], [cx, cy] = pts[i], [nx, ny] = pts[i + 1];
      const r1 = Math.min(R, Math.hypot(cx - px, cy - py) / 2), r2 = Math.min(R, Math.hypot(nx - cx, ny - cy) / 2);
      const r = Math.min(r1, r2);
      const ax = cx - Math.sign(cx - px) * r, ay = cy - Math.sign(cy - py) * r;
      const bx = cx + Math.sign(nx - cx) * r, by = cy + Math.sign(ny - cy) * r;
      d += ` L${ax} ${ay} Q${cx} ${cy} ${bx} ${by}`;
    }
    const last = pts[pts.length - 1];
    return d + ` L${last[0]} ${last[1]}`;
  }

  function gutterOf(node) {
    const list = node.closest('.cv');
    const pad = list ? parseFloat(getComputedStyle(list).paddingLeft) : 0;
    return pad > 0 ? pad / 2 : 24;
  }

  function draw(root) {
    root.querySelectorAll(':scope > .cv-wires, :scope > .cv-dot').forEach((el) => el.remove());
    const nodes = [...root.querySelectorAll('.cv-node')];
    if (!nodes.length) return;
    const svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('class', 'cv-wires');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('width', root.offsetWidth);
    svg.setAttribute('height', root.offsetHeight);
    const box = nodes.map((n) => offsetIn(n, root));
    const paths = [];

    nodes.forEach((node, i) => {
      const N = box[i], g = gutterOf(node);
      const inX = N.x, inY = N.y + PORT_Y;
      let pts;
      if (i === 0) {
        // the line's input: from above when stacked, from the left on a grid row
        const stacked = nodes.length > 1 && Math.abs(box[1].x - N.x) < 2;
        pts = stacked ? [[N.x - g, Math.max(0, N.y - 24)], [N.x - g, inY], [inX, inY]] : [[N.x - 24, inY], [inX, inY]];
      } else {
        const P = box[i - 1], outX = P.x + P.w, outY = P.y + PORT_Y;
        if (N.x >= outX - 1 && Math.abs(N.y - P.y) < P.h) {
          // next node to the right: a smooth curve port to port
          const dx = Math.max(16, (inX - outX) / 2);
          paths.push({ d: `M${outX} ${outY} C${outX + dx} ${outY} ${inX - dx} ${inY} ${inX} ${inY}`, heat: heatClass(node) });
          return;
        } else if (Math.abs(N.x - P.x) < 2) {
          // stacked: the wire runs down the left gutter and steps into each port
          pts = [[N.x - g, P.y + PORT_Y], [N.x - g, inY], [inX, inY]];
        } else {
          // wrap to the next row: out, down under the row, back along the gutter, into the port
          const y = P.y + P.h + 24;
          pts = [[outX, outY], [outX + 16, outY], [outX + 16, y], [N.x - g, y], [N.x - g, inY], [inX, inY]];
        }
      }
      paths.push({ d: ortho(pts), heat: heatClass(node) });
    });

    paths.forEach(({ d, heat }) => {
      const p = document.createElementNS(SVGNS, 'path');
      p.setAttribute('d', d);
      p.setAttribute('class', `is-${heat}`);
      svg.appendChild(p);
      if (heat === 'heating' && !REDUCED) {
        const dot = document.createElement('span');
        dot.className = 'cv-dot';
        dot.setAttribute('aria-hidden', 'true');
        dot.style.offsetPath = `path('${d}')`;
        root.appendChild(dot);
      }
    });
    root.insertBefore(svg, root.firstChild);
  }

  function heatClass(node) {
    return node.classList.contains('is-heating') ? 'heating' : node.classList.contains('is-cold') ? 'cold' : 'forged';
  }

  roots.forEach((root) => {
    let raf = 0;
    const redraw = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => draw(root)); };
    redraw();
    if ('ResizeObserver' in window) new ResizeObserver(redraw).observe(root);
    else window.addEventListener('resize', redraw);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(redraw);
    // the travelling dots run only while their wires are on screen
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        entries.forEach((e) => root.classList.toggle('in-view', e.isIntersecting));
      }).observe(root);
    }
  });
})();

// Contact Form Functionality
document.addEventListener('DOMContentLoaded', function() {
  const contactForm = document.getElementById('contactForm');
  const submitBtn = document.getElementById('submitBtn');
  const submitText = document.getElementById('submitText');
  const submitLoading = document.getElementById('submitLoading');
  const formMessage = document.getElementById('formMessage');
  const messageText = document.getElementById('messageText');
  const messageInput = document.getElementById('message');

  // Gibberish detection functions
  function detectGibberish(text) {
    const errors = [];
    
    // Remove extra whitespace and normalize
    const cleanText = text.trim().replace(/\s+/g, ' ');
    

    
    // 1. Check minimum length
    if (cleanText.length < 10) {
      errors.push('Message must be at least 10 characters long');
    }
    
    // 2. Check minimum word count
    const words = cleanText.split(' ').filter(word => word.length > 0);
    if (words.length < 3) {
      errors.push('Message must contain at least 3 words');
    }
    
    // 3. Check for excessive character repetition (e.g., "aaaaaa", "!!!!!!")
    const charRepetition = /(.)\1{4,}/g;
    if (charRepetition.test(cleanText)) {
      errors.push('Message contains too many repeated characters');
    }
    
    // 4. Check for excessive word repetition
    const wordCounts = {};
    words.forEach(word => {
      const cleanWord = word.toLowerCase().replace(/[^\w]/g, '');
      if (cleanWord.length > 2) {
        wordCounts[cleanWord] = (wordCounts[cleanWord] || 0) + 1;
      }
    });
    
    const repeatedWords = Object.entries(wordCounts).filter(([word, count]) => count > 2);
    if (repeatedWords.length > 0) {
      errors.push('Message contains too many repeated words');
    }
    
    // 5. Check for random character sequences (e.g., "asdfgh", "qwerty")
    const randomPatterns = [
      /asdfgh/i, /qwerty/i, /zxcvbn/i, /123456/i, /abcdef/i,
      /[!@#$%^&*]{3,}/
    ];
    
    for (const pattern of randomPatterns) {
      if (pattern.test(cleanText)) {
        errors.push('Message contains random character sequences');
        break;
      }
    }
    
    // 5.5. Check for consecutive numbers (but allow normal text)
    const consecutiveNumbers = /[0-9]{4,}/;
    if (consecutiveNumbers.test(cleanText)) {
      errors.push('Message contains random number sequences');
    }
    
    // 6. Check for meaningful content (at least some words with 3+ characters)
    const meaningfulWords = words.filter(word => word.length >= 3);
    if (meaningfulWords.length < 2) {
      errors.push('Message must contain meaningful words (3+ characters)');
    }
    
    // 7. Check for excessive punctuation
    const punctuationCount = (cleanText.match(/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/g) || []).length;
    if (punctuationCount > cleanText.length * 0.3) {
      errors.push('Message contains too much punctuation');
    }
    
    // 8. Check for all caps (shouting)
    const upperCaseWords = words.filter(word => word === word.toUpperCase() && word.length > 2);
    if (upperCaseWords.length > words.length * 0.5) {
      errors.push('Please avoid typing in all capital letters');
    }
    
    return {
      isValid: errors.length === 0,
      errors: errors
    };
  }

  // Real-time validation
  if (messageInput) {
    let validationTimeout;
    
    messageInput.addEventListener('input', function() {
      clearTimeout(validationTimeout);
      
      validationTimeout = setTimeout(() => {
        const validation = detectGibberish(this.value);
        const messageContainer = this.parentElement;
        
        // Remove existing validation messages
        const existingError = messageContainer.querySelector('.validation-error');
        if (existingError) {
          existingError.remove();
        }
        
        // Remove existing validation classes
        this.classList.remove('border-red-500', 'border-green-500');
        
        if (this.value.trim() === '') {
          return; // Don't show validation for empty field
        }
        
        if (!validation.isValid) {
          this.classList.add('border-red-500');
          const errorDiv = document.createElement('div');
          errorDiv.className = 'validation-error';
          errorDiv.innerHTML = validation.errors.join('<br>');
          messageContainer.appendChild(errorDiv);
          
          // Auto-remove error message after 4 seconds
          setTimeout(() => {
            if (errorDiv.parentNode) {
              errorDiv.remove();
            }
          }, 2500);
        } else {
          this.classList.add('border-green-500');
          const successDiv = document.createElement('div');
          successDiv.className = 'validation-success';
          successDiv.textContent = 'Message looks good!';
          messageContainer.appendChild(successDiv);
          
          // Auto-remove success message after 3 seconds
          setTimeout(() => {
            if (successDiv.parentNode) {
              successDiv.remove();
            }
          }, 1500);
        }
      }, 500); // Debounce validation
    });
    
    // Clear validation on focus
    messageInput.addEventListener('focus', function() {
      const existingError = this.parentElement.querySelector('.validation-error');
      const existingSuccess = this.parentElement.querySelector('.validation-success');
      if (existingError) existingError.remove();
      if (existingSuccess) existingSuccess.remove();
      this.classList.remove('border-red-500', 'border-green-500');
    });
  }

  if (contactForm) {
    contactForm.addEventListener('submit', async function(e) {
      e.preventDefault();
      
      // Show loading state
      submitBtn.disabled = true;
      submitText.classList.add('hidden');
      submitLoading.classList.remove('hidden');
      
      // Get form data
      const formData = new FormData(contactForm);
      
      // Validate message before submission
      const message = formData.get('message');
      const validation = detectGibberish(message);
      
      if (!validation.isValid) {
        showMessage(`Please fix the following issues:<br>${validation.errors.join('<br>')}`, 'error');
        // Reset button state
        submitBtn.disabled = false;
        submitText.classList.remove('hidden');
        submitLoading.classList.add('hidden');
        return;
      }
      const data = {
        firstName: formData.get('firstName'),
        lastName: formData.get('lastName'),
        email: formData.get('email'),
        subject: formData.get('subject'),
        message: formData.get('message')
      };

      try {
        // Option 1: Using Formspree (you need to create your own endpoint)
        // Replace 'YOUR_FORMSPREE_ENDPOINT' with your actual Formspree endpoint
        const response = await fetch('https://formspree.io/f/mjkrlgar', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(data)
        });

        if (response.ok) {
          showMessage('Thank you! Your message has been sent successfully. I\'ll get back to you soon!', 'success');
          contactForm.reset();
        } else {
          throw new Error('Failed to send message');
        }
      } catch (error) {
        console.error('Error:', error);
        
        // Fallback: Send email directly (this will open user's email client)
        const emailSubject = encodeURIComponent(`Portfolio Contact: ${data.subject}`);
        const emailBody = encodeURIComponent(`
Name: ${data.firstName} ${data.lastName}
Email: ${data.email}
Subject: ${data.subject}

Message:
${data.message}
        `);
        
        const mailtoLink = `mailto:ann.n.nabil@gmail.com?subject=${emailSubject}&body=${emailBody}`;
        
        showMessage(`Form submission failed. <a href="${mailtoLink}">Click here to send email directly</a> or try again later.`, 'error');
      } finally {
        // Reset button state
        submitBtn.disabled = false;
        submitText.classList.remove('hidden');
        submitLoading.classList.add('hidden');
      }
    });
  }

  function showMessage(text, type) {
    messageText.innerHTML = text;
    formMessage.className = `ln-msg ${type === 'success' ? 'is-success' : 'is-error'}`;
    formMessage.classList.remove('hidden');
    
    // Auto-hide message after 8 seconds
    setTimeout(() => {
      formMessage.classList.add('hidden');
    }, 8000);
  }
});

// Image lazy-loader (for any img[data-src])
document.addEventListener('DOMContentLoaded', function() {
  const lazyImages = document.querySelectorAll('img[data-src]');
  if (!lazyImages.length || !('IntersectionObserver' in window)) return;
  const imageObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const img = entry.target;
        img.src = img.dataset.src;
        img.classList.add('loaded');
        observer.unobserve(img);
      }
    });
  });
  lazyImages.forEach(img => imageObserver.observe(img));
});

// GitHub API Integration
document.addEventListener('DOMContentLoaded', function() {
  const username = 'nabil0x';
  const endpoints = {
    user: `https://api.github.com/users/${username}`,
    repos: `https://api.github.com/users/${username}/repos`,
    activity: `https://api.github.com/users/${username}/events`
  };
  const live = document.getElementById('githubLive');
  const unavailable = document.getElementById('githubUnavailable');
  const stats = document.getElementById('githubStats');

  function setStat(id, value) {
    const el = document.getElementById(id);
    el.textContent = value;
    el.classList.remove('is-loading');
  }

  // Rate-limited or offline: one honest line instead of permanent placeholders.
  function showUnavailable() {
    if (live) live.hidden = true;
    if (unavailable) unavailable.hidden = false;
  }

  async function fetchGitHubData() {
    try {
      const [userResponse, reposResponse] = await Promise.all([
        fetch(endpoints.user),
        fetch(endpoints.repos)
      ]);
      if (!userResponse.ok || !reposResponse.ok) throw new Error(`GitHub API ${userResponse.status}/${reposResponse.status}`);

      const userData = await userResponse.json();
      const reposData = await reposResponse.json();

      setStat('githubRepos', userData.public_repos);
      setStat('githubFollowers', userData.followers);
      setStat('githubStars', reposData.reduce((sum, repo) => sum + repo.stargazers_count, 0));

      // Recent commits (last 30 days)
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      try {
        const commitsResponse = await fetch(`https://api.github.com/search/commits?q=author:${username}+committer-date:>${thirtyDaysAgo.toISOString().split('T')[0]}`);
        if (commitsResponse.ok) {
          const commitsData = await commitsResponse.json();
          setStat('githubCommits', commitsData.total_count);
        } else {
          setStat('githubCommits', '—');
        }
      } catch (e) {
        setStat('githubCommits', '—');
      }
      stats.removeAttribute('aria-busy');

      loadGitHubActivity();
      loadGitHubLanguages(reposData);
    } catch (error) {
      console.error('Error fetching GitHub data:', error);
      showUnavailable();
    }
  }

  async function loadGitHubActivity() {
    const activityContainer = document.getElementById('githubActivity');
    try {
      const response = await fetch(endpoints.activity);
      if (!response.ok) throw new Error(`GitHub API ${response.status}`);
      const activityData = await response.json();
      activityContainer.innerHTML = '';
      activityData.slice(0, 5).forEach(event => activityContainer.appendChild(createActivityItem(event)));
      if (!activityContainer.children.length) activityContainer.innerHTML = '<p class="ln-feed__loading">No public activity yet.</p>';
    } catch (error) {
      console.error('Error loading GitHub activity:', error);
      showUnavailable();
    } finally {
      activityContainer.removeAttribute('aria-busy');
    }
  }

  function createActivityItem(event) {
    const item = document.createElement('div');
    item.className = 'ln-act';
    const repoName = event.repo?.name || 'Unknown Repository';
    const createdAt = new Date(event.created_at).toLocaleDateString();
    let icon, text;
    switch (event.type) {
      case 'PushEvent': icon = 'fas fa-code'; text = `Pushed to ${repoName}`; break;
      case 'CreateEvent': icon = 'fas fa-plus'; text = `Created ${repoName}`; break;
      case 'ForkEvent': icon = 'fas fa-code-branch'; text = `Forked ${repoName}`; break;
      case 'WatchEvent': icon = 'fas fa-star'; text = `Starred ${repoName}`; break;
      default: icon = 'fas fa-circle'; text = `Activity in ${repoName}`;
    }
    item.innerHTML = `
      <span class="gs-stamp" aria-hidden="true"><i class="${icon}"></i></span>
      <div><p class="ln-act__t"></p><p class="ln-act__d"></p></div>
      <a class="ln-act__a" target="_blank"><i class="fas fa-external-link-alt" aria-hidden="true"></i></a>`;
    item.querySelector('.ln-act__t').textContent = text;
    item.querySelector('.ln-act__d').textContent = createdAt;
    const link = item.querySelector('.ln-act__a');
    link.href = `https://github.com/${repoName}`;
    link.setAttribute('aria-label', `Open ${repoName} on GitHub`);
    return item;
  }

  function loadGitHubLanguages(reposData) {
    const languageStats = {};
    reposData.forEach(repo => {
      if (repo.language) languageStats[repo.language] = (languageStats[repo.language] || 0) + 1;
    });
    const sortedLanguages = Object.entries(languageStats).sort(([, a], [, b]) => b - a).slice(0, 6);
    const languagesContainer = document.getElementById('githubLanguages');
    languagesContainer.innerHTML = '';
    sortedLanguages.forEach(([language, count]) => {
      const card = document.createElement('div');
      card.className = 'gs-plate ln-lang';
      card.innerHTML = '<div class="ln-lang__n"></div><div class="ln-lang__c"></div>';
      card.querySelector('.ln-lang__n').textContent = language;
      card.querySelector('.ln-lang__c').textContent = `${count} repositories`;
      languagesContainer.appendChild(card);
    });
    if (sortedLanguages.length) document.getElementById('githubLanguagesWrap').hidden = false;
  }

  fetchGitHubData();
});

// Back to Top Button Functionality
const backToTopButton = document.getElementById('backToTop');
window.addEventListener('scroll', () => {
  backToTopButton.classList.toggle('show', window.scrollY > 300);
}, { passive: true });
backToTopButton.addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' });
});

// Click the progress rail to jump
document.addEventListener('DOMContentLoaded', function() {
  const scrollBar = document.getElementById('scroll-bar');
  if (!scrollBar) return;
  scrollBar.addEventListener('click', function(e) {
    const rect = scrollBar.getBoundingClientRect();
    const percent = (e.clientY - rect.top) / rect.height;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({ top: percent * docHeight, behavior: REDUCED ? 'auto' : 'smooth' });
  });
});
