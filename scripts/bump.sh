#!/bin/sh
# one build number, applied everywhere it is read from. Run from the repo root: scripts/bump.sh v66
set -e
B="$1"
[ -n "$B" ] || { echo "usage: scripts/bump.sh vNN"; exit 1; }
sed -i -E "s/window\.APP_BUILD=\"v[0-9]+\"/window.APP_BUILD=\"$B\"/" index.html
sed -i -E "s/\?b=v[0-9]+/?b=$B/g" index.html
sed -i -E "s/const BUILD = 'v[0-9]+'/const BUILD = '$B'/" sw.js
printf '{"build":"%s"}\n' "$B" > version.json
echo "index.html: $(grep -c "b=$B" index.html) stamped refs, APP_BUILD $(grep -o 'APP_BUILD="[^"]*"' index.html)"
echo "sw.js: $(grep -o "const BUILD = '[^']*'" sw.js)"
echo "version.json: $(cat version.json)"
