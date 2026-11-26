import assert from "node:assert/strict";
import { HeadBallAudio } from "./headballAudio";
import { POWER_UP_TYPES, type HeadBallEvent, type HeadBallEventType } from "../../src/realtime/headballRules";

/** Web Audio çağrılarını sayan, tarayıcı gerektirmeyen sahte ses bağlamı. */
function createFakeContext() {
  const stats = { oscillators: 0, sources: 0, started: 0, stopped: 0, finishedByDispose: 0 };
  const param = () => ({
    value: 0,
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    setTargetAtTime() {},
    cancelScheduledValues() {},
  });
  const node = (extra: Record<string, unknown> = {}) => ({
    connect() {},
    disconnect() {},
    onended: null as null | (() => void),
    start() { stats.started += 1; },
    stop() { stats.stopped += 1; },
    gain: param(),
    frequency: param(),
    Q: param(),
    threshold: param(),
    knee: param(),
    ratio: param(),
    attack: param(),
    release: param(),
    type: "sine",
    buffer: null,
    loop: false,
    ...extra,
  });
  const context = {
    currentTime: 0,
    sampleRate: 8000,
    destination: node(),
    createGain: () => node(),
    createOscillator: () => { stats.oscillators += 1; return node(); },
    createBufferSource: () => { stats.sources += 1; return node(); },
    createBiquadFilter: () => node(),
    createDynamicsCompressor: () => node(),
    createBuffer: (_channels: number, length: number) => ({ getChannelData: () => new Float32Array(length) }),
  };
  return { context: context as unknown as BaseAudioContext, stats, fake: context };
}

const ALL_TYPES: HeadBallEventType[] = [
  "kick", "swing", "touch", "bounce", "wall", "post", "block", "goal", "kickoff", "serve", "spawn", "powerup",
];
const event = (type: HeadBallEventType, extra: Partial<HeadBallEvent> = {}): HeadBallEvent => ({
  seq: 1, type, x: 450, y: 300, strength: 0.8, ...extra,
});

// Her olay türü hatasız çalınır ve ses düğümü üretir.
for (const type of ALL_TYPES) {
  const { context, stats, fake } = createFakeContext();
  const audio = new HeadBallAudio(context);
  const before = stats.oscillators + stats.sources;
  audio.play(event(type, { power: type === "powerup" ? "speed" : undefined }));
  fake.currentTime += 1;
  assert.ok(stats.oscillators + stats.sources > before, `${type} olayı ses üretmeli`);
  audio.dispose();
}

// Her güç balonu türünün kendine ait sesi vardır.
for (const power of POWER_UP_TYPES) {
  const { context, stats } = createFakeContext();
  const audio = new HeadBallAudio(context);
  audio.play(event("powerup", { power }));
  assert.ok(stats.oscillators >= 3, `${power} sesi birden çok katmandan oluşmalı`);
  audio.dispose();
}

// Maç sonu, son 10 saniye ve geri sayım sesleri.
for (const play of [
  (audio: HeadBallAudio) => audio.matchEnd("win"),
  (audio: HeadBallAudio) => audio.matchEnd("lose"),
  (audio: HeadBallAudio) => audio.matchEnd("draw"),
  (audio: HeadBallAudio) => audio.lastSeconds(),
  (audio: HeadBallAudio) => audio.countdownTick(5),
  (audio: HeadBallAudio) => audio.countdownTick(2),
]) {
  const { context, stats } = createFakeContext();
  const audio = new HeadBallAudio(context);
  play(audio);
  assert.ok(stats.oscillators + stats.sources > 0, "özel anlar ses üretmeli");
}

// Roket vuruşu normal vuruştan daha çok katmanlıdır.
{
  const normal = createFakeContext();
  new HeadBallAudio(normal.context).play(event("kick"));
  const rocket = createFakeContext();
  new HeadBallAudio(rocket.context).play(event("kick", { power: "rocket" }));
  assert.ok(
    rocket.stats.oscillators + rocket.stats.sources > normal.stats.oscillators + normal.stats.sources,
    "roket vuruşu ek ses katmanları içermeli",
  );
}

// Aynı ses çok sık tetiklenirse üst üste binmez (top yerde titrerken).
{
  const { context, stats, fake } = createFakeContext();
  const audio = new HeadBallAudio(context);
  audio.play(event("bounce"));
  const first = stats.oscillators + stats.sources;
  audio.play(event("bounce"));
  assert.equal(stats.oscillators + stats.sources, first, "çok yakın ikinci sıçrama sesi yutulmalı");
  fake.currentTime += 0.2;
  audio.play(event("bounce"));
  assert.ok(stats.oscillators + stats.sources > first, "aralık geçince ses yeniden çalmalı");
}

// Tribün başlar, susturulunca kesilir; dispose sonrası olay çalınmaz.
{
  const { context, stats } = createFakeContext();
  const audio = new HeadBallAudio(context);
  audio.startCrowd();
  assert.ok(stats.sources >= 1 && stats.oscillators >= 1, "tribün gürültü + dalgalanma üretmeli");
  audio.setExcitement(1);
  audio.silence();
  assert.ok(stats.stopped >= 2, "susturma çalan kaynakları durdurmalı");
  const before = stats.oscillators + stats.sources;
  audio.dispose();
  audio.play(event("goal"));
  assert.equal(stats.oscillators + stats.sources, before, "dispose sonrası ses çalmamalı");
}

console.log("✅ Kafa Topu ses motoru testleri başarılı");
