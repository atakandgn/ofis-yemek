/**
 * Prosedürel ses üretimi: hiçbir ses dosyası yok. Her ses Web Audio API'nin OfflineAudioContext'i ile
 * bir kez hesaplanır, 16-bit WAV'a çevrilir ve Howler.js'e blob URL olarak verilir.
 */

export type SoundId =
  | "kick"
  | "kickHard"
  | "touch"
  | "bump"
  | "post"
  | "wall"
  | "net"
  | "whistleShort"
  | "whistleLong"
  | "whistleEnd"
  | "cheer"
  | "ooh"
  | "crowdLoop"
  | "beep"
  | "beepGo"
  | "click"
  | "hover"
  | "chat"
  | "fanfare"
  | "menuMusic"
  | "bubble"
  | "powerUp"
  | "powerDown"
  | "freeze"
  | "pop";

const SAMPLE_RATE = 32_000;

type Ctx = OfflineAudioContext;

// ── Yardımcılar ─────────────────────────────────────────────────────────────

/** Deterministik gürültü (her açılışta aynı ses). */
function seeded(seed: number): () => number {
  let value = seed >>> 0 || 1;
  return () => {
    value ^= value << 13;
    value ^= value >>> 17;
    value ^= value << 5;
    return ((value >>> 0) / 4_294_967_296) * 2 - 1;
  };
}

function noiseBuffer(ctx: Ctx, seconds: number, color: "white" | "pink" | "brown", seed = 7): AudioBuffer {
  const length = Math.max(1, Math.floor(seconds * ctx.sampleRate));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  const random = seeded(seed);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
  for (let index = 0; index < length; index += 1) {
    const white = random();
    if (color === "white") data[index] = white;
    else if (color === "brown") {
      last = (last + 0.02 * white) / 1.02;
      data[index] = last * 3.5;
    } else {
      // Paul Kellet'in pembe gürültü filtresi
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[index] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
  }
  return buffer;
}

function noise(ctx: Ctx, color: "white" | "pink" | "brown", start: number, seconds: number, seed?: number): AudioBufferSourceNode {
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx, seconds, color, seed);
  source.start(start);
  return source;
}

function gain(ctx: Ctx, value = 1): GainNode {
  const node = ctx.createGain();
  node.gain.value = value;
  return node;
}

function filter(ctx: Ctx, type: BiquadFilterType, frequency: number, q = 0.7): BiquadFilterNode {
  const node = ctx.createBiquadFilter();
  node.type = type;
  node.frequency.value = frequency;
  node.Q.value = q;
  return node;
}

function osc(ctx: Ctx, type: OscillatorType, frequency: number, start: number, stop: number): OscillatorNode {
  const node = ctx.createOscillator();
  node.type = type;
  node.frequency.value = frequency;
  node.start(start);
  node.stop(stop);
  return node;
}

/** Hızlı atak + üstel sönüm zarfı. */
function envelope(param: AudioParam, start: number, attack: number, peak: number, decay: number): void {
  param.setValueAtTime(0.0001, start);
  param.exponentialRampToValueAtTime(Math.max(0.0002, peak), start + Math.max(0.001, attack));
  param.exponentialRampToValueAtTime(0.0001, start + attack + decay);
}

function chain(...nodes: AudioNode[]): AudioNode {
  for (let index = 0; index < nodes.length - 1; index += 1) nodes[index].connect(nodes[index + 1]);
  return nodes[nodes.length - 1];
}

function midi(note: number): number {
  return 440 * 2 ** ((note - 69) / 12);
}

// ── Ses tarifleri ───────────────────────────────────────────────────────────

function thump(ctx: Ctx, out: AudioNode, t: number, from: number, to: number, peak: number, decay: number): void {
  const tone = osc(ctx, "sine", from, t, t + decay + 0.05);
  tone.frequency.setValueAtTime(from, t);
  tone.frequency.exponentialRampToValueAtTime(to, t + decay * 0.6);
  const level = gain(ctx, 0);
  envelope(level.gain, t, 0.003, peak, decay);
  chain(tone, level, out);
}

function burst(ctx: Ctx, out: AudioNode, t: number, type: BiquadFilterType, frequency: number, q: number, peak: number, decay: number, seed = 3): void {
  const source = noise(ctx, "white", t, decay + 0.05, seed);
  const level = gain(ctx, 0);
  envelope(level.gain, t, 0.002, peak, decay);
  chain(source, filter(ctx, type, frequency, q), level, out);
}

function kick(ctx: Ctx, out: AudioNode, hard: boolean): void {
  thump(ctx, out, 0, hard ? 190 : 150, hard ? 42 : 55, hard ? 1 : 0.75, hard ? 0.24 : 0.16);
  burst(ctx, out, 0, "highpass", 2400, 0.7, hard ? 0.55 : 0.35, 0.025, 11);
  burst(ctx, out, 0, "bandpass", 950, 1.2, hard ? 0.5 : 0.3, hard ? 0.09 : 0.06, 12);
  if (hard) burst(ctx, out, 0.012, "lowpass", 400, 0.7, 0.6, 0.18, 13);
}

function whistleBlast(ctx: Ctx, out: AudioNode, t: number, length: number): void {
  const carrier = osc(ctx, "sine", 2850, t, t + length + 0.05);
  const trill = osc(ctx, "sine", 32, t, t + length + 0.05);
  const trillDepth = gain(ctx, 140);
  chain(trill, trillDepth);
  trillDepth.connect(carrier.frequency);
  const level = gain(ctx, 0);
  level.gain.setValueAtTime(0.0001, t);
  level.gain.exponentialRampToValueAtTime(0.32, t + 0.025);
  level.gain.setValueAtTime(0.32, t + length - 0.04);
  level.gain.exponentialRampToValueAtTime(0.0001, t + length);
  chain(carrier, level, out);
  // Nefes sesi
  const breath = noise(ctx, "white", t, length + 0.05, 21);
  const breathLevel = gain(ctx, 0);
  breathLevel.gain.setValueAtTime(0.0001, t);
  breathLevel.gain.exponentialRampToValueAtTime(0.08, t + 0.02);
  breathLevel.gain.setValueAtTime(0.08, t + length - 0.04);
  breathLevel.gain.exponentialRampToValueAtTime(0.0001, t + length);
  chain(breath, filter(ctx, "bandpass", 2900, 6), breathLevel, out);
}

function crowd(ctx: Ctx, out: AudioNode, t: number, seconds: number, formants: number[], swell: { attack: number; peak: number; hold: number; release: number }, seed: number): void {
  const level = gain(ctx, 0);
  level.gain.setValueAtTime(0.0001, t);
  level.gain.exponentialRampToValueAtTime(swell.peak, t + swell.attack);
  level.gain.setValueAtTime(swell.peak, t + swell.attack + swell.hold);
  level.gain.exponentialRampToValueAtTime(0.0001, t + swell.attack + swell.hold + swell.release);
  level.connect(out);
  formants.forEach((frequency, index) => {
    const source = noise(ctx, "pink", t, seconds, seed + index);
    const band = filter(ctx, "bandpass", frequency, 2.2);
    // Kalabalığın dalgalanması: yavaş, düzensiz genlik modülasyonu
    const wobble = osc(ctx, "sine", 0.7 + index * 0.37, t, t + seconds);
    const wobbleDepth = gain(ctx, 0.25);
    const voice = gain(ctx, 0.8 / formants.length);
    chain(wobble, wobbleDepth);
    wobbleDepth.connect(voice.gain);
    chain(source, band, voice, level);
  });
  const body = noise(ctx, "brown", t, seconds, seed + 40);
  chain(body, filter(ctx, "lowpass", 600, 0.5), gain(ctx, 0.5), level);
}

function claps(ctx: Ctx, out: AudioNode, t: number, seconds: number, count: number, seed: number): void {
  const random = seeded(seed);
  for (let index = 0; index < count; index += 1) {
    const at = t + ((random() + 1) / 2) * seconds;
    burst(ctx, out, at, "bandpass", 1400 + ((random() + 1) / 2) * 1400, 1.4, 0.05 + ((random() + 1) / 2) * 0.06, 0.03, seed + index);
  }
}

function fanWhistle(ctx: Ctx, out: AudioNode, t: number, from: number, to: number, length: number): void {
  const tone = osc(ctx, "sine", from, t, t + length + 0.05);
  tone.frequency.setValueAtTime(from, t);
  tone.frequency.linearRampToValueAtTime(to, t + length * 0.7);
  const level = gain(ctx, 0);
  envelope(level.gain, t, 0.08, 0.05, length);
  chain(tone, level, out);
}

function menuMusic(ctx: Ctx, out: AudioNode, bars: number, bpm: number): void {
  const beat = 60 / bpm;
  const master = gain(ctx, 0.9);
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -14;
  glue.ratio.value = 3;
  chain(master, glue, out);

  // Arp için küçük bir eko
  const delay = ctx.createDelay(1);
  delay.delayTime.value = beat * 0.75;
  const feedback = gain(ctx, 0.28);
  const delayOut = gain(ctx, 0.35);
  delay.connect(feedback);
  feedback.connect(delay);
  delay.connect(delayOut);
  delayOut.connect(master);

  // Am – F – C – G (her akor bir ölçü)
  const progression = [
    [57, 60, 64], // Am
    [53, 57, 60], // F
    [48, 52, 55], // C
    [55, 59, 62], // G
  ];
  for (let bar = 0; bar < bars; bar += 1) {
    const chord = progression[bar % progression.length];
    const barStart = bar * 4 * beat;

    // Pad: hafif detune edilmiş testere dişleri, yumuşak atak
    chord.forEach((note, index) => {
      for (const detune of [-7, 7]) {
        const voice = osc(ctx, "sawtooth", midi(note), barStart, barStart + 4 * beat + 0.3);
        voice.detune.value = detune;
        const level = gain(ctx, 0);
        level.gain.setValueAtTime(0.0001, barStart);
        level.gain.linearRampToValueAtTime(0.018, barStart + 0.35);
        level.gain.setValueAtTime(0.018, barStart + 4 * beat - 0.15);
        level.gain.linearRampToValueAtTime(0.0001, barStart + 4 * beat + 0.25);
        chain(voice, filter(ctx, "lowpass", 900 + index * 200, 0.6), level, master);
      }
    });

    // Bas: kök + oktav ile ritmik yürüyüş
    const root = chord[0] - 24;
    const bassPattern: Array<[number, number, number]> = [
      [0, root, 0.9], [1.5, root + 12, 0.6], [2, root, 0.9], [3, root + 7, 0.7], [3.5, root + 12, 0.5],
    ];
    for (const [offset, note, accent] of bassPattern) {
      const t = barStart + offset * beat;
      const tone = osc(ctx, "triangle", midi(note), t, t + beat * 0.9);
      const level = gain(ctx, 0);
      envelope(level.gain, t, 0.01, 0.32 * accent, beat * 0.8);
      chain(tone, filter(ctx, "lowpass", 700, 0.8), level, master);
    }

    // Arpej: sekizlik, kısa sönümlü kare dalga
    const arpNotes = [chord[0] + 12, chord[1] + 12, chord[2] + 12, chord[1] + 24, chord[2] + 12, chord[1] + 12, chord[0] + 24, chord[2] + 12];
    arpNotes.forEach((note, index) => {
      const t = barStart + index * beat * 0.5;
      const tone = osc(ctx, "square", midi(note), t, t + 0.25);
      const level = gain(ctx, 0);
      envelope(level.gain, t, 0.004, 0.045, 0.18);
      const tone2 = chain(tone, filter(ctx, "lowpass", 2600, 0.9), level);
      tone2.connect(master);
      tone2.connect(delay);
    });

    // Davul
    for (let step = 0; step < 8; step += 1) {
      const t = barStart + step * beat * 0.5;
      if (step === 0 || step === 4 || (bar % 2 === 1 && step === 7)) thump(ctx, master, t, 130, 45, 0.85, 0.22);
      if (step === 2 || step === 6) {
        burst(ctx, master, t, "bandpass", 1900, 0.9, 0.3, 0.14, 50 + step);
        thump(ctx, master, t, 210, 160, 0.18, 0.08);
      }
      const open = step === 7;
      burst(ctx, master, t, "highpass", 7000, 0.7, open ? 0.12 : 0.07, open ? 0.12 : 0.035, 70 + step);
    }
  }
}

// ── Render + WAV ────────────────────────────────────────────────────────────

interface Recipe {
  seconds: number;
  channels?: number;
  /** Döngü sesleri: son `loopTail` saniyelik kuyruk başa katlanır → kesintisiz döngü. */
  loopTail?: number;
  build: (ctx: Ctx, out: AudioNode) => void;
}

const MUSIC_BARS = 8;
const MUSIC_BPM = 118;

export const RECIPES: Record<SoundId, Recipe> = {
  kick: { seconds: 0.3, build: (ctx, out) => kick(ctx, out, false) },
  kickHard: { seconds: 0.4, build: (ctx, out) => kick(ctx, out, true) },
  touch: {
    seconds: 0.15,
    build: (ctx, out) => {
      thump(ctx, out, 0, 230, 90, 0.45, 0.07);
      burst(ctx, out, 0, "bandpass", 1300, 1, 0.18, 0.03, 5);
    },
  },
  bump: {
    seconds: 0.3,
    build: (ctx, out) => {
      thump(ctx, out, 0, 120, 48, 0.9, 0.16);
      burst(ctx, out, 0, "lowpass", 520, 0.7, 0.55, 0.12, 6);
    },
  },
  post: {
    seconds: 1.4,
    build: (ctx, out) => {
      const partials: Array<[number, number, number]> = [[523, 0.42, 1.2], [1294, 0.3, 0.9], [2153, 0.22, 0.6], [3407, 0.15, 0.4], [4820, 0.08, 0.25]];
      for (const [frequency, peak, decay] of partials) {
        const tone = osc(ctx, "sine", frequency, 0, decay + 0.1);
        const level = gain(ctx, 0);
        envelope(level.gain, 0, 0.002, peak, decay);
        chain(tone, level, out);
      }
      burst(ctx, out, 0, "highpass", 3000, 0.7, 0.4, 0.02, 9);
      thump(ctx, out, 0, 160, 70, 0.4, 0.1);
    },
  },
  wall: {
    seconds: 0.25,
    build: (ctx, out) => {
      burst(ctx, out, 0, "bandpass", 320, 2, 0.8, 0.12, 14);
      thump(ctx, out, 0, 95, 60, 0.45, 0.1);
    },
  },
  net: {
    seconds: 0.6,
    build: (ctx, out) => {
      const source = noise(ctx, "white", 0, 0.6, 15);
      const band = filter(ctx, "bandpass", 3200, 1.4);
      band.frequency.setValueAtTime(3400, 0);
      band.frequency.exponentialRampToValueAtTime(650, 0.42);
      const level = gain(ctx, 0);
      envelope(level.gain, 0, 0.03, 0.55, 0.45);
      chain(source, band, level, out);
    },
  },
  whistleShort: { seconds: 0.45, build: (ctx, out) => whistleBlast(ctx, out, 0.01, 0.34) },
  whistleLong: { seconds: 1.0, build: (ctx, out) => whistleBlast(ctx, out, 0.01, 0.85) },
  whistleEnd: {
    seconds: 1.8,
    build: (ctx, out) => {
      whistleBlast(ctx, out, 0.01, 0.26);
      whistleBlast(ctx, out, 0.42, 0.26);
      whistleBlast(ctx, out, 0.83, 0.85);
    },
  },
  cheer: {
    seconds: 5,
    build: (ctx, out) => {
      crowd(ctx, out, 0, 5, [720, 1150, 2450], { attack: 0.35, peak: 0.95, hold: 1.4, release: 3 }, 100);
      claps(ctx, out, 0.5, 4, 260, 200);
      fanWhistle(ctx, out, 0.4, 1800, 2700, 0.9);
      fanWhistle(ctx, out, 1.3, 2400, 2000, 0.7);
    },
  },
  ooh: {
    seconds: 2,
    build: (ctx, out) => crowd(ctx, out, 0, 2, [320, 860], { attack: 0.3, peak: 0.7, hold: 0.25, release: 1.3 }, 300),
  },
  crowdLoop: {
    seconds: 9,
    loopTail: 1,
    build: (ctx, out) => {
      crowd(ctx, out, 0, 9, [380, 900, 1700], { attack: 0.01, peak: 0.55, hold: 9, release: 0.01 }, 400);
      claps(ctx, out, 0, 9, 50, 500);
    },
  },
  beep: {
    seconds: 0.2,
    build: (ctx, out) => {
      const tone = osc(ctx, "sine", 880, 0, 0.2);
      const level = gain(ctx, 0);
      envelope(level.gain, 0, 0.005, 0.4, 0.14);
      chain(tone, level, out);
    },
  },
  beepGo: {
    seconds: 0.5,
    build: (ctx, out) => {
      for (const [type, frequency, peak] of [["sine", 1320, 0.4], ["square", 1320, 0.06]] as const) {
        const tone = osc(ctx, type, frequency, 0, 0.5);
        const level = gain(ctx, 0);
        envelope(level.gain, 0, 0.005, peak, 0.4);
        chain(tone, level, out);
      }
    },
  },
  click: {
    seconds: 0.08,
    build: (ctx, out) => {
      const tone = osc(ctx, "triangle", 1500, 0, 0.08);
      tone.frequency.exponentialRampToValueAtTime(820, 0.04);
      const level = gain(ctx, 0);
      envelope(level.gain, 0, 0.002, 0.35, 0.045);
      chain(tone, level, out);
    },
  },
  hover: {
    seconds: 0.05,
    build: (ctx, out) => {
      const tone = osc(ctx, "sine", 2100, 0, 0.05);
      const level = gain(ctx, 0);
      envelope(level.gain, 0, 0.002, 0.1, 0.025);
      chain(tone, level, out);
    },
  },
  chat: {
    seconds: 0.18,
    build: (ctx, out) => {
      [[0, 660], [0.06, 990]].forEach(([t, frequency]) => {
        const tone = osc(ctx, "sine", frequency, t, t + 0.1);
        const level = gain(ctx, 0);
        envelope(level.gain, t, 0.003, 0.25, 0.08);
        chain(tone, level, out);
      });
    },
  },
  fanfare: {
    seconds: 2.6,
    build: (ctx, out) => {
      const notes: Array<[number, number, number]> = [[0, 72, 0.22], [0.13, 76, 0.22], [0.26, 79, 0.22], [0.4, 84, 1.9]];
      for (const [t, note, length] of notes) {
        for (const multiple of [1, 2]) {
          const tone = osc(ctx, "sawtooth", midi(note) * multiple, t, t + length + 0.2);
          const level = gain(ctx, 0);
          envelope(level.gain, t, 0.03, multiple === 1 ? 0.14 : 0.04, length);
          chain(tone, filter(ctx, "lowpass", 2600, 1), level, out);
        }
      }
      [60, 67, 72].forEach((note) => {
        const tone = osc(ctx, "triangle", midi(note), 0.4, 2.4);
        const level = gain(ctx, 0);
        envelope(level.gain, 0.4, 0.05, 0.08, 1.9);
        chain(tone, level, out);
      });
      thump(ctx, out, 0, 90, 55, 0.7, 0.4);
      thump(ctx, out, 0.4, 90, 55, 0.8, 0.6);
    },
  },
  // ── Özel güçler + ifadeler ──
  bubble: {
    // Balon belirdi: tatlı, yükselen çan
    seconds: 0.5,
    build: (ctx, out) => {
      [[0, 1046], [0.07, 1318], [0.14, 1568]].forEach(([t, frequency]) => {
        const tone = osc(ctx, "sine", frequency, t, t + 0.35);
        const level = gain(ctx, 0);
        envelope(level.gain, t, 0.004, 0.22, 0.3);
        chain(tone, level, out);
      });
    },
  },
  powerUp: {
    // Güç alındı: hızlı yükselen arpej + parıltı
    seconds: 0.75,
    build: (ctx, out) => {
      [60, 64, 67, 72, 76, 79].forEach((note, index) => {
        const t = index * 0.055;
        const tone = osc(ctx, "square", midi(note), t, t + 0.16);
        const level = gain(ctx, 0);
        envelope(level.gain, t, 0.003, 0.1, 0.14);
        chain(tone, filter(ctx, "lowpass", 3200, 0.8), level, out);
      });
      const sweep = osc(ctx, "sawtooth", 300, 0, 0.6);
      sweep.frequency.exponentialRampToValueAtTime(1800, 0.45);
      const level = gain(ctx, 0);
      envelope(level.gain, 0, 0.05, 0.07, 0.5);
      chain(sweep, filter(ctx, "bandpass", 1200, 1.5), level, out);
      burst(ctx, out, 0.3, "highpass", 6000, 0.7, 0.18, 0.35, 21);
    },
  },
  powerDown: {
    // Güç bitti: inen "pıt pıt"
    seconds: 0.4,
    build: (ctx, out) => {
      [[0, 72], [0.09, 67], [0.18, 60]].forEach(([t, note]) => {
        const tone = osc(ctx, "triangle", midi(note), t, t + 0.12);
        const level = gain(ctx, 0);
        envelope(level.gain, t, 0.003, 0.18, 0.1);
        chain(tone, level, out);
      });
    },
  },
  freeze: {
    // Buz dalgası: kristal çınlama + soğuk rüzgâr
    seconds: 1.1,
    build: (ctx, out) => {
      burst(ctx, out, 0, "bandpass", 5200, 4, 0.4, 0.9, 31);
      [2093, 2637, 3136, 3951].forEach((frequency, index) => {
        const t = index * 0.06;
        const tone = osc(ctx, "sine", frequency, t, t + 0.7);
        const level = gain(ctx, 0);
        envelope(level.gain, t, 0.002, 0.12, 0.6);
        chain(tone, level, out);
      });
      thump(ctx, out, 0, 220, 90, 0.4, 0.25);
    },
  },
  pop: {
    // İfade baloncuğu: komik "plop"
    seconds: 0.2,
    build: (ctx, out) => {
      const tone = osc(ctx, "sine", 380, 0, 0.18);
      tone.frequency.exponentialRampToValueAtTime(980, 0.07);
      const level = gain(ctx, 0);
      envelope(level.gain, 0, 0.004, 0.45, 0.13);
      chain(tone, level, out);
    },
  },
  menuMusic: {
    seconds: (MUSIC_BARS * 4 * 60) / MUSIC_BPM + 1.2,
    channels: 2,
    loopTail: 1.2,
    build: (ctx, out) => menuMusic(ctx, out, MUSIC_BARS, MUSIC_BPM),
  },
};

function foldLoop(buffer: AudioBuffer, tailSeconds: number, ctx: Ctx): AudioBuffer {
  const tail = Math.floor(tailSeconds * buffer.sampleRate);
  const length = buffer.length - tail;
  const result = ctx.createBuffer(buffer.numberOfChannels, length, buffer.sampleRate);
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    const source = buffer.getChannelData(channel);
    const target = result.getChannelData(channel);
    target.set(source.subarray(0, length));
    for (let index = 0; index < tail; index += 1) target[index] += source[length + index];
  }
  return result;
}

export async function renderSound(id: SoundId): Promise<AudioBuffer> {
  const recipe = RECIPES[id];
  const channels = recipe.channels ?? 1;
  const OfflineCtor: typeof OfflineAudioContext =
    window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  const ctx = new OfflineCtor(channels, Math.ceil(recipe.seconds * SAMPLE_RATE), SAMPLE_RATE);
  const master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(ctx.destination);
  recipe.build(ctx, master);
  const rendered = await ctx.startRendering();
  return recipe.loopTail ? foldLoop(rendered, recipe.loopTail, ctx) : rendered;
}

export function audioBufferToWav(buffer: AudioBuffer): Blob {
  const channels = buffer.numberOfChannels;
  const frames = buffer.length;
  const bytesPerSample = 2;
  const dataSize = frames * channels * bytesPerSample;
  const view = new DataView(new ArrayBuffer(44 + dataSize));
  const write = (offset: number, text: string) => {
    for (let index = 0; index < text.length; index += 1) view.setUint8(offset + index, text.charCodeAt(index));
  };
  write(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * channels * bytesPerSample, true);
  view.setUint16(32, channels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, dataSize, true);
  const channelData = Array.from({ length: channels }, (_, channel) => buffer.getChannelData(channel));
  let peak = 0;
  for (const data of channelData) for (let index = 0; index < frames; index += 1) peak = Math.max(peak, Math.abs(data[index]));
  const normalize = peak > 0.98 ? 0.98 / peak : 1; // kırpılmayı önle
  let offset = 44;
  for (let index = 0; index < frames; index += 1) {
    for (let channel = 0; channel < channels; channel += 1) {
      const sample = Math.max(-1, Math.min(1, channelData[channel][index] * normalize));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([view], { type: "audio/wav" });
}
