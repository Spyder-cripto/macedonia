/* Macedonia · sonidos fabricados al momento con WebAudio (sin archivos). */
(function () {
  'use strict';
  let ctx = null, salida = null, ruido = null, ultimoToque = 0;
  const nota = m => 440 * Math.pow(2, (m - 69) / 12);
  function despertar() {                    // los móviles solo dejan sonar tras tocar la pantalla
    if (S.mudo) return;
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        const freno = ctx.createDynamicsCompressor(); salida = ctx.createGain(); salida.gain.value = .5; salida.connect(freno); freno.connect(ctx.destination);
        ruido = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state !== 'running') ctx.resume();
    } catch (e) { }
  }
  function voz(t, f0, f1, dur, vol, tipo = 'sine', ataque = .005) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = tipo;
    o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur * .8);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + ataque); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g); g.connect(salida); o.start(t); o.stop(t + dur + .02);
  }
  function soplo(t, dur, vol, f0, f1) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = ruido; s.loop = true; f.type = 'lowpass';
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(f); f.connect(g); g.connect(salida); s.start(t); s.stop(t + dur);
  }
  function ocho(t, m, dur, vol, tipo = 'square') {   // voz de consola de 8 bits
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = tipo; o.frequency.value = nota(m);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.setValueAtTime(vol * .8, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + .05);
    o.connect(g); g.connect(salida); o.start(t); o.stop(t + dur + .06);
  }
  function fanfarria(t) {
    [[0, 72], [.11, 76], [.22, 79], [.33, 84], [.55, 81], [.66, 84], [.9, 83], [1.01, 86]].forEach(([x, m]) => ocho(t + x, m, .1, .2));
    [88, 84, 79].forEach((m, i) => ocho(t + 1.25, m, 1.1, i ? .11 : .17));
    [[0, 48], [.55, 53], [.9, 55], [1.25, 48]].forEach(([x, m], i) => ocho(t + x, m, i < 3 ? .3 : 1.1, .4, 'triangle'));
  }
  function trombon(t0) {                    // el clásico trombón triste
    [[0, 58, .38], [.46, 57, .38], [.92, 56, .38], [1.38, 55, 1.4]].forEach((n, i) => {
      const t = t0 + n[0], dur = n[2], g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 5;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3, t + .04); g.gain.setValueAtTime(.26, t + dur * .75); g.gain.linearRampToValueAtTime(0, t + dur + .06);
      f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(1500, t + dur * .38); f.frequency.linearRampToValueAtTime(420, t + dur); g.connect(f); f.connect(salida);
      for (const [tipo, des] of [['sawtooth', -6], ['square', 6]]) {
        const o = ctx.createOscillator(); o.type = tipo; o.detune.value = des; o.frequency.setValueAtTime(nota(n[1]), t);
        if (i === 3) { o.frequency.setValueAtTime(nota(n[1]), t + .35); o.frequency.exponentialRampToValueAtTime(nota(n[1] - 2.2), t + dur);
          const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.5; lg.gain.value = 28; l.connect(lg); lg.connect(o.detune); l.start(t + .3); l.stop(t + dur + .1); }
        o.connect(g); o.start(t); o.stop(t + dur + .1);
      }
    });
  }
  const ESCALA = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84];   // pentatónica: las cadenas siempre suenan bien
  const S = window.Sonido = {
    mudo: false, despertar, get estado() { return ctx ? ctx.state : 'sin crear'; }, tocadas: 0,
    callar() { if (ctx) ctx.suspend(); },
    tocar(que, nivel = 0, x = 1) {        // x = fuerza del golpe, o eslabón de la cadena
      if (S.mudo || !ctx || ctx.state !== 'running') return; const t = ctx.currentTime + .005; S.tocadas++;
      if (que === 'suelta') voz(t, 620, 300, .12, .16);
      else if (que === 'toca') { if (t - ultimoToque < .05) return; ultimoToque = t; const f = Math.min(1, x / 14); voz(t, 230 - nivel * 14, 80 - nivel * 3, .08 + nivel * .006, .1 + .3 * f); if (f > .5) soplo(t, .05, .1 * f, 1500, 300); }
      else if (que === 'funde') {           // «plop» jugoso y dos notas; cuanto mayor la fruta, más grave el golpe y más alta la nota
        voz(t, 260 - nivel * 12, 760 - nivel * 40, .09, .4); soplo(t, .07 + nivel * .012, .16, 2600, 500);
        const s = Math.min(12, [0, 0, 2, 4, 7, 9, 12][Math.min(6, x)]), n1 = nota(ESCALA[nivel] + s), n2 = nota(ESCALA[nivel] + 7 + s);      // en cadena, cada vez más agudo
        voz(t + .04, n1, n1, .28, .3, 'triangle'); voz(t + .11, n2, n2, .32, .2, 'triangle'); if (x > 1) voz(t + .18, n1 * 2, n1 * 2, .35, .16, 'triangle');
        if (nivel >= 7) voz(t, 120, 45, .4, .5);
      } else if (que === 'macedonia') { voz(t, 150, 32, .9, .8); soplo(t, 1, .55, 3800, 120); fanfarria(t + .35); }
      else if (que === 'premio') { [72, 76, 79, 84].forEach((m, i) => ocho(t + i * .07, m, .07, .16)); }
      else if (que === 'bomba') { voz(t, 190, 34, .45, .7); soplo(t, .4, .5, 3200, 160); voz(t, 900, 200, .06, .15, 'square'); }
      else if (que === 'pequenas') { for (let i = 0; i < 5; i++) voz(t + i * .055, 420 + i * 90, 900 + i * 120, .07, .22); soplo(t, .3, .18, 1200, 4200); }
      else if (que === 'mejorar') { [0, 4, 7, 12].forEach((m, i) => voz(t + i * .06, nota(60 + nivel + m), nota(60 + nivel + m), .22, .24, 'triangle')); soplo(t, .3, .12, 900, 5000); }
      else if (que === 'agitar') { for (let i = 0; i < 7; i++) { soplo(t + i * .16, .09, .3, i % 2 ? 1900 : 1300, 300); voz(t + i * .16, i % 2 ? 190 : 150, 90, .09, .25); } }
      else if (que === 'latido') { voz(t, 95, 48, .13, .5); voz(t + .17, 80, 42, .15, .35); }
      else if (que === 'record') { voz(t, 180, 70, .15, .4); fanfarria(t + .4); }
      else if (que === 'fin') { voz(t, 180, 70, .15, .4); trombon(t + .4); }
    }
  };
})();
