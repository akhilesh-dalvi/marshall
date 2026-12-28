"use client";

import { useEffect, useRef, useState } from "react";

import type { Find } from "@/lib/finds";
import { Mood, News, Smack } from "./extras";
import type { Stage } from "./stage";

const SHOWER = 14;
/** Milliseconds before he tries again, if something stopped him from coming. */
const RETRIES = [1000, 3000, 8000, 20000];

export type Shower = { emoji: string; id: number; at: { x: number; y: number } };

type Props = { today?: string; shower: Shower; page?: number; flipped?: boolean; above?: boolean; clue?: string; find?: Find };

/**
 * Marshall, who lives on top of the calendar and follows the pointer.
 * `today` is the emoji of an important day, dropped when the calendar opens
 * on it; `shower` has him tap a date, and its emojis fall, whenever its `id` changes.
 * `page` and `flipped` are what the calendar shows, so that turning either can be heard.
 * `clue` is the id of a word he runs over to and taps now and then, until you get it.
 * `find` is what you have found just by being on this page.
 * `above` is for while the Year view covers the page: he comes along.
 */
export function MarshallLayer({ today, shower, page = 0, flipped = false, above = false, clue, find }: Props) {
  const layer = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const emojis = useRef<HTMLDivElement>(null);
  const mood = useRef<HTMLDivElement>(null);
  const smack = useRef<SVGSVGElement>(null);
  const props = useRef<HTMLDivElement>(null);
  const news = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<Stage | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let live: Stage | null = null;
    let gone = false;
    let retry: number | undefined;
    const fit = () => {
      const { innerWidth, innerHeight } = window;
      // On a phone the toolbar fills the bottom edge, so things land on top of it.
      const toolbar = document.querySelector(".toolbar")?.getBoundingClientRect().top ?? innerHeight;
      live?.resize(innerWidth, innerHeight, innerHeight > innerWidth ? toolbar - 4 : innerHeight - 10);
    };
    const arrive = async () => {
      // Three.js and Matter.js are only fetched once the calendar has loaded.
      const { Stage } = await import("./stage");
      if (gone || !canvas.current || !emojis.current || !mood.current || !smack.current || !props.current || !news.current) return;
      const next = await Stage.create(canvas.current, emojis.current, {
        mood: mood.current,
        smack: smack.current,
        props: props.current,
        news: news.current,
      });
      if (gone) return next.dispose();
      live = next;
      fit();
      setStage(next);
    };
    // The connection may drop, or the graphics not be ready yet. If it keeps
    // failing there is no 3D here, and the calendar simply has no cat.
    const attempt = (tries: number) => {
      arrive().catch(() => {
        if (!gone && tries < RETRIES.length) retry = window.setTimeout(() => attempt(tries + 1), RETRIES[tries]);
      });
    };
    const start = () => attempt(0);
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    window.addEventListener("resize", fit);
    return () => {
      gone = true;
      clearTimeout(retry);
      window.removeEventListener("load", start);
      window.removeEventListener("resize", fit);
      live?.dispose();
    };
  }, []);

  useEffect(() => {
    if (stage && today) stage.shower(Array(SHOWER).fill(today));
  }, [stage, today]);

  useEffect(() => {
    if (stage && shower.id) stage.tapDate(Array(SHOWER).fill(shower.emoji), shower.at);
  }, [stage, shower]);

  // An open dialog is drawn over the whole page, whatever its z-index. Only a
  // popover shown after it goes on top.
  useEffect(() => {
    const element = layer.current;
    if (!above || !element?.showPopover) return;
    element.popover = "manual";
    element.showPopover();
    return () => element.removeAttribute("popover");
  }, [above]);

  useEffect(() => stage?.setAbove(above), [stage, above]);
  useEffect(() => stage?.hint(clue ? document.getElementById(clue) : null), [stage, clue]);

  useEffect(() => {
    if (find) stage?.found(find);
  }, [stage, find]);

  const showing = useRef({ page, flipped });
  useEffect(() => {
    const before = showing.current;
    showing.current = { page, flipped };
    if (page !== before.page) stage?.turned(page > before.page ? 1 : -1, false);
    else if (flipped !== before.flipped) stage?.turned(flipped ? 1 : -1, true);
  }, [stage, page, flipped]);

  return (
    <>
      <div ref={emojis} className="emojis" aria-hidden="true" />
      <div ref={layer} className="marshall" aria-hidden="true">
        <div ref={props} />
        <canvas ref={canvas} />
        <Mood ref={mood} />
        <Smack ref={smack} />
        <News ref={news} />
      </div>
    </>
  );
}
