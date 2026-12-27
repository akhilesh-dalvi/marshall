import { isMuted, onMuteChange, setBlocked } from "@/lib/sound";

import type { Action } from "./cat";

/** Recordings of the real Marshall, in public/sounds. */
const FILES = ["meow-1", "meow-2", "meow-3", "chirp-1", "chirp-2", "purr"] as const;
type File = (typeof FILES)[number];

/** Browsers only allow sound after one of these. */
const GESTURES = ["pointerdown", "pointerup", "click", "keydown"] as const;

export class Voice {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private sounds = new Map<File, AudioBuffer>();
  private purring: { source: AudioBufferSourceNode; volume: GainNode } | null = null;
  private turn = { meow: 0, chirp: 0 };
  /** Something to say as soon as the recordings are in: your first click fetches them. */
  private later: { kind: "meow" | "chirp"; volume: number; by: number } | null = null;
  private wantsPurr = false;
  private loading = false;
  private stopListening: () => void;

  constructor() {
    this.stopListening = onMuteChange(this.mute);
    for (const gesture of GESTURES) window.addEventListener(gesture, this.gesture);
    // Some browsers allow sound straight away, and any does if you have already
    // clicked, say on the way here from another page.
    if (!isMuted()) this.wake();
    document.addEventListener("visibilitychange", this.hide);
  }

  /** Called whenever he starts doing something else. */
  react(action: Action) {
    if (action !== "purr" && action !== "loaf") this.hush();
    if (action === "meow") this.say("meow", 0.75, 0.04);
    else if (action === "crouch") this.say("chirp", 0.5, 0.1);
    else if (action === "wake") this.say("chirp", 0.45, 0.25);
    else if (action === "fall") this.say("chirp", 0.6, 1);
    else if (action === "purr") this.purr(0.9);
    // Falling asleep he purrs very softly, for a few breaths and not all night.
    else if (action === "loaf") this.purr(0.3);
  }

  /** The next of his meows or chirps, so it's rarely the same one twice in a row. */
  private say(kind: "meow" | "chirp", volume: number, delay: number) {
    if (isMuted()) return;
    // Any that didn't load are left out.
    const choice = FILES.filter((file) => file.startsWith(kind) && this.sounds.has(file));
    if (!choice.length) {
      this.later = { kind, volume, by: performance.now() + 2500 };
      return;
    }
    this.whenAwake(() => this.play(choice[this.turn[kind]++ % choice.length], volume, delay));
  }

  private purr(volume: number) {
    this.hush();
    this.wantsPurr = true;
    this.whenAwake(() => {
      if (this.wantsPurr) this.purring = this.play("purr", volume, 0);
    });
  }

  private hush() {
    this.wantsPurr = false;
    if (!this.purring || !this.context) return;
    const { source, volume } = this.purring;
    const now = this.context.currentTime;
    volume.gain.setTargetAtTime(0, now, 0.09);
    source.stop(now + 0.6);
    this.purring = null;
  }

  /** The computer can pause sound at any time, so start it again if need be. */
  private whenAwake(then: () => void) {
    const { context } = this;
    if (!context) return;
    if (context.state === "running") return then();
    if (document.hidden) return;
    const asked = performance.now();
    context.resume().then(
      () => {
        // Too late, and it would no longer go with what he's doing.
        if (performance.now() - asked < 1500) then();
      },
      () => {},
    );
  }

  private play(file: File, loudness: number, delay: number) {
    const { context, master } = this;
    const buffer = this.sounds.get(file);
    if (!context || !master || !buffer || isMuted()) return null;
    const source = new AudioBufferSourceNode(context, { buffer });
    const volume = new GainNode(context, { gain: loudness });
    source.connect(volume).connect(master);
    source.start(context.currentTime + delay);
    return { source, volume };
  }

  private gesture = (event: Event) => {
    // The speaker button has its own say in this.
    if (!isMuted() && !(event.target as Element).closest?.(".sound")) this.wake();
  };

  private wake() {
    if (!this.context) {
      const context = new AudioContext();
      this.context = context;
      this.master = new GainNode(context);
      this.master.connect(context.destination);
      context.onstatechange = this.awake;
    }
    if (this.context.state !== "running" && !document.hidden) this.context.resume().catch(() => {});
    this.awake();
  }

  /** Nothing is downloaded until he can be heard. */
  private awake = () => {
    const running = this.context?.state === "running";
    if (!document.hidden) setBlocked(!running);
    if (!running || this.loading) return;
    this.loading = true;
    for (const file of FILES) void this.load(file);
  };

  private async load(file: File, tries = 3): Promise<void> {
    try {
      const response = await fetch(`/sounds/${file}.mp3`);
      if (!response.ok) throw new Error(`${file}: ${response.status}`);
      const buffer = await this.context!.decodeAudioData(await response.arrayBuffer());
      this.sounds.set(file, buffer);
      this.catchUp();
    } catch {
      await new Promise((next) => setTimeout(next, 1500));
      if (tries > 1 && this.context?.state !== "closed") return this.load(file, tries - 1);
    }
  }

  private mute = () => {
    const muted = isMuted();
    if (this.context) this.master?.gain.setTargetAtTime(muted ? 0 : 1, this.context.currentTime, 0.02);
    if (muted) return;
    this.wake();
    // A chirp shows that it worked.
    this.say("chirp", 0.5, 0.05);
  };

  private catchUp() {
    const { later } = this;
    if (!later || !FILES.some((file) => file.startsWith(later.kind) && this.sounds.has(file))) return;
    this.later = null;
    if (performance.now() < later.by) this.say(later.kind, later.volume, 0);
  }

  /** Quiet while you're in another tab. */
  private hide = () => {
    if (document.hidden) void this.context?.suspend();
    else this.context?.resume().catch(() => {});
  };

  dispose() {
    this.stopListening();
    for (const gesture of GESTURES) window.removeEventListener(gesture, this.gesture);
    document.removeEventListener("visibilitychange", this.hide);
    if (this.context) this.context.onstatechange = null;
    void this.context?.close();
  }
}
