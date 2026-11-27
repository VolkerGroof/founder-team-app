import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Privacy policy · Groof Founder Team App" };

/*
 * DRAFT — please have it reviewed before the public launch. Check in particular:
 * - the Supabase project region (where the data is stored),
 * - the hosting provider (Vercel) and its data processing agreement,
 * - whether an email service is added later (then name it in section 6).
 */
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy">
      <p className="text-sm text-slate-500">As of November 2026</p>

      <p>
        The Groof Founder Team App helps founder teams work together. Some of what you write here is very personal. We take that
        seriously: we only process the data we need to run the app, we do not sell it, and we do not use tracking or advertising.
      </p>

      <h2>1. Who is responsible</h2>
      <p>
        Dr. Volker Siems, Wühlischstr. 12, 10245 Berlin, Germany
        <br />
        Email:{" "}
        <a href="mailto:volker@groof.io" className="text-brand hover:underline">
          volker@groof.io
        </a>
        <br />
        See also the <Link href="/imprint" className="text-brand hover:underline">imprint</Link>.
      </p>

      <h2>2. Visiting the website</h2>
      <p>
        When you open the website, our hosting provider technically processes your IP address, the date and time, the page requested
        and your browser type, in order to deliver the website and keep it secure. These server logs are deleted after a short
        period. Legal basis: our legitimate interest in a secure, working website (Art. 6(1)(f) GDPR).
      </p>

      <h2>3. Requesting beta access</h2>
      <p>
        If you request access to the closed beta, we process your name, email address, company name and the number of co-founders,
        to decide on your request and to send you an invitation. Legal basis: your consent and steps prior to a
        contract (Art. 6(1)(a) and (b) GDPR). We delete requests we decline, and requests that do not lead to an account, at the
        latest 12 months after the request. You can withdraw your consent at any time by email.
      </p>

      <h2>4. Your account</h2>
      <p>
        To use the app you create an account with your email address, a password and a display name; optionally you add a profile
        picture. Your password is stored only in encrypted form; nobody can read it. Legal basis: the contract for using the app
        (Art. 6(1)(b) GDPR). Your Groof login can also be used for other groof.io apps.
      </p>

      <h2>5. What you write in the app</h2>
      <h3>Private content</h3>
      <p>
        Journal entries, reflection items, recaps, learnings and gains, and skill test answers are private. Your co-founders cannot
        see them, unless you decide to share an entry in a session. We do not look at your private content. Technically, the
        administrators of the database could access it; we only do so if this is necessary to fix a technical problem or required by
        law.
      </p>
      <h3>Team content</h3>
      <p>
        Everything you create or share in your teamspace (for example playbook agreements, situations, session inputs, ideas, votes,
        comments, shared journal entries, peer reviews and the team schedule) is visible to the members of your teamspace.
      </p>
      <p>
        Please do not enter special categories of personal data (for example health data) about yourself or others. Legal basis:
        the contract for using the app (Art. 6(1)(b) GDPR).
      </p>

      <h2>6. Service providers</h2>
      <p>We use carefully selected service providers who process data on our behalf, based on data processing agreements:</p>
      <ul>
        <li>
          <b>Supabase Inc.</b> (USA): database, login and the emails for account confirmation and password reset. The data is stored
          in the region selected for our project.
        </li>
        <li>
          <b>Vercel Inc.</b> (USA): hosting of the website and the app.
        </li>
      </ul>
      <p>
        Where data may be transferred to the USA, this is based on the EU Standard Contractual Clauses and, where applicable, the
        EU-U.S. Data Privacy Framework.
      </p>

      <h2>7. Cookies and local storage</h2>
      <p>
        We do not use tracking or advertising cookies and no analytics tools. To keep you signed in, the app stores a login token in
        your browser&apos;s local storage. This is technically necessary for the app to work (§ 25(2) TDDDG).
      </p>

      <h2>8. How long we keep your data</h2>
      <p>
        We keep your account and content as long as you use the app. If you ask us to delete your account, we delete your account and
        your private content. Content you shared with your team may remain in the teamspace for the other members, without your name
        where possible. Legal retention obligations remain unaffected.
      </p>

      <h2>9. Your rights</h2>
      <p>You have the right to:</p>
      <ul>
        <li>access the data we hold about you (Art. 15 GDPR),</li>
        <li>have incorrect data corrected (Art. 16 GDPR),</li>
        <li>have your data deleted (Art. 17 GDPR) or its processing restricted (Art. 18 GDPR),</li>
        <li>receive your data in a common format (Art. 20 GDPR),</li>
        <li>object to processing based on legitimate interest (Art. 21 GDPR),</li>
        <li>withdraw a consent at any time with effect for the future (Art. 7(3) GDPR).</li>
      </ul>
      <p>
        Just write to{" "}
        <a href="mailto:volker@groof.io" className="text-brand hover:underline">
          volker@groof.io
        </a>
        . You also have the right to complain to a data protection supervisory authority, for example the Berlin Commissioner for Data
        Protection and Freedom of Information (Berliner Beauftragte für Datenschutz und Informationsfreiheit).
      </p>

      <h2>10. Changes</h2>
      <p>We update this privacy policy when the app or the legal requirements change. The current version is always available here.</p>
    </LegalPage>
  );
}
