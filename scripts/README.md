# Demo recording

`npm run demos:record` records the product demos with Playwright and encodes them with ffmpeg into `public/demos/<id>.{mp4,webm,jpg}` (1280x720, no audio). Then add a `recording` entry for each demo in `lib/demos.ts`.

```
node scripts/record-demos.mjs [--only graph,search] [--base http://localhost:3000]
                              [--fixture] [--headed] [--out public/demos] [--fps 30]
```

Demo ids: search, graph, outline, gaps, defence, collaborate. Needs the dev server (or any running build) and `ffmpeg` on PATH. If the Playwright browser was never installed, a Chromium from `%LOCALAPPDATA%\ms-playwright` is reused.

## Pipeline test (no account)

`--fixture` records only `graph`, on the dev-only `/graph-fixture` page (needs `next dev`). Use `--out <scratch dir>` to keep test output out of `public/`.

## Real app

The script signs in through `/login` as a demo user. It never creates accounts. Put credentials in `.env.local` (gitignored) or the shell:

```
DEMO_EMAIL=...
DEMO_PASSWORD=...
```

The signed-in session is cached in `.auth/state.json` (gitignored; delete it to force a fresh login).

### What a good demo library looks like

One project with a thesis title set and about 12 well-known transformer-era papers saved (search and Save in the app): Attention Is All You Need, BERT, GPT-2, GPT-3, RoBERTa, T5, ViT, Transformer-XL, XLNet, ELECTRA, Longformer, LoRA. Paper DOIs / arXiv ids make citation edges resolve, so the graph shows lineage. For the outline, gaps and defence demos, give the project a few chapters and run each analysis once beforehand. Use fictional collaborators only.

## Known limits

Playwright records at 25 fps; `--fps` only sets the encoded frame rate. Scenes are best effort: a missing element logs a warning and the take continues, so check the output of real-app runs.
