/* eslint no-console:0, prefer-spread:0 */
"use strict";

const childProcess = require("child_process");
const util = require("util");
const fs = require("fs-extra");
const jspngopt = require("jspngopt");
const net = require("net");
const os = require("os");
const pako = require("pako");
const path = require("path");
const got = require("got");
const pRetry = require('p-retry');

const execFile = util.promisify(childProcess.execFile);

const selenium = require("selenium-webdriver");
const firefox = require("selenium-webdriver/firefox");
const chrome = require("selenium-webdriver/chrome");
const seleniumHttp = require("selenium-webdriver/http");
const PNG = require("pngjs").PNG;
const pixelmatch = require("pixelmatch").default;

const istanbulLibCoverage = require('istanbul-lib-coverage');
const istanbulLibReport = require('istanbul-lib-report');
const istanbulReports = require('istanbul-reports');

const webpack = require('webpack');
const WebpackDevServer = require("webpack-dev-server");
const webpackConfig = require("../../webpack.dev")[0];
const data = require("../../test/screenshotter/ss_data");

// Change to KaTeX root directory so that webpack (in particular
// babel-plugin-version-inline) runs correctly.
process.chdir(path.join(__dirname, "..", ".."));
const dstDir = path.normalize(path.join("test", "screenshotter", "images"));
const diffDir = path.normalize(path.join("test", "screenshotter", "diff"));
const newDir = path.normalize(path.join("test", "screenshotter", "new"));

//////////////////////////////////////////////////////////////////////
// Process command line arguments

const {program} = require("commander");
const opts = program
    .option("-b, --browser <firefox|chrome|ie|edge|safari>",
        "Name of the browser to use", "firefox")
    .option("-c, --container <id>",
        "Name or ID of a running docker container to contact")
    .option("--selenium-url <url>", "Full URL of the Selenium web driver")
    .option("--selenium-ip <ip>", "IP address of the Selenium web driver")
    .option("--selenium-port <n>",
        "Port number of the Selenium web driver", 4444, parseInt)
    .option("--selenium-capabilities <JSON>",
        "Desired capabilities of the Selenium web driver", JSON.parse)
    .option("--selenium-proxy <url>", "Use Selenium proxy if specified")
    .option("--katex-url <url>", "Full URL of the KaTeX development server")
    .option("--katex-ip <ip>", "IP address of the KaTeX development server")
    .option("--katex-port <n>",
        "Port number of the KaTeX development server", parseInt)
    .option("-i, --include <tests>",
        "Comma-separated list of test cases to process")
    .option("-x, --exclude <tests>",
        "Comma-separated list of test cases to exclude")
    .option("--reload", "Reload page for each test")
    .option("--verify", "Check whether screenshot matches current file content")
    .option("--diff", "With `--verify`, produce image diffs when match fails")
    .option("--new",
        "With `--verify`, generate new screenshots when match fails")
    .option("--coverage", "Collect and report test coverage information")
    .option("--attempts <n>",
        "Retry this many times before reporting failure", 5, parseInt)
    .option("--wait <secs>",
        "Wait this many seconds between page load and screenshot", parseFloat)
    .parse(process.argv)
    .opts();

let listOfCases;
if (opts.include) {
    listOfCases = opts.include.split(",");
} else {
    listOfCases = Object.keys(data);
}
if (opts.exclude) {
    const exclude = new Set(opts.exclude.split(","));
    listOfCases = listOfCases.filter(function(key) {
        return !exclude.has(key);
    });
}

let seleniumURL = opts.seleniumUrl;
let seleniumIP = opts.seleniumIp;
let seleniumPort = opts.seleniumPort;
let katexURL = opts.katexUrl;
let katexIP = opts.katexIp;
let katexPort = opts.katexPort;

//////////////////////////////////////////////////////////////////////
// Work out connection to selenium docker container

function cmd() {
    const args = Array.prototype.slice.call(arguments);
    const cmd = args.shift();
    return childProcess.execFileSync(
        cmd, args, {encoding: "utf-8"}).replace(/\n$/, "");
}

function isDockerDesktop() {
    try {
        const operatingSystem = cmd("docker", "info", "-f", "{{.OperatingSystem}}");
        return /Docker Desktop/i.test(operatingSystem);
    } catch {
        return false;
    }
}

function parseDockerPort(portInfo) {
    const lines = portInfo
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(Boolean);
    if (!lines.length) {
        throw new Error("No published Docker port found.");
    }

    const localhostSignatures = new Set(["0.0.0.0", "::", ":::", ""]);
    const digitsOnly = /^\d+$/;
    const ipv6Brackets = /^\[(.*)\]$/;
    const options = lines.map(line => {
        const idx = line.lastIndexOf(":");
        if (idx < 0) {
            return;
        }
        const port = line.slice(idx + 1);
        if (!digitsOnly.test(port)) {
            return;
        }
        const rawHost = line.slice(0, idx).replace(ipv6Brackets, "$1");
        const wildcard = localhostSignatures.has(rawHost);
        return {
            host: wildcard ? "localhost" : rawHost,
            port,
            score: wildcard ? 0 : 1,
        };
    }).filter(Boolean);
    if (!options.length) {
        throw new Error(
            `Could not parse Docker port mapping:\n${portInfo}`);
    }

    return options.reduce((bestMatch, option) =>
        option.score > bestMatch.score ? option : bestMatch);
}

function guessDockerIPs() {
    if (process.env.DOCKER_MACHINE_NAME) {
        const machine = process.env.DOCKER_MACHINE_NAME;
        seleniumIP = seleniumIP || cmd("docker-machine", "ip", machine);
        katexIP = katexIP || cmd("docker-machine", "ssh", machine,
            "echo ${SSH_CONNECTION%% *}");
        return;
    }
    try {
        // When using boot2docker, seleniumIP and katexIP are distinct.
        seleniumIP = seleniumIP || cmd("boot2docker", "ip");
        let config = cmd("boot2docker", "config");
        config = (/^HostIP = "(.*)"$/m).exec(config);
        if (!config) {
            console.error("Failed to find HostIP");
            process.exit(2);
        }
        katexIP = katexIP || config[1];
        return;
    } catch {
        // Apparently no boot2docker, continue
    }
    if (!process.env.DOCKER_HOST &&
        (isDockerDesktop() || process.platform === 'darwin')) {
        // Docker Desktop on macOS/Windows, or any macOS Docker runtime
        seleniumIP = seleniumIP || "localhost";
        katexIP = katexIP || "host.docker.internal";
        return;
    }
    // Native Docker on Linux or remote Docker daemon or similar
    // https://docs.docker.com/engine/tutorials/networkingcontainers/
    const gatewayIP = cmd("docker", "inspect", // using default bridge network
        "-f", "{{.NetworkSettings.Networks.bridge.Gateway}}", opts.container)
      || cmd("docker", "inspect", // using own network
        "-f", "{{range .NetworkSettings.Networks}}{{.Gateway}}{{end}}",
        opts.container);
    seleniumIP = seleniumIP || gatewayIP;
    katexIP = katexIP || gatewayIP;
}

if (!seleniumURL && opts.container) {
    if (!katexIP) {
        guessDockerIPs();
    }
    const seleniumPortInfo = cmd("docker", "port", opts.container, seleniumPort);
    const seleniumEndpoint = parseDockerPort(seleniumPortInfo);
    seleniumPort = seleniumEndpoint.port;
    if (!seleniumIP) {
        seleniumIP = seleniumEndpoint.host;
    }
}
if (!seleniumURL && seleniumIP) {
    seleniumURL = "http://" + seleniumIP + ":" + seleniumPort + "/wd/hub";
}
if (seleniumURL) {
    console.log("Selenium driver at " + seleniumURL);
} else {
    console.log("Selenium driver in local session");
}

(async() => {
    if (!(katexURL || katexPort)) {
        await pRetry(startServer, {retries: 50, minTimeout: 100});
    }
    if (opts.seleniumProxy) {
        driver = await getProxyDriver();
    } else {
        if (seleniumIP) {
            await pRetry(tryConnect, {
                retries: 50,
                minTimeout: 100,
                // Keep retry intervals short (else can appear to hang).
                factor: 1,
            });
        }
        driver = buildDriver();
    }
    await setupDriver();
    await findHostIP();
    await takeScreenshots();

    await driver.quit();
    await devServer.stop();

    process.exit(exitStatus);
})().catch(err => {
    console.error(err);
    process.exit(1);
});

//////////////////////////////////////////////////////////////////////
// Start up development server

let devServer = null;
let coverageMap;
const minPort = 32768;
const maxPort = 61000;

async function startServer() {
    katexPort = Math.floor(Math.random() * (maxPort - minPort)) + minPort;
    if (opts.coverage) {
        coverageMap = istanbulLibCoverage.createCoverageMap({});
        webpackConfig.module.rules[0].use = {
            loader: 'babel-loader',
            options: {
                plugins: [['istanbul', {
                    include: ["src/**/*.js"],
                    exclude: ["src/unicodeSymbols.js"],
                }]],
            },
        };
    }
    const config = {
        ...webpackConfig.devServer,
        static: [{directory: process.cwd(), watch: false}],
        port: katexPort,
        hot: false,
        liveReload: false,
        client: false,
    };
    const compiler = webpack(webpackConfig);
    devServer = new WebpackDevServer(config, compiler);
    await devServer.start(katexPort);
}

//////////////////////////////////////////////////////////////////////
// Wait for container to become ready

async function tryConnect() {
    return new Promise((resolve, reject) => {
        const sock = net.connect({
            host: seleniumIP,
            port: +seleniumPort,
        });
        sock.on("connect", function() {
            sock.end();
            resolve();
        }).on("error", function(err) {
            reject(err);
        });
    });
}

//////////////////////////////////////////////////////////////////////
// Build the web driver

let driver;
let driverReady = false;
function buildDriver() {
    const builder = new selenium.Builder().forBrowser(opts.browser);
    if (opts.browser === "firefox") {
        const ffOptions = new firefox.Options();
        ffOptions.setPreference(
            "browser.startup.homepage_override.mstone", "ignore");
        ffOptions.setPreference("browser.startup.page", 0);
        builder.setFirefoxOptions(ffOptions);
    } else if (opts.browser === "chrome") {
        // https://stackoverflow.com/questions/48450594/selenium-timed-out-receiving-message-from-renderer
        const chrOptions = new chrome.Options().addArguments("--disable-gpu");
        builder.setChromeOptions(chrOptions);
    }
    if (seleniumURL) {
        builder.usingServer(seleniumURL);
    }
    if (opts.seleniumCapabilities) {
        // TODO: withCapabilities is deprecated
        builder.withCapabilities(opts.seleniumCapabilities);
    }
    return builder.build();
}

async function getProxyDriver() {
    const {body} = await got.post(opts.seleniumProxy, {
        json: {
            capabilities: opts.seleniumCapabilities,
            seleniumURL,
        },
        responseType: 'json',
    });
    const session = new selenium.Session(body.id, body.capabilities);
    const client = Promise.resolve(new seleniumHttp.HttpClient(seleniumURL));
    const executor = new seleniumHttp.Executor(client);
    return new selenium.WebDriver(session, executor);
}

// Safari stops painting when its window is occluded or not frontmost,
// which yields screenshots without page content.
async function activateSafari() {
    try {
        await execFile("osascript",
            ["-e", 'tell application "Safari" to activate'],
            {timeout: 10000});
    } catch (e) {
        console.warn("Failed to activate Safari: " + e.message);
    }
}

async function logVisibility() {
    const state = await driver.executeScript(
        "return document.visibilityState + ', hasFocus=' + " +
        "document.hasFocus();");
    console.log("Page visibility: " + state);
}

async function logPageState() {
    const state = await driver.executeScript(function() {
        const s = {katex: typeof window.katex, url: location.href};
        try {
            window.handle_search_string(location.search);
            s.render = "ok";
        } catch (e) {
            s.render = String(e);
        }
        const math = document.getElementById("math");
        s.mathHTMLLength = math ? math.innerHTML.length : null;
        const el = document.querySelector(".katex") || math;
        if (el) {
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            s.rect = [r.x, r.y, r.width, r.height].map(Math.round);
            s.style = {
                color: cs.color, opacity: cs.opacity,
                visibility: cs.visibility, display: cs.display,
                fontFamily: cs.fontFamily,
            };
        }
        s.styleSheets = document.styleSheets.length;
        s.fontsStatus = document.fonts && document.fonts.status;
        s.fonts = document.fonts && Array.from(document.fonts)
            .filter(f => f.status !== "loaded")
            .map(f => f.family + ":" + f.status);
        s.errors = window.__errors;
        return JSON.stringify(s);
    });
    console.log("Page state: " + state);
}

// Opens Safari's JavaScript Console (Option+Command+C) so that the
// screen capture shows it. Needs the Develop menu and Accessibility access.
async function openConsole() {
    try {
        await execFile("osascript", [
            "-e", 'tell application "Safari" to activate',
            "-e", 'tell application "System Events" to keystroke "c" ' +
                "using {command down, option down}",
        ], {timeout: 10000});
        await new Promise(resolve => setTimeout(resolve, 2000));
    } catch (e) {
        console.warn("Failed to open Safari console: " + e.message);
    }
}

async function captureScreen() {
    const file = path.join(newDir, "screen-" + opts.browser + ".png");
    await openConsole();
    try {
        await fs.ensureDir(newDir);
        await execFile("screencapture", ["-x", file], {timeout: 10000});
        console.log("Captured screen to " + file);
    } catch (e) {
        console.warn("Failed to capture screen: " + e.message);
    }
}

async function setupDriver() {
    await driver.manage().setTimeouts({script: 5000});

    let html = '<!DOCTYPE html>' +
        '<html><head><style type="text/css">html,body{' +
        'width:100%;height:100%;margin:0;padding:0;overflow:hidden;' +
        '}</style></head><body><p>Test</p></body></html>';
    html = "data:text/html," + encodeURIComponent(html);
    await driver.get(html);

    if (opts.browser === "safari") {
        await logVisibility();
        await activateSafari();
        await logVisibility();
        // Screenshot a minimal page to show whether Safari paints at all
        const plainFile = path.join(newDir, "plain-" + opts.browser + ".png");
        await fs.ensureDir(newDir);
        await fs.writeFile(plainFile,
            Buffer.from(await driver.takeScreenshot(), "base64"));
        console.log("Captured plain page to " + plainFile);
    }

    await setSize(targetW, targetH);
}

//////////////////////////////////////////////////////////////////////
// Set the screen size

const targetW = 1024;
const targetH = 768;
let attempts = 0;
let pixelRatio = null;

async function getPixelRatio() {
    if (pixelRatio === null) {
        pixelRatio = await driver.executeScript(
            "return window.devicePixelRatio || 1;");
        if (pixelRatio !== 1) {
            console.warn("Warning: devicePixelRatio is " + pixelRatio +
                "; screenshots will be " + pixelRatio + "x larger and " +
                "won't match the reference images. Use the Docker " +
                "setup to verify screenshots.");
        }
    }
    return pixelRatio;
}

async function cssDimensions(img) {
    const ratio = await getPixelRatio();
    return {
        width: Math.round(img.width / ratio),
        height: Math.round(img.height / ratio),
    };
}

async function setSize(width, height) {
    await driver.manage().window().setRect({width, height});
    let img = await driver.takeScreenshot();
    img = await cssDimensions(imageDimensions(img));
    const actualW = img.width;
    const actualH = img.height;
    if (actualW === targetW && actualH === targetH) {
        return;
    }
    if (++attempts > opts.attempts) {
        throw new Error("Failed to set window size correctly: wanted a " +
            targetW + "x" + targetH + " viewport, got " + actualW + "x" +
            actualH + " (CSS pixels, devicePixelRatio " +
            await getPixelRatio() + "). Try running the browser " +
            "in headless mode.");
    }
    return setSize(targetW + width - actualW, targetH + height - actualH);
}

function imageDimensions(img) {
    const buf = Buffer.from(img, "base64");
    return {
        buf: buf,
        width: buf.readUInt32BE(16),
        height: buf.readUInt32BE(20),
    };
}

//////////////////////////////////////////////////////////////////////
// Work out how to connect to host KaTeX server

async function findHostIP() {
    if (!katexIP) {
        katexIP = "localhost";
    }
    if (katexIP !== "*any*" || katexURL) {
        if (!katexURL) {
            katexURL = "http://" + katexIP + ":" + katexPort + "/";
            console.log("KaTeX URL is " + katexURL);
        }
        return;
    }

    // Now we need to find an IP the container can connect to.
    // First, install a server component to get notified of successful connects
    const connect = new Promise((resolve) => {
        devServer.app.get("/ss-connect.js", function(req, res, next) {
            if (!katexURL) {
                katexIP = req.query.ip;
                katexURL = "http://" + katexIP + ":" + katexPort + "/";
                console.log("KaTeX URL is " + katexURL);
            }
            res.setHeader("Content-Type", "text/javascript");
            res.send("//OK");
            resolve();
        });
    });

    // Next, enumerate all network addresses
    const ips = [];
    const devs = os.networkInterfaces();
    for (const addrs of Object.values(devs)) {
        for (const {address} of addrs) {
            ips.push(/:/.test(address) ? `[${address}]` : address);
        }
    }
    console.log("Looking for host IP among " + ips.join(", "));

    // Load a data: URI document which attempts to contact each of these IPs
    let html = "<!doctype html>\n<html><body>\n";
    html += ips.map(function(ip) {
        return '<script src="http://' + ip + ':' + katexPort +
            '/ss-connect.js?ip=' + encodeURIComponent(ip) +
            '" defer></script>';
    }).join("\n");
    html += "\n</body></html>";
    html = "data:text/html," + encodeURIComponent(html);
    await driver.get(html);
    await connect;
}

//////////////////////////////////////////////////////////////////////
// Take the screenshots

let exitStatus = 0;
const listOfFailed = [];

async function takeScreenshots() {
    for (const key of listOfCases) {
        await takeScreenshot(key);
        if (opts.browser === "safari" && listOfFailed.length) {
            console.error("Stopping after first Safari failure");
            break;
        }
    }

    if (listOfFailed.length) {
        console.error("Failed: " + listOfFailed.join(" "));
    }
    if (opts.diff) {
        console.log("Diffs have been generated in: " + diffDir);
    }
    if (opts.new) {
        console.log("New screenshots have been generated in: " + newDir);
    }
    if (opts.coverage) {
        await collectCoverage();
        const context = istanbulLibReport.createContext({coverageMap});
        ['json', 'text', 'lcov'].forEach(fmt => {
            const report = istanbulReports.create(fmt);
            report.execute(context);
        });
    }
}

async function takeScreenshot(key) {
    const itm = data[key];
    if (!itm) {
        console.error("Test case " + key + " not known!");
        listOfFailed.push(key);
        if (exitStatus === 0) {
            exitStatus = 1;
        }
        return;
    }

    let file = path.join(dstDir, key + "-" + opts.browser + ".png");
    let retry = 0;
    let expected = null;
    if (opts.verify && await fs.pathExists(file)) {
        expected = await fs.readFile(file);
    }
    const url = katexURL + "test/screenshotter/test.html?" + itm.query;
    let buf;

    while (++retry <= opts.attempts) {
        if (!opts.reload && driverReady) {
            await driver.executeScript(
                    "handle_search_string(" +
                    JSON.stringify("?" + itm.query) + ");");
            await driver.executeAsyncScript(
                "var callback = arguments[arguments.length - 1]; " +
                "load_fonts_and_images(callback);");
        } else {
            if (opts.coverage) {
                // collect coverage before reloading
                await collectCoverage();
            }
            await driver.get(url);
            try {
                await driver.executeAsyncScript(
                        "var callback = arguments[arguments.length - 1]; " +
                        "load_fonts_and_images(callback);");
            } catch (e) {
                console.error(e);
            }
            driverReady = true;
        }
        if (opts.wait) {
            await browserSideWait(1000 * opts.wait);
        }
        let img = await driver.takeScreenshot();
        img = imageDimensions(img);
        const css = await cssDimensions(img);
        const resized = css.width !== targetW || css.height !== targetH;
        if (resized) {
            console.error("Expected " + targetW + " x " + targetH +
                          ", got " + css.width + "x" + css.height);
            await setSize(targetW, targetH);
        }
        if (key === "Lap" && opts.browser === "firefox" &&
            img.buf[0x32] === 0xf8) {
            /* There is some strange non-determinism with this case,
             * causing slight vertical shifts.  The first difference
             * is at offset 0x32, where one file has byte 0xf8 and
             * the other has something else.  By using a different
             * output file name for one of these cases, we accept both.
             */
            key += "_alt";
            file = path.join(dstDir, key + "-" + opts.browser + ".png");
            if (expected) {
                expected = await fs.readFile(file);
            }
        }
        const opt = new jspngopt.Optimizer({
            pako: pako,
        });
        buf = opt.bufferSync(img.buf);
        if (opts.verify && !expected) {
            console.log(`error ${key} (missing screenshot)`);
            break;
        } else if (expected) {
            if (buf.equals(expected)) {
                console.log(`* ok  ${key}`);
                return;
            }

            const expectedW = expected.readUInt32BE(16);
            const expectedH = expected.readUInt32BE(20);
            if (!resized &&
                (img.width !== expectedW || img.height !== expectedH)) {
                // Retrying can't fix a size mismatch
                console.log(`error ${key}: size ${img.width}x${img.height}` +
                    ` differs from expected ${expectedW}x${expectedH}`);
                break;
            }

            let errorMessage = `error ${key}`;
            // Byte-identical failed; fall back to a perceptual pixel diff.
            if (opts.browser === "safari") {
                const imgA = PNG.sync.read(buf);
                const imgB = PNG.sync.read(expected);
                if (imgA.width === imgB.width && imgA.height === imgB.height) {
                    const diffPixels = pixelmatch(
                        imgA.data, imgB.data, null,
                        imgA.width, imgA.height,
                        {threshold: 0.05} // per-pixel color sensitivity
                    );
                    if (diffPixels === 0) {
                        console.log(`* ok ${key}: byte mismatch,` +
                            `but perceptually equivalent`);
                        return;
                    } else {
                        errorMessage = `error ${key}: ${diffPixels} pixels differ`;
                    }
                }
            }
            console.log(errorMessage);
            await browserSideWait(300 * retry);
            if (retry > 1) {
                driverReady = false; // reload fully
            }
        } else {
            await fs.writeFile(file, buf);
            console.log(key);
            return;
        }
    }

    console.error("FAIL! " + key);
    listOfFailed.push(key);
    exitStatus = 3;
    if (opts.browser === "safari") {
        await logVisibility();
        await logPageState();
        await captureScreen();
    }
    if (opts.new || (opts.diff && expected)) {
        const filenamePrefix = key + "-" + opts.browser;
        const outputDir = opts.new ? newDir : diffDir;
        const baseFile = path.join(dstDir, filenamePrefix + ".png");
        const diffFile = path.join(diffDir, filenamePrefix + "-diff.png");
        const bufFile = path.join(outputDir, filenamePrefix + ".png");

        await fs.ensureDir(outputDir);
        await fs.writeFile(bufFile, buf);

        if (opts.diff && expected) {
            await fs.ensureDir(diffDir);
            await execFile("convert", [
                "-fill", "white",
                // First image: saved screenshot in red
                "(", baseFile, "-colorize", "100,0,0", ")",
                // Second image: new screenshot in green
                "(", bufFile, "-colorize", "0,80,0", ")",
                // Composite them
                "-compose", "darken", "-composite",
                "-trim",  // remove everything with the same color as
                            // the corners
                diffFile, // output file name
            ]);
        }
        if (!opts.new) {
            await fs.unlink(bufFile);
        }
    }
}

// Wait using a timeout call in the browser, to ensure that the wait
// time doesn't start before the page has reportedly been loaded.
async function browserSideWait(milliseconds) {
    // The last argument (arguments[1] here) is the callback to selenium
    await driver.executeAsyncScript(
        "window.setTimeout(arguments[1], arguments[0]);",
        milliseconds);
}

async function collectCoverage() {
    const result = await driver.executeScript('return window.__coverage__;');
    if (result) {
        coverageMap.merge(result);
    }
}
