"use client";

import { useActionState, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  FormControlLabel,
  IconButton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { ArrowDown, ArrowUp, BookOpen, Plus, Trash2 } from "lucide-react";
import { FormActions } from "@/components/admin/form-actions";
import { SongPicker, type SongOption } from "@/components/admin/song-picker";
import { BookletCover } from "./booklet-cover";
import { saveProgramme, type ProgrammeFormState } from "./actions";

/** `key` keeps each row's fields with it when rows are moved or removed. */
type Row = { key: number; song: string; songSlug: string | null; credit: string };

export function ProgrammeForm({
  concertId,
  songs,
  programme,
  poster,
  note,
  showProgramme,
}: {
  concertId: string;
  songs: SongOption[];
  programme: Omit<Row, "key">[];
  poster: string | null;
  note: string;
  showProgramme: boolean;
}) {
  const [state, formAction, pending] = useActionState<ProgrammeFormState, FormData>(
    saveProgramme,
    {},
  );
  const [rows, setRows] = useState<Row[]>(() => programme.map((r, key) => ({ ...r, key })));
  // Controlled, as a form action resets uncontrolled fields even when it fails.
  const [closingNote, setClosingNote] = useState(note);
  const [shown, setShown] = useState(showProgramme);
  const [nextKey, setNextKey] = useState(programme.length);

  const add = () => {
    setRows((r) => [...r, { key: nextKey, song: "", songSlug: null, credit: "" }]);
    setNextKey((k) => k + 1);
  };
  const update = (key: number, patch: Partial<Row>) =>
    setRows((r) => r.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const move = (index: number, by: -1 | 1) =>
    setRows((r) => {
      const next = [...r];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });

  return (
    <form action={formAction}>
      {/* Enter in a field uses the first submit button: make that a plain save. */}
      <button type="submit" hidden aria-hidden tabIndex={-1} />
      {/* Not "id": that shadows form.id, and React then drops the clicked button's value. */}
      <input type="hidden" name="concertId" value={concertId} />
      <input
        type="hidden"
        name="songs"
        value={JSON.stringify(rows.map(({ song, songSlug, credit }) => ({ song, songSlug, credit })))}
      />

      {state.error && (
        <Alert severity="error" sx={{ mb: 5 }}>
          {state.error}
        </Alert>
      )}

      <Box
        sx={{
          display: "grid",
          gap: 6,
          gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 2fr) minmax(0, 1fr)" },
          alignItems: "start",
        }}
      >
        <Card>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 5 }}>
              Songs, in the order they are sung
            </Typography>
            <Stack spacing={4}>
              {rows.map((row, index) => (
                <Stack
                  key={row.key}
                  direction={{ xs: "column", md: "row" }}
                  spacing={3}
                  sx={{ alignItems: { md: "center" } }}
                >
                  <Typography color="text.secondary" sx={{ minWidth: 28 }}>
                    {index + 1}.
                  </Typography>
                  <SongPicker
                    songs={songs}
                    value={row.song}
                    onChange={(song, songSlug) => update(row.key, { song, songSlug })}
                  />
                  <TextField
                    label="Credit"
                    placeholder="Composer or soloist"
                    size="small"
                    value={row.credit}
                    onChange={(e) => update(row.key, { credit: e.target.value })}
                    sx={{ width: { md: 200 } }}
                  />
                  <Stack direction="row" spacing={1}>
                    <Tooltip title="Move up">
                      <span>
                        <IconButton
                          size="small"
                          aria-label={`Move ${row.song || `song ${index + 1}`} up`}
                          disabled={index === 0}
                          onClick={() => move(index, -1)}
                        >
                          <ArrowUp size={16} />
                        </IconButton>
                      </span>
                    </Tooltip>
                    <Tooltip title="Move down">
                      <span>
                        <IconButton
                          size="small"
                          aria-label={`Move ${row.song || `song ${index + 1}`} down`}
                          disabled={index === rows.length - 1}
                          onClick={() => move(index, 1)}
                        >
                          <ArrowDown size={16} />
                        </IconButton>
                      </span>
                    </Tooltip>
                    <Tooltip title="Remove">
                      <IconButton
                        size="small"
                        color="error"
                        aria-label={`Remove ${row.song || `song ${index + 1}`}`}
                        onClick={() => setRows((r) => r.filter((x) => x.key !== row.key))}
                      >
                        <Trash2 size={16} />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                </Stack>
              ))}
              <Box>
                <Button size="small" startIcon={<Plus size={14} />} onClick={add}>
                  Add a song
                </Button>
              </Box>
            </Stack>
          </CardContent>
        </Card>

        <Stack spacing={6}>
          <BookletCover poster={poster} result={state} pending={pending} />

          <Card>
            <CardContent>
              <Typography variant="h6" sx={{ mb: 5 }}>
                Booklet and website
              </Typography>
              <Stack spacing={5}>
                <TextField
                  name="programmeNote"
                  label="Closing note"
                  placeholder="e.g. thanks, or how to give"
                  helperText="Printed at the end of the booklet."
                  value={closingNote}
                  onChange={(e) => setClosingNote(e.target.value)}
                  multiline
                  minRows={3}
                  fullWidth
                />
                <Box>
                  <FormControlLabel
                    control={
                      <Checkbox
                        name="showProgramme"
                        checked={shown}
                        onChange={(e) => setShown(e.target.checked)}
                      />
                    }
                    label="Show the song list on the website"
                  />
                  <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                    Titles and credits only, on the concert&apos;s page. Leave off while still choosing.
                  </Typography>
                </Box>
                <Button
                  type="submit"
                  name="then"
                  value="booklet"
                  variant="outlined"
                  disabled={pending}
                  startIcon={<BookOpen size={16} />}
                >
                  Save and preview booklet
                </Button>
              </Stack>
            </CardContent>
          </Card>
        </Stack>
      </Box>

      <FormActions pending={pending} cancelHref="/admin/concerts" label="Save programme" />
    </form>
  );
}
