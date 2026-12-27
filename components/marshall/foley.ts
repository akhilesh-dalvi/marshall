/**
 * The little noises of what Marshall does: pats, pops and patter. Made on the
 * spot rather than recorded, and kept well under his voice.
 */

/** Notes that sound good in any order, so a mess of emojis is never a mess of noise. */
const TUNE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];

/** How much of his claws you hear in a tap, against his soft pads. */
const CLAWS = 1;

/** Give or take a bit, so nothing sounds the same twice. */
const about = (x: number, spread = 0.08) => x * (1 + (Math.random() * 2 - 1) * spread);

type Tone = { from: number; to: number; loud: number; seconds: number; pan?: number; delay?: number; type?: OscillatorType };
type Puff = { from: number; to: number; loud: number; seconds: number; pan?: number; delay?: number; type?: BiquadFilterType; sharp?: number };

export class Foley {
  private bus: GainNode;
  private hiss: AudioBuffer;
  private last: Record<string, number> = {};
  private note = 0;
  private bumps = 0;

  constructor(private context: BaseAudioContext, out: AudioNode) {
    // Holds things down if a lot happens at once.
    const limit = new DynamicsCompressorNode(context, { threshold: -26, ratio: 6, attack: 0.003, release: 0.12 });
    this.bus = new GainNode(context, { gain: 0.9 });
    this.bus.connect(limit).connect(out);
    this.hiss = context.createBuffer(1, context.sampleRate / 2, context.sampleRate);
    const samples = this.hiss.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }

  /** A paw coming down: a padded thump, toe by toe, and the tips of his claws. */
  pat(pan: number, both: boolean) {
    this.paw(pan, 1, 0);
    // The second one never lands at quite the same moment.
    if (both) this.paw(pan, 1.1, about(0.028, 0.4));
  }

  private paw(pan: number, weight: number, delay: number) {
    // The big soft pad. Fur and flesh, so mostly a dull puff with hardly any note.
    this.puff({ from: about(420), to: 190, loud: 0.62 * weight, seconds: 0.075, pan, delay, sharp: 1.1 });
    this.tone({ from: about(165), to: 120, loud: 0.09 * weight, seconds: 0.05, pan, delay });
    // Four toes, one just after another.
    for (let toe = 0; toe < 4; toe++) {
      const after = delay + 0.004 + toe * about(0.0065, 0.45);
      this.puff({ from: about(950, 0.25), to: 520, loud: about(0.13, 0.35) * weight, seconds: 0.016, pan, delay: after, sharp: 1.6 });
    }
    // Claws, just touching.
    for (let claw = 0; claw < 2; claw++) {
      const after = delay + 0.009 + claw * about(0.011, 0.5);
      this.puff({ from: about(4300, 0.15), to: 3600, loud: about(0.05 * CLAWS, 0.4), seconds: 0.007, pan, delay: after, sharp: 5 });
    }
  }

  /** A date springing up from under his paw, and landing. */
  boing(pan: number) {
    this.tone({ from: about(300, 0.05), to: about(640, 0.05), loud: 0.026, seconds: 0.15, pan, delay: 0.18, type: "triangle" });
    this.tone({ from: 420, to: 260, loud: 0.014, seconds: 0.06, pan, delay: 0.66 });
  }

  /** An emoji hitting the floor, or another one. `force` is 0 to 1. */
  land(pan: number, force: number, size: number) {
    if (this.tooSoon("land", about(0.095, 0.35))) return;
    const pitch = about(430 * (45 / size), 0.12);
    this.tone({ from: pitch, to: pitch * 0.62, loud: 0.014 + 0.045 * force, seconds: 0.055, pan });
  }

  /** Marshall running into one: up the scale, one note each. */
  knock(pan: number) {
    if (this.context.currentTime - (this.last.knock ?? -9) > 4) this.note = 0;
    if (this.tooSoon("knock", 0.075)) return;
    const pitch = TUNE[this.note < TUNE.length ? this.note : TUNE.length - 1 - (this.note % 4)];
    this.note++;
    this.tone({ from: pitch, to: pitch * 0.995, loud: 0.085, seconds: 0.24, pan });
    this.tone({ from: pitch * 3.9, to: pitch * 3.8, loud: 0.018, seconds: 0.05, pan });
  }

  /** One gone over the edge of the page. */
  gone(pan: number) {
    if (this.tooSoon("gone", 0.09)) return;
    this.tone({ from: about(700), to: about(1500), loud: 0.036, seconds: 0.075, pan });
  }

  /** Air: a swat, or something thrown. */
  swish(pan: number, loud = 1) {
    this.puff({ from: 500, to: about(1900, 0.2), loud: 0.07 * loud, seconds: 0.17, pan });
  }

  /** Marshall, keeling over. */
  thud(pan: number, delay: number) {
    this.tone({ from: 130, to: 52, loud: 0.2, seconds: 0.17, pan, delay });
    this.puff({ from: 700, to: 200, loud: 0.07, seconds: 0.09, pan, delay, type: "lowpass" });
  }

  /** A page of the calendar turning, or a picture flipping over, which is `light`er. */
  page(way: 1 | -1, light = false) {
    if (this.tooSoon("page", 0.14)) return;
    const loud = light ? 0.55 : 1;
    // The paper lifts and flutters over...
    this.puff({ from: about(1500), to: about(4200), loud: 0.14 * loud, seconds: light ? 0.08 : 0.13, pan: way * 0.4, sharp: 0.7 });
    if (!light) {
      for (let i = 0; i < 3; i++) this.puff({ from: about(2600, 0.2), to: 1700, loud: 0.07, seconds: 0.022, pan: way * (0.2 - i * 0.2), delay: 0.05 + i * about(0.026, 0.3) });
    }
    // ...and settles.
    this.puff({ from: about(900), to: 350, loud: 0.11 * loud, seconds: 0.06, pan: way * -0.3, delay: light ? 0.07 : 0.15, type: "lowpass" });
  }

  /** Taking hold of an emoji. */
  pluck(pan: number) {
    this.tone({ from: about(520), to: about(880), loud: 0.045, seconds: 0.05, pan, type: "triangle" });
  }

  /** A mouthful of something crunchy. */
  crunch(pan: number) {
    for (let i = 0; i < 4; i++) {
      this.puff({ from: about(1900, 0.35), to: 900, loud: about(0.16, 0.3), seconds: 0.028, pan, delay: i * about(0.03, 0.4), sharp: 1.6 });
    }
  }

  /** A few soft notes, one after another. */
  chime() {
    [0, 2, 4, 6].forEach((note, i) => this.tone({ from: TUNE[note], to: TUNE[note], loud: 0.04, seconds: 0.9, pan: i * 0.16 - 0.24, delay: i * 0.13 }));
  }

  /** Something dragged along the floor, a step at a time. `effort` is 0 to 1. */
  scuff(pan: number, effort: number) {
    if (this.tooSoon("scuff", 0.09)) return;
    this.puff({ from: about(560, 0.15), to: about(1100, 0.15), loud: 0.13 + 0.16 * effort, seconds: about(0.13, 0.2), pan, sharp: 1 });
  }

  /** Half a turn of a furry ball. The longer it goes on, the quieter it gets. */
  tumble(pan: number) {
    if (this.context.currentTime - (this.last.tumble ?? -9) > 1.2) this.bumps = 0;
    if (this.tooSoon("tumble", 0.13)) return;
    const loud = Math.max(0.3, 0.88 ** this.bumps) * (this.bumps++ % 2 ? 0.7 : 1);
    this.puff({ from: about(480), to: 200, loud: 0.52 * loud, seconds: 0.085, pan, sharp: 0.9 });
    this.puff({ from: about(1500, 0.2), to: 900, loud: 0.05 * loud, seconds: 0.12, pan, sharp: 0.6 });
  }

  /** One pair of paws, flat out. */
  patter(pan: number) {
    if (this.tooSoon("patter", 0.08)) return;
    this.puff({ from: about(620, 0.2), to: 260, loud: 0.05, seconds: 0.035, pan, type: "lowpass" });
  }

  private tooSoon(what: string, gap: number) {
    const now = this.context.currentTime;
    if (now - (this.last[what] ?? -9) < gap) return true;
    this.last[what] = now;
    return false;
  }

  private tone({ from, to, loud, seconds, pan = 0, delay = 0, type = "sine" }: Tone) {
    const at = this.context.currentTime + delay;
    const source = new OscillatorNode(this.context, { type, frequency: from });
    source.frequency.setValueAtTime(from, at);
    source.frequency.exponentialRampToValueAtTime(to, at + seconds);
    this.shape(source, loud, seconds, pan, at);
  }

  private puff({ from, to, loud, seconds, pan = 0, delay = 0, type = "bandpass", sharp = 0.8 }: Puff) {
    const at = this.context.currentTime + delay;
    const source = new AudioBufferSourceNode(this.context, { buffer: this.hiss });
    const filter = new BiquadFilterNode(this.context, { type, frequency: from, Q: sharp });
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + seconds);
    source.connect(filter);
    this.shape(source, loud, seconds, pan, at, filter);
  }

  /** In quickly, out softly, then gone. */
  private shape(source: AudioScheduledSourceNode, loud: number, seconds: number, pan: number, at: number, from: AudioNode = source) {
    const volume = new GainNode(this.context, { gain: 0 });
    volume.gain.setValueAtTime(0.0001, at);
    volume.gain.exponentialRampToValueAtTime(loud, at + Math.min(0.006, seconds / 4));
    volume.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    const place = new StereoPannerNode(this.context, { pan: Math.max(-0.7, Math.min(0.7, pan)) });
    from.connect(volume).connect(place).connect(this.bus);
    if (source instanceof AudioBufferSourceNode) source.start(at, Math.random() * 0.3);
    else source.start(at);
    source.stop(at + seconds + 0.02);
  }
}
