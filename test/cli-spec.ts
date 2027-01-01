import {execFileSync, spawnSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import {createServer} from "node:net";
import {PassThrough, Readable, Writable} from "node:stream";
import {text} from "node:stream/consumers";
import {once} from "node:events";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import {createProgram} from "../cli";
import katex from "../katex";

function start(args: string[], stdout = new PassThrough()) {
    const stdin = new PassThrough();
    const program = createProgram(katex, stdin, stdout).exitOverride();
    const done = program.parseAsync(args, {from: "user"});
    return {stdin, stdout, done};
}

async function run(args: string[], input = "") {
    const {stdin, stdout, done} = start(args);
    let output = "";
    stdout.setEncoding("utf8").on("data", (chunk: string) => {output += chunk;});
    stdin.end(input);
    await done;
    return output;
}

async function batch(requests: unknown[], ...args: string[]) {
    const input = requests.map(r => JSON.stringify(r)).join("\n") + "\n";
    const output = await run(["--jsonl", ...args], input);
    const lines = output.split("\n");
    expect(lines.pop()).toBe("");
    expect(lines).toHaveLength(requests.length);
    return lines.map(line => JSON.parse(line));
}

test("ordinary CLI renders multiline input as one expression", async() => {
    const tex = "x +\ny";
    expect(await run([], tex)).toBe(katex.renderToString(tex, {}) + "\n\n");
});

test("ordinary CLI reports asynchronous stdout errors", async() => {
    const stdin = new PassThrough();
    const stdout = new Writable({
        write(_chunk, _encoding, callback) {
            setImmediate(() => callback(new Error("write failed")));
        },
    });
    stdin.end("x");
    const program = createProgram(katex, stdin, stdout);
    await expect(program.parseAsync([], {from: "user"})).rejects.toThrow("write failed");
});

test("JSONL responds to each request before EOF", async() => {
    const {stdin, stdout, done} = start(["--jsonl"]);
    for (const tex of ["x +\ny", "z"]) {
        const next = once(stdout, "data");
        stdin.write(JSON.stringify({tex}) + "\r\n");
        const [line] = await next;
        expect(JSON.parse(line)).toEqual({output: katex.renderToString(tex, {})});
    }
    stdin.end();
    await done;
});

test("JSONL sends diagnostics to stderr only during rendering", async() => {
    // eslint-disable-next-line no-console
    const log = console.log;
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
        const [result] = await batch([{tex: "\\message{hello}\\show\\sin x"}]);
        expect(result.output).toBeDefined();
        expect(error).toHaveBeenCalledWith("hello");
        expect(error).toHaveBeenCalledTimes(2);
        // eslint-disable-next-line no-console
        expect(console.log).toBe(log);
    } finally {
        error.mockRestore();
    }
});

test("JSONL overrides rendering defaults for one expression", async() => {
    const tex = "\\href{https://example.org}{x}";
    const options = {displayMode: false, output: "mathml", trust: true} as const;
    const result = await batch([{tex, options}, {tex}], "-d", "-F", "html");
    expect(result).toEqual([
        {output: katex.renderToString(tex, options)},
        {output: katex.renderToString(tex, {displayMode: true, output: "html"})},
    ]);
});

test("JSONL can disable --trust for one request", async() => {
    const tex = "\\href{https://example.org}{x}";
    const [a, b] = await batch([{tex, options: {trust: false}}, {tex}], "--trust");
    expect(a.output).toBe(katex.renderToString(tex, {trust: false}));
    expect(b.output).toBe(katex.renderToString(tex, {trust: true}));
});

test("JSONL shares macros until replacement or a new invocation", async() => {
    const result = await batch([
        {tex: "\\gdef\\foo{a}\\gdef\\othermacro{b}"},
        {tex: "\\foo\\othermacro"},
        {tex: "\\foo", options: {macros: {"\\foo": "c"}}},
        {tex: "\\foo"},
        {tex: "\\othermacro"},
        {tex: "\\foo", options: {macros: {}}},
        {tex: "\\foo"},
    ], "-m", "\\foo:x", "-F", "html");
    const html = (tex: string) => katex.renderToString(tex, {output: "html"});
    expect(result[1].output).toBe(html("ab"));
    expect(result[2].output).toBe(html("c"));
    expect(result[3].output).toBe(html("c"));
    expect(result[4].error).toBeDefined();
    expect(result[5].output).toBe(html("x"));
    expect(result[6].output).toBe(html("x"));
    const [fresh] = await batch([{tex: "\\foo"}]);
    expect(fresh.error).toBeDefined();
});

test("JSONL rejects tokenized macros without replacing the dictionary", async() => {
    const def = {tokens: [{text: "m"}, {text: "e"}, {text: "1"}], numArgs: 0};
    const tex = "\\foo";
    const [a, b, c] = await batch([
        {tex, options: {macros: {[tex]: "x"}}},
        {tex: "\\kern\\foo x", options: {macros: {[tex]: def}}},
        {tex},
    ], "-F", "html");
    expect(a.output).toBe(katex.renderToString("x", {output: "html"}));
    expect(b.error.message).toMatch(/macros/);
    expect(c).toEqual(a);
});

test("JSONL ignores one UTF-8 BOM only at the start of the stream", async() => {
    const line = '{"tex":"x"}';
    const stdin = Readable.from([
        Buffer.from([0xef]), Buffer.from([0xbb]), Buffer.from([0xbf]),
        line + "\n\uFEFF" + line,
    ]);
    const stdout = new PassThrough();
    const result = text(stdout);
    const program = createProgram(katex, stdin, stdout);
    await program.parseAsync(["--jsonl"], {from: "user"});
    const [first, second] = (await result).trimEnd().split("\n");
    expect(JSON.parse(first)).toEqual({output: katex.renderToString("x", {})});
    expect(JSON.parse(second).error.message).toBeTruthy();
    expect(await run(["--jsonl"], "\uFEFF")).toBe("");
    const double = await run(["--jsonl"], "\uFEFF\uFEFF" + line);
    expect(JSON.parse(double).error.message).toBeTruthy();
});

test("JSONL recovers from malformed lines and reports parse locations", async() => {
    const input = [
        "{", "", "null", '{"tex":42}', '{"tex":"x","options":null}',
        '{"tex":"x","options":{"trust":"false"}}',
        '{"tex":"x","options":{"macros":[]}}',
        '{"tex":"x","options":{"output":"invalid"}}',
        '{"tex":"x","options":{"minRuleThickness":1e309}}',
        '{"tex":"x","options":{"maxExpand":-1e309}}',
        JSON.stringify({tex: "\\begin{array}{{c}}a\\end{array}"}),
        JSON.stringify({tex: "\\begin{array}{\\frac12}\\end{array}"}),
        JSON.stringify({tex: "x\u2028y\u2029z"}),
        JSON.stringify({tex: "x\\badcommand"}),
        JSON.stringify({tex: "y"}),
    ];
    const output = await run(["--jsonl"], input.join("\n"));
    expect(output).not.toMatch(/[\u2028\u2029]/);
    const results = output.trimEnd().split("\n").map(line => JSON.parse(line));
    expect(results).toHaveLength(input.length);
    expect(results.pop()).toEqual({output: katex.renderToString("y", {})});
    expect(results.pop().error).toEqual({
        message: expect.stringMatching(/Undefined control sequence/),
        position: 1,
        length: 11,
    });
    for (const result of results) {
        expect(result.error.message).toBeTruthy();
    }
});

test("JSONL recovers from unexpected renderer exceptions", async() => {
    const render = jest.spyOn(katex, "renderToString");
    render.mockImplementationOnce(() => {
        throw new Error("render failed");
    });
    try {
        const [first, second] = await batch([{tex: "x"}, {tex: "y"}]);
        expect(first).toEqual({error: {message: "render failed"}});
        expect(second).toEqual({output: katex.renderToString("y", {})});
    } finally {
        render.mockRestore();
    }
});

test("JSONL restores local macros when a tag exceeds the call stack", async() => {
    const nested = "{".repeat(10000) + "x" + "}".repeat(10000);
    const tex = "\\tag{\\def\\local{x}" + nested + "}";
    const [first, second] = await batch([
        {tex, options: {displayMode: true, macros: {"\\local": "y"}}},
        {tex: "\\local"},
    ], "-F", "html");
    expect(first.error.message).toMatch(/call stack/i);
    expect(second).toEqual({output: katex.renderToString("y", {output: "html"})});
});

test("JSONL honors --no-throw-on-error and per-request throwOnError", async() => {
    const tex = "x^{";
    const [a, b] = await batch([{tex}, {tex, options: {throwOnError: true}}], "-t");
    expect(a.output).toBe(katex.renderToString(tex, {throwOnError: false}));
    expect(b.error.message).toBeTruthy();
});

test("JSONL waits for output to drain before rendering the next line", async() => {
    const stdout = new PassThrough({highWaterMark: 1});
    const {stdin, done} = start(["--jsonl"], stdout);
    const render = jest.spyOn(katex, "renderToString");
    try {
        stdin.end('{"tex":"x"}\n{"tex":"y"}\n');
        await once(stdout, "readable");
        expect(render).toHaveBeenCalledTimes(1);
        stdout.resume();
        await done;
        expect(render).toHaveBeenCalledTimes(2);
    } finally {
        render.mockRestore();
    }
});

// Both the mkfifo utility and FIFO support in the temporary filesystem
// are optional. Probe before registering the test so Jest reports a skip.
function supportsFifos(): boolean {
    if (process.platform === "win32") {
        return false;
    }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "katex-cli-"));
    try {
        const fifo = path.join(dir, "probe");
        const {status} = spawnSync("mkfifo", [fifo]);
        return status === 0 && fs.statSync(fifo).isFIFO();
    } finally {
        fs.rmSync(dir, {recursive: true});
    }
}

const testWindowsPipe = process.platform === "win32" ? test : test.skip;
testWindowsPipe("JSONL waits for the response pipe before reading", async() => {
    const output = "\\\\.\\pipe\\katex-" + randomUUID();
    const read = jest.fn();
    const program = createProgram(katex, new Readable({read}));
    await expect(program.parseAsync(["--jsonl", "-o", output], {from: "user"}))
        .rejects.toMatchObject({code: "ENOENT"});
    expect(read).not.toHaveBeenCalled();
});

testWindowsPipe("JSONL connects to each Windows named pipe only once", async() => {
    const input = "\\\\.\\pipe\\katex-" + randomUUID();
    const output = "\\\\.\\pipe\\katex-" + randomUUID();
    const requests = createServer(socket => {
        requests.close();
        socket.end('{"tex":"x"}\n');
    });
    const responses = createServer();
    try {
        await Promise.all([
            once(requests.listen(input), "listening"),
            once(responses.listen(output), "listening"),
        ]);
        const result = once(responses, "connection").then(([socket]) => {
            responses.close();
            return text(socket);
        });
        const [line] = await Promise.all([
            result,
            run(["--jsonl", "-i", input, "-o", output]),
        ]);
        expect(JSON.parse(line)).toEqual({output: katex.renderToString("x", {})});
    } finally {
        if (requests.listening) {
            requests.close();
        }
        if (responses.listening) {
            responses.close();
        }
    }
});

describe("JSONL files", () => {
    let dir: string;
    let input: string;
    beforeEach(() => {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), "katex-cli-"));
        input = path.join(dir, "input");
    });
    afterEach(() => fs.rmSync(dir, {recursive: true}));

    const testFifo = supportsFifos() ? test : test.skip;
    testFifo("opens the response FIFO before the first request", async() => {
        const output = path.join(dir, "output");
        execFileSync("mkfifo", [input, output]);
        const {done} = start(["--jsonl", "-i", input, "-o", output]);
        const requests = fs.createWriteStream(input);
        const responses = fs.createReadStream(output);
        const result = text(responses);
        try {
            await once(responses, "open", {signal: AbortSignal.timeout(3000)});
        } finally {
            // Unblock both streams even if the CLI waited for the first line.
            requests.end('{"tex":"x"}\n');
            await done;
        }
        expect(JSON.parse(await result)).toEqual({output: katex.renderToString("x", {})});
    });

    test("handles UTF-8 across a 64 KiB chunk boundary", async() => {
        const output = path.join(dir, "output");
        const prefix = '{"tex":"';
        const line = " ".repeat(65535 - prefix.length) + prefix + 'α"}';
        fs.writeFileSync(input, line);
        expect(await run(["--jsonl", "-i", input, "-o", output])).toBe("");
        expect(JSON.parse(fs.readFileSync(output, "utf8"))).toEqual({
            output: katex.renderToString("α", {}),
        });
    });

    test("rejects file errors without truncating input", async() => {
        const line = '{"tex":"x"}\n';
        await expect(run(["--jsonl", "-i", input])).rejects.toThrow();
        await expect(run(["--jsonl", "-o", dir], line)).rejects.toThrow();
        fs.writeFileSync(input, line);
        await expect(run(["--jsonl", "-i", input, "-o", input])).rejects.toThrow();
        expect(fs.readFileSync(input, "utf8")).toBe(line);
    });

    test("protects redirected input even through a hard link", async() => {
        const line = '{"tex":"x"}\n';
        fs.writeFileSync(input, line);
        const output = path.join(dir, "alias");
        fs.linkSync(input, output);
        const stdin = fs.createReadStream(input);
        const program = createProgram(katex, stdin, new PassThrough());
        await expect(program.parseAsync(["--jsonl", "-o", output], {from: "user"}))
            .rejects.toThrow(/different input and output/);
        expect(fs.readFileSync(input, "utf8")).toBe(line);
    });

    test("rejects directory input before opening output", async() => {
        const output = path.join(dir, "output");
        fs.writeFileSync(output, "previous contents");
        for (const args of [[], ["--jsonl"]]) {
            await expect(run([...args, "-i", dir, "-o", output]))
                .rejects.toThrow("Input is a directory");
            expect(fs.readFileSync(output, "utf8")).toBe("previous contents");
        }
    });

    test("preserves existing output when input is missing", async() => {
        const output = path.join(dir, "output");
        fs.writeFileSync(output, "previous contents");
        await expect(run(["--jsonl", "-i", input, "-o", output])).rejects.toThrow();
        expect(fs.readFileSync(output, "utf8")).toBe("previous contents");
    });
});
