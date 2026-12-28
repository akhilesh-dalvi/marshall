import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import litterBox from "@/art/litter-box.webp";
import { FindsButton } from "@/components/finds-button";
import { MarshallLayer } from "@/components/marshall";
import styles from "./not-found.module.css";

export const metadata: Metadata = { title: "Page not found | Marshall" };

/** Nothing for him to drop here, but he still follows you about. */
const NOTHING = { emoji: "", id: 0, at: { x: 0, y: 0 } };

export default function NotFound() {
  return (
    <main className={styles.page}>
      <div className={styles.picture}>
        <Image
          src={litterBox}
          alt="Marshall glaring out of his litter box"
          fill
          preload
          sizes="(orientation: portrait) 100vw, 60vw"
          quality={90}
          placeholder="blur"
        />
      </div>
      <div className={styles.panel}>
        <h1>Occupied!</h1>
        <div>
          <p>
            There’s no page at this address, and Marshall would like some privacy. Unless you brought a <strong id="treat">treat</strong>.
          </p>
          <Link href="/">Back to the calendar</Link>
        </div>
      </div>
      <FindsButton />
      <MarshallLayer shower={NOTHING} clue="treat" find="lost" />
    </main>
  );
}
