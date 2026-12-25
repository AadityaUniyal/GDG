/**
 * The 2026–27 core team, shown on /team. Names, roles and photos come from the chapter's "Meet the GDG team"
 * posters (Drive folder "Final", Dec 2026); photos are cropped to 3:4 in public/team.
 *
 * To change the team: edit this file and add a 600×800 photo at public/team/<slug>.webp.
 * Leave `photo` out for someone without a photo yet; their badge shows a placeholder.
 */
export type Tone = "blue" | "red" | "yellow" | "green";

export type Member = {
  name: string;
  /** Shown on the badge's top pill, e.g. "Design lead". */
  role: string;
  /** Path under /public, or undefined for a placeholder. */
  photo?: string;
  /** Campus, for teams that span GEU and GEHU. */
  campus?: string;
};

export type Squad = {
  id: string;
  name: string;
  /** Short word printed vertically beside large squads (decorative). Defaults to the name. */
  word?: string;
  tone: Tone;
  leads: Member[];
  members: Member[];
};

export const TEAM_TERM = "2026–27";

const p = (slug: string) => `/team/${slug}.webp`;

/** Student organizers, in the order they hang on the rail. Photos sent by the chapter lead, Dec 2026. */
export const ORGANIZERS: Member[] = [
  { name: "Aaditya Uniyal", role: "Organizer", photo: p("aaditya-uniyal"), campus: "GEU Dehradun" },
  { name: "Rachna Bhandari", role: "Organizer", photo: p("rachna-bhandari"), campus: "GEHU Haldwani" },
  { name: "Riya Bisht", role: "Organizer", photo: p("riya-bisht"), campus: "GEHU Dehradun" },
];

/** Order on the page. Tones alternate so neighbouring sections never share a colour. */
export const SQUADS: Squad[] = [
  {
    id: "technical",
    name: "Technical",
    tone: "blue",
    leads: [{ name: "Riya Mittal", role: "Technical lead", photo: p("riya-mittal") }],
    members: [],
  },
  {
    id: "design",
    name: "Design",
    tone: "green",
    leads: [{ name: "Ayush Anand", role: "Design lead", photo: p("ayush-anand") }],
    members: [{ name: "Swati Vashisth", role: "Design", photo: p("swati-vashisth") }],
  },
  {
    id: "pr-marketing",
    name: "PR & Marketing",
    word: "PR",
    tone: "red",
    leads: [{ name: "Samridhi Mittal", role: "PR & Marketing lead", photo: p("samridhi-mittal") }],
    members: [
      { name: "Harsh Suyal", role: "PR & Marketing", photo: p("harsh-suyal") },
      { name: "Ayushi Bisht", role: "PR & Marketing", photo: p("ayushi-bisht") },
      { name: "Sakshi Bhatt", role: "PR & Marketing", photo: p("sakshi-bhatt") },
    ],
  },
  {
    id: "event-management",
    name: "Event Management",
    word: "Events",
    tone: "yellow",
    leads: [
      { name: "Tanuja Sah", role: "Event Management lead", photo: p("tanuja-sah"), campus: "GEHU Bhimtal" },
      { name: "Himanshu Kandpal", role: "Event Management lead", photo: p("himanshu-kandpal"), campus: "GEHU Haldwani" },
      { name: "Gauri Khanduri", role: "Event Management lead", photo: p("gauri-khanduri"), campus: "GEU Dehradun" },
    ],
    members: [{ name: "Sumit Dubey", role: "Event Management", photo: p("sumit-dubey") }],
  },
  {
    id: "cloud",
    name: "Cloud",
    tone: "blue",
    leads: [{ name: "Pawan Joshi", role: "Cloud lead", photo: p("pawan-joshi") }],
    members: [],
  },
  {
    id: "ai-ml",
    name: "AI / ML",
    tone: "red",
    leads: [{ name: "Saurav Mehta", role: "AI/ML lead", photo: p("saurav-mehta") }],
    members: [],
  },
  {
    id: "open-source",
    name: "Open Source",
    tone: "green",
    leads: [{ name: "Sourav Semwal", role: "Open Source lead", photo: p("sourav-semwal") }],
    members: [],
  },
  {
    id: "competitive-programming",
    name: "Competitive Programming",
    tone: "yellow",
    leads: [
      { name: "Komal Pandey", role: "Competitive Programming lead", photo: p("komal-pandey") },
      { name: "Bishal Adhikari", role: "Competitive Programming lead", photo: p("bishal-adhikari") },
    ],
    members: [],
  },
];

export const MENTORS: Member[] = [{ name: "Akhand Singh", role: "Mentor", photo: p("akhand-singh") }];
