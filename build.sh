#!/bin/bash
# Build the tutorial from parts/:
#  - starship.html      content-only fragment for the Claude Artifact (it adds the html skeleton)
#  - docs/index.html    full standalone document for GitHub Pages
cd "$(dirname "$0")"

HEAD="parts/00-head.html"
BODY="parts/01-intro.html parts/02-tour.html parts/03-equation.html \
parts/04-steel.html parts/05-raptor.html parts/06-flight.html parts/07-reentry.html \
parts/08-using.html parts/09-compare.html \
parts/20-engine.js parts/20b-gl.js parts/21-models.js parts/22-charts.js parts/23-flight.js"

cat $HEAD $BODY > starship.html

mkdir -p docs
{
  echo '<!doctype html>'
  echo '<html lang="en">'
  echo '<head>'
  cat $HEAD
  echo '</head>'
  echo '<body>'
  cat $BODY
  echo '</body>'
  echo '</html>'
} > docs/index.html

echo "built starship.html ($(wc -c < starship.html) bytes) and docs/index.html ($(wc -c < docs/index.html) bytes)"
