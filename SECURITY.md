# Security policy

The portable scene is declarative data. It must never contain credentials,
filesystem paths, output paths, producer IDs, arbitrary URLs, HTML, CSS,
commands, shell fragments, or FFmpeg filters.

Send scenes and ordered mutations only through your authenticated application
backend. The MediaSFU server must resolve logical source IDs from its own room
and recording state; clients must not submit producer IDs, source claims,
output styles, or output names. A client-supplied path or credential is always
invalid. Authentication belongs to the application transport and is not part
of the scene or event body.

## Report a vulnerability

Do not open a public issue for a suspected vulnerability. After this repository
is available on GitHub, use its private **Security → Report a vulnerability**
form. If that form is unavailable, contact MediaSFU through
[mediasfu.com/support](https://mediasfu.com/support).

Do not include real credentials, private room links, recordings, or participant
media in a public issue, discussion, pull request, screenshot, or test fixture.
Use redacted reproduction steps and synthetic media whenever possible.

## Supported surface

This repository contains a portable scene contract and client-side reference
helpers. MediaSFU Cloud account security and MediaSFU Open server operation are
handled through their respective MediaSFU support and deployment channels.
