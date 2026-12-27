#!/bin/bash

# This script does a one-shot creation of screenshots, creating needed
# docker containers and removing them afterwards.

# Choose the Docker image before starting Selenium. Pass a single,
# matching --browser to screenshotter.js and preserve its other options.
selectedBrowser=
options=()
while (( $# )); do
    case "$1" in
        -b|--browser) shift; selectedBrowser=${1-} ;;
        --browser=*) selectedBrowser=${1#*=} ;;
        -b?*) selectedBrowser=${1#-b} ;;
        # Commander consumes the next argument even when it looks like a flag.
        -i|--include|-x|--exclude|-c|--container|--attempts|--wait|\
        --selenium-url|--selenium-ip|--selenium-port|--selenium-capabilities|\
        --selenium-proxy|--katex-url|--katex-ip|--katex-port)
            if (( $# < 2 )); then
                echo "Missing value for $1" >&2
                exit 2
            fi
            options+=("$1" "$2")
            shift 2
            continue
            ;;
        --) options+=("$@"); break ;;
        *) options+=("$1"); shift; continue ;;
    esac
    case "$selectedBrowser" in
        chrome|firefox) ;;
        chromium) selectedBrowser=chrome ;;
        *) echo "Expected --browser chrome or firefox" >&2; exit 2 ;;
    esac
    shift
done

cleanup() {
    [[ "${container}" ]] \
        && docker stop "${container}" >/dev/null \
        && docker rm "${container}" >/dev/null
    container=
}

container=
trap cleanup EXIT
status=0
for browserTag in "firefox:128.0-20260222" "chromium:145.0-20260222"; do
    browser=${browserTag%:*}
    # We use Chromium so it works on all architectures.
    # We hack the name because old images were for chrome
    # and selenium-webdriver expects "chrome" as browser name
    if [ "${browser}" = "chromium" ]; then
        browser="chrome"
    fi
    if [[ -n "$selectedBrowser" && "$browser" != "$selectedBrowser" ]]; then
        continue
    fi
    image=selenium/standalone-${browserTag}
    echo "Starting container for ${image}"
    #https://github.com/SeleniumHQ/docker-selenium#--shm-size2g
    if ! container=$(docker run -d --shm-size=2g -P "$image") || [[ -z "$container" ]]; then
        echo "Failed to start $image" >&2
        status=1
        continue
    fi
    echo "Container ${container:0:12} started"

    echo "Creating screenshots for ${browser}..."
    node "$(dirname "$0")"/screenshotter.js \
            --browser="${browser}" --container="${container}" \
            "${options[@]}"
    rc=$?
    if [ $rc -eq 0 ]; then
        res="Done"
    elif [ $rc -eq 3 ]; then
        res="Screenshots mismatched"
        status=1
    else
        res="Failed (exit code $rc)"
        status=1
    fi
    echo "${res} for ${browser}, stopping and removing ${container:0:12}"
    cleanup
done

exit ${status}
