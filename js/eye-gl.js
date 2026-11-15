/* =========================================================
   Ojo esférico (WebGL)
   La pintura se proyecta sobre una esfera pixel por pixel: al girar, lo del
   centro casi no se deforma y lo del borde se aplasta hasta perderse detrás.
   Ese gradiente es lo que hace leer "bola que gira" (un transform CSS solo
   puede inclinar un plano). Si no hay WebGL devuelve null y queda el ojo CSS.
   ========================================================= */
window.createSphereEye = (canvas, { img, K = 0.44, R1 = null }) => {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, alpha: true });
  if (!gl) return null;

  const VERT = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = vec2(aPos.x, -aPos.y); // y hacia abajo, como en pantalla y en la imagen
      gl_Position = vec4(aPos, 0.0, 1.0);
    }`;

  const FRAG = `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uTex;
    uniform mat3 uMt;      // transpuesta de la rotación de la mirada (mundo → esfera)
    uniform float uK;      // escala del centro: radio de pintura (unidades de imagen) por 90°
    uniform float uPhi1;   // ángulo donde termina el iris (zona rígida)
    uniform float uR1;     // radio de imagen en uPhi1
    uniform float uPhiMax; // ángulo donde llega el borde de la pintura
    uniform float uKs;     // pendiente inicial de la curva externa (empalme C1)
    uniform float uSpin;   // giro de la rueda (scroll), solo la pintura
    uniform float uDilate; // escala de la pupila
    uniform float uPx;     // tamaño de un pixel en unidades uv, para suavizar el borde

    const float HALF_PI = 1.5707963;
    const float R_EDGE = 0.46; // borde de la pintura, antes del fundido a FIELD
    const vec3 FIELD = vec3(0.106, 0.110, 0.078); // #1B1C14, el verde-negro de la mesa
    const vec3 CREAM = vec3(1.0, 0.98, 0.933);

    float glint(vec2 q, vec2 c, float r) { // gradientes de .eye__glint
      float d = length(q - c) / r;
      float core = d < 0.32 ? 0.92 : d < 0.55 ? mix(0.92, 0.35, (d - 0.32) / 0.23) : mix(0.35, 0.0, clamp((d - 0.55) / 0.17, 0.0, 1.0));
      float halo = 0.18 * clamp(1.0 - d, 0.0, 1.0);
      return max(core, halo);
    }

    void main() {
      float r = length(vUv);
      float edge = 1.0 - smoothstep(1.0 - 1.5 * uPx, 1.0, r);
      if (edge <= 0.0) { gl_FragColor = vec4(0.0); return; }

      // Punto de la esfera que se ve en este pixel, en coordenadas del ojo girado.
      vec3 p = vec3(vUv, sqrt(max(0.0, 1.0 - r * r)));
      vec3 l = uMt * p;

      // Azimutal equidistante: continua más allá de 90°, el lado de atrás no se pliega.
      float phi = acos(clamp(l.z, -1.0, 1.0));
      float lr = length(l.xy);
      vec2 dir = lr > 1e-5 ? l.xy / lr : vec2(0.0);
      // Iris rígido (lineal); afuera las escenas se estiran con una Hermite
      // cúbica que empalma la pendiente y frena en el borde: nunca asoma FIELD.
      float rad;
      if (phi <= uPhi1) {
        rad = phi / HALF_PI * uK;
      } else {
        float t = min((phi - uPhi1) / (uPhiMax - uPhi1), 1.0);
        float f = uKs * t + (3.0 - 2.0 * uKs) * t * t + (uKs - 2.0) * t * t * t;
        rad = uR1 + (R_EDGE - uR1) * f;
      }
      vec2 q = dir * rad; // unidades de imagen, centro = 0

      float c = cos(uSpin), s = sin(uSpin);
      vec2 qs = vec2(c * q.x + s * q.y, -s * q.x + c * q.y); // q en coordenadas de la rueda girada
      vec3 col = texture2D(uTex, qs + 0.5).rgb;

      // Fuera de la pintura redonda: el campo oscuro (no asoman las esquinas).
      col = mix(col, FIELD, smoothstep(0.465, 0.485, length(q)));

      // Pupila: tapa el medallón pintado (radio 0,068) con borde suave, como en CSS.
      float pd = length(q) / (0.072 * uDilate);
      float pa = pd < 0.78 ? 1.0 : pd < 0.88 ? mix(1.0, 0.85, (pd - 0.78) / 0.1) : mix(0.85, 0.0, clamp((pd - 0.88) / 0.12, 0.0, 1.0));
      vec3 pc = vec3(0.125, 0.22, 0.302); // #20384D, lapislázuli del medallón
      col = mix(col, pc, pa);

      // Brillo pegado a la pupila (screen): principal arriba a la izquierda + secundario.
      // Usa qs: gira junto con la rueda.
      float g = max(glint(qs, vec2(-0.0284, -0.0378), 0.0247),
                    0.4 * clamp(1.0 - length(qs - vec2(0.0375, 0.0331)) / 0.0094, 0.0, 1.0) * 1.0);
      col = col + g * CREAM * (1.0 - col);

      gl_FragColor = vec4(col * edge, edge);
    }`;

  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(sh)); return null; }
    return sh;
  };
  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  try {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  } catch (e) {
    return null;
  }

  const u = (n) => gl.getUniformLocation(prog, n);
  const uMt = u('uMt'), uK = u('uK'), uSpin = u('uSpin'), uDilate = u('uDilate'), uPx = u('uPx');
  gl.uniform1i(u('uTex'), 0);
  gl.uniform1f(uK, K);
  // Sin R1 el mapeo queda lineal (uPhi1 fuera de alcance).
  const HALF_PI = Math.PI / 2, PHI_MAX = 135 * Math.PI / 180, R_EDGE = 0.46;
  const phi1 = R1 == null ? 1e3 : (R1 / K) * HALF_PI;
  gl.uniform1f(u('uPhi1'), phi1);
  gl.uniform1f(u('uR1'), R1 == null ? 0 : R1);
  gl.uniform1f(u('uPhiMax'), PHI_MAX);
  gl.uniform1f(u('uKs'), R1 == null ? 1 : Math.min(3, (K / HALF_PI) * (PHI_MAX - phi1) / (R_EDGE - R1)));

  let last = null;
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    if (canvas.width !== w || canvas.height !== w) { canvas.width = w; canvas.height = w; }
    gl.viewport(0, 0, w, w);
    gl.uniform1f(uPx, 2 / w);
    if (last) render(last);
  };

  const mat = new Float32Array(9);
  // yaw a (derecha +), pitch b (abajo +). M = Ry(a)·Rx(-b) lleva el polo del ojo
  // a la dirección de la mirada; el shader necesita Mᵀ, que en column-major es
  // M escrita por filas.
  function render({ yaw = 0, pitch = 0, spin = 0, dilate = 1 }) {
    last = { yaw, pitch, spin, dilate };
    const ca = Math.cos(yaw), sa = Math.sin(yaw);
    const cb = Math.cos(-pitch), sb = Math.sin(-pitch);
    // Ry(a) = [[ca,0,sa],[0,1,0],[-sa,0,ca]]; Rx(β) = [[1,0,0],[0,cb,-sb],[0,sb,cb]]
    const M = [
      ca, sa * sb, sa * cb,
      0, cb, -sb,
      -sa, ca * sb, ca * cb,
    ];
    mat.set(M);
    gl.uniformMatrix3fv(uMt, false, mat);
    gl.uniform1f(uSpin, spin);
    gl.uniform1f(uDilate, dilate);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  new ResizeObserver(resize).observe(canvas);
  resize();
  render({});

  let lost = false;
  canvas.addEventListener('webglcontextlost', () => { lost = true; canvas.dispatchEvent(new Event('eye:lost')); });

  return { render: (st) => { if (!lost) render(st); } };
};
