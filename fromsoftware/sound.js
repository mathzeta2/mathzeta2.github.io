// Original procedural soundscapes. All audio is created locally on the first gesture.
const ambience = (() => {
  // Air resonance, swell rate, interval over the fifth, bell pitches, metallic overtones.
  const palettes = {
    elden:  [460, .044, 14, [24,31,26,19,33], .12],
    ds3:    [780, .075, 15, [19,24,15,22],    .31],
    blood:  [350, .053, 13, [17,12,24,20],    .48],
    sekiro: [980, .069, 17, [24,26,19,29,22], .08],
    ac6:    [225, .38,  10, [19,26,24,12],    .93],
    night:  [830, .103, 15, [26,22,19,30],    .29],
    ds1:    [570, .056, 17, [24,19,17,26,15], .20],
    ds2:    [695, .085, 16, [19,24,28,26],    .04],
    demon:  [290, .036, 13, [19,13,17,24],    .52],
    dusk:   [625, .12,  15, [22,15,27,19,24], .40],
    vigil:  [310, .22,  14, [26,24,19,17],    .84]
  };
  let ctx, output, hall, noise, selected, scene, sleepTimer, bellTimer;
  let enabled = false;
  const random = (min,max) => min + (max-min) * Math.random();
  function gain(level, destination) {
    const node = ctx.createGain();
    node.gain.value = level;
    node.connect(destination);
    return node;
  }
  function filter(type, hz, q, destination) {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = hz;
    node.Q.value = q;
    node.connect(destination);
    return node;
  }
  function stereo(position, destination) {
    if (!ctx.createStereoPanner) return destination;
    const node = ctx.createStereoPanner();
    node.pan.value = position;
    node.connect(destination);
    return node;
  }
  function texture(seconds, echo) {
    const frames = Math.floor(seconds * ctx.sampleRate);
    const buf = ctx.createBuffer(2, frames, ctx.sampleRate);
    for (let i=0; i<2; i++) {
      const channel = buf.getChannelData(i);
      for (let j=0; j<frames; j++) {
        const t = j/frames;
        channel[j] = random(-1,1) * (echo ? t < .007 ? 0 : (1-t)**4 : 1);
      }
    }
    return buf;
  }
  function setup() {
    output = gain(0, ctx.destination);
    hall = ctx.createConvolver();
    hall.buffer = texture(3.8, true);
    hall.connect(filter('lowpass', 2900, 0, gain(.55, output)));
    noise = texture(7.7, false);
  }
  // Every source, including its modulators, belongs to a single fading group.
  function start(game) {
    if (scene?.id === game.id) return;
    clearTimeout(bellTimer);
    const now = ctx.currentTime;
    if (scene) {
      scene.bus.gain.setTargetAtTime(0, now, .33);
      for (const src of scene.nodes) src.stop(now+1.95);
    }
    const bus = gain(0, output), nodes = new Set();
    scene = {id: game.id, nodes, bus};
    const [air, rate, color, bells, metal] = palettes[game.id] || palettes.elden;
    const pitch = n => (game.key || 73.42) * Math.pow(2,n/12);
    bus.connect(hall);
    bus.gain.setTargetAtTime(1, now, .42);
    function play(src, target, duration, offset) {
      src.connect(target);
      nodes.add(src);
      src.onended = () => {
        src.disconnect();
        nodes.delete(src);
        if (!nodes.size) bus.disconnect();
      };
      if (offset === undefined) src.start();
      else src.start(0,offset);
      if (duration) src.stop(ctx.currentTime + duration);
    }
    function drift(param, depth, speed) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = speed;
      play(lfo, gain(depth, param));
    }
    const breeze = ctx.createBufferSource();
    breeze.buffer = noise;
    breeze.loop = true;
    breeze.playbackRate.value = random(.86,1.08);
    const airBand = filter('bandpass',air,.84,gain(.14*Math.sqrt(480/air),bus));
    drift(airBand.frequency,air*.36,rate*.74);
    play(breeze,airBand,0,random(0,7));

    // Slight detuning and independent swells keep the sustained strings moving.
    const partials = new Float32Array([0,1,.48,.24,.125,.07,.04+metal*.13,.025,.02+metal*.04]);
    const strings = ctx.createPeriodicWave(new Float32Array(partials.length),partials,{disableNormalization:true});
    const voices = [[0,.061,0],[7,.021,-.35],[12,.018,.34],[color,.013,-.56],[19,.009,.55]];
    voices.forEach(([note,level,pan],i) => {
      const voice = ctx.createOscillator();
      voice.setPeriodicWave(strings);
      voice.frequency.value = pitch(note);
      voice.detune.value = [0,2,-4,2.5,5][i];
      const amp = gain(level, stereo(pan,bus));
      drift(voice.detune,i ? 3.2 : 1,random(.07,.19));
      drift(amp.gain,level*(i ? .53 : .17),rate*random(.5,1.45));
      play(voice,amp);
    });

    let step = 0;
    scene.chime = () => {
      if (!enabled || document.hidden || scene.bus !== bus) return;
      const t = ctx.currentTime, frequency = pitch(bells[step++ % bells.length]);
      const pan = stereo(random(-.55,.55),bus);
      const duration = (1.4-metal*.52)*random(.89,1.1);
      [[1,.031],[2.006,.009],[2.71+metal*.19,.004+metal*.006],[4.12,.002]].forEach(([mult,amp],i) => {
        const partial = ctx.createOscillator();
        partial.frequency.value = frequency*mult;
        const envelope = gain(0, pan);
        envelope.gain.setValueAtTime(0,t);
        envelope.gain.linearRampToValueAtTime(amp,t+.09/(i+1));
        envelope.gain.exponentialRampToValueAtTime(.00001,t+duration*(6-i));
        play(partial,envelope, duration*(6-i)+.1);
      });
      bellTimer = setTimeout(scene.chime,random(7200,12800));
    };
    bellTimer = setTimeout(scene.chime,900);
  }
  async function sync() {
    if (!ctx) return;
    clearTimeout(sleepTimer);
    clearTimeout(bellTimer);
    if (!enabled || document.hidden) {
      output.gain.setTargetAtTime(0,ctx.currentTime,.055);
      sleepTimer = setTimeout(() => {
        if (!enabled || document.hidden) ctx.suspend().catch(() => {});
      },380);
      return;
    }
    await ctx.resume();
    if (!enabled || document.hidden) return;
    start(selected);
    output.gain.setTargetAtTime(1,ctx.currentTime,.13);
    clearTimeout(bellTimer);
    bellTimer = setTimeout(scene.chime,900);
  }
  document.addEventListener('visibilitychange', () => sync().catch(() => {}));
  return {
    get on() { return enabled; },
    select(game) {
      selected = game;
      if (enabled && !document.hidden && ctx?.state === 'running') start(game);
    },
    async toggle(game) {
      selected = game;
      try {
        if (!ctx) {
          ctx = new (window.AudioContext || window.webkitAudioContext)();
          setup();
        }
        enabled = !enabled;
        await sync();
        return enabled;
      } catch (error) {
        enabled = false;
        throw error;
      }
    }
  };
})();
