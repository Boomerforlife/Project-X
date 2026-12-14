import type { Guide } from "./types";

const BULLETIN = "https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf";

// Facts checked against the sources below on 2026-12-13. Update `sources.checked` and `updated` when re-checking.
export const guide: Guide = {
  slug: "jee-main-2027-exam-pattern-marking-and-dates",
  title: "JEE Main 2027: Exam Pattern, Marking Scheme, Sessions and Dates",
  description:
    "JEE Main 2027 Paper 1 (B.E./B.Tech): 75 questions, 300 marks, 3 hours, +4 and −1, two sessions. Exam dates and percentile rule, with the official NTA sources.",
  category: "Exam basics",
  published: "2026-12-13",
  updated: "2026-12-13",
  readingMinutes: 4,
  summary:
    "JEE Main 2027 Paper 1 (B.E./B.Tech) is a 3-hour computer-based test with 75 questions for 300 marks: 25 each in Mathematics, Physics and Chemistry. A correct answer scores 4, a wrong answer loses 1 and an unanswered question scores 0. There are two sessions, in January and April 2027.",
  sections: [
    {
      heading: "What is the JEE Main 2027 Paper 1 pattern?",
      answer: "75 questions for 300 marks in 3 hours: each subject has 20 multiple-choice questions and 5 numerical-value questions.",
      blocks: [
        {
          type: "table",
          caption: "JEE Main 2027 Paper 1 questions and marks by subject",
          head: ["Subject", "Section A (MCQ)", "Section B (numerical)", "Marks"],
          rows: [
            ["Mathematics", "20", "5", "100"],
            ["Physics", "20", "5", "100"],
            ["Chemistry", "20", "5", "100"],
            ["Total", "60", "15", "300"],
          ],
        },
        { type: "p", text: "The mode is computer-based (CBT). Candidates with a disability who are eligible for a scribe get 4 hours instead of 3." },
        { type: "p", text: "Answers to the numerical questions in Section B are rounded to the nearest integer." },
      ],
    },
    {
      heading: "What is the marking scheme?",
      answer: "+4 for a correct answer and −1 for a wrong one, in both Section A and Section B. Unanswered questions score 0.",
      blocks: [
        {
          type: "p",
          text: "Because Section B carries negative marking too, a numerical guess is not free. A question marked for review without an answer scores 0.",
        },
        {
          type: "note",
          text: "Older papers you practise may have followed a different pattern, for example optional numerical questions. Practise them for the questions, and plan your timing on the current pattern.",
        },
      ],
    },
    {
      heading: "When is JEE Main 2027?",
      answer: "Session 1 is on 20 to 24 January and 28 January 2027. Session 2 is on 2 to 7 April 2027.",
      blocks: [
        {
          type: "table",
          caption: "JEE Main 2027 application and exam dates",
          head: ["Event", "Session 1", "Session 2"],
          rows: [
            ["Online application", "24 October to 22 November 2026 (closed)", "5 January to 3 February 2027"],
            ["With late fee", "23 to 26 November 2026 (closed)", "4 to 7 February 2027"],
            ["Exam", "20–24 and 28 January 2027", "2 to 7 April 2027"],
          ],
        },
        {
          type: "p",
          text: "You may sit one session or both. If you sit both, the better of your two total NTA Scores is used. It is the total that counts, not the best score in each subject separately.",
        },
      ],
    },
    {
      heading: "How are marks turned into a percentile?",
      answer: "Each shift is scored on its own: your percentile is the share of candidates in your shift whose raw score is equal to or below yours, times 100.",
      blocks: [
        {
          type: "p",
          text: "NTA calculates percentiles to 7 decimal places. The percentile of your total is worked out from your total marks; it is not the average of your subject percentiles. Because it depends on who else sat your shift, no one can tell you your percentile from raw marks alone in advance.",
        },
      ],
    },
    {
      heading: "What does JEE Main decide for JEE Advanced?",
      answer: "Candidates must be among the top 2,50,000 successful candidates in the B.E./B.Tech paper of JEE Main 2027 to register for JEE Advanced 2027.",
      blocks: [
        { type: "p", text: "That figure includes all categories. Other eligibility conditions apply as well, set out on the JEE Advanced site." },
        { type: "p", text: "Foreign national candidates are handled differently and are not counted within that figure; see the JEE (Advanced) eligibility page." },
      ],
    },
  ],
  practiceLinks: [
    { label: "JEE Main mock tests", href: "/jee/mock-tests/" },
    { label: "Practise by chapter", href: "/jee/" },
    { label: "Chapter-wise weightage", href: "/jee/chapter-weightage/" },
  ],
  related: ["jee-main-2027-revision-plan", "how-to-analyse-a-mock-test", "jee-main-vs-jee-advanced-differences"],
  sources: {
    checked: "2026-12-13",
    items: [
      { label: "NTA: Information Bulletin, Joint Entrance Examination (Main) 2027", href: BULLETIN },
      { label: "NTA: Public notice on the Session 1 exam dates, 27 November 2026", href: "https://nta.ac.in/Download/Notice/Notice_20261127125048.pdf" },
      {
        label: "NTA: Syllabus for JEE (Main) 2027",
        href: "https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/20261024683680768.pdf",
      },
      { label: "JEE (Advanced): eligibility", href: "https://jeeadv.ac.in/eligibility.html" },
    ],
  },
};
