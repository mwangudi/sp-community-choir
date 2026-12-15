"use client";

import { Autocomplete, Box, TextField, Typography } from "@mui/material";

export type SongOption = { slug: string; title: string; aliases?: string[] };

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** The other title a search matched, e.g. the other Sunday a psalm is sung on. */
function matchedAlias(option: SongOption, input: string): string | undefined {
  const q = fold(input);
  if (!q || fold(option.title).includes(q)) return undefined;
  return option.aliases?.find((a) => fold(a).includes(q));
}

/** Match a song on its title or any title it is also known by. */
function filterSongs(options: SongOption[], { inputValue }: { inputValue: string }) {
  const q = fold(inputValue);
  if (!q) return options;
  return options.filter(
    (o) => fold(o.title).includes(q) || (o.aliases ?? []).some((a) => fold(a).includes(q)),
  );
}

/** Pick a song from the library, or type one that is not catalogued yet. */
export function SongPicker({
  songs,
  value,
  onChange,
}: {
  songs: SongOption[];
  value: string;
  onChange: (song: string, slug: string | null) => void;
}) {
  return (
    <Autocomplete
      freeSolo
      size="small"
      sx={{ flex: 1 }}
      options={songs}
      getOptionLabel={(o) => (typeof o === "string" ? o : o.title)}
      filterOptions={filterSongs}
      renderOption={(props, option, { inputValue }) => {
        const { key, ...rest } = props as typeof props & { key: string };
        const alias = matchedAlias(option, inputValue);
        return (
          <li key={key} {...rest}>
            <Box>
              {option.title}
              {alias && (
                <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                  Also: {alias}
                </Typography>
              )}
            </Box>
          </li>
        );
      }}
      value={value}
      onInputChange={(_, typed, reason) => {
        if (reason === "input") onChange(typed, null);
      }}
      onChange={(_, picked) => {
        if (picked && typeof picked !== "string") onChange(picked.title, picked.slug);
        else onChange(picked ?? "", null);
      }}
      renderInput={(params) => <TextField {...params} label="Song" placeholder="Pick or type" />}
    />
  );
}
