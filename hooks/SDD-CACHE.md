# Retired WebFetch docs cache

The optional `sdd-cache-pre.sh` and `sdd-cache-post.sh` hooks have been removed. They made a separate outbound HEAD request outside the normal WebFetch path, and a hostname check could not guarantee a public destination. WebFetch still works without the hooks.

## Remove old settings

If you added the hooks yourself, remove the commands pointing to those two scripts from the `WebFetch` entries under `PreToolUse` and `PostToolUse` in your Claude settings. Keep other hooks and permissions. CLI upgrades remove old copies managed by the installer, but do not edit manually written hook entries or copies.

Existing `.teikk/cache/sdd/` entries are no longer read. You can delete that directory to discard the cached responses and prompts.
