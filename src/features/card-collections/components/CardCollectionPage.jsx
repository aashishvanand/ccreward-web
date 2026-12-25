"use client";

import Link from "next/link";
import { Box, Container, Link as MuiLink, Typography } from "@mui/material";
import Header from "@/shared/components/layout/Header";
import Footer from "@/shared/components/layout/Footer";
import CardComparisonTable from "@/features/card/components/CardComparisonTable";

// Text and data come from features/card-collections/collectionContent.js
function CardCollectionPage({ heading, notes, comparison, relatedLinks }) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100vh", bgcolor: "background.default" }}>
      <Header />
      <Container component="main" id="main" sx={{ py: 4, flexGrow: 1 }}>
        <Typography variant="h4" component="h1" sx={{ fontWeight: "bold", mb: 1, fontSize: { xs: "1.75rem", sm: "2.125rem" } }}>
          {heading}
        </Typography>
        <Typography sx={{ color: "text.secondary" }}>{comparison.summary}</Typography>

        <CardComparisonTable comparison={comparison} />
        {notes.map((note) => (
          <Typography key={note} variant="caption" component="p" sx={{ color: "text.secondary", mt: 1 }}>
            {note}
          </Typography>
        ))}

        <Box component="section" aria-labelledby="related-lists" sx={{ mt: 6 }}>
          <Typography id="related-lists" variant="h5" component="h2" sx={{ mb: 2 }}>
            More ways to compare
          </Typography>
          <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 1 }}>
            {relatedLinks.map(({ name, url }) => (
              <li key={url}>
                <MuiLink component={Link} href={url} underline="hover">{name}</MuiLink>
              </li>
            ))}
          </Box>
        </Box>
      </Container>
      <Footer />
    </Box>
  );
}

export default CardCollectionPage;
