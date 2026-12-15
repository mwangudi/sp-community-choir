"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  InputAdornment,
  ListItemText,
  MenuItem,
  Stack,
  TextField,
} from "@mui/material";
import { Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { useListQuery } from "@/components/admin/use-list-query";

export type Option = { value: string; label: string };

const split = (v: string | null) => (v ? v.split(",").filter(Boolean) : []);

export function SongsToolbar({
  languages,
  rights,
  seasons,
  parts,
}: {
  languages: Option[];
  rights: Option[];
  seasons: Option[];
  parts: Option[];
}) {
  const { params, query, type, push, clear } = useListQuery("/admin/songs");

  const committed = params.get("q") ?? "";
  const language = params.get("language") ?? "";
  const status = params.get("rights") ?? "";
  const season = split(params.get("seasons"));
  const part = split(params.get("parts"));

  const [open, setOpen] = useState(false);
  const [draftLanguage, setDraftLanguage] = useState(language);
  const [draftRights, setDraftRights] = useState(status);
  const [draftSeasons, setDraftSeasons] = useState<string[]>(season);
  const [draftParts, setDraftParts] = useState<string[]>(part);

  const activeFilters =
    (language ? 1 : 0) + (status ? 1 : 0) + season.length + part.length;
  const hasAnything = Boolean(committed || activeFilters);

  const openFilters = () => {
    setDraftLanguage(language);
    setDraftRights(status);
    setDraftSeasons(season);
    setDraftParts(part);
    setOpen(true);
  };

  const applyFilters = () => {
    setOpen(false);
    push({
      language: draftLanguage,
      rights: draftRights,
      seasons: draftSeasons.join(","),
      parts: draftParts.join(","),
    });
  };

  return (
    <>
      <Stack
        component="form"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          push({ q: query.trim() });
        }}
        direction={{ xs: "column", sm: "row" }}
        spacing={3}
        sx={{ p: 4, alignItems: { sm: "center" } }}
      >
        <TextField
          value={query}
          onChange={(event) => type(event.target.value)}
          placeholder="Search title, composer or lyrics…"
          size="small"
          sx={{ flex: 1, minWidth: 200 }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <Search size={16} />
                </InputAdornment>
              ),
            },
          }}
        />

        <Badge badgeContent={activeFilters} color="primary">
          <Button
            type="button"
            onClick={openFilters}
            variant="outlined"
            color="inherit"
            startIcon={<SlidersHorizontal size={16} />}
          >
            Filters
          </Button>
        </Badge>

        {hasAnything && (
          <Button
            type="button"
            onClick={clear}
            color="inherit"
            startIcon={<X size={14} />}
          >
            Clear
          </Button>
        )}

        <Button
          component={Link}
          href="/admin/songs/new"
          variant="contained"
          startIcon={<Plus size={16} />}
          sx={{ flexShrink: 0 }}
        >
          Add a song
        </Button>
      </Stack>

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Filter the repertoire</DialogTitle>
        <Divider />
        <DialogContent>
          <Stack spacing={5} sx={{ pt: 2 }}>
            <TextField
              select
              label="Language"
              value={draftLanguage}
              onChange={(e) => setDraftLanguage(e.target.value)}
              fullWidth
            >
              <MenuItem value="">All languages</MenuItem>
              {languages.map((o) => (
                <MenuItem key={o.value} value={o.value}>
                  {o.label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Rights"
              value={draftRights}
              onChange={(e) => setDraftRights(e.target.value)}
              fullWidth
            >
              <MenuItem value="">Any rights status</MenuItem>
              {rights.map((o) => (
                <MenuItem key={o.value} value={o.value}>
                  {o.label}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              select
              label="Seasons"
              value={draftSeasons}
              onChange={(e) =>
                setDraftSeasons(e.target.value as unknown as string[])
              }
              slotProps={{
                select: {
                  multiple: true,
                  displayEmpty: true,
                  renderValue: (v) => {
                    const picked = v as string[];
                    if (picked.length === 0) return "Any season";
                    return seasons
                      .filter((o) => picked.includes(o.value))
                      .map((o) => o.label)
                      .join(", ");
                  },
                },
              }}
              fullWidth
            >
              {seasons.map((o) => (
                <MenuItem key={o.value} value={o.value}>
                  <Checkbox size="small" checked={draftSeasons.includes(o.value)} />
                  <ListItemText primary={o.label} />
                </MenuItem>
              ))}
            </TextField>

            <TextField
              select
              label="Mass parts"
              value={draftParts}
              onChange={(e) =>
                setDraftParts(e.target.value as unknown as string[])
              }
              slotProps={{
                select: {
                  multiple: true,
                  displayEmpty: true,
                  renderValue: (v) => {
                    const picked = v as string[];
                    if (picked.length === 0) return "Any Mass part";
                    return parts
                      .filter((o) => picked.includes(o.value))
                      .map((o) => o.label)
                      .join(", ");
                  },
                },
              }}
              fullWidth
            >
              {parts.map((o) => (
                <MenuItem key={o.value} value={o.value}>
                  <Checkbox size="small" checked={draftParts.includes(o.value)} />
                  <ListItemText primary={o.label} />
                </MenuItem>
              ))}
            </TextField>
          </Stack>
        </DialogContent>
        <Divider />
        <DialogActions sx={{ p: 4 }}>
          <Button
            onClick={() => {
              setDraftLanguage("");
              setDraftRights("");
              setDraftSeasons([]);
              setDraftParts([]);
            }}
            color="inherit"
          >
            Reset
          </Button>
          <Button onClick={() => setOpen(false)} variant="outlined" color="inherit">
            Cancel
          </Button>
          <Button onClick={applyFilters} variant="contained">
            Apply
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
