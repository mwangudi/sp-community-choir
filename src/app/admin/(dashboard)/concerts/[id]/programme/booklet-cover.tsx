"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Box, Button, Card, CardContent, Stack, Typography } from "@mui/material";
import { ImageUp, Undo2 } from "lucide-react";
import { ALLOWED_IMAGE_TYPES, posterProblem } from "@/lib/image-upload";

type Picked = { name: string; url: string };

/** The concert's poster, which is also the booklet's first page. */
export function BookletCover({
  poster,
  result,
  pending,
}: {
  poster: string | null;
  /** The last save's result: a new one means the form, and the picked file, were reset. */
  result: unknown;
  pending: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const clear = useCallback(() => {
    if (input.current) input.current.value = "";
    setPicked(null);
    setProblem(null);
  }, []);

  // Never show a file that the next save would not send.
  useEffect(clear, [clear, result, poster]);

  const url = picked?.url;
  useEffect(() => {
    if (url) return () => URL.revokeObjectURL(url);
  }, [url]);

  const pick = (file: File | undefined) => {
    const reason = file ? posterProblem(file) : null;
    if (!file || reason) {
      clear();
      setProblem(reason);
      return;
    }
    setProblem(null);
    setPicked({ name: file.name, url: URL.createObjectURL(file) });
  };

  const shown = url ?? poster;

  return (
    <Card>
      <CardContent>
        <Typography variant="h6" sx={{ mb: 5 }}>
          Booklet cover
        </Typography>
        <Stack spacing={4}>
          {shown && (
            <Box
              component="img"
              src={shown}
              alt={picked ? "The new poster" : "The current poster"}
              sx={{ display: "block", maxWidth: "100%", maxHeight: 320, mx: "auto", objectFit: "contain" }}
            />
          )}
          {problem && <Alert severity="error">{problem}</Alert>}
          {/* A real button, not a label round the input, so it also opens from the keyboard. */}
          <Button
            variant="outlined"
            disabled={pending}
            startIcon={<ImageUp size={16} />}
            onClick={() => input.current?.click()}
            fullWidth
          >
            {shown ? "Replace poster" : "Upload a poster"}
          </Button>
          <input
            ref={input}
            hidden
            type="file"
            name="posterFile"
            accept={[...ALLOWED_IMAGE_TYPES.keys()].join(",")}
            onChange={(e) => pick(e.target.files?.[0])}
          />
          {picked && (
            <Box>
              <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
                {picked.name} will be used once you save.
              </Typography>
              <Button
                size="small"
                color="inherit"
                disabled={pending}
                startIcon={<Undo2 size={14} />}
                onClick={clear}
              >
                {poster ? "Keep the current poster" : "Remove"}
              </Button>
            </Box>
          )}
          <Typography variant="caption" color="text.secondary">
            The first page of the booklet PDF, and the concert&apos;s poster on the website. JPG,
            PNG, WebP or AVIF, under 5 MB.
          </Typography>
        </Stack>
      </CardContent>
    </Card>
  );
}
