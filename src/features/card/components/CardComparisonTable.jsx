"use client";

import Link from "next/link";
import {
  Box,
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

// Public fee and lounge comparison (data from features/card/cardComparison.js).
// showSummary: for pages that don't already show comparison.summary themselves.
const CardComparisonTable = ({ comparison, showSummary = false }) => {
  if (!comparison?.columns.length) return null;
  const { title, summary, columns, rows } = comparison;

  return (
    <Box component="section" aria-labelledby="card-comparison" sx={{ mt: 6 }}>
      <Typography id="card-comparison" variant="h5" component="h2" sx={{ mb: 2 }}>
        {title}
      </Typography>
      {showSummary && <Typography sx={{ color: "text.secondary", mb: 2 }}>{summary}</Typography>}
      <TableContainer
        component={Paper}
        variant="outlined"
        // Scrolls sideways on phones, so it must be reachable by keyboard
        tabIndex={0}
        role="region"
        aria-labelledby="card-comparison"
      >
        <Table size="small" sx={{ minWidth: 720 }}>
          <TableHead>
            <TableRow>
              <TableCell component="th" scope="col" sx={{ fontWeight: 700 }}>Card</TableCell>
              {columns.map((label) => (
                <TableCell key={label} component="th" scope="col" sx={{ fontWeight: 700 }}>{label}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.url}>
                <TableCell component="th" scope="row">
                  <MuiLink component={Link} href={row.url} underline="hover">{row.name}</MuiLink>
                </TableCell>
                {row.cells.map((value, i) => (
                  <TableCell key={columns[i]} sx={value == null ? { color: "text.secondary" } : undefined}>
                    {value ?? "Not listed"}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <Typography variant="caption" component="p" sx={{ color: "text.secondary", mt: 1 }}>
        Fees exclude taxes. &quot;Not listed&quot; means ccreward has no confirmed value. Check the bank&apos;s
        website for the latest terms before applying.
      </Typography>
    </Box>
  );
};

export default CardComparisonTable;
