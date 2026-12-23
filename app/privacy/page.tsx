import { connection } from "next/server";
export const metadata = { title: "Privacy policy · Relay" };
export default async function Privacy() {
  await connection();
  const email = process.env.CONTACT_EMAIL;
  return (
    <main className="wrap narrow blockspace">
      <a href="/#waitlist">← Relay</a>
      <h1>Privacy policy</h1>
      <p>
        Relay uses your email and optional automation preference to assess
        demand, manage early access and send invitations and setup instructions.
        Marketing requires separate permission.
      </p>
      <p>
        We store registrations, referral relationships, campaign tags and
        invitation activity in Supabase. Authorized administrators can review
        and export them. Sharing a referral link doesn’t share your email.
      </p>
      <p>
        Your browser stores a random receipt key and theme preference locally
        and keeps referral and campaign tags in this tab until signup. Clearing
        browser data can prevent receipt recovery. We use no third-party
        analytics.
      </p>
      <p>
        We retain these records while managing early access or until deletion is
        requested, subject to legal obligations.
      </p>
      {email && (
        <p>
          For access, correction, deletion or withdrawal of consent,{" "}
          <a className="underline" href={"mailto:" + email}>
            contact Relay
          </a>
          .
        </p>
      )}
    </main>
  );
}
