/* Plays the pre-rendered files through Web Audio. The three music layers loop in step; only their volumes move. */
var Sound = (function () {
  'use strict';
  var ctx, out, music, sfx, voice, layers = {}, bufs = {}, on = { music: true, sfx: true, voice: true }, heat = 0, lastPlay = 0, lastVoice = 0, talking = null;
  var FILES = ['sega-groove', 'sega-melody', 'sega-heat', 'sfx', 'voice'];
  function ramp(p, v, t) { if (ctx) p.setTargetAtTime(v, ctx.currentTime, t); }
  function gain(to, v) { var g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; }
  function fetchAll() { FILES.forEach(function (f) {
    var x = new XMLHttpRequest(); x.open('GET', 'assets/' + f + '.ogg'); x.responseType = 'arraybuffer';
    x.onload = function () { if (x.status && x.status >= 400) return; bufs[f] = x.response; if (ctx) decode(f); };
    x.send();
  }); }
  function decode(f) { var raw = bufs[f]; if (!raw || !raw.byteLength) return; bufs[f] = null; ctx.decodeAudioData(raw, function (b) { bufs[f] = b; startMusic(); }, function () {}); }
  function ready(f) { return bufs[f] && bufs[f].duration; }
  function startMusic() {
    if (layers.groove || !ready('sega-groove') || !ready('sega-melody') || !ready('sega-heat')) return;
    var at = ctx.currentTime + .1;
    ['groove', 'melody', 'heat'].forEach(function (n) {
      var s = ctx.createBufferSource(); s.buffer = bufs['sega-' + n]; s.loop = true;
      layers[n] = gain(music, n === 'groove' ? 1 : 0); s.connect(layers[n]); s.start(at);
    });
    mix();
  }
  function mix() {
    if (!ctx) return;
    ramp(music.gain, on.music ? (ctx.currentTime < talking ? .5 : .85) : 0, .15);
    ramp(sfx.gain, on.sfx ? .9 : 0, .03); ramp(voice.gain, on.voice ? 1 : 0, .03);
    if (!layers.groove) return;
    ramp(layers.melody.gain, ctx.currentTime - lastPlay < 14 ? .95 : .3, 1.2);
    ramp(layers.heat.gain, Math.min(1, heat), heat > .1 ? .25 : 1.5);
  }
  function part(file, map, name, to, vol, rate) {
    if (!ctx || !ready(file) || !map[name]) return null;
    var s = ctx.createBufferSource(); s.buffer = bufs[file]; if (rate) s.playbackRate.value = rate;
    s.connect(vol === undefined ? to : gain(to, vol)); s.start(0, map[name][0], map[name][1]); return s;
  }
  setInterval(function () { heat = Math.max(0, heat - .045); mix(); }, 400);
  return {
    load: fetchAll,
    // browsers only allow sound after a click, so this runs on the first one
    unlock: function () {
      if (!ctx) {
        var C = window.AudioContext || window.webkitAudioContext; if (!C) return;
        ctx = new C(); out = ctx.createDynamicsCompressor(); out.threshold.value = -10; out.ratio.value = 6; out.connect(ctx.destination);
        music = gain(out, 0); sfx = gain(out, .9); voice = gain(out, 1); FILES.forEach(decode);
      }
      if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
    },
    set: function (k, v) { on[k] = v; mix(); },
    fx: function (n, vol, rate) { part('sfx', SFX_MAP, n, sfx, vol, rate); },
    say: function (n, force) {
      if (!ctx || !on.voice || (!force && ctx.currentTime - lastVoice < 1.1)) return;
      if (part('voice', VOICE_MAP, n, voice)) { lastVoice = ctx.currentTime; talking = ctx.currentTime + VOICE_MAP[n][1]; mix(); }
    },
    played: function () { if (ctx) lastPlay = ctx.currentTime; mix(); },
    heat: function (h) { heat = Math.min(1.5, Math.max(heat, h)); mix(); },
    pause: function (p) { if (ctx) { if (p && ctx.suspend) ctx.suspend(); else if (!p && ctx.resume) ctx.resume(); } },
    state: function () { return { ctx: ctx ? ctx.state : 'none', layers: Object.keys(layers), ready: FILES.filter(ready), heat: heat }; }
  };
})();
