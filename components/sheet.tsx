import Image from "next/image";
import type { CSSProperties } from "react";

import { PAGES, WEEKDAYS, YEAR, weeksOf } from "@/lib/pages";

export function pageColours(page: number) {
  const { ground, ink, accent, dark } = PAGES[page];
  return {
    "--ground": ground,
    "--ink": ink,
    "--accent": accent,
    "--dark": dark,
  } as CSSProperties;
}

type SheetProps = {
  page: number;
  /** Day of the month to mark as today. */
  today?: number | null;
  white?: boolean;
  /** Use the full-resolution file, for printing. */
  full?: boolean;
  /** Fetch the picture now, rather than when it comes into view. */
  ready?: boolean;
  /** Not on screen yet, so whatever is goes first. */
  waiting?: boolean;
  sizes: string;
  /** Lets the picture be clicked to swap the drawing and its original. */
  original?: { shown: boolean; toggle: () => void };
  /** Called with an important day's emoji, and where it is, when it is clicked. */
  onEvent?: (emoji: string, at: { x: number; y: number }) => void;
};

/**
 * One calendar page. It fills its parent and lays itself out from its own
 * size, so the screen, the print preview and the paper all share it.
 */
export function Sheet({ page, today, white, full, ready, waiting, sizes, original, onEvent }: SheetProps) {
  const { name, art, photo, days } = PAGES[page];
  const cover = page === 0;

  return (
    <article className="sheet" data-white={white || undefined} style={pageColours(page)}>
      <div className="sheet-layout" data-cover={cover || undefined}>
        <div className="picture">
          {full ? (
            // The optimiser would shrink this to screen size; paper needs every pixel.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={art.src.src} alt={art.alt} style={{ objectPosition: art.focus }} />
          ) : (
            <Image
              src={art.src}
              alt={art.alt}
              fill
              sizes={sizes}
              quality={90}
              placeholder="blur"
              loading={ready ? "eager" : "lazy"}
              fetchPriority={waiting ? "low" : "auto"}
              style={{ objectPosition: art.focus }}
            />
          )}
          {original && (
            <button
              className="original"
              aria-pressed={original.shown}
              aria-label="Show the original photo"
              onClick={original.toggle}
            >
              <Image
                src={photo.src}
                alt=""
                fill
                sizes={sizes}
                quality={90}
                loading="eager"
                style={photo.whole ? { objectFit: "contain" } : { objectPosition: art.focus }}
              />
              <span>{original.shown ? "Back to drawing" : "See original"}</span>
            </button>
          )}
        </div>
        <div className="panel">
          <header>
            <h2>{cover ? "Marshall" : name}</h2>
            <p>{YEAR}</p>
          </header>
          {!cover && (
            <table>
              <caption className="sr-only">
                {name} {YEAR}
              </caption>
              <thead>
                <tr>
                  {WEEKDAYS.map((day) => (
                    <th key={day} scope="col" abbr={day}>
                      {day.slice(0, 3)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {weeksOf(page).map((week, i) => (
                  <tr key={i}>
                    {week.map((date, j) => (
                      <td key={j}>
                        {date && (
                          <span aria-current={date === today ? "date" : undefined}>{date}</span>
                        )}
                        {date && days?.[date] && (
                          // A button, so a tap or the Tab key shows the label too.
                          <button
                            className="event"
                            data-single={date < 10 || undefined}
                            data-emoji={days[date].emoji}
                            aria-label={`${name} ${date}: ${days[date].what}`}
                            tabIndex={original ? 0 : -1}
                            onClick={(event) => {
                              const box = event.currentTarget.getBoundingClientRect();
                              onEvent?.(days[date].emoji, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
                            }}
                          >
                            <span className="emoji">{days[date].emoji}</span>
                            <span className="tip">{days[date].what}</span>
                          </button>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </article>
  );
}
