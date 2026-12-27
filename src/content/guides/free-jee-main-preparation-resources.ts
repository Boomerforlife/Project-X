import type { Guide } from "./types";

// Every description of an outside resource comes from that resource's own page or its operator's announcement, checked
// on the date in `sources`. No rankings and no claims about quality: this is a list, and TabbyPrep says it is ours.
export const guide: Guide = {
  slug: "free-jee-main-preparation-resources",
  title: "Free JEE Main Preparation Resources: Official Sites and Practice Options",
  description:
    "Free resources for JEE Main: NTA's mock test and preparation portals, NCERT textbook PDFs, SATHEE, SWAYAM Prabha, official answer keys, and where TabbyPrep fits.",
  category: "Strategy",
  published: "2026-12-13",
  updated: "2026-12-13",
  readingMinutes: 4,
  summary:
    "You can cover a lot of JEE Main preparation without paying: NCERT textbooks for the base, NTA's own pages for the exam interface and answer keys, government learning platforms for lessons, and a question bank for daily practice.",
  sections: [
    {
      heading: "What does NTA itself offer for free?",
      answer: "A practice portal, a mock page to get used to the computer-based test, and the official notices and answer keys.",
      blocks: [
        {
          type: "link",
          text: "Exam Prep Karo is NTA's practice and preparation portal; it asks you to sign in. Check there which exams it currently covers.",
          href: "https://examprepkaro.nta.gov.in/",
          label: "Exam Prep Karo",
        },
        {
          type: "link",
          text: "The NTA Test Practice Centre has a mock test meant to familiarise candidates with the computer-based test, with JEE Main among the options.",
          href: "https://nta.ac.in/Quiz",
          label: "NTA Test Practice Centre",
        },
        {
          type: "link",
          text: "Final answer keys are published on NTA's notice board. They list question and option IDs, so you need the paper beside them.",
          href: "https://nta.ac.in/NoticeBoardArchive",
          label: "NTA notice board archive",
        },
      ],
    },
    {
      heading: "Where can you study the concepts for free?",
      answer: "Start with NCERT textbooks, then use government platforms for lessons on topics you find hard.",
      blocks: [
        {
          type: "link",
          text: "NCERT publishes its textbooks as PDFs, by class and subject.",
          href: "https://ncert.nic.in/textbook.php?ln=en",
          label: "NCERT textbooks",
        },
        {
          type: "link",
          text: "SATHEE is a platform launched by the Ministry of Education and developed by IIT Kanpur, with preparation material for entrance exams. IIT Kanpur's announcement explains what it offers and how to reach it.",
          href: "https://www.iitk.ac.in/sathee-initiative-for-jee-main-2026",
          label: "IIT Kanpur on SATHEE",
        },
        {
          type: "link",
          text: "SWAYAM Prabha is the Ministry of Education's set of free educational television channels, with a section on competitive exams.",
          href: "https://www.swayamprabha.gov.in/about/competitive",
          label: "SWAYAM Prabha: competitive exams",
        },
      ],
    },
    {
      heading: "Where can you practise previous-year questions?",
      answer: "Use a question bank that shows where each question and answer came from, so you can trust what you are checking against.",
      blocks: [
        {
          type: "note",
          text: "This part is about our own site, so weigh it accordingly. TabbyPrep is an independent practice site and is not affiliated with NTA.",
        },
        {
          type: "p",
          text: "On TabbyPrep, practising previous-year questions by chapter and checking answers against the official key is free. A free account saves your progress and includes a limited number of full papers each month. Study plans, the mistake notebook, the full diagnostic report and unlimited papers are in the paid Plus pass. It has no video lessons.",
        },
        { type: "link", text: "Try a chapter without an account.", href: "/jee/", label: "JEE Main practice" },
      ],
    },
    {
      heading: "How should you combine them?",
      answer: "One source for concepts, one for practice, and the official site for anything about the exam itself.",
      blocks: [
        {
          type: "ol",
          items: [
            "Learn a chapter from your textbook or one lesson source.",
            "Solve previous-year questions on it the same day.",
            "Note why you missed each question and reattempt it a week later.",
            "Take dates, pattern and syllabus only from NTA.",
          ],
        },
        { type: "p", text: "Adding more resources rarely helps. Finishing the ones you chose does." },
      ],
    },
  ],
  practiceLinks: [
    { label: "JEE Main practice", href: "/jee/" },
    { label: "JEE Main mock tests", href: "/jee/mock-tests/" },
  ],
  related: ["how-to-prepare-for-jee-without-coaching", "jee-main-2027-exam-pattern-marking-and-dates", "how-to-practise-jee-previous-year-questions"],
  sources: {
    checked: "2026-12-13",
    items: [
      { label: "NTA: National Test Abhyas (Exam Prep Karo)", href: "https://nta.gov.in/prepare/nta-abhyas/" },
      { label: "NTA Test Practice Centre", href: "https://nta.ac.in/Quiz" },
      { label: "NCERT: textbooks", href: "https://ncert.nic.in/textbook.php?ln=en" },
      { label: "IIT Kanpur: announcement about SATHEE", href: "https://www.iitk.ac.in/sathee-initiative-for-jee-main-2026" },
      { label: "SWAYAM Prabha: competitive exams", href: "https://www.swayamprabha.gov.in/about/competitive" },
    ],
  },
};
