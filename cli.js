#!/usr/bin/env node
// Simple CLI for KaTeX.
// Reads TeX from stdin, outputs HTML to stdout.
// To run this from the repository, you must first build KaTeX by running
// `pnpm install` and `pnpm build`.

/* eslint no-console:0 */

const {version} = require("./package.json");
const fs = require("fs");
const {text} = require("stream/consumers");
const {pipeline} = require("stream/promises");
const {Command} = require("commander");

function createProgram(katex, stdin = process.stdin, stdout = process.stdout) {
    const program = new Command().version(version);
    for (const [prop, opt] of Object.entries(katex.SETTINGS_SCHEMA)) {
        if (opt.cli !== false) {
            // The --macro processor appends to its default array.
            const value = Array.isArray(opt.cliDefault) ?
                [...opt.cliDefault] : opt.cliDefault;
            program.option(opt.cli || "--" + prop, opt.cliDescription ||
                opt.description, opt.cliProcessor, value);
        }
    }
    program.option("-f, --macro-file <path>",
        "Read macro definitions, one per line, from the given file.")
        .option("-i, --input <path>", "Read LaTeX input from the given file.")
        .option("-o, --output <path>", "Write output to the given file.")
        .option("--jsonl", "Read and write one JSON object per line.");

    return program.action(async options => {
        const macros = await readMacros(options);
        const settings = {...options, output: options.format, macros};
        if (options.jsonl) {
            const renderLine = createJsonRenderer(katex, settings);
            await streamJsonLines(options, stdin, stdout, renderLine);
        } else {
            const input = options.input
                ? await fs.promises.readFile(options.input, "utf8")
                : await text(stdin);
            const output = katex.renderToString(input, settings) + "\n";
            if (options.output) {
                await fs.promises.writeFile(options.output, output);
            } else {
                stdout.write(output + "\n");
            }
        }
    });
}

async function readMacros(options) {
    const file = options.macroFile ?
        await fs.promises.readFile(options.macroFile, "utf8") : "";
    // Command-line definitions override definitions from the file.
    const macros = {};
    for (const m of file.split("\n").concat(options.macro)) {
        const i = m.search(":");
        if (i !== -1) {
            macros[m.substring(0, i).trim()] = m.substring(i + 1).trim();
        }
    }
    return macros;
}

function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validMacro(def) {
    if (typeof def === "string") {
        return true;
    }
    // The JS API also accepts pre-tokenized macro expansions.
    return isObject(def) && Number.isInteger(def.numArgs) && def.numArgs >= 0 &&
        Array.isArray(def.tokens) &&
        def.tokens.every(token => typeof token?.text === "string") &&
        (def.delimiters === undefined || (Array.isArray(def.delimiters) &&
            def.delimiters.length === def.numArgs + 1 &&
            def.delimiters.every(delim => Array.isArray(delim) &&
                delim.every(text => typeof text === "string"))));
}

function validOption(schema, name, value) {
    if (!Object.hasOwn(schema, name)) {
        return false;
    }
    if (name === "macros") {
        return isObject(value) && Object.values(value).every(validMacro);
    }
    const {type} = schema[name];
    return [].concat(type).some(t =>
        typeof t === "string" ? typeof value === t : t.enum.includes(value));
}

function createJsonRenderer(katex, defaults) {
    let macros = {...defaults.macros};

    return function renderLine(line) {
        let request;
        try {
            request = JSON.parse(line);
        } catch (err) {
            return {error: {message: err.message}};
        }
        if (typeof request?.tex !== "string") {
            return {error: {message: "Expected a string 'tex' field."}};
        }
        const {tex, options: overrides = {}} = request;
        if (!isObject(overrides)) {
            return {error: {message: "Expected an object 'options' field."}};
        }
        for (const [name, value] of Object.entries(overrides)) {
            if (!validOption(katex.SETTINGS_SCHEMA, name, value)) {
                return {error: {message: "Invalid KaTeX option: " + name}};
            }
        }
        if (overrides.macros !== undefined) {
            macros = {...defaults.macros, ...overrides.macros};
        }
        // Keep \message and \show off stdout during the synchronous render.
        const log = console.log;
        try {
            console.log = console.error;
            const settings = {...defaults, ...overrides, macros};
            return {output: katex.renderToString(tex, settings)};
        } catch (err) {
            if (!(err instanceof katex.ParseError)) {
                throw err;
            }
            const {message, position, length} = err;
            return {error: {message, position, length}};
        } finally {
            console.log = log;
        }
    };
}

async function streamJsonLines(options, stdin, stdout, renderLine) {
    // Some readers (including Node's readline) split on U+2028 and U+2029.
    // Escape them in responses and split requests only on LF.
    function response(line) {
        return JSON.stringify(renderLine(line))
            .replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029") + "\n";
    }

    async function* responses(chunks) {
        let pending = "";
        for await (const chunk of chunks) {
            const lines = chunk.split("\n");
            lines[0] = pending + lines[0];
            pending = lines.pop();
            for (const line of lines) {
                yield response(line);
            }
        }
        if (pending) {
            yield response(pending);
        }
    }

    // Don't truncate a file we're about to read.
    if (options.input && options.output) {
        const src = fs.statSync(options.input);
        const dest = fs.statSync(options.output, {throwIfNoEntry: false});
        if (dest && src.dev === dest.dev && src.ino === dest.ino) {
            throw new Error("--jsonl requires different input and output files.");
        }
    }
    const input = options.input ? fs.createReadStream(options.input) : stdin;
    const output = options.output ? fs.createWriteStream(options.output) : stdout;
    await pipeline(input.setEncoding("utf8"), responses, output);
}

module.exports = createProgram;

if (require.main === module) {
    let katex;
    try {
        katex = require("./");
    } catch (e) {
        console.error(
            "KaTeX could not import, likely because dist/katex.js is missing.");
        console.error("Please run 'pnpm install' and 'pnpm build' before running");
        console.error("cli.js from the KaTeX repository.");
        console.error();
        throw e;
    }
    createProgram(katex).parseAsync(process.argv).catch(err => {
        console.error(err);
        process.exitCode = 1;
    });
}
