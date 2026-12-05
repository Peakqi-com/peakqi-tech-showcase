// 04 媒體實驗室：桌機滑鼠移上去，用雜訊 shader 把圖「燒」成同系列的另一張，燒痕是橘色；
// 再加 3D 傾斜視差。手機改成進到畫面後自動交叉淡入；reduced-motion 不換圖。
import gsap from 'gsap';

const VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const FS = `precision mediump float;varying vec2 v;uniform sampler2D A,B;uniform float t,ar,ia;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,m=.5;for(int i=0;i<5;i++){s+=m*n(p);p*=2.03;m*=.5;}return s;}
void main(){
  vec2 s=ar>ia?vec2(1.,ia/ar):vec2(ar/ia,1.),u=(v-.5)*s+.5;
  float k=fbm(v*vec2(ar,1.)*3.)*.85+(1.-v.y)*.15,e=t*1.25-.15;
  float m=smoothstep(e-.015,e+.015,k),edge=(1.-smoothstep(0.,.05,abs(k-e)))*step(.001,t)*step(t,.999);
  vec3 c=mix(texture2D(B,u).rgb,texture2D(A,u).rgb,m)+vec3(1.,.42,.17)*edge*1.6;
  gl_FragColor=vec4(c,1.);
}`;

const load = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

function glTile(media, img, ready) {
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl', { premultipliedAlpha: false });
  if (!gl) return null;
  img.after(cv);
  const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n), st = { t: 0 };
  const tex = (unit, im) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  };
  const draw = () => {
    const w = media.clientWidth, h = media.clientHeight, d = Math.min(devicePixelRatio, 1.5);
    if (cv.width !== Math.round(w * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); gl.viewport(0, 0, cv.width, cv.height); gl.uniform1f(U('ar'), w / h); }
    gl.uniform1f(U('t'), st.t); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const big = innerWidth > 900 ? '' : '-640';
  Promise.all([load(img.currentSrc || img.src), load(`/img/${img.dataset.alt}${big}.webp`)]).then(([a, b]) => {
    tex(0, a); tex(1, b); gl.uniform1i(U('A'), 0); gl.uniform1i(U('B'), 1); gl.uniform1f(U('ia'), a.width / a.height);
    draw(); cv.classList.add('on'); ready();
  }).catch(() => cv.remove());
  addEventListener('resize', draw);
  return to => gsap.to(st, { t: to, duration: 1.3, ease: 'power2.inOut', overwrite: true, onUpdate: draw });
}

export function initLab(tiles, { reduced, fine }) {
  if (reduced) return;
  tiles.forEach(tile => {
    const media = tile.querySelector('.tile__media'), img = media.querySelector('img');
    let go = null; // 監聽先掛上；WebGL 還沒好時滑鼠已經在圖上，好了之後直接溶解
    tile.addEventListener('pointerenter', () => go && go(1));
    tile.addEventListener('pointerleave', () => go && go(0));
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      if (fine) {
        go = glTile(media, img, () => tile.matches(':hover') && go(1));
      } else {
        // 手機簡化版：第二張圖疊上去，進畫面後每 4.5 秒交叉淡入
        const b = img.cloneNode(); b.removeAttribute('srcset'); b.src = `/img/${img.dataset.alt}-640.webp`; b.alt = ''; b.className = 'alt'; img.after(b);
        let on = false; setInterval(() => b.classList.toggle('on', (on = !on)), 4500);
      }
    }, { rootMargin: '200px 0px' });
    io.observe(media);
    if (!fine) return;
    // 3D 傾斜視差：外框跟著滑鼠轉，圖層與疊加標籤反向位移
    const rx = gsap.quickTo(media, 'rotationX', { duration: .6, ease: 'power3' }), ry = gsap.quickTo(media, 'rotationY', { duration: .6, ease: 'power3' });
    gsap.set(media, { transformPerspective: 900 });
    tile.addEventListener('pointermove', e => {
      const r = media.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      rx(-y * 9); ry(x * 11);
      gsap.to(media, { '--px': `${x * 14}px`, '--py': `${y * 14}px`, duration: .6, overwrite: 'auto' });
    });
    tile.addEventListener('pointerleave', () => { rx(0); ry(0); gsap.to(media, { '--px': '0px', '--py': '0px', duration: .8 }); });
  });
}
