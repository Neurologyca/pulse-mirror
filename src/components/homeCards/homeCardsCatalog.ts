import type { HomeModuleCard, ModuleIconType } from "./DashboardCard";

// Shared pool of card imagery/icons, reused (cycled) wherever there are more
// cards to render than distinct images available. `bg` is the image-tile
// background, chosen to contrast with that illustration's character color
// (e.g. a blue character never sits on a blue tile).
export const CARD_IMAGE_POOL: { img: string; alt: string; bg: ModuleIconType }[] = [
  { img: "/images/illustrations/hiring.png", alt: "Illustrated character reviewing a candidate profile next to a speech bubble.", bg: "blue" }, // green + lavender characters
  { img: "/images/illustrations/burnout.png", alt: "Illustrated character slumped over a laptop with a nearly empty battery icon above.", bg: "blue" }, // lavender character
  { img: "/images/illustrations/university-student.png", alt: "Illustrated character studying at a desk with books and a backpack.", bg: "blue" }, // lavender character
  { img: "/images/illustrations/press.png", alt: "Illustrated character speaking into microphones at a podium.", bg: "green" }, // blue character
  { img: "/images/illustrations/gambling.png", alt: "Illustrated character next to a laptop showing a slot machine screen.", bg: "green" }, // blue character
  { img: "/images/illustrations/speech-interview.png", alt: "Two illustrated characters holding a microphone in conversation, with speech bubbles above.", bg: "lavender" }, // blue + green characters
  { img: "/images/illustrations/packaging.png", alt: "Illustrated character holding a delivery package.", bg: "green" }, // blue character
  { img: "/images/illustrations/qualitative.png", alt: "Two illustrated characters reviewing a profile document together.", bg: "blue" }, // green + lavender characters
  { img: "/images/illustrations/generalized-anxiety-disorder.png", alt: "Illustrated character showing signs of anxiety.", bg: "green" }, // lavender character
  { img: "/images/illustrations/state-anxiety.png", alt: "Illustrated character showing a tense, worried expression.", bg: "blue" }, // green character
  { img: "/images/illustrations/classical-anhedonic-depression.png", alt: "Illustrated character with a low, withdrawn expression.", bg: "green" }, // lavender character
  { img: "/images/illustrations/anxious-depression.png", alt: "Illustrated character with an anxious, downcast expression.", bg: "lavender" }, // blue character
  { img: "/images/illustrations/sports.png", alt: "Illustrated character dribbling a basketball.", bg: "lavender" }, // blue character
  { img: "/images/illustrations/driving.png", alt: "Illustrated character driving a car.", bg: "lavender" }, // green + blue
  { img: "/images/illustrations/mind-care.png", alt: "Illustrated character representing mind care.", bg: "lavender" },
  { img: "/images/illustrations/wellness.png", alt: "Illustrated character representing wellness.", bg: "green" }, // lavender character
];

export const CARD_ICON_POOL: ModuleIconType[] = ["green", "lavender", "blue"];

// Keyword -> illustration match for dynamic taxonomy cards (ChatBox.tsx), so a
// card whose heading/subheading names a topic we have an illustration for
// (e.g. "Burnout Microintervention") gets that illustration instead of
// whatever the cycling index lands on. Order matters: more specific phrases
// must come before generic ones (e.g. "qualitative interview" / "packaging
// interview" before the catch-all "interview") so they don't get shadowed.
const CARD_IMAGE_KEYWORDS: { keywords: string[]; img: string; alt: string; bg: ModuleIconType }[] = [
  // Wellness Check-in (formerly WMH) always uses mind-care; first so no other keyword shadows it.
  { keywords: ["check in", "check-in", "checkin"], ...CARD_IMAGE_POOL[14] },
  // Engine 2.0 guided sessions (protocol group titles); before "sport"/"speech".
  { keywords: ["clarity under pressure"], ...CARD_IMAGE_POOL[5] },
  { keywords: ["projected authenticity"], ...CARD_IMAGE_POOL[7] },
  { keywords: ["measurement"], ...CARD_IMAGE_POOL[2], bg: "green" },
  { keywords: ["sport speech"], ...CARD_IMAGE_POOL[3], bg: "lavender" },
  { keywords: ["competitive stress"], ...CARD_IMAGE_POOL[12] },
  { keywords: ["generalized anxiety"], ...CARD_IMAGE_POOL[8] },
  { keywords: ["state anxiety"], ...CARD_IMAGE_POOL[9] },
  { keywords: ["anhedonic"], ...CARD_IMAGE_POOL[10] },
  { keywords: ["anxious depression"], ...CARD_IMAGE_POOL[11] },
  { keywords: ["burnout"], ...CARD_IMAGE_POOL[1] },
  { keywords: ["qualitative"], ...CARD_IMAGE_POOL[7] },
  { keywords: ["packaging"], ...CARD_IMAGE_POOL[6] },
  { keywords: ["hiring", "recruit"], ...CARD_IMAGE_POOL[0] },
  { keywords: ["gambling", "slot machine", "egm"], ...CARD_IMAGE_POOL[4] },
  { keywords: ["sport"], ...CARD_IMAGE_POOL[12] },
  { keywords: ["driver", "driving"], ...CARD_IMAGE_POOL[13] },
  { keywords: ["university", "student"], ...CARD_IMAGE_POOL[2] },
  { keywords: ["press"], ...CARD_IMAGE_POOL[3] },
  { keywords: ["speech", "interview"], ...CARD_IMAGE_POOL[5] },
  { keywords: ["mind care"], ...CARD_IMAGE_POOL[14] },
  { keywords: ["wellness"], ...CARD_IMAGE_POOL[15] },
];

export function pickCardImage(index: number) {
  return CARD_IMAGE_POOL[index % CARD_IMAGE_POOL.length];
}

/** Matches a card's heading/subheading against known topic keywords. Returns
 * undefined when nothing matches (no cycling fallback) so callers can decide
 * whether an unmatched card should cycle the pool or fall back to "blocked". */
export function matchCardImageKeyword(
  heading: string | undefined,
  subheading: string | undefined,
) {
  const haystack = `${heading ?? ""} ${subheading ?? ""}`.toLowerCase();
  return CARD_IMAGE_KEYWORDS.find(({ keywords }) =>
    keywords.some(kw => haystack.includes(kw)),
  );
}

// Fallback for a context with no illustration of its own: the shared "blocked"
// mystery-box image. The alt is empty because the card heading already names it.
const BLOCKED_CARD_IMAGE: { img: string; alt: string; bg: ModuleIconType } = {
  img: "/images/illustrations/blocked.png",
  alt: "",
  bg: "lavender",
};

/** Matches a dynamic card's heading/subheading against known topic keywords;
 * falls back to the "blocked" illustration when nothing matches (never to a
 * random illustration from the pool). */
export function pickCardImageForCard(
  heading: string | undefined,
  subheading: string | undefined,
) {
  return matchCardImageKeyword(heading, subheading) ?? BLOCKED_CARD_IMAGE;
}

export function pickCardIcon(index: number): ModuleIconType {
  return CARD_ICON_POOL[index % CARD_ICON_POOL.length];
}

export const practiceGrowthCards: HomeModuleCard[] = [
  {
    img: "/images/illustrations/hiring.png",
    alt: "Illustrated character reviewing a candidate profile next to a speech bubble.",
    headingKey: "home.practiceGrowth.firstImpressions.heading",
    subheadingKey: "home.practiceGrowth.firstImpressions.subheading",
    moduleIcon: "green",
    imgBg: "blue",
  },
  {
    img: "/images/illustrations/burnout.png",
    alt: "Illustrated character slumped over a laptop with a nearly empty battery icon above.",
    headingKey: "home.practiceGrowth.wellness.heading",
    subheadingKey: "home.practiceGrowth.wellness.subheading",
    disabled: true,
    moduleIcon: "green",
    imgBg: "blue",
  },
  {
    img: "/images/illustrations/university-student.png",
    alt: "Illustrated character studying at a desk with books and a backpack.",
    headingKey: "home.practiceGrowth.education.heading",
    subheadingKey: "home.practiceGrowth.education.subheading",
    disabled: true,
    moduleIcon: "green",
    imgBg: "blue",
  },
  {
    img: "/images/illustrations/press.png",
    alt: "Illustrated character speaking into microphones at a podium.",
    headingKey: "home.practiceGrowth.contentCreation.heading",
    subheadingKey: "home.practiceGrowth.contentCreation.subheading",
    disabled: true,
    moduleIcon: "green",
    imgBg: "green",
  },
];

export const platformsExperienceCards: HomeModuleCard[] = [
  {
    img: "/images/illustrations/gambling.png",
    alt: "Illustrated character next to a laptop showing a slot machine screen.",
    headingKey: "home.platformsExperience.contentConsumption.heading",
    subheadingKey: "home.platformsExperience.contentConsumption.subheading",
    disabled: true,
    moduleIcon: "lavender",
    imgBg: "green",
  },
  {
    img: "/images/illustrations/speech-interview.png",
    alt: "Two illustrated characters holding a microphone in conversation, with speech bubbles above.",
    headingKey: "home.platformsExperience.conversationalAgents.heading",
    subheadingKey: "home.platformsExperience.conversationalAgents.subheading",
    disabled: true,
    moduleIcon: "lavender",
    imgBg: "lavender",
  },
  {
    img: "/images/illustrations/packaging.png",
    alt: "Illustrated character holding a delivery package.",
    headingKey: "home.platformsExperience.devicePersonalization.heading",
    subheadingKey: "home.platformsExperience.devicePersonalization.subheading",
    disabled: true,
    moduleIcon: "lavender",
    imgBg: "green",
  },
  {
    img: "/images/illustrations/qualitative.png",
    alt: "Two illustrated characters reviewing a profile document together.",
    headingKey: "home.platformsExperience.enterpriseCommunication.heading",
    subheadingKey: "home.platformsExperience.enterpriseCommunication.subheading",
    disabled: true,
    moduleIcon: "lavender",
    imgBg: "blue",
  },
];
