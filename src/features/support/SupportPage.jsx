import { Box, Button, Container, Typography } from "@mui/material";
import Link from "next/link";
import Header from "@/shared/components/layout/Header";
import Footer from "@/shared/components/layout/Footer";
import { useRegion, REGIONS } from "@/core/providers/RegionContext";
import { DOCS_URL } from "@/features/mcp/agentSetup";

const SUPPORT_EMAIL = "support@ccreward.app";

// Linked as the support URL from the ChatGPT and Claude listings, so it must work signed out
// and must not mention prices or plans.
const SupportPage = () => {
  const { region } = useRegion();
  // Same as the footer: the visitor's own guide, India until the region is known
  const howtoHref = `/${REGIONS[region] ? region.toLowerCase() : "in"}/howto`;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <Header />
      <Container component="main" id="main" sx={{ mt: 4, mb: 4, flexGrow: 1 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Support
        </Typography>
        <Typography sx={{ mb: 2 }}>
          Email us about your account, a reward that looks wrong, a missing card
          or merchant, a payment, or connecting an AI app such as ChatGPT or
          Claude.
        </Typography>
        <Button variant="contained" href={`mailto:${SUPPORT_EMAIL}`} sx={{ textTransform: "none" }}>
          Email {SUPPORT_EMAIL}
        </Button>

        <Typography
          component="div"
          sx={{
            mt: 4,
            "& a": {
              color: "primary.light",
              textDecoration: "none",
              "&:hover": { textDecoration: "underline" },
            },
          }}
        >
          <h2>What to include</h2>
          <ul>
            <li>Where it happened: website, iOS app, Android app or an AI app.</li>
            <li>
              For a wrong reward: the bank and card, the merchant or MCC, the
              amount, and what you expected.
            </li>
            <li>Any error message or code you saw, and roughly when.</li>
          </ul>
          <p>
            Never send card numbers, CVVs, PINs, OTPs or passwords. We
            don&apos;t need them and won&apos;t ask for them.
          </p>

          <h2>Find an answer</h2>
          <ul>
            <li><Link href="/faq">FAQs</Link></li>
            <li><Link href={howtoHref}>How-to guides</Link> for the website and apps</li>
            <li><a href={DOCS_URL} target="_blank" rel="noopener">AI app setup guides</a> for ChatGPT, Claude and others</li>
          </ul>

          <h2>Security and privacy</h2>
          <ul>
            <li>
              To report a vulnerability, see{" "}
              <Link href="/security">Security and Data</Link>.
            </li>
            <li>
              For how we handle and delete your data, see the{" "}
              <Link href="/privacy">Privacy Policy</Link>.
            </li>
          </ul>
        </Typography>
      </Container>
      <Footer />
    </Box>
  );
};

export default SupportPage;
