"use client";

import Link from "next/link";
import {
  Box,
  Button,
  Container,
  Link as MuiLink,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import Header from "@/shared/components/layout/Header";
import Footer from "@/shared/components/layout/Footer";

const headSx = { fontWeight: 700 };

function Section({ id, title, children }) {
  return (
    <Box component="section" aria-labelledby={id} sx={{ mt: 6 }}>
      <Typography id={id} variant="h5" component="h2" sx={{ mb: 2 }}>
        {title}
      </Typography>
      {children}
    </Box>
  );
}

function PartnerTable({ labelledBy, columns, minWidth, children }) {
  return (
    <TableContainer
      component={Paper}
      variant="outlined"
      // Scrolls sideways on phones, so it must be reachable by keyboard
      tabIndex={0}
      role="region"
      aria-labelledby={labelledBy}
    >
      <Table size="small" sx={{ minWidth }}>
        <TableHead>
          <TableRow>
            {columns.map((label) => (
              <TableCell key={label} component="th" scope="col" sx={headSx}>{label}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>{children}</TableBody>
      </Table>
    </TableContainer>
  );
}

const rowSx = { "& > .MuiTableCell-root": { verticalAlign: "top" } };

function ProgramTable({ labelledBy, programs }) {
  return (
    <PartnerTable labelledBy={labelledBy} columns={["Program", "Banks and their points"]}>
      {programs.map(({ name, airline, banks }) => (
        <TableRow key={name} sx={rowSx}>
          <TableCell component="th" scope="row" sx={{ width: "32%" }}>
            {name}
            {airline && (
              <Typography variant="body2" sx={{ color: "text.secondary" }}>{airline}</Typography>
            )}
          </TableCell>
          <TableCell>
            <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 0.5 }}>
              {banks.map((bank) => (
                <li key={bank.name}>
                  <MuiLink component={Link} href={bank.url} underline="hover">{bank.name}</MuiLink>
                  {`: ${bank.currencies.join(", ")}`}
                </li>
              ))}
            </Box>
          </TableCell>
        </TableRow>
      ))}
    </PartnerTable>
  );
}

// Text and data come from features/transfer-partners/transferPartnersContent.js
function TransferPartnersPage({ heading, lead, airlines, hotels, banks, questions, relatedLinks }) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100vh", bgcolor: "background.default" }}>
      <Header />
      <Container component="main" id="main" sx={{ py: 4, flexGrow: 1 }}>
        <Typography variant="h4" component="h1" sx={{ fontWeight: "bold", mb: 1, fontSize: { xs: "1.75rem", sm: "2.125rem" } }}>
          {heading}
        </Typography>
        <Typography sx={{ color: "text.secondary" }}>{lead}</Typography>
        <Button component={Link} href="/transfer-calculator" variant="contained" sx={{ mt: 3 }}>
          See your card&apos;s transfer ratio
        </Button>
        <Typography variant="caption" component="p" sx={{ color: "text.secondary", mt: 1 }}>
          Free. Sign in with Google or Apple to use it.
        </Typography>

        <Section id="partners-by-bank" title="Partners by bank">
          <PartnerTable labelledBy="partners-by-bank" columns={["Bank", "Points", "Airline programs", "Hotel programs"]} minWidth={560}>
            {banks.map((bank) => (
              <TableRow key={bank.name} sx={rowSx}>
                <TableCell component="th" scope="row">
                  <MuiLink component={Link} href={bank.url} underline="hover">{bank.name}</MuiLink>
                </TableCell>
                <TableCell>{bank.currencies.join(", ")}</TableCell>
                <TableCell>{bank.airlines.length}</TableCell>
                <TableCell sx={bank.hotels.length === 0 ? { color: "text.secondary" } : undefined}>
                  {bank.hotels.length || "None listed"}
                </TableCell>
              </TableRow>
            ))}
          </PartnerTable>
        </Section>

        <Section id="airline-partners" title="Airline programs">
          <ProgramTable labelledBy="airline-partners" programs={airlines} />
        </Section>

        <Section id="hotel-partners" title="Hotel programs">
          <ProgramTable labelledBy="hotel-partners" programs={hotels} />
        </Section>

        <Typography variant="caption" component="p" sx={{ color: "text.secondary", mt: 1 }}>
          A bank is listed when at least one of its cards can reach the program, so check your own card. Where the
          points have the program&apos;s own name, a co-branded card earns them directly. Banks change partners, so
          confirm with yours before you transfer: points usually can&apos;t be moved back.
        </Typography>

        <Section id="transfer-questions" title="Common questions">
          {questions.map(([question, answer]) => (
            <Box key={question} sx={{ mb: 2.5 }}>
              <Typography component="h3" sx={{ fontWeight: 600, mb: 0.5 }}>{question}</Typography>
              <Typography sx={{ color: "text.secondary" }}>{answer}</Typography>
            </Box>
          ))}
        </Section>

        <Section id="related-lists" title="More ways to compare">
          <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 1 }}>
            {relatedLinks.map(({ name, url }) => (
              <li key={url}>
                <MuiLink component={Link} href={url} underline="hover">{name}</MuiLink>
              </li>
            ))}
          </Box>
        </Section>
      </Container>
      <Footer />
    </Box>
  );
}

export default TransferPartnersPage;
