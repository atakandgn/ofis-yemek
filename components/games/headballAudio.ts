import type { HeadBallEvent, PowerUpType } from "../../src/realtime/headballRules";

/**
 * Kafa Topu sesleri: hepsi Web Audio ile sentezlenir (ses dosyası yok).
 * Motor, test edilebilsin diye hazır bir AudioContext alır.
 */

type NoiseFilter = "lowpass" | "highpass" | "bandpass";

interface ToneOptions {
  frequency: number;
  endFrequency?: number;
  delay?: number;
  duration: number;
  volume: number;
  type?: OscillatorType;
  attack?: number;
  destination?: AudioNode;
}

interface NoiseOptions {
  delay?: number;
  duration: number;
  volume: number;
  filter: NoiseFilter;
  frequency: number;
  endFrequency?: number;
  q?: number;
  attack?: number;
  destination?: AudioNode;
}

const MIN_GAIN = 0.0001;
const CROWD_BASE_GAIN = 0.1;

export class HeadBallAudio {
  private readonly master: GainNode;
  private readonly noiseBuffer: AudioBuffer;
  private readonly liveNodes = new Set<AudioScheduledSourceNode>();
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private crowd: {
    source: AudioBufferSourceNode;
    lfo: OscillatorNode;
    level: GainNode;
    excitement: GainNode;
  } | null = null;
  private excitementLevel = 0;
  private lastPlayed = new Map<string, number>();
  private disposed = false;

  constructor(private readonly context: BaseAudioContext, volume = 0.9) {
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 14;
    compressor.ratio.value = 7;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.2;
    this.master = context.createGain();
    this.master.gain.value = volume;
    this.master.connect(compressor);
    compressor.connect(context.destination);

    const length = Math.max(1, Math.floor(context.sampleRate * 2));
    this.noiseBuffer = context.createBuffer(1, length, context.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let previous = 0;
    for (let index = 0; index < length; index += 1) {
      // Hafif alçak geçirilmiş gürültü: tribün uğultusu beyaz gürültüden daha doğal durur.
      const white = Math.random() * 2 - 1;
      previous = previous * 0.35 + white * 0.65;
      data[index] = previous;
    }
  }

  // ----------------------------------------------------------------- yardımcılar

  private track(source: AudioScheduledSourceNode, ...nodes: AudioNode[]): void {
    this.liveNodes.add(source);
    source.onended = () => {
      this.liveNodes.delete(source);
      source.disconnect();
      nodes.forEach((node) => node.disconnect());
    };
  }

  private tone(options: ToneOptions): void {
    if (this.disposed) return;
    const { context } = this;
    const start = context.currentTime + (options.delay ?? 0);
    const attack = options.attack ?? 0.006;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = options.type ?? "sine";
    oscillator.frequency.setValueAtTime(options.frequency, start);
    if (options.endFrequency) {
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, options.endFrequency), start + options.duration);
    }
    gain.gain.setValueAtTime(MIN_GAIN, start);
    gain.gain.linearRampToValueAtTime(options.volume, start + attack);
    gain.gain.exponentialRampToValueAtTime(MIN_GAIN, start + options.duration);
    oscillator.connect(gain);
    gain.connect(options.destination ?? this.master);
    this.track(oscillator, gain);
    oscillator.start(start);
    oscillator.stop(start + options.duration + 0.03);
  }

  private noise(options: NoiseOptions): void {
    if (this.disposed) return;
    const { context } = this;
    const start = context.currentTime + (options.delay ?? 0);
    const attack = options.attack ?? 0.004;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    filter.type = options.filter;
    filter.Q.value = options.q ?? 0.8;
    filter.frequency.setValueAtTime(options.frequency, start);
    if (options.endFrequency) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(20, options.endFrequency), start + options.duration);
    }
    gain.gain.setValueAtTime(MIN_GAIN, start);
    gain.gain.linearRampToValueAtTime(options.volume, start + attack);
    gain.gain.exponentialRampToValueAtTime(MIN_GAIN, start + options.duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(options.destination ?? this.master);
    this.track(source, filter, gain);
    source.start(start, Math.random() * 1.5);
    source.stop(start + options.duration + 0.03);
  }

  /** Aynı sesin çok sık üst üste binmesini (ör. top yerde titrerken) engeller. */
  private shouldPlay(key: string, minGapSeconds: number): boolean {
    const now = this.context.currentTime;
    const last = this.lastPlayed.get(key);
    if (last !== undefined && now - last < minGapSeconds) return false;
    this.lastPlayed.set(key, now);
    return true;
  }

  // ----------------------------------------------------------------- tribün

  startCrowd(): void {
    if (this.crowd || this.disposed) return;
    const { context } = this;
    const source = context.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;

    const low = context.createBiquadFilter();
    low.type = "bandpass";
    low.frequency.value = 480;
    low.Q.value = 0.55;
    const lowGain = context.createGain();
    lowGain.gain.value = 1;
    const high = context.createBiquadFilter();
    high.type = "bandpass";
    high.frequency.value = 1500;
    high.Q.value = 0.9;
    const highGain = context.createGain();
    highGain.gain.value = 0.45;

    const level = context.createGain();
    level.gain.setValueAtTime(MIN_GAIN, context.currentTime);
    level.gain.linearRampToValueAtTime(CROWD_BASE_GAIN, context.currentTime + 1.6);
    const excitement = context.createGain();
    excitement.gain.value = 1;

    // Yavaş dalgalanma: kalabalık nefes alıyormuş gibi.
    const lfo = context.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 0.21;
    const lfoDepth = context.createGain();
    lfoDepth.gain.value = CROWD_BASE_GAIN * 0.28;
    lfo.connect(lfoDepth);
    lfoDepth.connect(level.gain);

    source.connect(low);
    low.connect(lowGain);
    lowGain.connect(level);
    source.connect(high);
    high.connect(highGain);
    highGain.connect(level);
    level.connect(excitement);
    excitement.connect(this.master);

    source.start(0, Math.random() * 1.5);
    lfo.start();
    this.crowd = { source, lfo, level, excitement };
    this.scheduleSwell();
  }

  stopCrowd(): void {
    const crowd = this.crowd;
    if (!crowd) return;
    this.crowd = null;
    const now = this.context.currentTime;
    crowd.level.gain.cancelScheduledValues(now);
    crowd.level.gain.setTargetAtTime(MIN_GAIN, now, 0.15);
    for (const node of [crowd.source, crowd.lfo]) {
      try {
        node.stop(now + 0.8);
      } catch {
        // zaten durmuş olabilir
      }
    }
    this.clearTimers();
  }

  private scheduleSwell(): void {
    if (!this.crowd || this.disposed) return;
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      this.swell(0.35 + Math.random() * 0.35, 1.4 + Math.random());
      this.scheduleSwell();
    }, 4200 + Math.random() * 5200);
    this.timers.add(timer);
  }

  private clearTimers(): void {
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
  }

  /** Tribünün anlık coşkusu: 0 sakin, 1 çok heyecanlı (top kaleye yakınken yükselir). */
  setExcitement(value: number): void {
    if (!this.crowd) return;
    this.excitementLevel = Math.min(1, Math.max(0, value));
    this.crowd.excitement.gain.setTargetAtTime(1 + this.excitementLevel * 1.1, this.context.currentTime, 0.45);
  }

  /** Kalabalıktan kısa süreli "ooo!" dalgası. */
  swell(amount: number, seconds: number): void {
    if (!this.crowd) return;
    const now = this.context.currentTime;
    const base = 1 + this.excitementLevel * 1.1;
    const gain = this.crowd.excitement.gain;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(base + amount * 2.4, now, 0.12);
    gain.setTargetAtTime(base, now + seconds * 0.45, seconds * 0.3);
  }

  // ------------------------------------------------------------------ olaylar

  play(event: HeadBallEvent): void {
    if (this.disposed) return;
    const strength = Math.min(1, Math.max(0, event.strength));
    switch (event.type) {
      case "kick":
        if (this.shouldPlay("kick", 0.05)) this.kick(strength, event.power === "rocket");
        break;
      case "swing":
        if (this.shouldPlay("swing", 0.08)) this.swing();
        break;
      case "touch":
        if (this.shouldPlay("touch", 0.05)) this.touch(strength);
        break;
      case "bounce":
        if (this.shouldPlay("bounce", 0.06)) this.bounce(strength);
        break;
      case "wall":
        if (this.shouldPlay("wall", 0.06)) this.wall(strength);
        break;
      case "post":
        this.post(strength);
        break;
      case "block":
        if (this.shouldPlay("block", 0.08)) this.block(strength);
        break;
      case "serve":
        this.serve();
        break;
      case "goal":
        this.goal();
        break;
      case "kickoff":
        this.whistle(1);
        break;
      case "spawn":
        this.spawn();
        break;
      case "powerup":
        if (event.power) this.powerUp(event.power);
        break;
    }
  }

  kick(strength: number, rocket: boolean): void {
    const power = 0.55 + strength * 0.45;
    this.tone({ frequency: 190, endFrequency: 52, duration: 0.16, volume: 0.95 * power, type: "sine" });
    this.tone({ frequency: 360, endFrequency: 130, duration: 0.09, volume: 0.42 * power, type: "triangle" });
    this.noise({ duration: 0.05, volume: 0.5 * power, filter: "highpass", frequency: 2400, q: 0.7 });
    this.noise({ duration: 0.12, volume: 0.3 * power, filter: "lowpass", frequency: 900, endFrequency: 300 });
    this.swell(0.25 * power, 0.9);
    if (rocket) {
      this.tone({ frequency: 70, endFrequency: 36, duration: 0.5, volume: 0.5, type: "sine" });
      this.tone({ frequency: 120, endFrequency: 560, duration: 0.34, volume: 0.15, type: "sawtooth" });
      this.noise({ duration: 0.38, volume: 0.22, filter: "bandpass", frequency: 500, endFrequency: 3600, q: 1.2 });
    }
  }

  swing(): void {
    this.noise({ duration: 0.13, volume: 0.15, filter: "bandpass", frequency: 800, endFrequency: 2400, q: 1.1, attack: 0.03 });
  }

  touch(strength: number): void {
    const level = 0.35 + strength * 0.65;
    this.tone({ frequency: 250, endFrequency: 105, duration: 0.1, volume: 0.6 * level, type: "sine" });
    this.noise({ duration: 0.04, volume: 0.22 * level, filter: "lowpass", frequency: 1400 });
  }

  bounce(strength: number): void {
    const level = 0.3 + strength * 0.7;
    this.tone({ frequency: 150 + strength * 40, endFrequency: 68, duration: 0.13, volume: 0.65 * level, type: "sine" });
    this.noise({ duration: 0.035, volume: 0.16 * level, filter: "lowpass", frequency: 900 });
  }

  wall(strength: number): void {
    const level = 0.3 + strength * 0.7;
    this.tone({ frequency: 110, endFrequency: 60, duration: 0.11, volume: 0.45 * level, type: "triangle" });
    this.noise({ duration: 0.06, volume: 0.18 * level, filter: "lowpass", frequency: 650 });
  }

  post(strength: number): void {
    const level = 0.5 + strength * 0.5;
    this.tone({ frequency: 1240, duration: 0.5, volume: 0.22 * level, type: "triangle" });
    this.tone({ frequency: 1870, duration: 0.38, volume: 0.12 * level, type: "sine" });
    this.tone({ frequency: 3120, duration: 0.24, volume: 0.06 * level, type: "sine" });
    this.tone({ frequency: 180, endFrequency: 90, duration: 0.12, volume: 0.3 * level, type: "sine" });
    this.swell(0.9, 1.8); // "ooo!" — az kalsın gol olacaktı
  }

  spawn(): void {
    this.tone({ frequency: 880, duration: 0.22, volume: 0.07, type: "sine" });
    this.tone({ frequency: 1318.5, delay: 0.1, duration: 0.3, volume: 0.06, type: "sine" });
  }

  powerUp(type: PowerUpType): void {
    this.tone({ frequency: 660, endFrequency: 1320, duration: 0.13, volume: 0.16, type: "sine" });
    switch (type) {
      case "rocket":
        this.tone({ frequency: 80, endFrequency: 440, duration: 0.45, volume: 0.26, type: "sawtooth" });
        this.tone({ frequency: 55, endFrequency: 40, duration: 0.5, volume: 0.45, type: "sine" });
        this.noise({ duration: 0.4, volume: 0.18, filter: "bandpass", frequency: 400, endFrequency: 3200, q: 1.2 });
        break;
      case "speed":
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((frequency, index) => {
          this.tone({ frequency, delay: 0.04 + index * 0.05, duration: 0.14, volume: 0.13, type: "triangle" });
        });
        break;
      case "jump":
        this.tone({ frequency: 200, endFrequency: 900, duration: 0.3, volume: 0.22, type: "sine", attack: 0.02 });
        this.tone({ frequency: 400, endFrequency: 1500, delay: 0.1, duration: 0.22, volume: 0.1, type: "triangle" });
        break;
      case "freeze":
        [2093, 1760, 1397, 1047].forEach((frequency, index) => {
          this.tone({ frequency, delay: index * 0.07, duration: 0.4, volume: 0.1, type: "sine" });
        });
        this.noise({ duration: 0.5, volume: 0.1, filter: "highpass", frequency: 6000, q: 0.5, attack: 0.05 });
        break;
      case "giant":
        // Büyüme: kalın, yükselen bir "vuuum" + yaylanma
        this.tone({ frequency: 55, endFrequency: 190, duration: 0.55, volume: 0.24, type: "sawtooth", attack: 0.03 });
        this.tone({ frequency: 110, endFrequency: 330, duration: 0.5, volume: 0.18, type: "sine" });
        this.tone({ frequency: 160, endFrequency: 260, delay: 0.45, duration: 0.22, volume: 0.16, type: "triangle" });
        break;
      case "shrink":
        // Küçülme: inen "piuuv" + minik cıvıltılar
        this.tone({ frequency: 1400, endFrequency: 260, duration: 0.42, volume: 0.16, type: "sine" });
        [1800, 2200, 2600].forEach((frequency, index) => {
          this.tone({ frequency, delay: 0.32 + index * 0.05, duration: 0.07, volume: 0.07, type: "triangle" });
        });
        break;
      case "shield":
        // Kale duvarı: metalik çınlama + enerji parıltısı
        this.tone({ frequency: 880, duration: 0.6, volume: 0.14, type: "triangle" });
        this.tone({ frequency: 1318.5, duration: 0.5, volume: 0.1, type: "triangle" });
        this.tone({ frequency: 220, endFrequency: 440, duration: 0.3, volume: 0.16, type: "square" });
        this.noise({ duration: 0.6, volume: 0.08, filter: "bandpass", frequency: 3000, endFrequency: 6000, q: 2, attack: 0.08 });
        break;
      case "bigGoal":
        // Dev Kale: esneyip uzayan komik "boyyyng" + tribünden "ooo"
        this.tone({ frequency: 120, endFrequency: 480, duration: 0.6, volume: 0.2, type: "triangle", attack: 0.02 });
        this.tone({ frequency: 240, endFrequency: 960, delay: 0.05, duration: 0.5, volume: 0.1, type: "sine" });
        [0.55, 0.68].forEach((delay) => {
          this.tone({ frequency: 480, endFrequency: 360, delay, duration: 0.12, volume: 0.12, type: "square" });
        });
        this.swell(0.7, 1.6);
        break;
      case "reverse":
        // Ters kontrol: birbirini kesen iki kayan ses (sersemletici)
        this.tone({ frequency: 700, endFrequency: 260, duration: 0.45, volume: 0.13, type: "sine" });
        this.tone({ frequency: 260, endFrequency: 700, duration: 0.45, volume: 0.13, type: "triangle" });
        [0, 0.12, 0.24].forEach((delay) => {
          this.tone({ frequency: 520, endFrequency: 390, delay, duration: 0.1, volume: 0.06, type: "square" });
        });
        break;
    }
  }

  /** Kale Duvarına çarpan top: enerji "bzzt" + çınlama. */
  block(strength: number): void {
    const level = 0.5 + strength * 0.5;
    this.tone({ frequency: 240, endFrequency: 120, duration: 0.14, volume: 0.22 * level, type: "square" });
    this.tone({ frequency: 1100, duration: 0.3, volume: 0.12 * level, type: "triangle" });
    this.noise({ duration: 0.18, volume: 0.14 * level, filter: "bandpass", frequency: 2200, endFrequency: 900, q: 1.4 });
    this.swell(0.5, 1.2);
  }

  /** Servis: yukarıdan bırakılan top için yükselen "vuuş" ve tribün hareketlenmesi. */
  serve(): void {
    this.noise({ duration: 0.5, volume: 0.12, filter: "bandpass", frequency: 400, endFrequency: 1500, q: 1.2, attack: 0.1 });
    this.tone({ frequency: 520, endFrequency: 780, duration: 0.18, volume: 0.08, type: "triangle" });
    this.swell(0.35, 1.2);
  }

  /** Son 10 saniye uyarısı: dikkat çekici çift ton + tribün yükselir. */
  lastSeconds(): void {
    [0, 0.28].forEach((delay) => {
      this.tone({ frequency: 988, delay, duration: 0.2, volume: 0.14, type: "square" });
      this.tone({ frequency: 1318.5, delay: delay + 0.1, duration: 0.16, volume: 0.1, type: "square" });
    });
    this.swell(0.8, 2.6);
  }

  /** Geri sayım biplemesi; son 3 saniyede daha tiz ve güçlü. */
  countdownTick(secondsLeft: number): void {
    const final = secondsLeft <= 3;
    this.tone({ frequency: final ? 1568 : 1046.5, duration: final ? 0.18 : 0.12, volume: final ? 0.34 : 0.26, type: final ? "square" : "triangle" });
    this.tone({ frequency: final ? 784 : 523.25, duration: 0.1, volume: final ? 0.2 : 0.12, type: "sine" });
    if (final) this.setExcitement(1);
  }

  /** Maç sonu: üçlü düdük ardından sonuca göre kutlama ya da hüzün. */
  matchEnd(result: "win" | "lose" | "draw"): void {
    this.whistle(3);
    const start = 1.6;
    if (result === "win") {
      this.swell(1.2, 3.5);
      this.noise({ delay: start, duration: 3, volume: 0.5, filter: "bandpass", frequency: 600, endFrequency: 1200, q: 0.6, attack: 0.25 });
      [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((frequency, index) => {
        this.tone({ frequency, delay: start + index * 0.14, duration: index === 5 ? 0.7 : 0.2, volume: 0.1, type: "triangle" });
        this.tone({ frequency: frequency / 2, delay: start + index * 0.14, duration: 0.2, volume: 0.05, type: "square" });
      });
      [261.63, 329.63, 392, 523.25].forEach((frequency) => {
        this.tone({ frequency, delay: start + 0.84, duration: 1.2, volume: 0.06, type: "sine" });
      });
      [0, 0.35, 0.7, 1.2, 1.55].forEach((delay) => {
        this.tone({ frequency: 120, endFrequency: 42, delay: start + delay, duration: 0.24, volume: 0.45, type: "sine" });
      });
    } else if (result === "lose") {
      // Tribünden "ahh" + inen hüzünlü melodi
      this.noise({ delay: start, duration: 2, volume: 0.28, filter: "bandpass", frequency: 700, endFrequency: 300, q: 0.7, attack: 0.15 });
      [392, 369.99, 349.23, 293.66].forEach((frequency, index) => {
        this.tone({
          frequency, endFrequency: frequency * (index === 3 ? 0.94 : 0.99),
          delay: start + index * 0.38, duration: index === 3 ? 1.1 : 0.36, volume: 0.1, type: "sawtooth",
        });
      });
    } else {
      // Beraberlik: kısa alkış + nötr akor
      for (let clap = 0; clap < 10; clap += 1) {
        this.noise({ delay: start + clap * 0.13 + Math.random() * 0.04, duration: 0.07, volume: 0.12, filter: "bandpass", frequency: 1800, q: 0.9 });
      }
      [349.23, 440, 523.25].forEach((frequency) => {
        this.tone({ frequency, delay: start, duration: 1.1, volume: 0.06, type: "triangle" });
      });
    }
  }

  /** Hakem düdüğü: kısa tizli titreşim. `count` kez art arda çalar. */
  whistle(count = 1): void {
    for (let index = 0; index < count; index += 1) {
      const delay = index * 0.52;
      const duration = index === count - 1 && count > 1 ? 0.75 : 0.34;
      const { context } = this;
      const start = context.currentTime + delay;
      const carrier = context.createOscillator();
      const detuned = context.createOscillator();
      const tremolo = context.createOscillator();
      const tremoloDepth = context.createGain();
      const gain = context.createGain();
      carrier.type = "sine";
      detuned.type = "sine";
      carrier.frequency.setValueAtTime(2860, start);
      detuned.frequency.setValueAtTime(3010, start);
      tremolo.frequency.value = 31;
      tremoloDepth.gain.value = 0.025;
      gain.gain.setValueAtTime(MIN_GAIN, start);
      gain.gain.linearRampToValueAtTime(0.06, start + 0.02);
      gain.gain.setValueAtTime(0.06, start + duration - 0.05);
      gain.gain.exponentialRampToValueAtTime(MIN_GAIN, start + duration);
      tremolo.connect(tremoloDepth);
      tremoloDepth.connect(gain.gain);
      carrier.connect(gain);
      detuned.connect(gain);
      gain.connect(this.master);
      this.track(carrier, gain);
      this.track(detuned);
      this.track(tremolo, tremoloDepth);
      for (const node of [carrier, detuned, tremolo]) {
        node.start(start);
        node.stop(start + duration + 0.03);
      }
    }
  }

  /** GOOOL: tribün kükremesi + korna + davul + alkış. Yaklaşık 3 sn sürer. */
  goal(): void {
    this.swell(1.2, 3.4);
    // Tribün kükremesi: iki katman, orta frekans yükselir.
    this.noise({ duration: 3.2, volume: 0.62, filter: "bandpass", frequency: 520, endFrequency: 1150, q: 0.55, attack: 0.28 });
    this.noise({ duration: 2.8, volume: 0.22, filter: "bandpass", frequency: 1800, endFrequency: 2600, q: 0.7, attack: 0.4 });
    this.noise({ duration: 2.4, volume: 0.14, filter: "highpass", frequency: 4200, q: 0.5, attack: 0.5 });
    // Stad kornası: üçlü akor, hafif vibrato.
    const horn = this.context.createGain();
    const hornFilter = this.context.createBiquadFilter();
    hornFilter.type = "lowpass";
    hornFilter.frequency.value = 2200;
    hornFilter.connect(horn);
    horn.connect(this.master);
    const start = this.context.currentTime;
    horn.gain.setValueAtTime(MIN_GAIN, start);
    horn.gain.linearRampToValueAtTime(0.1, start + 0.04);
    horn.gain.setValueAtTime(0.1, start + 0.85);
    horn.gain.exponentialRampToValueAtTime(MIN_GAIN, start + 1.25);
    for (const frequency of [220, 277.18, 329.63]) {
      this.tone({ frequency, endFrequency: frequency * 1.01, duration: 1.25, volume: 0.1, type: "sawtooth", attack: 0.04, destination: hornFilter });
    }
    // Tribün davulu ve alkış.
    [0.15, 0.5, 0.85, 1.4, 1.75, 2.3, 2.65].forEach((delay, index) => {
      this.tone({ frequency: 120, endFrequency: 42, delay, duration: 0.24, volume: 0.5, type: "sine" });
      if (index % 2 === 1) {
        this.noise({ delay, duration: 0.1, volume: 0.18, filter: "bandpass", frequency: 1900, q: 0.9 });
      }
    });
    // Kutlama melodisi
    [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
      this.tone({ frequency, delay: 0.2 + index * 0.13, duration: 0.3, volume: 0.07, type: "triangle" });
    });
  }

  // ---------------------------------------------------------------- yaşam döngüsü

  setVolume(volume: number): void {
    this.master.gain.setTargetAtTime(Math.min(1, Math.max(0, volume)), this.context.currentTime, 0.03);
  }

  /** Çalan tüm sesleri keser (ör. sessize alınınca). */
  silence(): void {
    this.stopCrowd();
    this.liveNodes.forEach((node) => {
      node.onended = null;
      try {
        node.stop();
      } catch {
        // zaten durmuş olabilir
      }
      node.disconnect();
    });
    this.liveNodes.clear();
  }

  dispose(): void {
    this.silence();
    this.disposed = true;
    this.master.disconnect();
  }
}
