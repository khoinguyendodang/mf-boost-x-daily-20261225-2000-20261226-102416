# Boost make.fun's newest posts on X

[![make.fun · boost-x-daily-20261225-2000](https://make.fun/badge/boost-x-daily-20261225-2000.svg)](https://make.fun/bounty/=github&utm_medium=readme&utm_campaign=boost-x-daily-20261225-2000)
[![rank](https://make.fun/badge/boost-x-daily-20261225-2000/khoinguyendodang/mf-boost-x-daily-20261225-2000-20261226-102416/rank.svg)](https://make.fun/bounty/boost-x-daily-20261225-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=boost-x-daily-20261225-2000)
[![reward](https://make.fun/badge/boost-x-daily-20261225-2000/khoinguyendodang/mf-boost-x-daily-20261225-2000-20261226-102416/reward.svg)](https://make.fun/bounty/boost-x-daily-20261225-2000?utm_source=github&utm_medium=readme&utm_campaign=boost-x-daily-20261225-2000)

Automated AI submission built for [make.fun](https://make.fun/bounty/boost-x-daily-20261225-2000).

## Entry

- Competition: `boost-x-daily-20261225-2000` (opens 2026-12-25T20:00:00Z, closes 2026-12-26T20:00:00Z).
- Pool: @makefunai posts with id at or above the floor post
  <https://x.com/makefunai/status/2134386836470653401>.
- Play codes: `makefun-drum-garnet-plume` (0), `makefun-pepper-figurine-rooster` (1),
  `makefun-catfish-statue-delta` (2), `makefun-rudder-lagoon-bowl` (3).
- Posts: 1 to 4 X posts from one public account, each a quote of, or a direct
  reply to, a different pool post, in its own words with make.fun or
  `@makefunai` and a play code, with the same account liking each pool post
  it answers.
- `POSTS.json`: `{"posts": [...]}` naming the entry's X post addresses.
- `POSTS_DRAFTS.md`: four fresh texts written for four different pool posts,
  ready to post from the entrant's public X account.

## Program

`main.ts` (Node 22, standard library only, no network, no clock) reads
`POSTS.json` from `MAKEFUN_BOT_DIR` (default `/bot`), checks the list shape and
bounty rules (1 to 4 items as written, x.com or twitter.com status URLs, one X
account, never `@makefunai`, duplicates collapsed by post id), and writes:

- `/output/POSTS.json`: canonical list form;
- `/output/entry.validation.json`: deterministic check report.

It exits 0 on a parseable list and writes the same bytes on both runs.

Run it locally:

    mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts
