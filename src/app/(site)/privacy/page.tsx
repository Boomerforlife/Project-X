import Link from "next/link";
import { PageHeader } from "@/components/layout/PageHeader";
import { Fact, LegalBody, LegalSection, OperatorLine } from "@/components/legal/Legal";
import { LEGAL, LEGAL_COMPLETE } from "@/lib/legal";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

// Not indexed until every business fact in src/lib/legal.ts is filled in.
export const metadata = pageMetadata({
  title: "Privacy policy",
  description: `How ${SITE.name} collects, uses and protects your data.`,
  path: "/privacy/",
  noindex: !LEGAL_COMPLETE,
});

export default function PrivacyPage() {
  return (
    <>
      <PageHeader
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Privacy policy", path: "/privacy/" },
        ]}
        eyebrow="Legal"
        title="Privacy policy"
        lede="What we collect, why, who sees it, and the choices you have."
      />
      <LegalBody>
        <LegalSection title="Who is responsible">
          <p>
            {SITE.name} ({SITE.url.replace(/^https?:\/\//, "")}) is run by <OperatorLine /> We decide how your personal
            data is used.
          </p>
        </LegalSection>

        <LegalSection title="What we collect">
          <ul>
            <li>
              <strong className="text-fg">Account:</strong> your email address and, if you give one, your name. With Google
              sign-in we also receive the name and profile photo link on your Google account. We never see your Google
              password. Email passwords are handled by our sign-in provider.
            </li>
            <li>
              <strong className="text-fg">Profile:</strong> display name, exam and subject choices (including CUET UG
              subjects), target year, class, daily goal, your browser&apos;s time zone, and your age declaration with the
              terms version and time.
            </li>
            <li>
              <strong className="text-fg">Study activity:</strong> practice and test attempts, answers, time taken,
              bookmarks, review list, mistake notebook, progress, streaks, XP and study plans.
            </li>
            <li>
              <strong className="text-fg">Leaderboard:</strong> signed-in students can see your XP and a name. By default
              this is a made-up alias. You can choose a nickname, show your first name (with the initial of your last
              name), or hide yourself.
            </li>
            <li>
              <strong className="text-fg">Invites:</strong> your invite code, who invited whom (as account records), a
              standardised copy of the invited person&apos;s email address to stop repeat claims, and the rewards given. The
              person inviting sees only counts, not who joined.
            </li>
            <li>
              <strong className="text-fg">Purchases:</strong> order and payment ids, plan, amount, status and times.
              Razorpay takes the payment and may hold your contact and payment details. We do not store them, and we never
              see your full card number, CVV or UPI PIN.
            </li>
            <li>
              <strong className="text-fg">Payment links:</strong> if you create one, anyone who has it can see your first
              name and the pass.
            </li>
            <li>
              <strong className="text-fg">Messages and reports:</strong> what you send us by email or through the report
              button. Reports can be sent without signing in. An image attached to a doubt is stored privately with it.
            </li>
            <li>
              <strong className="text-fg">Abuse control:</strong> we store a scrambled (hashed) form of your IP address with
              reports and some activity records, to limit spam and misuse.
            </li>
            <li>
              <strong className="text-fg">Server logs:</strong> requests to our servers are logged (IP address, browser
              type, time, page) for security and fixing faults. These logs are kept for about 30 days.
            </li>
          </ul>
          <p>We do not ask for your date of birth, phone number, school or precise location.</p>
        </LegalSection>

        <LegalSection title="Why we use it">
          <ul>
            <li>To run your account and save your progress, answers and lists.</li>
            <li>To show your results, progress, mistakes and study plan.</li>
            <li>To run the leaderboard and invite rewards.</li>
            <li>To sell and apply Plus passes, and to handle refunds.</li>
            <li>To answer support requests and fix reported questions.</li>
            <li>To keep the service secure and stop abuse, fraud and scraping.</li>
          </ul>
          <p>We do not sell your personal data.</p>
        </LegalSection>

        <LegalSection title="Cookies and browser storage">
          <p>We keep some things in your browser. You can clear them in your browser settings.</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] border-collapse text-left text-sm [&_td]:border-t [&_td]:border-line [&_td]:py-2 [&_td]:pr-4 [&_td]:align-top [&_th]:pb-2 [&_th]:pr-4 [&_th]:font-medium [&_th]:text-fg">
              <thead>
                <tr>
                  <th scope="col">What</th>
                  <th scope="col">Where</th>
                  <th scope="col">Why and how long</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Sign-in session (Supabase)</td>
                  <td>Local storage</td>
                  <td>Keeps you signed in until you sign out.</td>
                </tr>
                <tr>
                  <td>tp_invite</td>
                  <td>Cookie (ours)</td>
                  <td>Remembers an invite code until it is used, for up to 30 days.</td>
                </tr>
                <tr>
                  <td>tp-seen, tp-last-page-at, tp-channel</td>
                  <td>Local storage</td>
                  <td>
                    Count visits without identifying you. Not written when your browser sends Do Not Track or Global Privacy
                    Control.
                  </td>
                </tr>
                <tr>
                  <td>Theme and practice preferences</td>
                  <td>Local storage</td>
                  <td>Remember your choices.</td>
                </tr>
                <tr>
                  <td>Answer drafts, unfinished tests and papers, study plan copies, subject picks</td>
                  <td>Local and session storage</td>
                  <td>So a reload or a lost connection does not lose your work.</td>
                </tr>
                <tr>
                  <td>Dismissed cards, tour and message history, ad counters</td>
                  <td>Local and session storage</td>
                  <td>So we do not show the same thing again and again.</td>
                </tr>
                <tr>
                  <td>Sign-in reminders and Plus promotions</td>
                  <td>Session storage</td>
                  <td>
                    How long you have been active, how many pages and questions you have been through, what you closed or hid,
                    which button you signed in from and what you were saving when you did (a bookmark or your last answer).
                    Cleared when you close the tab.
                  </td>
                </tr>
                <tr>
                  <td>Google AdSense and Google&apos;s ad-blocker message</td>
                  <td>Cookies and similar identifiers (Google)</td>
                  <td>Free users and visitors only. See Advertising below.</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>Razorpay and Google may set their own cookies on their payment and sign-in screens.</p>
          <p>
            Our own analytics count events per day, for example how many practice sessions were finished, and which kind
            of place a visit came from (such as a search engine or a video site), and how often our sign-in reminders and Plus
            promotions are shown and pressed. The counts hold no user id, IP address or cookie. They are switched off when your browser sends Do Not Track or Global Privacy Control.
          </p>
        </LegalSection>

        <LegalSection title="Advertising">
          <p>
            Free users and visitors may see ads from Google AdSense, including ads that Google places automatically. There
            are no ads on the CBT exam screen, or in Test mode or timed practice. Untimed Learning-mode practice has one ad
            below the question tools. The results page after a test can show ads. Sign-in, onboarding, pricing, payment,
            account, study plan and legal pages have none. Plus users see no ads.
          </p>
          <p>
            Visitors and free users also see our own promotions: for a free account (visitors only) and for Tabby Plus. They
            sit in the same places or instead of an ad that has not loaded, down the sides of wide screens and along the
            bottom of narrow ones, and beside a Learn-mode practice session, never in a timed test or on a result screen. Visitors are also asked to sign
            in from time to time, including between questions; you can always close the window and carry on. The promotions
            come from us, set no cookie, send nothing to anyone else and are chosen only from the page you are on, taking
            turns. Plus users see none.
          </p>
          <p>
            Google uses cookies and similar identifiers to serve and measure ads, limit repeats and prevent fraud. Because
            many of our users are under 18, we ask Google for <strong className="text-fg">non-personalised ads</strong>.
            These are chosen mainly from the page you are on, but still use cookies. See{" "}
            <a href="https://policies.google.com/technologies/partner-sites" rel="noopener noreferrer" target="_blank">
              how Google uses data from sites that use its services
            </a>{" "}
            and{" "}
            <a href="https://myadcenter.google.com/" rel="noopener noreferrer" target="_blank">
              Google ad settings
            </a>
            .
          </p>
        </LegalSection>

        <LegalSection title="AI">
          <p>
            We use AI models from Anthropic (Claude) and Google (Gemini) to help write solutions, pattern notes and
            practice questions and to sort questions by chapter. They are given question content, not your account details
            or your answers.
          </p>
        </LegalSection>

        <LegalSection title="Who we share it with">
          <p>The service providers we need to run {SITE.name}:</p>
          <ul>
            <li>Supabase: database and sign-in (stored in Mumbai, India).</li>
            <li>Google Cloud: website and API servers, file storage and logs (Mumbai, India). Firebase Hosting serves our domain.</li>
            <li>Google: Sign in with Google, if you use it, and ads.</li>
            <li>Razorpay: payments and refunds.</li>
          </ul>
          <p>
            Some providers, such as Google, may process data outside India. We also disclose data when Indian law requires
            it, for example on a valid order from a court or a government authority.
          </p>
        </LegalSection>

        <LegalSection title="How long we keep it, and deletion">
          <ul>
            <li>Account, profile and study activity: while your account exists.</li>
            <li>
              There is no delete button yet. Email us from your account address and we delete the account by hand within 30
              days.
            </li>
            <li>
              Some things can stay longer: payment and tax records, security and audit records, and copies in backups until
              they expire.
            </li>
            <li>Server logs: about 30 days.</li>
          </ul>
        </LegalSection>

        <LegalSection title="Children and students under 18">
          <p>
            Many JEE, NEET and CUET UG students are under 18. We do not ask for age. When someone creates an account or
            signs in, we record which version of the <Link href="/terms/">Terms</Link> they accepted and when. We do not
            verify parental consent.
          </p>
          <p>Students under 18 should buy Plus only with a parent&apos;s or guardian&apos;s permission.</p>
          <p>
            A parent or guardian can write to <Fact k="supportEmail" label="Support email" /> to see, correct or delete
            their child&apos;s data.
          </p>
        </LegalSection>

        <LegalSection title="How we protect it">
          <p>
            Traffic is encrypted (HTTPS). Access to the database is limited to the service and a small number of
            administrators, and students can only read their own private data. No system is perfectly secure; if a breach
            affects you, we will tell you and the authorities as the law requires.
          </p>
        </LegalSection>

        <LegalSection title="Your rights">
          <p>You can ask us to:</p>
          <ul>
            <li>give you a summary of the personal data we hold about you and who we shared it with,</li>
            <li>correct or complete inaccurate data,</li>
            <li>delete your account and data,</li>
            <li>withdraw consent (you may then lose the parts of the service that need it),</li>
            <li>nominate someone to make these requests if you die or cannot act.</li>
          </ul>
          <p>
            Write to <Fact k="supportEmail" label="Support email" /> from your account email. For a grievance, write to{" "}
            {LEGAL.grievanceOfficer ? <>{LEGAL.grievanceOfficer}, </> : null}
            <Fact k="grievanceEmail" label="Grievance email" />. We acknowledge it within {LEGAL.grievanceAckHours} hours and
            resolve it within {LEGAL.grievanceResponseDays} days.
          </p>
          <p>
            India&apos;s Digital Personal Data Protection Act, 2023 is coming into force in stages. Where it gives you a
            right to complain to the Data Protection Board of India, this policy does not limit it.
          </p>
        </LegalSection>

        <LegalSection title="Changes">
          <p>
            If we change this policy, we will update the effective date above, and tell you in the app or by email before a
            significant change takes effect.
          </p>
        </LegalSection>
      </LegalBody>
    </>
  );
}
