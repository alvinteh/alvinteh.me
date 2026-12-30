#!/usr/bin/env bash
set -euo pipefail

# Fail before uploading if the GitHub environment is missing a required setting.
: "${S3_BUCKET:?Set the S3_BUCKET environment variable}"
: "${CLOUDFRONT_DISTRIBUTION_ID:?Set the CLOUDFRONT_DISTRIBUTION_ID environment variable}"
: "${SITE_URL:?Set the SITE_URL environment variable}"

dist="dist"
site_url="${SITE_URL%/}"
if [[ "$site_url" != https://* ]]; then
  echo "SITE_URL must be an HTTPS URL." >&2
  exit 1
fi

# An empty prefix deploys to the bucket root. Strip slashes so either site or /site/ works.
target="s3://$S3_BUCKET"
prefix="${S3_PREFIX:-}"
prefix="${prefix#/}"
prefix="${prefix%/}"
if [[ -n "$prefix" ]]; then
  target="$target/$prefix"
fi

# Find the entry bundle in the tested HTML so the live check knows which file to compare.
bundle_path=$(node --input-type=module -e '
  import { readFileSync } from "node:fs";
  const html = readFileSync(process.argv[1], "utf8");
  for (const [tag] of html.matchAll(/<script\b[^>]*>/gi)) {
    if (/\btype=["\x27]module["\x27]/i.test(tag)) {
      const src = tag.match(/\bsrc=["\x27](\/assets\/[^"\x27]+\.js)["\x27]/i)?.[1];
      if (src) {
        console.log(src);
        break;
      }
    }
  }
' "$dist/index.html")
if [[ -z "$bundle_path" || ! -f "$dist$bundle_path" ]]; then
  echo "The build is missing the module bundle referenced by index.html." >&2
  exit 1
fi

# Vite hashes filenames in assets/. Upload new files and keep older bundles for cached HTML.
aws s3 sync "$dist/assets/" "$target/assets/" \
  --cache-control 'public,max-age=31536000,immutable' --only-show-errors

# Upload files with stable URLs, including files restored from an older release.
aws s3 cp "$dist/" "$target/" --recursive --exclude 'assets/*' --exclude 'index.html' \
  --cache-control 'no-cache' --only-show-errors

# Publish the entry HTML last, after the assets it references are in S3.
aws s3 cp "$dist/index.html" "$target/index.html" \
  --content-type 'text/html; charset=utf-8' --cache-control 'no-cache' --only-show-errors

# Refresh cached HTML and assets, including HTML served for direct SPA routes.
invalidation_id=$(aws cloudfront create-invalidation \
  --distribution-id "$CLOUDFRONT_DISTRIBUTION_ID" --paths '/*' \
  --query 'Invalidation.Id' --output text)
aws cloudfront wait invalidation-completed \
  --distribution-id "$CLOUDFRONT_DISTRIBUTION_ID" --id "$invalidation_id"

# Compare the CDN responses to the tested build. A 200 alone could still be stale.
live_file=$(mktemp)
trap 'rm -f -- "$live_file"' EXIT

verify_live_file() {
  local route="$1"
  local expected_file="$2"
  curl --fail --silent --show-error --location --compressed \
    --retry 3 --max-time 30 --output "$live_file" "$site_url$route"
  if ! cmp -s "$expected_file" "$live_file"; then
    echo "The live response for $route does not match the tested build." >&2
    exit 1
  fi
  echo "Verified $route"
}

verify_live_file '/' "$dist/index.html"
verify_live_file '/technology' "$dist/index.html"
verify_live_file "$bundle_path" "$dist$bundle_path"
