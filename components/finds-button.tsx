"use client";

import { useRef } from "react";

import { Paw } from "@/components/paw";
import { ALL, FINDS, useFinds } from "@/lib/finds";

/** How much of him you have found. Not a word about it until you find something. */
export function FindsButton() {
  const found = useFinds();
  const dialog = useRef<HTMLDialogElement>(null);
  if (!found.length) return null;
  const count = `${found.length}/${ALL.length}`;
  return (
    <>
      <button
        className="count"
        onClick={() => dialog.current?.showModal()}
        aria-label={`Found ${found.length} of ${ALL.length}`}
        title="What you have found"
      >
        <Paw /> {count}
      </button>
      <dialog
        ref={dialog}
        className="finds"
        aria-labelledby="finds-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div>
          <header>
            <h2 id="finds-title"><Paw /> {count}</h2>
            <button className="close" onClick={() => dialog.current?.close()}>Close</button>
          </header>
          <ul>
            {/* Easiest first, each in its own place whether you have found it or not. */}
            {ALL.map((find) =>
              found.includes(find) ? (
                <li key={find}>
                  <span aria-hidden="true">{FINDS[find].emoji}</span>
                  {FINDS[find].what}
                </li>
              ) : (
                <li key={find} className="unknown" aria-label="Not found yet">?</li>
              ),
            )}
          </ul>
          {found.length === ALL.length && <p>That’s all of him. The crown is his to keep.</p>}
        </div>
      </dialog>
    </>
  );
}
