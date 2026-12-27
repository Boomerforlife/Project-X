import Link from "next/link";
import { PageHeader } from "@/components/layout/PageHeader";
import { Fact, LegalBody, LegalSection, OperatorLine } from "@/components/legal/Legal";
import { LEGAL, LEGAL_COMPLETE } from "@/lib/legal";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

// Not indexed until every business fact in src/lib/legal.ts is filled in.
export const metadata = pageMetadata({
  title: "Terms of use",
  description: `Terms for using the ${SITE.name} JEE, NEET and CUET UG practice platform.`,
  path: "/terms/",
  noindex: !LEGAL_COMPLETE,
});

export default function TermsPage() {
  return (
    <>
      <PageHeader
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Terms of use", path: "/terms/" },
        ]}
        eyebrow="Legal"
        title="Terms of use"
        lede={`The rules for using ${SITE.name}.`}
      />
      <LegalBody>
        <LegalSection title="Who we are">
          <p>
            {SITE.name} is an online practice platform for JEE, NEET and CUET UG, run by <OperatorLine />
          </p>
          <p>
            {SITE.name} is independent. It is not affiliated with, endorsed by or connected to the National Testing Agency
            (NTA), the Joint Admission Board, any IIT or any other exam body.
          </p>
        </LegalSection>

        <LegalSection title="Accepting these terms">
          <p>
            Creating an account or signing in means you accept these terms and our{" "}
            <Link href="/privacy/">privacy policy</Link>. There is no box to tick.
          </p>
          <p>
            TabbyPrep is made for students preparing for entrance exams, many of whom are under 18. If you are under 18, use
            it with your parent&apos;s or guardian&apos;s knowledge and permission, and they accept these terms for you.
          </p>
          <p>We record the version of the terms you accepted and when.</p>
        </LegalSection>

        <LegalSection title="Your account">
          <ul>
            <li>
              If you are under 18, your parent or guardian must agree to these terms before you use an account, and you
              should buy Plus only with their permission.
            </li>
            <li>Keep your sign-in details private. One account is for one student.</li>
            <li>Give accurate details. You are responsible for activity on your account.</li>
          </ul>
        </LegalSection>

        <LegalSection title="Free plan and Plus passes">
          <p>
            The free plan includes practice, solutions, bookmarks, the review list and a monthly
            limit of full past papers. Free users and visitors may see ads, as described in the privacy policy.
          </p>
          <p>Plus currently adds:</p>
          <ul>
            <li>study plans,</li>
            <li>every predicted practice paper after Paper 01,</li>
            <li>the Most Repeated Question Notebook,</li>
            <li>the mistake notebook (your wrong answers are saved on either plan),</li>
            <li>unlimited full past papers,</li>
            <li>paper analysis and the full diagnostic report,</li>
            <li>no ads.</li>
          </ul>
          <p>
            Plus is sold as one-time prepaid passes (30, 90 or 365 days, and a 30-day launch pass for a new account&rsquo;s
            first purchase). Passes do not renew automatically and nothing is charged again. A pass starts when payment is
            confirmed; if you buy one while another is active, the new one starts when the current one ends. The price is
            shown on the <Link href="/pricing/">pricing page</Link> and before you pay.
          </p>
          <p>
            Payments are processed by Razorpay. A parent or guardian may pay through a payment link. Anyone who has the
            link can see the student&rsquo;s first name and the pass being paid for, so share it only with the person paying.
          </p>
          <p>
            You can ask for a full refund within {LEGAL.refundWindowDays} days of buying a pass. See the{" "}
            <Link href="/refund-policy/">refund and cancellation policy</Link>.
          </p>
          <p>
            We may change what the free plan or new passes include and how much they cost. A change never shortens or
            reduces a pass you have already bought; it keeps its days. If we ever have to materially reduce a feature you
            paid for (for example because the law or a provider requires it), you can ask for a refund of the unused part
            in proportion to the days left.
          </p>
        </LegalSection>

        <LegalSection title="Invite friends">
          <ul>
            <li>You can share your invite link or code with a friend who is new to {SITE.name}.</li>
            <li>
              The friend must enter the code, or claim the link, within 7 days of signing up, and then submit at least 20
              answers on at least 2 different days.
            </li>
            <li>You and your friend then each get 7 days of Plus. These days start after any pass you already have.</li>
            <li>
              You can be rewarded for up to 5 friends in a calendar month, and up to 60 referral days in 365 days. Over a
              limit, your friend still gets their days.
            </li>
            <li>
              No inviting yourself, and each person can be invited only once. We may reject a referral that breaks these
              rules and remove the days it gave.
            </li>
            <li>Referral days have no cash value. We may change or end the offer; days already given stay.</li>
          </ul>
        </LegalSection>

        <LegalSection title="Answers, solutions and AI">
          <p>
            Many explanations are drafted with AI. Automated checks, such as comparing an AI&rsquo;s answer with the answer
            key, do not make an explanation correct, and most are not reviewed by a person. Always check important work
            against your textbook or teacher.
          </p>
          <p>
            Where we show it, each question and solution carries its source and verification status. We only call
            something official when it comes from official source material. If you find a mistake, please use the report
            button on the question.
          </p>
        </LegalSection>

        <LegalSection title="Predicted practice papers">
          <p>
            Predicted practice papers are original practice questions written by us with AI help and checked
            automatically. They are based on published past papers and the official syllabus. They have not been reviewed
            by a person.
          </p>
          <p>
            They are not leaked papers and they are not from NTA. We do not promise that any question, topic or weightage
            will appear in an exam, and we promise no marks or rank. Past patterns do not guarantee what a future paper
            will contain.
          </p>
        </LegalSection>

        <LegalSection title="No guarantee of results">
          <p>Practice helps, but we do not promise any score, rank, percentile or admission outcome.</p>
        </LegalSection>

        <LegalSection title="Our content">
          <p>
            Our solutions, explanations, practice questions, organisation of questions, design and software belong to us or
            our licensors. You may use them for your own study. You may not copy, republish or sell them.
          </p>
        </LegalSection>

        <LegalSection title="Previous-year questions and official answer keys">
          <p>
            Previous-year questions come from question papers published by the exam bodies: JEE Main, NEET (UG) and CUET UG
            papers and answer keys from the National Testing Agency (NTA), and JEE Advanced papers from the Joint Admission
            Board and the organising IIT. We transcribed the text of many of them from the published papers, so
            transcription errors are possible. Each question shows the paper it comes from. We claim no ownership of the
            exam bodies&rsquo; papers and answer keys.
          </p>
          <p>
            &ldquo;Official key&rdquo; on a question means its answer matches the exam body&rsquo;s published key. The
            step-by-step solutions are ours, not the exam body&rsquo;s.
          </p>
          <p>
            If you hold rights in any material on {SITE.name} and have a concern, or want it credited differently or
            removed, write to <Fact k="grievanceEmail" label="Grievance email" /> with the page address.
          </p>
        </LegalSection>

        <LegalSection title="Accuracy of official answer keys">
          <p>
            Where a question is marked with the official key, the answer shown is the final answer key as published by the
            exam body for that paper, linked to the question by the exam body&rsquo;s own question and option identifiers.
            Exam bodies sometimes drop questions or accept more than one answer; such questions are held back for review
            rather than shown with a guessed answer. The question image is a copy of the published paper and may contain
            printing or scanning defects.
          </p>
          <p>
            Chapter tags on previous-year questions are assigned by us (partly by automatic keyword matching) to help you
            practise; they are not part of the official paper and may occasionally be wrong. Difficulty is shown only once it
            has been measured from students&rsquo; attempts. If you find an error, use &ldquo;Report&rdquo; on the question or
            write to us; we correct or withdraw questions found to be wrong.
          </p>
        </LegalSection>

        <LegalSection title="Copyright complaints and takedown">
          <p>
            We respect the rights of authors and publishers. If you believe material on {SITE.name} infringes your rights,
            send a notice to{" "}
            <a className="underline" href={`mailto:${LEGAL.grievanceEmail}`}>
              {LEGAL.grievanceEmail}
            </a>{" "}
            with: your name and contact details; the work you own; the exact page addresses on {SITE.name}; and a statement
            that the information is accurate and that you are the owner or authorised to act for the owner.
          </p>
          <p>
            We acknowledge a notice within {LEGAL.grievanceAckHours} hours and resolve it within {LEGAL.grievanceResponseDays} days. Where a notice concerns
            previous-year papers, we may unpublish the questions concerned while we review it. Nothing on {SITE.name} is
            offered for sale as exam-body material: paid passes are for our own features and
            practice tools.
          </p>
        </LegalSection>

        <LegalSection title="Acceptable use">
          <ul>
            <li>Do not share your account or resell access to it.</li>
            <li>Do not scrape, copy or redistribute our questions, solutions or other content in bulk.</li>
            <li>Do not use bots or scripts to use the service or to collect rewards, XP or leaderboard places.</li>
            <li>Do not create extra accounts to get referral days or free limits again.</li>
            <li>Use an appropriate leaderboard nickname. We may change or remove one that is not.</li>
            <li>Do not attack, overload or probe the service, or try to access other users&apos; data.</li>
            <li>Do not use the service for anything unlawful.</li>
          </ul>
        </LegalSection>

        <LegalSection title="Ending your account">
          <p>
            You can stop using {SITE.name} at any time and ask us to delete your account by writing to{" "}
            <Fact k="supportEmail" label="Support email" />. We may suspend or close an account that breaks these terms,
            after telling you why unless the law or safety prevents it. Refunds on closure follow the refund and
            cancellation policy.
          </p>
        </LegalSection>

        <LegalSection title="Our responsibility to you">
          <p>
            We try to keep {SITE.name} accurate and available, but content can contain errors and the service can be
            interrupted. To the extent the law allows, we are not responsible for indirect loss that could not reasonably
            be foreseen, or for events outside our reasonable control.
          </p>
          <p>
            Nothing in these terms takes away or limits your rights as a consumer under Indian law, including remedies for
            a deficient service, or any liability that the law does not allow us to limit.
          </p>
        </LegalSection>

        <LegalSection title="Changes to these terms">
          <p>
            We may update these terms. We will change the effective date above and, for significant changes, tell you in
            the app or by email before they apply.
          </p>
        </LegalSection>

        <LegalSection title="Governing law">
          <p>
            These terms are governed by the laws of India.{" "}
            {LEGAL.courtsCity ? (
              <>Courts at {LEGAL.courtsCity} have jurisdiction</>
            ) : (
              <>Courts in India have jurisdiction</>
            )}
            , without affecting your right to approach a consumer commission where you live.
          </p>
        </LegalSection>

        <LegalSection title="Contact">
          <p>
            Questions: <Fact k="supportEmail" label="Support email" />. For complaints, follow the grievance steps on the{" "}
            <Link href="/contact/">contact page</Link>.
          </p>
        </LegalSection>
      </LegalBody>
    </>
  );
}
