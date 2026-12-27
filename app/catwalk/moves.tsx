"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { GROUND, REACH, VIEW, onScreen, type Marshall } from "@/components/marshall/cat";
import type { Clip, Frame as Still, Heard } from "@/components/marshall/clips";
import { Mood, SMACK, SMACK_TIME, Smack } from "@/components/marshall/extras";
import { Voice } from "@/components/marshall/voice";
import { SoundButton } from "@/components/sound-button";
import styles from "./moves.module.css";

/** One Marshall, his canvas, and everything he has been filmed doing. */
type Camera = {
  cat: Marshall;
  canvas: HTMLCanvasElement;
  film: (clip: Clip, heading: number) => Still[];
};
type Kit = { clips: Clip[]; viewer: Camera; rows: Camera; frameAt: (clip: Clip, frame: number) => number };

/** His size on the calendar, which the signs over his head are drawn for. */
const LIFE_SIZE = 112;
/** A picture in a row: its size, how big he is in it, and where he stands. */
const CELL = { width: 150, height: 140, unit: 72, floor: 112 };

const ARROWS = [
  ["Up left", -1, -1], ["Up", 0, -1], ["Up right", 1, -1],
  ["Left", -1, 0], null, ["Right", 1, 0],
  ["Down left", -1, 1], ["Down", 0, 1], ["Down right", 1, 1],
] as const;
const headingOf = (x: number, y: number) => -Math.atan2(y, x);

async function setUp(canvas: HTMLCanvasElement): Promise<Kit> {
  const [{ Marshall }, { CLIPS, film, frameAt }] = await Promise.all([
    import("@/components/marshall/cat"),
    import("@/components/marshall/clips"),
  ]);
  const camera = async (on: HTMLCanvasElement): Promise<Camera> => {
    const cat = await Marshall.create(on);
    const films = new Map<string, Still[]>();
    return {
      cat,
      canvas: on,
      film(clip, heading) {
        const key = `${clip.name} ${heading}`;
        let taken = films.get(key);
        if (!taken) films.set(key, (taken = film(cat, clip, heading)));
        return taken;
      },
    };
  };
  const viewer = await camera(canvas);
  const rows = await camera(document.createElement("canvas"));
  rows.cat.resize(CELL.unit);
  return { clips: CLIPS, viewer, rows, frameAt };
}

/** Puts the z's, hearts, stars and paw lines where they were at this moment, held still. */
function dress(box: HTMLElement, cat: Marshall, unit: number) {
  const size = unit / LIFE_SIZE;
  const mood = box.querySelector<HTMLElement>(".mood");
  if (mood) {
    const now = cat.mood;
    mood.dataset.mood = now?.name ?? "";
    if (now) {
      mood.style.transform = `translate(${now.x * unit}px, ${-now.y * unit}px) scale(${size})`;
      for (const animation of mood.getAnimations({ subtree: true })) {
        animation.pause();
        animation.currentTime = now.age * 1000;
      }
    }
  }
  const { ahead, below } = cat.touch ?? { ahead: REACH, below: 0 };
  const paw = {
    x: Math.cos(cat.heading) * ahead * unit,
    y: (-Math.sin(cat.heading) * ahead * GROUND + below * Math.sqrt(1 - GROUND * GROUND)) * unit,
  };
  const smack = box.querySelector<SVGElement>(".smack");
  if (smack) {
    // Zoom enlarges the distance as well.
    smack.style.zoom = `${size}`;
    smack.style.translate = `${paw.x / size}px ${paw.y / size}px`;
    smack.style.rotate = `${onScreen(cat.heading)}rad`;
    const [animation] = smack.getAnimations().length ? smack.getAnimations() : [smack.animate(SMACK, { ...SMACK_TIME, fill: "forwards" })];
    animation.pause();
    animation.currentTime = cat.impact === null ? SMACK_TIME.duration : cat.impact * 1000;
  }
  const prop = box.querySelector<HTMLElement>("[data-prop]");
  // An emoji is held by its middle. A button hangs below the edge he stands on.
  if (prop?.dataset.prop === "emoji") prop.style.transform = `translate(${paw.x}px, ${paw.y - 0.02 * unit}px) scale(${size}) translate(-50%, -50%)`;
  else if (prop) prop.style.transform = `translate(${paw.x}px, ${0.02 * unit}px) scale(${size}) translateX(-50%)`;
}

/** His voice says no more than this often here, or a short clip going round would nag. */
const VOICE_GAP = 2500;

/** What the calendar would play at this moment. */
function sound(voice: Voice, { what, action }: Heard, speed: number, spoke: { at: number }) {
  const { noises } = voice;
  if (what === "stride") {
    if (action === "haul") return noises?.scuff(0, 0.3);
    return action === "roll" ? noises?.tumble(0) : noises?.patter(0);
  }
  if (what === "hit") return action === "swat" ? noises?.swish(0) : noises?.pat(0, action === "both");
  if (action === "fall") noises?.thud(0, 1.12 / speed);
  if (["meow", "wake", "fall", "crouch", "glare"].includes(action)) {
    if (performance.now() - spoke.at < VOICE_GAP) return;
    spoke.at = performance.now();
  }
  voice.react(action);
}

function Prop({ of: clip }: { of: Clip }) {
  if (clip.prop === "emoji") return <span data-prop="emoji" className={styles.emoji}>👹</span>;
  if (clip.prop === "button") return <span data-prop="button" className={styles.button}>Year</span>;
  return null;
}

export function Moves() {
  const page = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const bonesCanvas = useRef<HTMLCanvasElement>(null);
  const stand = useRef<HTMLDivElement>(null);
  const spot = useRef<HTMLDivElement>(null);
  /** Seconds into the clip. */
  const time = useRef(0);
  const voice = useRef<Voice | null>(null);
  const spoke = useRef({ at: -VOICE_GAP });
  const [kit, setKit] = useState<Kit | null>(null);
  const [failed, setFailed] = useState(false);
  const [unit, setUnit] = useState(0);
  const [chosen, setChosen] = useState(1);
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [arrow, setArrow] = useState("Down right");
  const [bones, setBones] = useState(false);

  const facing = ARROWS.find((a) => a?.[0] === arrow)!;
  const heading = headingOf(facing[1], facing[2]);
  const clip = kit?.clips[chosen];

  useEffect(() => {
    let gone = false;
    let made: Kit | null = null;
    setUp(canvas.current!).then(
      (next) => {
        made = next;
        if (gone) return close();
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(false);
        setKit(next);
      },
      () => setFailed(true),
    );
    const close = () => [made?.viewer, made?.rows].forEach((camera) => camera?.cat.dispose());
    return () => {
      gone = true;
      close();
    };
  }, []);

  useEffect(() => {
    const his = new Voice();
    voice.current = his;
    return () => his.dispose();
  }, []);

  // As big as fits.
  useEffect(() => {
    if (!kit || !stand.current) return;
    const watch = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      const next = Math.floor(Math.min(width / VIEW.width, height / VIEW.height));
      kit.viewer.cat.resize(next);
      setUnit(next);
    });
    watch.observe(stand.current);
    return () => watch.disconnect();
  }, [kit]);

  useEffect(() => {
    if (!kit || !clip || !unit) return;
    const { viewer, frameAt } = kit;
    const taken = viewer.film(clip, heading);

    const draw = (index: number) => {
      viewer.cat.show(taken[Math.min(index, taken.length - 1)]);
      dress(spot.current!, viewer.cat, unit);
      drawBones(bonesCanvas.current!, bones ? viewer.cat : null, unit);
    };
    if (!playing) {
      draw(frameAt(clip, frame));
      return;
    }
    let last = performance.now();
    let shown = Math.floor(time.current * 60) - 1;
    let id = requestAnimationFrame(function tick(now) {
      time.current = (time.current + (speed * Math.min(100, Math.max(0, now - last))) / 1000) % clip.seconds;
      last = now;
      const index = Math.min(taken.length - 1, Math.floor(time.current * 60));
      draw(index);
      // Every frame since the last one drawn, round the end if need be.
      while (shown !== index) {
        shown = (shown + 1) % taken.length;
        for (const heard of taken[shown].heard) if (voice.current) sound(voice.current, heard, speed, spoke.current);
      }
      setFrame(Math.floor((time.current / clip.seconds) * clip.frames));
      id = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(id);
      // Stops a purr. Nothing else goes on for long.
      voice.current?.react("stand");
    };
    // While playing, `frame` only follows along.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kit, clip, unit, heading, playing, speed, bones, playing ? null : frame]);

  function choose(index: number) {
    time.current = 0;
    spoke.current.at = -VOICE_GAP;
    setChosen(index);
    setFrame(0);
  }

  function goTo(next: number, of = clip) {
    if (!of) return;
    const wrapped = (next + of.frames) % of.frames;
    time.current = (wrapped / of.frames) * of.seconds;
    setPlaying(false);
    setFrame(wrapped);
  }

  return (
    <main ref={page} className={styles.page}>
      <header className={styles.top}>
        <h1>Marshall’s catwalk</h1>
        <div>
          <SoundButton />
          <Link href="/">Calendar</Link>
        </div>
      </header>

      <section className={styles.studio} aria-label="Viewer">
        <div ref={stand} className={styles.stand}>
          <div ref={spot} className={styles.spot} style={{ top: `calc(50% + ${(VIEW.height / 2 - VIEW.ground) * unit}px)` }}>
            <div className={styles.rug} style={{ width: unit * 2.2, height: unit * 0.86 }} />
            {clip && <Prop key={clip.name} of={clip} />}
            <canvas ref={canvas} className={styles.cat} style={{ left: (-VIEW.width / 2) * unit, top: -(VIEW.height - VIEW.ground) * unit }} />
            <canvas ref={bonesCanvas} className={styles.bones} />
            <Mood />
            <Smack />
          </div>
          {!kit && <p>{failed ? "This browser can’t show 3D, so he can’t come out." : "Getting him ready…"}</p>}
        </div>

        <div className={styles.controls}>
          <div className={styles.clips}>
            {kit?.clips.map(({ name }, i) => (
              <button key={name} aria-pressed={i === chosen} onClick={() => choose(i)}>{name}</button>
            ))}
          </div>
          {clip && <p className={styles.when}>{clip.when}</p>}
          <div className={styles.transport}>
            <button aria-label="Previous frame" onClick={() => goTo(frame - 1)}><Arrow x={-1} y={0} /></button>
            <button className={styles.play} onClick={() => setPlaying(!playing)}>{playing ? "Pause" : "Play"}</button>
            <button aria-label="Next frame" onClick={() => goTo(frame + 1)}><Arrow x={1} y={0} /></button>
            <output>Frame {frame + 1} / {clip?.frames ?? "–"}</output>
          </div>
          <input
            type="range"
            aria-label="Frame"
            min={0}
            max={(clip?.frames ?? 1) - 1}
            value={frame}
            onChange={(event) => goTo(Number(event.target.value))}
          />
          <div className={styles.options}>
            <div className={styles.arrows} role="group" aria-label="Direction">
              {ARROWS.map((a, i) =>
                a ? (
                  <button key={a[0]} aria-label={a[0]} aria-pressed={a[0] === arrow} onClick={() => setArrow(a[0])}>
                    <Arrow x={a[1]} y={a[2]} />
                  </button>
                ) : (
                  <span key={i} />
                ),
              )}
            </div>
            <div>
              <div className={styles.speeds} role="group" aria-label="Speed">
                {[0.1, 0.25, 0.5, 1].map((n) => (
                  <button key={n} aria-pressed={n === speed} onClick={() => setSpeed(n)}>{n}×</button>
                ))}
              </div>
              <button aria-pressed={bones} onClick={() => setBones(!bones)}>Show bones</button>
            </div>
          </div>
          <p className={styles.note}>On the calendar he turns to face you whenever he stops, so only walking, running and dragging go in all eight directions.</p>
        </div>
      </section>

      {kit?.clips.map((row, i) => (
        <article key={row.name} className={styles.row}>
          <h2>{row.name}</h2>
          <p>{row.when}</p>
          <p className={styles.length}>{row.frames} frames, {Number(row.seconds.toFixed(2))} seconds</p>
          <div className={styles.frames}>
            {Array.from({ length: row.frames }, (_, f) => (
              <Frame
                key={f}
                kit={kit}
                clip={row}
                heading={heading}
                frame={f}
                current={i === chosen && f === frame}
                onPick={() => {
                  setChosen(i);
                  goTo(f, row);
                  page.current?.scrollTo({ top: 0, behavior: "smooth" });
                }}
              />
            ))}
          </div>
        </article>
      ))}
    </main>
  );
}

function Arrow({ x, y }: { x: number; y: number }) {
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" style={{ rotate: `${Math.atan2(y, x)}rad` }}>
      <path d="M3 10h13M10.5 4.5 16 10l-5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** One picture in a row. Drawn when it scrolls into view, and let go when it leaves. */
function Frame({ kit, clip, heading, frame, current, onPick }: {
  kit: Kit;
  clip: Clip;
  heading: number;
  frame: number;
  current: boolean;
  onPick: () => void;
}) {
  const box = useRef<HTMLButtonElement>(null);
  const picture = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const { rows, frameAt } = kit;
    const { width, height, unit, floor } = CELL;
    const watch = new IntersectionObserver(([{ isIntersecting }]) => {
      const canvas = picture.current;
      if (!canvas) return;
      canvas.width = isIntersecting ? width * 2 : 0;
      canvas.height = isIntersecting ? height * 2 : 0;
      if (!isIntersecting) return;
      rows.cat.show(rows.film(clip, heading)[frameAt(clip, frame)]);
      const context = canvas.getContext("2d")!;
      context.drawImage(rows.canvas, width - (VIEW.width / 2) * unit * 2, (floor - (VIEW.height - VIEW.ground) * unit) * 2);
      dress(box.current!.querySelector("div")!, rows.cat, unit);
    }, { rootMargin: "200px" });
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, [kit, clip, heading, frame]);

  return (
    <button ref={box} className={styles.frame} tabIndex={-1} aria-label={`${clip.name}, frame ${frame + 1}`} aria-current={current || undefined} onClick={onPick}>
      <div className={styles.spot} style={{ top: CELL.floor }}>
        <Prop of={clip} />
        <canvas ref={picture} style={{ left: -CELL.width / 2, top: -CELL.floor, width: CELL.width, height: CELL.height }} />
        {/^(Meow|Lie|Sleep|Spin|Purr)/.test(clip.name) && <Mood />}
        {/paw|button/.test(clip.name) && <Smack />}
      </div>
      <span className={styles.number}>{frame + 1}</span>
    </button>
  );
}

function drawBones(canvas: HTMLCanvasElement, cat: Marshall | null, unit: number) {
  const width = VIEW.width * unit;
  const height = VIEW.height * unit;
  const top = (VIEW.height - VIEW.ground) * unit;
  canvas.width = width * 2;
  canvas.height = height * 2;
  Object.assign(canvas.style, { width: `${width}px`, height: `${height}px`, left: `${-width / 2}px`, top: `${-top}px` });
  if (!cat) return;
  const pen = canvas.getContext("2d")!;
  pen.scale(2, 2);
  pen.translate(width / 2, top);
  pen.lineWidth = 3;
  pen.lineJoin = "round";
  pen.strokeStyle = "#143a33";
  pen.fillStyle = "#fff";
  for (const line of cat.skeleton()) {
    pen.beginPath();
    for (const { x, y } of line) pen.lineTo(x * unit, y * unit);
    pen.stroke();
    for (const { x, y } of line) {
      pen.beginPath();
      pen.arc(x * unit, y * unit, 4, 0, 7);
      pen.fill();
      pen.stroke();
    }
  }
}
