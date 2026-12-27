# Marshall

**[marshall.akhileshdalvi.com](https://marshall.akhileshdalvi.com)**

A 2027 calendar starring Marshall. He may look grumpy, but he is the sweetest, most patient cat, and he always wants to be right beside you.

So on this page, he is. He runs after your cursor, presses the buttons for you and tidies up after you.

![Marshall runs after the cursor, taps a date and tidies a pile of emojis off the page](docs/marshall.gif)

Best with the sound on. The meows and purrs are really his.

## Things to try

| You | Marshall |
| --- | --- |
| Click anything | Runs over and taps it with his paw |
| Click right on him | Meows |
| Rub him gently with the cursor | Purrs |
| Shake the cursor hard | Gets dizzy and falls over |
| Scroll | Rolls up into a ball |
| Click a date with an emoji on it | Sets off a shower of them |
| Drag or throw an emoji | Helps you pull it |
| Drag his rainbow toy, on a phone or tablet | Chases it, bats it, and carries it home in his mouth |
| Leave the emojis lying about | Gives them a look, then tidies every one of them off the page |
| Do nothing | Meows for attention, naps, and sooner or later gets the zoomies |

The real Marshall doesn’t bite, and has never pushed a thing off a table. He would do anything for a **treat**, though.

[![Marshall sprinting, tapping, meowing, glaring, falling over, rolling and napping](docs/moves.webp)](https://marshall.akhileshdalvi.com/catwalk)

All 20 of his moves are on [his catwalk](https://marshall.akhileshdalvi.com/catwalk), where you can slow them down and step through them frame by frame.

## The calendar

![All twelve months, each with its own picture of Marshall](docs/year.webp)

- Every month has its own picture. Click it to see the photo it was drawn from.
- It prints on A4, horizontal or vertical, as a cover and twelve months. Marshall stays out of the way.
- It works on phones too.

## How he works

There are no images or 3D models of the little Marshall. His body, coat and every movement are worked out in code while you watch, with [Three.js](https://threejs.org) drawing him and [Matter.js](https://brm.io/matter-js/) making the emojis fall and bounce. The site is built with [Next.js](https://nextjs.org).

He is all in [`components/marshall`](components/marshall):

| File | What it does |
| --- | --- |
| [`body.ts`](components/marshall/body.ts) | His shape and skeleton |
| [`looks.ts`](components/marshall/looks.ts) | His coat, eyes and outline |
| [`cat.ts`](components/marshall/cat.ts) | How he moves |
| [`stage.ts`](components/marshall/stage.ts) | How he behaves on the page |
| [`zoomies.ts`](components/marshall/zoomies.ts) | Plans a mad dash that never leaves the screen |
| [`gestures.ts`](components/marshall/gestures.ts) | Tells a gentle rub from a wild shake |
| [`emojis.ts`](components/marshall/emojis.ts) | The falling emojis |
| [`voice.ts`](components/marshall/voice.ts) | His real meows, chirps and purrs |
| [`foley.ts`](components/marshall/foley.ts) | Paw taps, footsteps and other small noises, made in code |

## Run it yourself

You need [Node.js](https://nodejs.org) and [pnpm](https://pnpm.io).

```sh
git clone https://github.com/akhilesh-dalvi/marshall.git
cd marshall
pnpm install
pnpm dev
```

Then open [localhost:3000](http://localhost:3000).

To make it about your own cat, start with [`lib/pages.ts`](lib/pages.ts). It holds the picture, colours and important dates of every month:

```ts
days: { 14: { emoji: "🎂", what: "Whiskers’ birthday" } }
```

## Licence

The code is under the [MIT licence](LICENSE), so do what you like with it.

Marshall himself isn’t. The pictures and photos in [`art`](art) and [`docs`](docs), the app icon and the recordings in [`public/sounds`](public/sounds) are not covered by it, so please don’t reuse them. Use your own cat instead.
