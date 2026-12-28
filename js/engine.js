// WebGL2 renderer. One shader does everything in output-pixel space:
// crop, auto-fix, preset LUT, optical effects, light leaks, grain and the
// frame. The same code draws the live preview, the thumbnails and the
// full-resolution print (in strips, so canvas size limits never apply).

import { LUT_SIZE, lutFor } from './presets.js';

const VS = `#version 300 es
in vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
precision highp sampler3D;
uniform sampler2D uSrc;
uniform sampler3D uLut;
uniform vec4 uTile;      // offset.xy, size.zw (output px)
uniform float uFlip;     // 1: drawing to screen (y up)
uniform vec2 uOut;
uniform vec4 uPhoto;     // photo window in output px
uniform vec4 uCrop;      // crop in source uv
uniform float uCropTexW; // crop width in source texels
uniform float uOriginal;
uniform vec3 uGain;
uniform vec3 uFix;       // black, white, gamma
uniform float uInt, uMono;
uniform vec4 uFxA;       // vignette, soften, bloom, halation
uniform vec4 uFxB;       // sharpen, vhs, flash, grain(preset)
uniform float uGrain, uLeak, uSeed;
uniform int uFrame;
uniform float uUnit, uNegVert;
out vec4 outColor;

const vec3 LW = vec3(.2126, .7152, .0722);

float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
}
vec3 fixc(vec3 c){
  c = clamp((c - uFix.x) / (uFix.y - uFix.x), 0., 1.) * uGain;
  return pow(clamp(c, 0., 1.), vec3(uFix.z));
}
vec3 blurAt(vec2 uv, float frac){
  float texels = max(frac * uCropTexW, 1.);
  float lod = log2(texels);
  vec2 o = texels / vec2(textureSize(uSrc, 0)) * .7;
  vec3 s = textureLod(uSrc, uv, lod).rgb * .36;
  s += textureLod(uSrc, uv + vec2( o.x,  o.y), lod).rgb * .16;
  s += textureLod(uSrc, uv + vec2(-o.x,  o.y), lod).rgb * .16;
  s += textureLod(uSrc, uv + vec2( o.x, -o.y), lod).rgb * .16;
  s += textureLod(uSrc, uv + vec2(-o.x, -o.y), lod).rgb * .16;
  return s;
}
vec3 leak(vec2 q){
  vec2 asp = uPhoto.zw / min(uPhoto.z, uPhoto.w);
  vec3 acc = vec3(0.);
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float r1 = hash(vec2(uSeed * 1.7 + fi * 7.1, 3.7));
    float r2 = hash(vec2(fi * 3.3 + 1.1, uSeed * 2.3));
    float r3 = hash(vec2(uSeed + fi * 5.9, 9.2));
    float side = floor(r1 * 4.);
    vec2 c = side < 1. ? vec2(-.06, r2) : side < 2. ? vec2(1.06, r2) : side < 3. ? vec2(r2, -.06) : vec2(r2, 1.06);
    vec2 d = (q - c) * asp;
    if (side < 2.) d.x *= 1.8; else d.y *= 1.8; // hug the edge
    float rad = .22 + .38 * r3;
    float f = exp(-dot(d, d) / (rad * rad));
    vec3 tint = i == 2 ? vec3(1., .18, .22) : mix(vec3(1., .32, .06), vec3(1., .78, .3), r3);
    acc += tint * f * (.55 + .45 * r2);
  }
  return clamp(acc, 0., 1.);
}
vec3 photo(vec2 q, vec2 p){
  float I = uInt, vhs = uFxB.y;
  vec2 suv = uCrop.xy + q * uCrop.zw;
  if (vhs > 0.) {
    float band = floor(q.y * 90.);
    suv.x += (hash(vec2(band, uSeed)) - .5) * .003 * vhs * I * uCrop.z;
  }
  vec3 raw = texture(uSrc, suv).rgb;
  if (uOriginal > .5) return raw;
  vec3 base = fixc(raw);
  if (uFxA.y > 0.) base = mix(base, fixc(blurAt(suv, .0035)), uFxA.y * .75 * I);
  if (uFxB.x > 0.) base += (base - fixc(blurAt(suv, .0016))) * uFxB.x * 1.5 * I;
  if (vhs > 0.) {
    vec2 sh = vec2(.006 * uCrop.z, 0.);
    vec3 cl = fixc(blurAt(suv - sh, .006)), cr = fixc(blurAt(suv + sh, .006));
    vec3 smear = vec3(cl.r, (cl.g + cr.g) * .5, cr.b);
    float y = dot(base, vec3(.299, .587, .114)), ys = dot(smear, vec3(.299, .587, .114));
    base = mix(base, vec3(y) + (smear - ys), vhs * I);
  }
  base = clamp(base, 0., 1.);
  vec3 g = texture(uLut, base * (${(LUT_SIZE - 1).toFixed(1)} / ${LUT_SIZE.toFixed(1)}) + .5 / ${LUT_SIZE.toFixed(1)}).rgb;
  // B&W looks: drain the color first, so mid intensities never look half-tinted
  if (uMono > .5) base = mix(base, vec3(dot(base, LW)), smoothstep(0., .4, I));
  vec3 col = mix(base, g, I);

  if (uFxA.z > 0.) { // bloom
    vec3 b = fixc(blurAt(suv, .025));
    col += b * smoothstep(.55, 1., dot(b, LW)) * uFxA.z * .8 * I;
  }
  if (uFxA.w > 0.) { // halation: red glow around highlights
    // gather only true highlights on a spiral, so skin and walls don't glow
    float glow = 0., wsum = 0.;
    float lod = max(log2(.008 * uCropTexW), 0.);
    float asp = uPhoto.z / uPhoto.w;
    for (int i = 0; i < 40; i++) {
      float fi = float(i) + .5, r = sqrt(fi / 40.);
      float an = fi * 2.39996;
      vec2 o = vec2(cos(an), sin(an) * asp) * r * .04;
      float w = exp(-r * r * 3.);
      float l = dot(fixc(textureLod(uSrc, suv + o * uCrop.zw, lod).rgb), LW);
      glow += smoothstep(.7, .98, l) * w; wsum += w;
    }
    glow = sqrt(glow / wsum);
    float around = dot(fixc(blurAt(suv, .12)), LW);
    glow *= 1. - smoothstep(.3, .65, around); // daylight scenes stay clean
    float core = smoothstep(.82, 1., dot(col, LW));
    col += vec3(1., .2, .07) * glow * (1. - core * .7) * uFxA.w * .85 * I;
  }
  float d = length((q - .5) * 2.) / 1.41421;
  if (uFxB.z > 0.) col *= 1. + uFxB.z * I * (.42 - d * 1.05);
  if (uFxA.x > 0.) col *= 1. - uFxA.x * I * smoothstep(.25, 1.05, d) * .85;
  if (vhs > 0.) {
    float s = .5 + .5 * sin(q.y * 260. * 6.28318);
    col *= 1. - .1 * vhs * I * s;
    col += (hash(p * .5 + uSeed) - .5) * .05 * vhs * I;
    float track = smoothstep(.925, .935, q.y) * (1. - smoothstep(.955, .965, q.y));
    col = mix(col, vec3(hash(vec2(floor(q.x * 140.), floor(q.y * 400.)) + uSeed)), track * .22 * vhs * I);
  }
  col = clamp(col, 0., 1.);
  if (uLeak > 0.) col = 1. - (1. - col) * (1. - leak(q) * uLeak);
  float gA = uGrain * .07 + uFxB.w * I;
  if (gA > 0.) {
    // film-like clumps; amplitude follows the output size so small previews
    // and thumbnails look like a scaled-down print, not like static
    float cell = min(uPhoto.z, uPhoto.w) / 820.;
    vec2 gp = q * uPhoto.zw / min(uPhoto.z, uPhoto.w) * 820. + uSeed * 17.;
    float n = vnoise(gp) + vnoise(gp * 1.9 + 31.7) * .7 + vnoise(gp * .55 + 77.1) * .5 - 1.1;
    float l = dot(col, LW);
    col += n * gA * 1.9 * clamp(cell, .3, 1.) * (1. - .75 * abs(l - .45) * 2. * abs(l - .45) * 2.);
  }
  return clamp(col, 0., 1.);
}
vec3 frameColor(vec2 p){
  float u = uUnit;
  if (uFrame == 1) {
    vec3 paper = vec3(.957, .948, .928) - hash(floor(p / max(u * .002, 1.))) * .02;
    vec2 d2 = max(uPhoto.xy - p, p - (uPhoto.xy + uPhoto.zw));
    float d = max(d2.x, d2.y);
    return paper * (1. - .09 * exp(-d / max(u * .004, .5)));
  }
  if (uFrame == 2) {
    vec3 base = vec3(.065, .058, .052) + hash(floor(p / max(u * .0015, 1.))) * .02;
    bool inBand; float a, c;
    if (uNegVert > .5) { inBand = p.x < uPhoto.x || p.x > uPhoto.x + uPhoto.z; a = p.y; c = p.x < uPhoto.x ? p.x : uOut.x - p.x; }
    else { inBand = p.y < uPhoto.y || p.y > uPhoto.y + uPhoto.w; a = p.x; c = p.y < uPhoto.y ? p.y : uOut.y - p.y; }
    if (inBand) {
      float pitch = .135 * u, rr = .011 * u;
      float ca = mod(a + pitch * .5, pitch) - pitch * .5;
      vec2 dd = abs(vec2(ca, c - .075 * u)) - vec2(.038 * u - rr, .028 * u - rr);
      float sd = length(max(dd, 0.)) + min(max(dd.x, dd.y), 0.) - rr;
      base = mix(base, vec3(.93, .91, .87), 1. - smoothstep(-.8, .8, sd));
    }
    return base;
  }
  return vec3(0.);
}
void main(){
  vec2 fc = gl_FragCoord.xy;
  vec2 p = vec2(uTile.x + fc.x, uFlip > .5 ? uTile.y + uTile.w - fc.y : uTile.y + fc.y);
  vec2 q = (p - uPhoto.xy) / uPhoto.zw;
  vec3 col = (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) ? frameColor(p) : photo(q, p);
  col += (hash(p + 7.3) - .5) / 255.; // dither, avoids banding in skies
  outColor = vec4(col, 1.);
}`;

const OVS = `#version 300 es
in vec2 aPos;
uniform vec4 uRect;   // output px
uniform vec4 uTile;
uniform float uFlip;
out vec2 vUv;
void main(){
  vUv = aPos * .5 + .5; vUv.y = 1. - vUv.y; // aPos.y=+1 -> top of the label
  vec2 p = uRect.xy + vUv * uRect.zw;       // output px, y down
  vec2 t = (p - uTile.xy) / uTile.zw;       // 0..1 in tile, y down
  if (uFlip > .5) t.y = 1. - t.y;
  gl_Position = vec4(t * 2. - 1., 0., 1.);
}`;
const OFS = `#version 300 es
precision mediump float;
uniform sampler2D uTex;
uniform float uAlpha;
in vec2 vUv;
out vec4 o;
void main(){ o = texture(uTex, vUv) * uAlpha; }`;

function compile(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.bindAttribLocation(p, 0, 'aPos');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name] = gl.getUniformLocation(p, info.name); }
  return { p, u };
}

export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true, alpha: false,
    });
    if (!gl) throw new Error('WebGL2 not available');
    this.gl = gl;
    this.main = compile(gl, VS, FS);
    this.ov = compile(gl, OVS, OFS);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    this.luts = new Map();
    this.ovTex = new Map();
    this.fbo = null;
  }

  get lost() { return this.gl.isContextLost(); }

  _makeTex(w, h, levels) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  static levels(w, h) { return Math.floor(Math.log2(Math.max(w, h))) + 1; }

  // Upload an image-like source (canvas / img), tiled so any size works.
  // drawImage applies EXIF orientation, so the texture is always upright.
  uploadImage(img, w, h, maxSide = Infinity) {
    const gl = this.gl;
    const k = Math.min(1, maxSide / Math.max(w, h), this.maxTex / Math.max(w, h));
    const W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k));
    const tex = this._makeTex(W, H, Engine.levels(W, H));
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const T = 2048, cv = document.createElement('canvas'), ctx = cv.getContext('2d');
    for (let y = 0; y < H; y += T) for (let x = 0; x < W; x += T) {
      const tw = Math.min(T, W - x), th = Math.min(T, H - y);
      cv.width = tw; cv.height = th;
      ctx.imageSmoothingQuality = 'high';
      // offset the whole image rather than using a source rectangle: source
      // rectangles on EXIF-rotated images are unreliable across browsers
      ctx.drawImage(img, -x, -y, W, H);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    }
    cv.width = cv.height = 1;
    gl.generateMipmap(gl.TEXTURE_2D);
    return { tex, w: W, h: H };
  }
  freeImage(t) { if (t) this.gl.deleteTexture(t.tex); }

  lut(preset) {
    let t = this.luts.get(preset.id);
    if (t) return t;
    const gl = this.gl, N = LUT_SIZE;
    t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_3D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, N, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, lutFor(preset));
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, w, gl.CLAMP_TO_EDGE);
    this.luts.set(preset.id, t);
    return t;
  }

  overlayTex(spec) {
    let e = this.ovTex.get(spec.key);
    if (!e) {
      const gl = this.gl, cv = spec.make();
      const t = this._makeTex(cv.width, cv.height, Engine.levels(cv.width, cv.height));
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, cv);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      e = { tex: t, cv: { width: cv.width, height: cv.height }, used: 0 };
      this.ovTex.set(spec.key, e);
      if (this.ovTex.size > 24) { // drop the oldest
        const [k, old] = this.ovTex.entries().next().value;
        gl.deleteTexture(old.tex); this.ovTex.delete(k);
      }
    }
    return e;
  }

  // job: { src:{tex,w,h}, L (layout in output px), fix, preset, intensity,
  //        grain, leak, seed, original, overlays:[{tex, rect}] }
  _draw(job, tx, ty, tw, th, flip) {
    const gl = this.gl, { u } = this.main, L = job.L, fx = job.preset.fx || {};
    gl.viewport(0, 0, tw, th);
    gl.disable(gl.BLEND);
    gl.useProgram(this.main.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, job.src.tex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, this.lut(job.preset));
    gl.uniform1i(u.uSrc, 0); gl.uniform1i(u.uLut, 1);
    gl.uniform4f(u.uTile, tx, ty, tw, th);
    gl.uniform1f(u.uFlip, flip ? 1 : 0);
    gl.uniform2f(u.uOut, L.outW, L.outH);
    gl.uniform4f(u.uPhoto, L.photo.x, L.photo.y, L.photo.w, L.photo.h);
    gl.uniform4f(u.uCrop, L.crop.x, L.crop.y, L.crop.w, L.crop.h);
    gl.uniform1f(u.uCropTexW, L.crop.w * job.src.w);
    gl.uniform1f(u.uOriginal, job.original ? 1 : 0);
    const f = job.fix;
    gl.uniform3f(u.uGain, f.gain[0], f.gain[1], f.gain[2]);
    gl.uniform3f(u.uFix, f.black, f.white, f.gamma);
    gl.uniform1f(u.uInt, job.intensity);
    gl.uniform1f(u.uMono, job.preset.grade?.bw ? 1 : 0);
    gl.uniform4f(u.uFxA, fx.vignette || 0, fx.soften || 0, fx.bloom || 0, fx.halation || 0);
    gl.uniform4f(u.uFxB, fx.sharpen || 0, fx.vhs || 0, fx.flash || 0, fx.grain || 0);
    gl.uniform1f(u.uGrain, job.grain ? 1 : 0);
    gl.uniform1f(u.uLeak, job.leak ? 0.85 : 0);
    gl.uniform1f(u.uSeed, job.seed || 0);
    gl.uniform1i(u.uFrame, L.frame === 'polaroid' ? 1 : L.frame === 'negative' ? 2 : 0);
    gl.uniform1f(u.uUnit, L.unit);
    gl.uniform1f(u.uNegVert, L.portrait ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    if (job.overlays && job.overlays.length) {
      const o = this.ov;
      gl.useProgram(o.p);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(o.u.uTex, 0);
      gl.uniform4f(o.u.uTile, tx, ty, tw, th);
      gl.uniform1f(o.u.uFlip, flip ? 1 : 0);
      for (const ov of job.overlays) {
        const r = ov.rect;
        if (r.x > tx + tw || r.y > ty + th || r.x + r.w < tx || r.y + r.h < ty) continue;
        gl.bindTexture(gl.TEXTURE_2D, ov.tex);
        gl.uniform4f(o.u.uRect, r.x, r.y, r.w, r.h);
        gl.uniform1f(o.u.uAlpha, job.original ? 0 : 1);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      gl.disable(gl.BLEND);
    }
  }

  renderToScreen(job) {
    const gl = this.gl, L = job.L;
    if (this.canvas.width !== L.outW || this.canvas.height !== L.outH) {
      this.canvas.width = L.outW; this.canvas.height = L.outH;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this._draw(job, 0, 0, L.outW, L.outH, true);
  }

  _ensureFbo(w, h) {
    const gl = this.gl;
    if (this.fbo && this.fbo.w >= w && this.fbo.h >= h) return this.fbo;
    if (this.fbo) { gl.deleteFramebuffer(this.fbo.fb); gl.deleteTexture(this.fbo.tex); }
    const W = Math.max(w, this.fbo?.w || 0), H = Math.max(h, this.fbo?.h || 0);
    const tex = this._makeTex(W, H, 1);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    this.fbo = { fb, tex, w: W, h: H };
    return this.fbo;
  }

  // Render a small job and return its pixels (top row first).
  renderPixels(job) {
    const gl = this.gl, L = job.L;
    const fbo = this._ensureFbo(L.outW, L.outH);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.fb);
    this._draw(job, 0, 0, L.outW, L.outH, false);
    const px = new Uint8ClampedArray(L.outW * L.outH * 4);
    gl.readPixels(0, 0, L.outW, L.outH, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return px;
  }

  // Full-resolution render, strip by strip. onStrip(rgba, y, h) may be async.
  async renderStrips(job, stripH, onStrip) {
    const gl = this.gl, L = job.L, W = L.outW, H = L.outH;
    const TW = Math.min(W, 4096);
    const fbo = this._ensureFbo(TW, stripH);
    const strip = new Uint8Array(W * stripH * 4);
    const tile = TW === W ? null : new Uint8Array(TW * stripH * 4);
    for (let y = 0; y < H; y += stripH) {
      const h = Math.min(stripH, H - y);
      for (let x = 0; x < W; x += TW) {
        const w = Math.min(TW, W - x);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.fb);
        this._draw(job, x, y, w, h, false);
        if (!tile) gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, strip);
        else {
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, tile);
          for (let r = 0; r < h; r++) strip.set(tile.subarray(r * w * 4, (r + 1) * w * 4), (r * W + x) * 4);
        }
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      await onStrip(strip, y, h);
    }
  }

  shrinkFbo() {
    const gl = this.gl;
    if (this.fbo) { gl.deleteFramebuffer(this.fbo.fb); gl.deleteTexture(this.fbo.tex); this.fbo = null; }
  }
}
