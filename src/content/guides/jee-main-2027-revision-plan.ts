import type { Guide } from "./types";

export const guide: Guide = {
  slug: "jee-main-2027-revision-plan",
  title: "JEE Main 2027 Session 1: How to Use the Last Weeks Before January",
  description:
    "A revision plan for the weeks before JEE Main 2027 Session 1 (20–28 January): choose chapters from your own errors, mix in full mock papers, and taper the last few days.",
  category: "Strategy",
  published: "2026-12-13",
  updated: "2026-12-13",
  readingMinutes: 5,
  summary:
    "Session 1 starts on 20 January 2027. Use the weeks before it to close known gaps, not to start the syllabus again: rank chapters by how often they are asked and how often you miss them, sit full papers on a fixed schedule, and spend the final days on recall and sleep.",
  sections: [
    {
      heading: "What should you do first?",
      answer: "Sit one full paper under exam timing and mark every lost question by cause. That result, not your memory, decides what to revise.",
      blocks: [
        { type: "p", text: "Use a real previous-year paper, three hours without breaks. Afterwards, sort each question you lost into one of these:" },
        {
          type: "ul",
          items: [
            "Did not know the concept.",
            "Knew it but could not recall the formula or fact.",
            "Calculation or sign error.",
            "Misread the question.",
            "Ran out of time or never reached it.",
          ],
        },
        { type: "link", text: "Pick a recent sitting and take it as a mock test.", href: "/jee/mock-tests/", label: "JEE Main mock tests" },
      ],
    },
    {
      heading: "Which chapters should you revise?",
      answer: "Start with chapters that are asked often and that you still get wrong. A chapter you already solve reliably can wait, however often it appears.",
      blocks: [
        {
          type: "table",
          caption: "How to prioritise chapters for revision",
          head: ["Chapter", "You usually get it right", "You often get it wrong"],
          rows: [
            ["Asked often", "Keep warm with a short set each week", "Do first"],
            ["Asked rarely", "Leave for the final read-through", "Do if time allows"],
          ],
        },
        {
          type: "link",
          text: "See how many previous-year questions each chapter has had.",
          href: "/jee/chapter-weightage/",
          label: "Chapter-wise weightage",
        },
        {
          type: "note",
          text: "Past frequency is a guide, not a forecast. Check the 2027 syllabus before dropping or adding any topic.",
        },
      ],
    },
    {
      heading: "What does a revision week look like?",
      answer: "A repeating cycle: targeted chapter work on most days, one full paper, and a day to review it.",
      blocks: [
        {
          type: "ol",
          items: [
            "Four days: two or three priority chapters across the subjects. Recall the key results from memory, then solve previous-year questions on each.",
            "One day: reattempt the questions in your mistake notebook.",
            "One day: a full paper at the time of day your shift is likely to fall.",
            "One day: review that paper in detail and choose next week's chapters from it.",
          ],
        },
        { type: "p", text: "Adjust the split to your school timetable. The point is that testing and review happen every week, not only at the end." },
      ],
    },
    {
      heading: "What should the last few days be?",
      answer: "Short revision from your own notes, no new topics, and normal sleep.",
      blocks: [
        {
          type: "ul",
          items: [
            "Read your formula sheet and the notes on mistakes you repeated.",
            "Do not start a new book or a new test series.",
            "Check the admit card instructions and the travel time to your centre from the official notice.",
            "Protect your sleep. A tired mind loses marks to reading errors.",
          ],
        },
        { type: "p", text: "If Session 1 does not go as you hoped, Session 2 is in April and the better total counts." },
      ],
    },
  ],
  practiceLinks: [
    { label: "JEE Main mock tests", href: "/jee/mock-tests/" },
    { label: "Physics practice", href: "/jee/physics/" },
    { label: "Chemistry practice", href: "/jee/chemistry/" },
    { label: "Mathematics practice", href: "/jee/mathematics/" },
  ],
  related: ["jee-main-2027-exam-pattern-marking-and-dates", "how-to-analyse-a-mock-test", "how-to-keep-a-mistake-notebook-for-jee"],
  sources: {
    checked: "2026-12-13",
    items: [
      {
        label: "NTA: Information Bulletin, Joint Entrance Examination (Main) 2027",
        href: "https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf",
      },
      { label: "NTA: Public notice on the Session 1 exam dates, 27 November 2026", href: "https://nta.ac.in/Download/Notice/Notice_20261127125048.pdf" },
    ],
  },
};
