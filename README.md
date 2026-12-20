# Wire Desk

A private, local-first publication desk for market research. Write a market note, state what would invalidate a forecast, then append a review linked to the original. There are no trading connections, sign-ups, cloud sync, API keys or GitHub Actions.

## Start on Windows x64

1. Extract the entire portable ZIP into a writable folder on your computer.
2. Double-click **Open Wire Desk.cmd** to explore two fictional examples, or **Start My Publication.cmd** for a separate, empty publication.
3. Keep the program window open while editing. Use the local link it prints if the browser does not open. Save drafts explicitly. Press Ctrl+C in the program window to stop.

The portable package includes Node.js and its license in runtime/. No administrator access or installer is required. The launcher itself is unsigned. Verify the ZIP against the supplied SHA-256 before running it.

## Start from source

Use Node.js 24.14 or newer in the 24 LTS series. No dependency installation is needed.

~~~sh
node desk.mjs start
node desk.mjs check
node desk.mjs build
node --test --test-concurrency=1 test/*.test.mjs
~~~

Start serves http://127.0.0.1:4786/desk/ by default. The Windows demo and clean launchers select ports 4791 and 4792. Use the WIRE_PORT environment variable for other ports. Add --blank to start, check or build to work in my-publication/. After first launch, close the program and edit my-publication/desk.json to set the publication title and a public HTTPS home URL, or keep "/" for local home. Reopen the program.

## From a thesis to a review

- Use **Market note** for sourced research. A futures call also records the ES, NQ or RTY quarterly contract, direction, thesis, invalidation and review time.
- Enter a headline, deck, body, one or more public HTTPS sources and optional tags and tickers. The desk checks syntax and safe addresses offline. It never fetches sources or verifies the accuracy or licensing of content.
- Save one working draft per desk. The reader never includes that draft. Preview validates the full collection. A preview expires after 15 minutes, on editing or on restart.
- Choose **Add to private edition** and confirm to record a story on this machine. The edition time is set when the preview is generated. It is not evidence of public distribution. A linked review preserves the original story. Local-only calls must remain unresolved because there is no proof they were publicly observed. The example verdict and timestamps are fictional.
- Use the reader, RSS and sitemap locally. JSON downloads carry private status and a local edition timestamp. They are for handoff, not an authorized live publish. Restore the previous edition to recover a prior view. Saved editions remain on disk.

## Operation and limits

One trusted editor per folder. Use a nonshared workstation. The loopback server checks the Host header, write origin and a custom request header. It does not authenticate other processes on this computer. It has no external listener. Links to sources open the web only when followed. Do not use a tunnel, bind it to the LAN or host the editor on a public web server.

Back up the whole working folder while stopped, including .wire/ and my-publication/. Keep the original archive/ unchanged after first run. The local .wire/current.json pointer stores draft and edition state. The .wire/editions/ files are content-addressed snapshots. Hashes detect unexpected changes, not hostile edits by the local user. A build creates a verified private static reader under .wire/builds/ with a manifest and loopback URLs. There is no production deployment adapter. Do not upload your workspace or publish a local preview as a live feed.

The format allows 500 stories, 48,000 UTF-8 bytes per input and up to six linked sources. This is a research publisher, not a bulk market-data store. Link to separately licensed datasets when redistribution is allowed. Do not put keys, account identifiers or provider data you cannot redistribute in stories.

## Code and credits

MIT license, including the CoinFox contributor notice in LICENSE. The original Wire validator in vendor/wire.ts is used unchanged and its bytes are checked before loading. Keep LF line endings. The software license does not grant rights to third-party market data, linked material or publication branding. The starter archive contains fictional examples only. Distribute a fresh source or portable ZIP, never a working copy.
