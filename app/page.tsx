import { Calendar } from "@/components/calendar";
import { PAGES, YEAR } from "@/lib/pages";

// Runs before hydration so the calendar opens in the saved layout and on the
// linked page, or the current month, without first showing the cover.
const openAtMonth = `(() => {
  try {
    const view = localStorage.getItem("view");
    if (view) document.documentElement.dataset.view = view;
  } catch {}
  const names = ${JSON.stringify(PAGES.map((page) => page.name.toLowerCase()))};
  const now = new Date();
  let page = names.indexOf(location.hash.slice(1));
  if (page < 0) page = now.getFullYear() === ${YEAR} ? now.getMonth() + 1 : 0;
  const strip = document.getElementById("strip");
  // Only this page fetches its picture at first.
  strip.children[0].removeAttribute("data-active");
  strip.children[page].setAttribute("data-active", "true");
  strip.scrollTo({ left: page * strip.clientWidth, behavior: "instant" });
})()`;

export default function Home() {
  return (
    <>
      <Calendar />
      <script dangerouslySetInnerHTML={{ __html: openAtMonth }} />
    </>
  );
}
