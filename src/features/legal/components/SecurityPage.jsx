// src/features/legal/components/SecurityPage.jsx
import { useEffect } from "react";
import { Box, Container, Typography } from "@mui/material";
import Link from "next/link";
import Header from "@/shared/components/layout/Header";
import Footer from "@/shared/components/layout/Footer";
import { useAnalytics } from "@/core/hooks/useAnalytics";

const SecurityPage = () => {
  const { trackEvent } = useAnalytics();

  useEffect(() => {
    trackEvent("legal_document_accessed", {
      document_type: "security",
    });
  }, [trackEvent]);

  return (
    <Box
      sx={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}
      slots={{ root: "div" }}
    >
      <Header />
      <Container
        component="main" id="main"
        sx={{ mt: 4, mb: 4, flexGrow: 1 }}
        slots={{ root: "main" }}
      >
        <Typography variant="h4" component="h1" gutterBottom>
          Security and Data
        </Typography>
        <Typography variant="subtitle1" gutterBottom sx={{ mb: 4, color: 'text.secondary' }}>
          Last Updated: December 10, 2026
        </Typography>
        <Typography
          variant="body1"
          component="div"
          sx={{
            '& a': {
              color: 'primary.light',
              textDecoration: 'none',
              '&:hover': {
                textDecoration: 'underline'
              }
            }
          }}
        >
          <p>
            ccreward is a credit card rewards calculator. This page explains
            what data we hold, how we protect it, how AI apps connect to your
            account, and how to report a security problem. The{" "}
            <Link href="/privacy">Privacy Policy</Link> has the full legal
            detail.
          </p>

          <h2>1. What ccreward Never Sees</h2>
          <ul>
            <li>
              ccreward never connects to your bank and never asks for bank
              logins, card numbers, CVVs or OTPs.
            </li>
            <li>
              Rewards are calculated from the card name you pick and the
              amount and merchant you enter. We never receive your card
              transactions from a bank.
            </li>
            <li>
              If you import a card statement, it is read in memory for that
              one request and is not stored. Only counts (such as how many
              rows were read) are logged. When a statement layout isn&apos;t
              recognised, its text may be sent to Cloudflare Workers AI to
              read the rows, and that text isn&apos;t kept either.
            </li>
          </ul>

          <h2>2. Data We Hold</h2>
          <ul>
            <li>
              <strong>Account:</strong> your email address, name and sign-in
              provider, through Google Firebase Authentication.
            </li>
            <li>
              <strong>Saved cards:</strong> the bank, card name, country and
              network of each card you save. You can optionally add the last
              four digits, billing date, credit limit, date acquired and
              fee-waiver status. We never store full card numbers, CVVs or
              PINs.
            </li>
            <li>
              <strong>Feedback</strong> you send us from the apps or website.
            </li>
            <li>
              <strong>Purchases:</strong> if you buy Premium or MCP credits,
              the product, amount, status and the payment provider&apos;s
              transaction ID. Card and bank details are entered with the
              payment provider, not with us.
            </li>
            <li>
              <strong>Calculation records:</strong> the cards, amount, merchant
              category and answers you enter while signed in, stored with your
              user ID and used to improve the service.
            </li>
            <li>
              <strong>Merchant searches</strong> are logged without a user ID
              or IP address. Text that looks like a pasted bank message, OTP,
              account number or UPI ID is dropped or masked before it is
              logged.
            </li>
          </ul>

          <h2>3. Retention and Deletion</h2>
          <ul>
            <li>
              Operational request logs are kept for up to 7 days.
            </li>
            <li>
              Calculation records have no fixed deletion date yet. Our
              retention policy for them is under review.
            </li>
            <li>
              Deleting your account deletes your saved cards and feedback and
              revokes your ccreward API key. Purchase and calculation records
              are kept, as the privacy policy explains. You can delete your
              account in the app, or email{" "}
              <a href="mailto:support@ccreward.app">support@ccreward.app</a>{" "}
              and we will do it for you.
            </li>
          </ul>

          <h2>4. Infrastructure</h2>
          <ul>
            <li>
              The API runs on Cloudflare Workers with Cloudflare D1, KV and R2
              for storage. Sign-in uses Google Firebase Authentication.
            </li>
            <li>
              All traffic uses HTTPS (TLS 1.2 or later), with HSTS on every
              ccreward.app address.
            </li>
            <li>
              We rely on our providers&apos; certifications (Cloudflare and
              Google both hold SOC 2 and ISO 27001). ccreward has no
              certifications of its own yet.
            </li>
            <li>
              Rate limits and bot protection guard the API against abuse.
            </li>
          </ul>

          <h2>5. AI App Access (MCP)</h2>
          <ul>
            <li>
              AI apps such as ChatGPT and Claude connect through OAuth 2.1
              with PKCE. You sign in to ccreward and approve the app; it never
              sees your password.
            </li>
            <li>
              Access tokens last 1 hour. An approval lasts at most 90 days and
              ends sooner if the app doesn&apos;t use it for 30 days.
            </li>
            <li>
              An AI app can write to your account only in two ways: it can
              change your own saved cards, and it can submit feedback. Those
              actions are marked so the app asks you first.
            </li>
          </ul>

          <h2>6. Subprocessors</h2>
          <ul>
            <li><strong>Cloudflare:</strong> hosting, storage, email delivery, AI processing</li>
            <li><strong>Google Firebase:</strong> sign-in</li>
            <li>
              <strong>Payments:</strong> Apple App Store, Google Play,
              Razorpay and Stripe. We never see your full card details.
            </li>
          </ul>

          <h2>7. Reporting a Vulnerability</h2>
          <p>
            Please email{" "}
            <a href="mailto:security@ccreward.app">security@ccreward.app</a>{" "}
            with the details and steps to reproduce. We aim to reply within 48
            hours. Please give us reasonable time to fix the issue before
            telling anyone else, and don&apos;t access other people&apos;s
            data or disrupt the service while testing. Our{" "}
            <a href="/.well-known/security.txt">security.txt</a> has the same
            contact.
          </p>

          <h2>8. Related</h2>
          <ul>
            <li><Link href="/privacy">Privacy Policy</Link></li>
            <li><Link href="/terms">Terms of Service</Link></li>
          </ul>
        </Typography>
      </Container>
      <Footer />
    </Box>
  );
};

export default SecurityPage;
