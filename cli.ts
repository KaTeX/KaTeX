// Simple CLI for KaTeX.
// Run with `node dist/cli.js` after `pnpm install` and `pnpm build`.

/* eslint no-console:0 */

import {once} from "node:events";
import * as fs from "node:fs";
import {normalize} from "node:path";
import type {Readable, Writable} from "node:stream";
import {text} from "node:stream/consumers";
import {pipeline} from "node:stream/promises";
import {Command, Option} from "commander";

import type {SettingsOptions} from "./src/Settings";
import type {MacroMap} from "./src/defineMacro";

type KaTeX = typeof import("./katex").default;

// Commander uses --output for the file path and --format for the markup.
type CliOptions = Omit<SettingsOptions, "output" | "macros"> & {
    input?: string;
    output?: string;
    format?: SettingsOptions["output"];
    macro: string[];
    macroFile?: string;
    jsonl?: boolean;
};

type JsonResponse =
    | {output: string}
    | {error: {message: string; position?: number; length?: number}};

// On Windows, stat can open and close a named pipe, consuming the server's
// only connection. Recognize \\.\pipe\name and remote UNC pipe paths by name.
function isWindowsPipe(path: string): boolean {
    return process.platform === "win32" &&
        /^\\\\(?:\?\\UNC\\)?[^\\]+\\pipe\\/i.test(normalize(path));
}

export function createProgram(
    katex: KaTeX,
    stdin: Readable = process.stdin,
    stdout: Writable = process.stdout,
): Command {
    const program = new Command().version(katex.version);
    for (const [prop, opt] of Object.entries(katex.SETTINGS_SCHEMA)) {
        if (opt.cli !== false) {
            const option = new Option(opt.cli || "--" + prop,
                opt.cliDescription || opt.description);
            if (opt.cliProcessor) {
                option.argParser(opt.cliProcessor);
            }
            // The --macro processor appends to its default array.
            if (opt.cliDefault !== undefined) {
                option.default(Array.isArray(opt.cliDefault)
                    ? [...opt.cliDefault] : opt.cliDefault);
            }
            program.addOption(option);
        }
    }
    program.option("-f, --macro-file <path>",
        "Read macro definitions, one per line, from the given file.")
        .option("-i, --input <path>", "Read LaTeX input from the given file.")
        .option("-o, --output <path>", "Write output to the given file.")
        .option("--jsonl", "Read and write one JSON object per line.");

    return program.action(async(options: CliOptions) => {
        let src: fs.BigIntStats | undefined;
        if (options.input) {
            if (!isWindowsPipe(options.input)) {
                src = fs.statSync(options.input, {bigint: true});
            }
        } else if ("fd" in stdin && typeof stdin.fd === "number") {
            src = fs.fstatSync(stdin.fd, {bigint: true});
        }
        // Some systems allow reading directory contents as file data.
        if (src?.isDirectory()) {
            throw new Error("Input is a directory.");
        }
        const macros = await readMacros(options);
        const settings: SettingsOptions = {...options, output: options.format, macros};
        if (options.jsonl) {
            const renderLine = createJsonRenderer(katex, settings);
            await streamJsonLines(options, stdin, stdout, src, renderLine);
        } else {
            const input = options.input
                ? await fs.promises.readFile(options.input, "utf8")
                : await text(stdin);
            const output = katex.renderToString(input, settings) + "\n";
            if (options.output) {
                await fs.promises.writeFile(options.output, output);
            } else {
                await pipeline([output + "\n"], stdout);
            }
        }
    });
}

async function readMacros(options: CliOptions): Promise<MacroMap> {
    const file = options.macroFile ?
        await fs.promises.readFile(options.macroFile, "utf8") : "";
    // Command-line definitions override definitions from the file.
    const macros: MacroMap = {};
    for (const m of file.split("\n").concat(options.macro)) {
        const i = m.search(":");
        if (i !== -1) {
            macros[m.substring(0, i).trim()] = m.substring(i + 1).trim();
        }
    }
    return macros;
}

function isObject(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validOption(
    schema: KaTeX["SETTINGS_SCHEMA"],
    name: string,
    value: unknown,
): boolean {
    if (!Object.hasOwn(schema, name)) {
        return false;
    }
    if (name === "macros") {
        return isObject(value) &&
            Object.values(value).every(def => typeof def === "string");
    }
    if (typeof value === "number" && !Number.isFinite(value)) {
        return false;
    }
    const {type} = schema[name as keyof typeof schema]!;
    const types = Array.isArray(type) ? type : [type];
    return types.some(t =>
        typeof t === "string" ? typeof value === t : t.enum.some(v => v === value));
}

function errorResponse(err: unknown): JsonResponse {
    const message = err instanceof Error ? err.message : String(err);
    return {error: {message}};
}

function createJsonRenderer(katex: KaTeX, defaults: SettingsOptions) {
    let macros = {...defaults.macros};

    return function renderLine(line: string): JsonResponse {
        let request: unknown;
        try {
            request = JSON.parse(line);
        } catch (err) {
            return errorResponse(err);
        }
        if (!isObject(request) || typeof request.tex !== "string") {
            return {error: {message: "Expected a string 'tex' field."}};
        }
        const {tex, options = {}} = request;
        if (!isObject(options)) {
            return {error: {message: "Expected an object 'options' field."}};
        }
        for (const [name, value] of Object.entries(options)) {
            if (!validOption(katex.SETTINGS_SCHEMA, name, value)) {
                return {error: {message: "Invalid KaTeX option: " + name}};
            }
        }
        const overrides = options as SettingsOptions;
        if (overrides.macros !== undefined) {
            macros = {...defaults.macros, ...overrides.macros};
        }
        const settings = {...defaults, ...overrides, macros};
        // Keep \message and \show off stdout during the synchronous render.
        const log = console.log;
        console.log = console.error;
        try {
            return {output: katex.renderToString(tex, settings)};
        } catch (err) {
            if (err instanceof katex.ParseError) {
                const {message, position, length} = err;
                return {error: {message, position, length}};
            }
            return errorResponse(err);
        } finally {
            console.log = log;
        }
    };
}

function checkDistinctFiles(src: fs.BigIntStats, dest?: fs.BigIntStats) {
    if (dest && src.dev === dest.dev && src.ino === dest.ino) {
        throw new Error("--jsonl requires different input and output files.");
    }
}

async function streamJsonLines(
    options: CliOptions,
    stdin: Readable,
    stdout: Writable,
    src: fs.BigIntStats | undefined,
    renderLine: (line: string) => JsonResponse,
): Promise<void> {
    // Some readers (including Node's readline) split on U+2028 and U+2029.
    // Escape them in responses and split requests only on LF.
    function response(line: string): string {
        return JSON.stringify(renderLine(line))
            .replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029") + "\n";
    }

    async function* responses(chunks: AsyncIterable<string>) {
        // Open both pipes concurrently, but don't start a blocking Windows
        // pipe read until the response pipe opens. Destroying an fs.ReadStream
        // cannot cancel a read if the other end is waiting for us to connect.
        if (windowsPipe) {
            await once(output, "open");
        }
        let atStart = true;
        let pending = "";
        for await (let chunk of chunks) {
            if (atStart && chunk.length > 0) {
                chunk = chunk.replace(/^\uFEFF/, "");
                atStart = false;
            }
            const lines = chunk.split("\n");
            lines[0] = pending + lines[0];
            pending = lines.pop()!;
            for (const line of lines) {
                yield response(line);
            }
        }
        if (pending) {
            yield response(pending);
        }
    }

    const windowsPipe = options.output && isWindowsPipe(options.output);
    function outputStats() {
        return options.output && !windowsPipe ? fs.statSync(options.output, {
            bigint: true, throwIfNoEntry: false,
        }) : undefined;
    }

    const dest = outputStats();
    const fifo = dest?.isFIFO();
    if (fifo && src) {
        checkDistinctFiles(src, dest);
    }
    // Pipe clients may wait for the response FIFO before writing. For files,
    // catch read errors first, since a blocked FIFO open cannot be cancelled.
    const waitForRead = !windowsPipe && (!fifo || !src || src.isFile());
    const input = options.input ? fs.createReadStream(options.input) : stdin;
    if (options.output && waitForRead && input instanceof fs.ReadStream) {
        // Wait for the first read (or EOF) before truncating the destination.
        // Check the open descriptor so this also covers redirected stdin.
        try {
            await once(input, "readable");
            if (!("fd" in input) || typeof input.fd !== "number") {
                throw new Error("Cannot identify the input file.");
            }
            checkDistinctFiles(fs.fstatSync(input.fd, {bigint: true}), outputStats());
        } catch (err) {
            input.destroy();
            throw err;
        }
    }
    // Avoid truncation if the FIFO was replaced after the initial check.
    const output = options.output
        ? fs.createWriteStream(options.output, {flags: fifo ? "a" : "w"})
        : stdout;
    await pipeline(input.setEncoding("utf8"), responses, output);
}

if (require.main === module) {
    const katex: KaTeX = require("./katex.js");
    createProgram(katex).parseAsync(process.argv).catch(err => {
        console.error(err);
        process.exitCode = 1;
    });
}
