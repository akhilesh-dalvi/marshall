"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { MarshallLayer, type Shower } from "@/components/marshall";
import { Sheet, pageColours } from "@/components/sheet";
import { PAGES, YEAR, weeksOf } from "@/lib/pages";
import { setMuted, useSound } from "@/lib/sound";

type Orientation = "landscape" | "portrait";

type PrintOptions = {
  orientation: Orientation;
  pages: "all" | "one";
  paper: "colour" | "white";
};

const LAYOUTS: Record<Orientation, string> = { landscape: "Horizontal", portrait: "Vertical" };

const LAST = PAGES.length - 1;

const slug = (page: number) => PAGES[page].name.toLowerCase();

const subscribeToFocus = (onChange: () => void) => {
  window.addEventListener("focus", onChange);
  return () => window.removeEventListener("focus", onChange);
};

/** Today as "year-month-day" (January is 1), read in the browser so it follows local time. */
function useToday() {
  const today = useSyncExternalStore(
    subscribeToFocus,
    () => {
      const now = new Date();
      return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
    },
    () => null,
  );
  const [year, month, date] = today?.split("-").map(Number) ?? [];
  return (m: number) => (year === YEAR && month === m ? date : null);
}

const PORTRAIT_SCREEN = "(orientation: portrait)";

const subscribeToView = (onChange: () => void) => {
  const screen = window.matchMedia(PORTRAIT_SCREEN);
  screen.addEventListener("change", onChange);
  window.addEventListener("viewchange", onChange);
  return () => {
    screen.removeEventListener("change", onChange);
    window.removeEventListener("viewchange", onChange);
  };
};

const screenShape = (): Orientation =>
  window.matchMedia(PORTRAIT_SCREEN).matches ? "portrait" : "landscape";

/**
 * The page layout on screen. It follows the screen's shape (horizontal on a
 * computer) until someone picks the other one, which is kept as `data-view`
 * on <html> and remembered for next time.
 */
function useView() {
  const view = useSyncExternalStore<Orientation>(
    subscribeToView,
    () => (document.documentElement.dataset.view as Orientation | undefined) ?? screenShape(),
    () => "landscape",
  );
  const setView = (next: Orientation) => {
    const { dataset } = document.documentElement;
    const custom = next !== screenShape();
    if (custom) dataset.view = next;
    else delete dataset.view;
    try {
      if (custom) localStorage.setItem("view", next);
      else localStorage.removeItem("view");
    } catch {
      // Storage can be blocked; the choice then lasts until the page closes.
    }
    window.dispatchEvent(new Event("viewchange"));
  };
  return [view, setView] as const;
}

export function Calendar() {
  const strip = useRef<HTMLDivElement>(null);
  const yearDialog = useRef<HTMLDialogElement>(null);
  const printDialog = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState(0);
  const [yearOpen, setYearOpen] = useState(false);
  /** The page whose original photo is showing. */
  const [original, setOriginal] = useState<number | null>(null);
  const [loadAll, setLoadAll] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [options, setOptions] = useState<PrintOptions>({
    orientation: "landscape",
    pages: "all",
    paper: "colour",
  });
  /** The shower set off by clicking an important day. */
  const [shower, setShower] = useState<Shower>({ emoji: "", id: 0, at: { x: 0, y: 0 } });
  const todayIn = useToday();
  const month = PAGES.findIndex((_, i) => todayIn(i) !== null);
  const date = month > 0 ? todayIn(month) : null;
  const event = date === null ? undefined : PAGES[month].days?.[date];
  const [view, setView] = useView();
  const sound = useSound();
  const soundLabel = { on: "Mute Marshall", muted: "Unmute Marshall", blocked: "Let Marshall make a sound" }[sound];
  const otherView = view === "landscape" ? "portrait" : "landscape";

  function goTo(page: number, behavior: ScrollBehavior = "auto") {
    const el = strip.current;
    if (!el || page < 0 || page > LAST) return;
    el.scrollTo({ left: page * el.clientWidth, behavior });
  }

  function onScroll() {
    const el = strip.current;
    if (!el || printing) return;
    const page = Math.round(el.scrollLeft / el.clientWidth);
    if (page === active) return;
    setActive(page);
    setOriginal(null);
    history.replaceState(null, "", `#${slug(page)}`);
  }

  // The inline script in page.tsx has already scrolled to the opening page.
  // Pick that up, then fetch the other pictures once the first one is in.
  useEffect(() => {
    strip.current?.dispatchEvent(new Event("scroll"));
    const ready = () => setLoadAll(true);
    if (document.readyState === "complete") {
      const id = setTimeout(ready);
      return () => clearTimeout(id);
    }
    window.addEventListener("load", ready);
    return () => window.removeEventListener("load", ready);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (document.querySelector("dialog[open]")) return;
      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const el = strip.current;
      const page = active + step;
      if (el && page >= 0 && page <= LAST) {
        el.scrollTo({ left: page * el.clientWidth, behavior: "auto" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);

  // Once the full-size pictures are on the page, wait for them, then print.
  useEffect(() => {
    if (!printing) return;
    let cancelled = false;
    const done = () => setPrinting(false);
    window.addEventListener("afterprint", done);
    const pictures = [...(strip.current?.querySelectorAll("img") ?? [])];
    Promise.allSettled(pictures.map((img) => img.decode())).then(() => {
      if (!cancelled) window.print();
    });
    return () => {
      cancelled = true;
      window.removeEventListener("afterprint", done);
    };
  }, [printing]);

  const white = options.paper === "white";

  return (
    <main style={pageColours(active)}>
      <style>{`@page { size: A4 ${options.orientation}; margin: 0; }`}</style>
      <h1 className="sr-only">Marshall’s {YEAR} calendar</h1>

      <div
        id="strip"
        ref={strip}
        className="strip"
        onScroll={onScroll}
        data-orientation={options.orientation}
        data-pages={options.pages}
      >
        {PAGES.map((page, i) => (
          <section
            key={page.name}
            id={slug(i)}
            className="page"
            style={pageColours(i)}
            aria-label={page.name}
            data-active={i === active || undefined}
          >
            <Sheet
              page={i}
              today={todayIn(i)}
              white={printing && white}
              full={printing}
              eager={loadAll}
              onEvent={(emoji, at) => setShower({ emoji, at, id: shower.id + 1 })}
              sizes="(orientation: portrait) 100vw, 60vw"
              original={
                loadAll && !printing && i === active
                  ? { shown: original === i, toggle: () => setOriginal(original === i ? null : i) }
                  : undefined
              }
            />
          </section>
        ))}
      </div>

      <MarshallLayer today={event?.emoji} shower={shower} above={yearOpen} />

      <nav className="toolbar" aria-label="Calendar">
        <button className="arrow" onClick={() => goTo(active - 1)} disabled={active === 0} aria-label="Previous page">
          <Arrow />
        </button>
        <button className="arrow next" onClick={() => goTo(active + 1)} disabled={active === LAST} aria-label="Next page">
          <Arrow />
        </button>
        <button
          className="view"
          onClick={() => setView(otherView)}
          aria-label={`${LAYOUTS[otherView]} layout`}
          title={`Switch to ${LAYOUTS[otherView].toLowerCase()} layout`}
        >
          {LAYOUTS[otherView]}
        </button>
        <button
          onClick={() => {
            yearDialog.current?.showModal();
            setYearOpen(true);
          }}
        >
          Year
        </button>
        <button
          onClick={() => {
            setOptions({ ...options, orientation: view });
            printDialog.current?.showModal();
          }}
        >
          Print
        </button>
        <button
          className="sound"
          data-blocked={sound === "blocked" || undefined}
          onClick={() => setMuted(sound === "on")}
          aria-label={soundLabel}
          title={soundLabel}
        >
          <Speaker muted={sound !== "on"} />
        </button>
      </nav>

      <dialog ref={yearDialog} className="year" aria-label={`All of ${YEAR}`} onClose={() => setYearOpen(false)}>
        <header>
          <h2>{YEAR}</h2>
          <button className="close" onClick={() => yearDialog.current?.close()}>Close</button>
        </header>
        <ol>
          {PAGES.map((month, i) => i > 0 && (
            <li key={month.name} style={pageColours(i)}>
              <button
                autoFocus={i === active}
                aria-label={month.name}
                onClick={() => {
                  yearDialog.current?.close();
                  goTo(i, "instant");
                }}
              >
                <span className="thumb">
                  <Image src={month.art.src} alt="" fill sizes="200px" style={{ objectPosition: month.art.focus }} />
                </span>
                <span className="mini">
                  <strong>{month.name}</strong>
                  <span className="mini-days">
                    {weeksOf(i).flat().map((date, cell) => (
                      <span key={cell} data-today={(date !== null && date === todayIn(i)) || undefined}>
                        {date}
                      </span>
                    ))}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </dialog>

      <dialog ref={printDialog} className="print" aria-label="Print the calendar">
        <div className="preview" data-orientation={options.orientation} aria-hidden="true">
          <div>
            <Sheet page={active} white={white} sizes="400px" />
          </div>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            printDialog.current?.close();
            setPrinting(true);
          }}
        >
          <h2>Print</h2>
          <Choice
            label="Layout"
            value={options.orientation}
            choices={LAYOUTS}
            onChange={(orientation) => setOptions({ ...options, orientation })}
          />
          <Choice
            label="Pages"
            value={options.pages}
            choices={{ all: "Cover, 12 months", one: `Only ${active ? PAGES[active].name : "the cover"}` }}
            onChange={(pages) => setOptions({ ...options, pages })}
          />
          <Choice
            label="Paper"
            value={options.paper}
            choices={{ colour: "Colour", white: "White, less ink" }}
            onChange={(paper) => setOptions({ ...options, paper })}
          />
          <p className="note">
            Prints on A4. To get a file for a print shop, choose “Save as PDF” in the next window.
          </p>
          <div className="actions">
            <button type="submit" className="primary">Print</button>
            <button type="button" className="close" onClick={() => printDialog.current?.close()}>Cancel</button>
          </div>
        </form>
      </dialog>
    </main>
  );
}

function Choice<T extends string>({ label, value, choices, onChange }: {
  label: string;
  value: T;
  choices: Record<T, string>;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div>
        {(Object.keys(choices) as T[]).map((key) => (
          <label key={key}>
            <input type="radio" name={label} checked={key === value} onChange={() => onChange(key)} />
            <span>{choices[key]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Speaker({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.5 7.7v4.6h2.7L9 15.7V4.3L5.2 7.7Z" fill="currentColor" />
      <path d={muted ? "m12.5 7.8 4.6 4.6m0-4.6-4.6 4.6" : "M12 7.6a3.5 3.5 0 0 1 0 4.8M14.4 5.2a6.9 6.9 0 0 1 0 9.6"} />
    </svg>
  );
}

function Arrow() {
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
      <path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
