// Generate the soundscape locally, starting only during a user gesture.
export function flightAudio(view) {
  let ctx, master, wind, breath, motor, engine, pad, bass, rumble, swell, pan, buffer;
  const gain = (output) => {
    const node = ctx.createGain();
    node.gain.value = 0;
    node.connect(output);
    return node;
  };
  function oscillator(hz, output, waveform = "sine") {
    const tone = ctx.createOscillator();
    tone.type = waveform;
    tone.frequency.value = hz;
    tone.connect(output);
    tone.start();
    return tone;
  }
  function start(volume = view.settings.volume) {
    if (!volume || !window.AudioContext) return;
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      return;
    }
    ctx = new AudioContext();
    master = gain(ctx.destination);
    pad = gain(master);
    // Slowly detuned open fifths and ninths.
    for (const [i, pitch] of [110, 164.81, 220.2, 277.18, 329.63, 493.88].entries()) {
      const voice = gain(pad);
      voice.gain.value = 0.1;
      const swell = gain(voice.gain);
      swell.gain.value = 0.09;
      oscillator(0.025 + i * 0.011, swell);
      oscillator(pitch, voice);
    }
    buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    function noise(frequency) {
      const source = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const output = gain(master);
      source.buffer = buffer;
      source.loop = true;
      filter.type = "bandpass";
      filter.frequency.value = frequency;
      filter.Q.value = 0.65;
      source.connect(filter).connect(output);
      source.start();
      return output;
    }
    rumble = gain(master);
    bass = oscillator(47, rumble);
    oscillator(48.4, rumble);
    pan = ctx.createStereoPanner?.();
    if (pan) pan.connect(master);
    swell = gain(pan || master);
    for (const note of [110, 164.81, 220.4, 277.18, 329.63]) oscillator(note, swell);
    wind = noise(320);
    breath = noise(1260);
    motor = gain(master);
    engine = oscillator(55, motor, "triangle");
  }
  const fade = (param, value) => param.setTargetAtTime(value, ctx.currentTime, 0.07);
  function mix(ride, thrust, warp = 0, jump = null) {
    if (!ctx) return;
    const s = view.settings;
    const entry = jump && !jump.landed ? jump.entry : 0;
    const bloom = jump?.landed
      ? Math.sin(Math.PI * jump.reveal) * 0.6 +
        0.4 *
          Math.sin(Math.PI * Math.min(1, (jump.time - jump.blackout) / (jump.end - jump.blackout)))
      : 0;
    fade(master.gain, document.hidden ? 0 : (s.volume / 100) * (1 - (jump?.fade || 0)));
    fade(rumble.gain, (entry * s.engines) / 365);
    fade(bass.frequency, 47 - entry * 21);
    fade(swell.gain, (bloom * s.music) / 950);
    if (pan) fade(pan.pan, jump?.landed ? 0.54 * Math.sin(jump.time * 1.3) : 0);
    fade(pad.gain, s.music / 280);
    fade(wind.gain, (s.jets / 150) * thrust);
    const cycle = Math.sin(ctx.currentTime * 1.42);
    fade(breath.gain, ride ? 0 : (s.breathing / 550) * cycle ** 2);
    fade(
      motor.gain,
      warp ? (warp * s.engines) / 500 : ride ? (s.engines / 600) * (0.16 + thrust * 0.45) : 0,
    );
    fade(
      engine.frequency,
      42 + ride * 7 + thrust * 22 + warp * 150 + entry * (48 + Math.sin(ctx.currentTime * 19) * 9),
    );
  }
  function launch(seconds, volume) {
    if (!volume || !window.AudioContext) return;
    start(volume);
    const now = ctx.currentTime;
    const peak = now + seconds / 2;
    const end = now + seconds;
    // A soft engine fundamental under a rising band of filtered air.
    const output = gain(ctx.destination);
    const air = ctx.createBufferSource();
    air.buffer = buffer;
    air.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 0.65;
    filter.frequency.setValueAtTime(160, now);
    filter.frequency.exponentialRampToValueAtTime(1300, peak);
    filter.frequency.exponentialRampToValueAtTime(260, end);
    air.connect(filter).connect(output);
    const hum = gain(output);
    hum.gain.value = 0.32;
    const tone = oscillator(55, hum);
    tone.frequency.exponentialRampToValueAtTime(116, peak);
    tone.frequency.exponentialRampToValueAtTime(72, end);
    const envelope = Float32Array.from({ length: 65 }, (_, i) =>
      (volume / 500) * Math.sin((Math.PI * i) / 64) ** 2,
    );
    output.gain.setValueCurveAtTime(envelope, now, seconds);
    air.start(now);
    air.stop(end);
    tone.stop(end);
    air.onended = () => output.disconnect();
  }
  function click() {
    if (!ctx || !view.settings.clicks) return;
    const envelope = gain(master);
    const tone = oscillator(740, envelope);
    const now = ctx.currentTime;
    tone.frequency.exponentialRampToValueAtTime(440, now + 0.065);
    envelope.gain.linearRampToValueAtTime(view.settings.clicks / 800, now + 0.005);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    tone.stop(now + 0.1);
    tone.onended = () => envelope.disconnect();
  }
  const visibility = () => {
    if (document.hidden && ctx) ctx.suspend().catch(() => {});
    else if (ctx) start();
  };
  document.addEventListener("visibilitychange", visibility);
  return {
    start,
    launch,
    mix,
    click,
    dispose() {
      document.removeEventListener("visibilitychange", visibility);
      ctx?.close().catch(() => {});
    },
  };
}
