import type { Metadata } from "next";

import { Moves } from "./moves";

export const metadata: Metadata = { title: "Marshall’s catwalk" };

/** Every move he has, frame by frame. Nothing on the calendar links here. */
export default function Catwalk() {
  return <Moves />;
}
