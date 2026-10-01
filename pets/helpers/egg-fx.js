/* Site-standard egg animations: the check-off wobble, the ready-to-hatch loop and the hatch.
   Every egg uses these; an egg only supplies its still art. No network, no database.

     const fx = EggFx.create(container, { eggSrc, size: 120 });
     fx.checkOff(4, 9);                       // wobble once, float "4 / 9"; the last one switches to ready
     await fx.hatch({ petSrc, petName });     // shake, crack, split, flash, pet pops in
     fx.reset();
     EggFx.speed = 3;                         // slow motion for tuning (1 = normal)
     EggFx.sound = true;                      // short synthesized ticks; off by default
*/
(function (root) {
  const STYLE_ID = 'egg-fx-style';
  // Crack line across the egg, in percent of its box. The SVG crack and both shell halves use it.
  const CRACK = [[0, 47], [11, 53], [22, 44], [33, 54], [44, 45], [55, 55], [66, 45], [77, 53], [88, 44], [100, 51]];

  const CSS = `
  .egg-fx{ position:relative; width:var(--size); height:var(--size); display:inline-block; --s:1; }
  .egg-fx > *{ position:absolute; inset:0; }
  .egg-fx img{ width:100%; height:100%; object-fit:contain; display:block; pointer-events:none; user-select:none; }
  .egg-fx-shadow{ inset:auto 18% 2% 18%; height:9%; border-radius:50%; background:rgba(0,0,0,0.45); filter:blur(3px); }
  .egg-fx-egg, .egg-fx-half{ transform-origin:50% 92%; }

  /* check-off: one damped wobble */
  .egg-fx-egg.wobble{ animation:eggFxWobble calc(0.65s * var(--s)) ease-out; }
  @keyframes eggFxWobble{
    0%{ transform:rotate(0); } 18%{ transform:rotate(-11deg); } 38%{ transform:rotate(8deg); }
    58%{ transform:rotate(-5deg); } 78%{ transform:rotate(2deg); } 100%{ transform:rotate(0); }
  }
  .egg-fx-float{
    inset:auto; left:50%; top:4%; white-space:nowrap; pointer-events:none; font:800 18px/1 system-ui, sans-serif; color:#f0dfb4;
    text-shadow:0 2px 6px rgba(0,0,0,0.7); transform:translateX(-50%);
    animation:eggFxFloat calc(1.1s * var(--s)) ease-out forwards;
  }
  @keyframes eggFxFloat{ 0%{ transform:translate(-50%,0); opacity:1; } 100%{ transform:translate(-50%,-60px); opacity:0; } }

  /* ready: a wobble every few seconds and a pulsing gold glow */
  .egg-fx.ready .egg-fx-egg{ animation:eggFxReady calc(2.4s * var(--s)) ease-in-out infinite, eggFxGlow calc(2.4s * var(--s)) ease-in-out infinite; }
  @keyframes eggFxReady{
    0%,30%,100%{ transform:rotate(0); } 5%{ transform:rotate(-9deg); } 10%{ transform:rotate(7deg); }
    15%{ transform:rotate(-5deg); } 20%{ transform:rotate(3deg); } 25%{ transform:rotate(-1deg); }
  }
  @keyframes eggFxGlow{
    0%,100%{ filter:drop-shadow(0 0 2px rgba(240,200,110,0.3)); } 50%{ filter:drop-shadow(0 0 14px rgba(240,200,110,0.95)); }
  }

  /* hatch */
  .egg-fx-egg.shake{ animation:eggFxShake calc(1s * var(--s)) ease-in forwards; }
  @keyframes eggFxShake{
    0%{ transform:rotate(0); } 10%{ transform:rotate(-4deg); } 20%{ transform:rotate(4deg); }
    30%{ transform:rotate(-7deg) translateX(-2%); } 40%{ transform:rotate(7deg) translateX(2%); }
    50%{ transform:rotate(-10deg) translateX(-3%); } 60%{ transform:rotate(10deg) translateX(3%); }
    70%{ transform:rotate(-13deg) translateX(-3%); } 80%{ transform:rotate(13deg) translateX(3%); }
    90%{ transform:rotate(-6deg); } 100%{ transform:rotate(0) scale(1.04); }
  }
  .egg-fx-cracks{ position:absolute; inset:0; -webkit-mask-size:contain; mask-size:contain; -webkit-mask-repeat:no-repeat; mask-repeat:no-repeat; -webkit-mask-position:center; mask-position:center; }
  .egg-fx-cracks svg{ width:100%; height:100%; display:block; overflow:visible; }
  .egg-fx-cracks path{ fill:none; stroke:#2a1a08; stroke-width:2.6; stroke-linejoin:round; stroke-linecap:round;
    stroke-dasharray:1; stroke-dashoffset:1; animation:eggFxDraw calc(0.45s * var(--s)) ease-out forwards; }
  .egg-fx-cracks path.branch{ stroke-width:1.6; animation-delay:calc(0.2s * var(--s)); }
  @keyframes eggFxDraw{ to{ stroke-dashoffset:0; } }
  .egg-fx-half.top{ animation:eggFxTop calc(0.8s * var(--s)) cubic-bezier(.2,.7,.4,1) forwards; }
  .egg-fx-half.bottom{ animation:eggFxBottom calc(0.8s * var(--s)) ease-in forwards; }
  @keyframes eggFxTop{ 0%{ transform:none; opacity:1; } 100%{ transform:translate(-18%,-75%) rotate(-38deg); opacity:0; } }
  @keyframes eggFxBottom{ 0%{ transform:none; opacity:1; } 40%{ transform:translateY(3%); opacity:1; } 100%{ transform:translateY(12%) scale(.92); opacity:0; } }
  .egg-fx-flash{ inset:-30%; border-radius:50%; background:radial-gradient(circle, rgba(255,250,220,1) 0%, rgba(255,215,120,.85) 30%, rgba(207,154,68,0) 70%);
    animation:eggFxFlash calc(0.6s * var(--s)) ease-out forwards; pointer-events:none; }
  @keyframes eggFxFlash{ 0%{ transform:scale(.2); opacity:1; } 100%{ transform:scale(1.5); opacity:0; } }
  .egg-fx-spark{ inset:auto; left:50%; top:50%; width:6px; height:6px; margin:-3px; border-radius:50%; pointer-events:none;
    animation:eggFxSpark calc(0.7s * var(--s)) ease-out forwards; }
  @keyframes eggFxSpark{ 0%{ opacity:1; transform:translate(0,0) scale(1); } 100%{ opacity:0; transform:translate(var(--tx),var(--ty)) scale(.4); } }
  .egg-fx-pet{ transform-origin:50% 90%; animation:eggFxPop calc(0.55s * var(--s)) cubic-bezier(.3,1.6,.5,1) forwards, eggFxBob calc(2.2s * var(--s)) ease-in-out calc(0.6s * var(--s)) infinite; }
  @keyframes eggFxPop{ 0%{ transform:scale(0); opacity:0; } 60%{ opacity:1; } 100%{ transform:scale(1); opacity:1; } }
  @keyframes eggFxBob{ 0%,100%{ transform:translateY(0); } 50%{ transform:translateY(-4%); } }
  .egg-fx-label{ inset:auto; left:50%; top:100%; margin-top:6px; transform:translateX(-50%); white-space:nowrap; font:800 15px/1.2 system-ui, sans-serif;
    color:#f0dfb4; text-shadow:0 2px 6px rgba(0,0,0,.7); opacity:0; animation:eggFxLabel calc(0.5s * var(--s)) ease-out calc(0.35s * var(--s)) forwards; }
  @keyframes eggFxLabel{ from{ opacity:0; transform:translate(-50%,6px); } to{ opacity:1; transform:translate(-50%,0); } }

  /* members who ask for less motion get fades instead of shaking */
  @media (prefers-reduced-motion: reduce){
    .egg-fx-egg.wobble, .egg-fx.ready .egg-fx-egg, .egg-fx-egg.shake{ animation:none; }
    .egg-fx-pet{ animation:eggFxFade calc(0.4s * var(--s)) ease-out forwards; }
    @keyframes eggFxFade{ from{ opacity:0; } to{ opacity:1; } }
  }`;

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.appendChild(style);
  }

  const reducedMotion = () => root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms * EggFx.speed));
  const el = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };
  const pts = list => list.map(([x, y]) => `${x}% ${y}%`).join(', ');

  // Tiny synthesized sounds, so no audio files are needed. Silent unless EggFx.sound is on.
  let audio;
  function tone(freq, ms, { type = 'sine', gain = 0.08, slideTo } = {}) {
    if (!EggFx.sound) return;
    try {
      audio = audio || new (root.AudioContext || root.webkitAudioContext)();
      const osc = audio.createOscillator(), amp = audio.createGain(), now = audio.currentTime, dur = ms / 1000;
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
      amp.gain.setValueAtTime(gain, now);
      amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(amp).connect(audio.destination);
      osc.start(now);
      osc.stop(now + dur);
    } catch (e) { /* audio is optional */ }
  }

  function create(container, { eggSrc, size = 120 }) {
    ensureStyle();
    const stage = el('egg-fx');
    stage.style.setProperty('--size', size + 'px');
    container.replaceChildren(stage);
    let busy = false;

    function build() {
      stage.className = 'egg-fx';
      stage.style.setProperty('--s', EggFx.speed);
      stage.replaceChildren(el('egg-fx-shadow'), el('egg-fx-egg', `<img src="${eggSrc}" alt="">`));
      busy = false;
    }
    build();
    const egg = () => stage.querySelector('.egg-fx-egg');

    function float(text) {
      const f = el('egg-fx-float');
      f.textContent = text;
      stage.appendChild(f);
      setTimeout(() => f.remove(), 1200 * EggFx.speed);
    }

    function checkOff(done, total) {
      if (busy) return;
      stage.style.setProperty('--s', EggFx.speed);
      const ready = done >= total;
      float(ready ? `${done} / ${total} · Ready to hatch!` : `${done} / ${total}`);
      tone(ready ? 1320 : 1760, 70, { gain: 0.06 });
      if (ready) return setReady(true);
      const e = egg();
      e.classList.remove('wobble');
      void e.offsetWidth; // restart the animation if it's already running
      e.classList.add('wobble');
    }

    function setReady(on) {
      stage.classList.toggle('ready', on);
    }

    async function hatch({ petSrc, petName }) {
      if (busy) return;
      busy = true;
      stage.style.setProperty('--s', EggFx.speed);
      stage.classList.remove('ready');
      const e = egg();
      e.classList.remove('wobble');

      if (!reducedMotion()) {
        e.classList.add('shake');
        for (let i = 0; i < 4; i++) setTimeout(() => tone(220 + i * 60, 50, { type: 'square', gain: 0.03 }), (150 + i * 200) * EggFx.speed);
        await wait(650);

        // Cracks, drawn only where the egg art is opaque.
        const line = CRACK.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ');
        const cracks = el('egg-fx-cracks', `<svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <path pathLength="1" d="${line}"/>
          <path class="branch" pathLength="1" d="M33 54 L30 63 L34 70"/>
          <path class="branch" pathLength="1" d="M66 45 L69 36 L65 29"/>
          <path class="branch" pathLength="1" d="M88 44 L92 37"/></svg>`);
        cracks.style.webkitMaskImage = cracks.style.maskImage = `url("${eggSrc}")`;
        e.appendChild(cracks);
        tone(900, 120, { type: 'triangle', gain: 0.05, slideTo: 300 });
        await wait(400);

        // Split along the crack: the top flies off, the bottom sinks away.
        const top = el('egg-fx-half top', `<img src="${eggSrc}" alt="">`);
        const bottom = el('egg-fx-half bottom', `<img src="${eggSrc}" alt="">`);
        top.style.clipPath = `polygon(0% 0%, 100% 0%, ${pts([...CRACK].reverse())})`;
        bottom.style.clipPath = `polygon(${pts(CRACK)}, 100% 100%, 0% 100%)`;
        e.replaceWith(top, bottom);
        top.classList.add('top');
        bottom.classList.add('bottom');
      } else {
        e.style.transition = `opacity ${0.3 * EggFx.speed}s`;
        e.style.opacity = '0';
      }

      // Flash and sparks, then the pet.
      stage.appendChild(el('egg-fx-flash'));
      const colors = ['#fff3c4', '#f0c86e', '#cf9a44', '#ffffff'];
      for (let i = 0; i < 16; i++) {
        const s = el('egg-fx-spark');
        const angle = (i / 16) * Math.PI * 2 + Math.random() * 0.3;
        const dist = size * (0.55 + Math.random() * 0.35);
        s.style.setProperty('--tx', Math.cos(angle) * dist + 'px');
        s.style.setProperty('--ty', Math.sin(angle) * dist + 'px');
        s.style.background = colors[i % colors.length];
        stage.appendChild(s);
      }
      tone(523, 140, { gain: 0.06 });
      setTimeout(() => tone(784, 160, { gain: 0.06 }), 110 * EggFx.speed);
      setTimeout(() => tone(1047, 260, { gain: 0.06 }), 220 * EggFx.speed);
      await wait(150);

      stage.appendChild(el('egg-fx-pet', `<img src="${petSrc}" alt="">`));
      const label = el('egg-fx-label');
      label.textContent = `${petName} hatched!`;
      stage.appendChild(label);
      await wait(900);
      stage.querySelectorAll('.egg-fx-flash, .egg-fx-spark, .egg-fx-half').forEach(n => n.remove());
    }

    return { checkOff, setReady, hatch, reset: build, element: stage };
  }

  const EggFx = { create, speed: 1, sound: false };
  root.EggFx = EggFx;
})(window);
