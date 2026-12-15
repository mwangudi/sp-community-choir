import { Box, Typography } from "@mui/material";
import { SearchX } from "lucide-react";

/** Shown when a search or filter leaves a list empty. */
export function NoMatches({ label }: { label: string }) {
  return (
    <Box sx={{ textAlign: "center", py: 10 }}>
      <SearchX size={32} style={{ opacity: 0.35, margin: "0 auto" }} />
      <Typography sx={{ mt: 2, fontWeight: 600 }}>No {label} match that search</Typography>
      <Typography variant="body2" color="text.secondary">
        Try a different search or clear the filters.
      </Typography>
    </Box>
  );
}
