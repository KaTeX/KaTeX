#!/bin/bash
# Run with bash test-browser.sh. No Docker, browser or Node installation needed.
set -eu
cd "$(dirname "$0")"

# Return the Docker image name as the container ID so a mismatched
# WebDriver browser is visible in the command received by node.
docker() {
    if [[ $1 == run ]]; then
        local image=${!#}
        image=${image%:*}
        echo "${image##*-}"
    fi
}

node() {
    shift # screenshotter.js
    printf 'node %s\n' "$*"
}

run() (
    set +e
    source ./screenshotter.sh "$@"
)

check() {
    local expected=$1 output calls=""
    shift
    output=$(run "$@")
    while IFS= read -r line; do
        if [[ $line == "node "* ]]; then
            calls+="${calls:+,}${line#node }"
        fi
    done <<< "$output"
    if [[ $calls != "$expected" ]]; then
        echo "For '$*', expected '$expected', got '$calls'" >&2
        exit 1
    fi
}

firefox="--browser=firefox --container=firefox"
chrome="--browser=chrome --container=chromium"
check "$chrome -i VerticalSpacing" -i VerticalSpacing -b chrome
check "$firefox --verify" --browser firefox --verify
check "$chrome" --browser=chrome
check "$chrome" --browser chromium
check "$firefox" -bfirefox
check "$chrome -- -b firefox" -b chrome -- -b firefox
check "$firefox,$chrome"

for option in --browser=safari --browser= -b --browser; do
    if output=$(run "$option" 2>&1) || [[ $output == *"Starting container"* ]]; then
        echo "Expected '$option' to fail before starting a container" >&2
        exit 1
    fi
done
