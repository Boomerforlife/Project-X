import Link from "next/link";
import { PageHeader } from "@/components/layout/PageHeader";
import { Fact, LegalBody, LegalSection, OperatorLine } from "@/components/legal/Legal";
import { LEGAL, LEGAL_COMPLETE } from "@/lib/legal";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

// Not indexed until every business fact in src/lib/legal.ts is filled in.
export const metadata = pageMetadata({
  title: "Contact",
  description: `How to reach ${SITE.name} support and raise a grievance.`,
  path: "/contact/",
  noindex: !LEGAL_COMPLETE,
});

export default function ContactPage() {
  return (
    <>
      <PageHeader
        crumbs={[
          { name: "Home", path: "/" },
          { name: "Contact", path: "/contact/" },
        ]}
        eyebrow="Support"
        title="Contact"
        lede="Questions, payment issues and complaints."
      />
      <LegalBody onward={["practice", "pyqs", "pricing", "resources"]}>
        <LegalSection title="Support">
          <p>
            Email: <Fact k="supportEmail" label="Support email" />
          </p>
          {LEGAL.phone ? <p>Phone: {LEGAL.phone}</p> : null}
          <p>
            We reply within 2 working days. To report a mistake in a question, the quickest way is the report button on
            that question.
          </p>
        </LegalSection>

        <LegalSection title="What to include">
          <p>Write from your account email where you can, and include:</p>
          <ul>
            <li>
              <strong className="text-fg">Payment or refund:</strong> your receipt number (Account, then Billing), the date
              and the amount. Never send card numbers, CVV, OTPs or UPI PINs. A full refund can be asked for within{" "}
              {LEGAL.refundWindowDays} days of purchase (see the <Link href="/refund-policy/">refund policy</Link>).
            </li>
            <li>
              <strong className="text-fg">Content error:</strong> the page address, what is wrong and, if you can, why.
            </li>
            <li>
              <strong className="text-fg">Privacy request:</strong> whether you want to see, correct or delete data. A
              parent or guardian writing about a child should give the child&apos;s account email and say how they are
              related. We may ask for more to check it is really you.
            </li>
            <li>
              <strong className="text-fg">Copyright:</strong> your name and contact details, the work you own, the page
              addresses, and a statement that the information is accurate and that you are the owner or act for the owner.
            </li>
          </ul>
        </LegalSection>

        <LegalSection title="Grievance contact">
          <p>For complaints about the service, a purchase, content or your personal data:</p>
          <p>
            {LEGAL.grievanceOfficer ? (
              <>
                Name: {LEGAL.grievanceOfficer}
                <br />
              </>
            ) : null}
            Email: <Fact k="grievanceEmail" label="Grievance email" />
          </p>
          <ol className="list-decimal space-y-1.5 pl-5">
            <li>Email us with &ldquo;Grievance&rdquo; in the subject, what happened and what you want us to do.</li>
            <li>We acknowledge it within {LEGAL.grievanceAckHours} hours.</li>
            <li>We resolve it within {LEGAL.grievanceResponseDays} days, or tell you why we cannot.</li>
          </ol>
          <p>
            This does not take away your right to use the National Consumer Helpline (1915) or to approach a consumer
            commission.
          </p>
        </LegalSection>

        <LegalSection title="Operator">
          <p>
            <OperatorLine />
          </p>
          {LEGAL.established ? <p>Established {LEGAL.established}.</p> : null}
        </LegalSection>
      </LegalBody>
    </>
  );
}
