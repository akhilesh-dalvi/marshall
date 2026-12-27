import type { StaticImageData } from "next/image";

import aquarium from "@/art/aquarium.webp";
import birthday from "@/art/birthday.webp";
import box from "@/art/box.webp";
import cabinet from "@/art/cabinet.webp";
import christmas from "@/art/christmas.webp";
import closeUp from "@/art/close-up.webp";
import feet from "@/art/feet.webp";
import litterBox from "@/art/litter-box.webp";
import loaf from "@/art/loaf.webp";
import nightWindow from "@/art/night-window.webp";
import quilt from "@/art/quilt.webp";
import rainbowToy from "@/art/rainbow-toy.webp";
import sitting from "@/art/sitting.webp";
import aquariumPhoto from "@/art/photos/aquarium.webp";
import birthdayPhoto from "@/art/photos/birthday.webp";
import boxPhoto from "@/art/photos/box.webp";
import cabinetPhoto from "@/art/photos/cabinet.webp";
import christmasPhoto from "@/art/photos/christmas.webp";
import closeUpPhoto from "@/art/photos/close-up.webp";
import feetPhoto from "@/art/photos/feet.webp";
import litterBoxPhoto from "@/art/photos/litter-box.webp";
import loafPhoto from "@/art/photos/loaf.webp";
import nightWindowPhoto from "@/art/photos/night-window.webp";
import quiltPhoto from "@/art/photos/quilt.webp";
import rainbowToyPhoto from "@/art/photos/rainbow-toy.webp";
import sittingPhoto from "@/art/photos/sitting.webp";

export const YEAR = 2027;

export type Page = {
  name: string;
  /**
   * The page's picture. `focus` is a CSS object-position: the part to keep
   * when the picture is cropped to fit the page.
   */
  art: { src: StaticImageData; alt: string; focus: string };
  /** The original it was drawn from, shown by clicking the picture. */
  photo: { src: StaticImageData; whole?: boolean };
  /** Page colour, text colour, and the colour used for Sundays. */
  ground: string;
  ink: string;
  accent: string;
  /** Text colour when printed on white paper. */
  dark: string;
  /** Important days. The emoji sits on the date; pointing at it says what it is. */
  days?: Record<number, { emoji: string; what: string }>;
};

/** The cover, then January to December, so a month's page is its usual number. */
export const PAGES: Page[] = [
  {
    name: "Cover",
    art: { src: sitting, alt: "Marshall sitting on a yellow quilt, looking up", focus: "55% 60%" },
    photo: { src: sittingPhoto },
    ground: "#FFC94F", ink: "#5A2A0C", accent: "#A82A0B", dark: "#5A2A0C",
  },
  {
    name: "January",
    art: { src: box, alt: "Marshall curled up in an open cardboard box", focus: "45% 50%" },
    photo: { src: boxPhoto },
    ground: "#0D3A94", ink: "#FFEFCF", accent: "#FFA04D", dark: "#0D3A94",
    days: { 9: { emoji: "🎂", what: "Akhilesh’s birthday" } },
  },
  {
    name: "February",
    art: { src: feet, alt: "Marshall on the bed, hugging a foot under the covers", focus: "25% 25%" },
    photo: { src: feetPhoto },
    ground: "#F5B5B5", ink: "#5C1A2E", accent: "#A3123A", dark: "#5C1A2E",
  },
  {
    name: "March",
    art: { src: quilt, alt: "Marshall lying on his back with his paws tucked in", focus: "85% 50%" },
    photo: { src: quiltPhoto },
    ground: "#A04516", ink: "#FFF1D6", accent: "#FFD98A", dark: "#A04516",
    days: { 27: { emoji: "💖", what: "Our anniversary" } },
  },
  {
    name: "April",
    art: { src: aquarium, alt: "Marshall standing on tiptoe to watch the fish", focus: "60% 35%" },
    photo: { src: aquariumPhoto },
    ground: "#0E4D45", ink: "#FFF1D6", accent: "#FFC36B", dark: "#0E4D45",
  },
  {
    name: "May",
    art: { src: loaf, alt: "Marshall loafing on the floor under a drying rack", focus: "50% 50%" },
    photo: { src: loafPhoto },
    ground: "#F3B57A", ink: "#3A1D12", accent: "#8F1F08", dark: "#3A1D12",
    days: { 28: { emoji: "🎂", what: "Raima’s birthday" } },
  },
  {
    name: "June",
    art: { src: cabinet, alt: "Marshall sprawled along the top of a cabinet, one paw in the air", focus: "10% 60%" },
    photo: { src: cabinetPhoto, whole: true },
    ground: "#A9D8C8", ink: "#143A33", accent: "#9A1F0A", dark: "#143A33",
  },
  {
    name: "July",
    art: { src: birthday, alt: "Marshall scowling in a blue birthday hat", focus: "62% 0%" },
    photo: { src: birthdayPhoto },
    ground: "#2A4FA8", ink: "#FFF1DF", accent: "#FFBAC7", dark: "#2A4FA8",
    days: { 13: { emoji: "👹", what: "Marshall’s birthday" } },
  },
  {
    name: "August",
    art: { src: rainbowToy, alt: "Marshall trotting in with his rainbow toy in his mouth", focus: "55% 25%" },
    photo: { src: rainbowToyPhoto },
    ground: "#BF2416", ink: "#FFF1D6", accent: "#FFDB91", dark: "#BF2416",
  },
  {
    name: "September",
    art: { src: closeUp, alt: "Marshall's face, very close up", focus: "52% 50%" },
    photo: { src: closeUpPhoto },
    ground: "#F8DDB8", ink: "#5B2C14", accent: "#B0351E", dark: "#5B2C14",
  },
  {
    name: "October",
    art: { src: litterBox, alt: "Marshall glaring out of his litter box", focus: "40% 35%" },
    photo: { src: litterBoxPhoto },
    ground: "#F08A24", ink: "#3B1606", accent: "#6E0F0A", dark: "#3B1606",
  },
  {
    name: "November",
    art: { src: nightWindow, alt: "An orange cat stretching up at a window full of stars", focus: "50% 28%" },
    photo: { src: nightWindowPhoto },
    ground: "#071B5C", ink: "#FFE6B8", accent: "#FFA53A", dark: "#071B5C",
  },
  {
    name: "December",
    art: { src: christmas, alt: "Marshall sitting beside a small lit Christmas tree", focus: "72% 0%" },
    photo: { src: christmasPhoto, whole: true },
    ground: "#16331A", ink: "#FFF0C4", accent: "#FF9A78", dark: "#16331A",
  },
];

export const WEEKDAYS = [
  "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday",
];

/**
 * The Monday-first weeks a month touches (January is 1), with null where a
 * cell falls outside the month.
 */
export function weeksOf(month: number): (number | null)[][] {
  const offset = (new Date(Date.UTC(YEAR, month - 1, 1)).getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(YEAR, month, 0)).getUTCDate();
  return Array.from({ length: Math.ceil((offset + length) / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => {
      const date = week * 7 + day - offset + 1;
      return date >= 1 && date <= length ? date : null;
    }),
  );
}
