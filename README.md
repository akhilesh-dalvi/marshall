# Marshall 2027

A printable 2027 calendar built with Next.js.

```sh
pnpm install
pnpm dev
```

## Changing things

Everything on a page is set in `lib/pages.ts`: the cover, then January to December.

- **Important days:** add them to that month as
  `days: { 9: { emoji: "🎂", what: "Akhilesh’s birthday" } }`. The emoji sits on the date,
  also in print; pointing at it or tapping it shows the label.
  Opening the calendar on that day, or clicking the date, makes the emoji fall.
- **Picture:** save it in `art/`, about 1250 × 1250 px or larger, import it and use it
  as `art.src`. If the crop cuts off something important, change `focus` (across, down).
- **Original photo:** saved in `art/photos/` and shown by clicking the picture. Set
  `whole: true` to show it uncropped.

## Deploying

Import the repository at vercel.com/new. No settings or environment variables are needed.

## Marshall

Every move, frame by frame, with what sets it off, is at `/catwalk`. The calendar doesn’t link
to it. The list is in `components/marshall/clips.ts`, filmed from the same code he runs on.

He follows the pointer, pats what you click (left and right paw), presses the toolbar
buttons, and meows when you click on him, naps when you stop, and gets the zoomies if you stay still. Shake the pointer hard and he falls over; rub it gently and
he purrs; scroll and he rolls. Drag an emoji and he pulls it along, or click one and he
fetches it. He tidies them all up once you leave them alone. He is built in code in `components/marshall/`: `body.ts` is his
shape, `looks.ts` his coat and face, `cat.ts` his movements, `emojis.ts` the falling emojis,
`press.ts` is what a date
does when he taps it, `foley.ts` makes the pats, pops and patter, `voice.ts` plays the recordings of him in `public/sounds/`, `zoomies.ts` steers him when he tears about, `gestures.ts` spots shakes and rubs, and `stage.ts` is how he behaves on the page. He stays away for people who have asked their
device for reduced motion, and he never prints.
