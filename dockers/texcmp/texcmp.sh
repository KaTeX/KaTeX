#!/bin/bash

set -x
set -o pipefail
# Bump the tag whenever the Dockerfile changes, so that the image gets rebuilt
image=katex/texcmp:1.4
cd "$(dirname "$0")" || exit $?
if ! docker image inspect "${image}" >/dev/null 2>&1; then
    docker build -t "${image}" . || exit $?
fi

cd ../..
mkdir -p test/screenshotter/{tex,diff}

cleanup() {
    [[ "${container}" ]] \
        && docker stop "${container}" >/dev/null \
        && docker rm "${container}" >/dev/null
    container=
}
container=$(docker create --init -t -u 0:0 \
    -w /KaTeX/dockers/texcmp \
    "${image}" \
    nodejs texcmp.js "$@") || exit $?
trap cleanup EXIT
COPYFILE_DISABLE=1 tar c --no-xattrs dockers/texcmp/{texcmp.js,package.json} \
    test/screenshotter/{ss_data.{js,yaml},images/*-firefox.png,test.tex} \
    | docker cp - "${container}:/KaTeX" || exit $?
docker start -a "${container}"
status=$?
docker cp "${container}:/KaTeX/test/screenshotter/tex" test/screenshotter \
    || exit $?
docker cp "${container}:/KaTeX/test/screenshotter/diff" test/screenshotter \
    || exit $?
cleanup
exit ${status}
