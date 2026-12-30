import katex from "../katex";

const createProgram = require("../cli");
const {PassThrough} = require("node:stream");
const {once} = require("node:events");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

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

test("JSONL validates macro replacements before changing the dictionary", async() => {
    const def = {tokens: [{text: "x"}], numArgs: 0};
    const invalid = {...def, delimiters: [null]};
    const tex = "\\foo";
    const [a, b, c] = await batch([
        {tex, options: {macros: {[tex]: def}}},
        {tex, options: {macros: {[tex]: invalid}}},
        {tex},
    ], "-F", "html");
    expect(a.output).toBe(katex.renderToString("x", {output: "html"}));
    expect(b.error.message).toBeDefined();
    expect(c).toEqual(a);
});

test("JSONL recovers from malformed lines and reports parse locations", async() => {
    const input = [
        "{", "", "null", '{"tex":42}', '{"tex":"x","options":null}',
        '{"tex":"x","options":{"trust":"false"}}',
        '{"tex":"x","options":{"macros":[]}}',
        '{"tex":"x","options":{"output":"invalid"}}',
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

describe("JSONL files", () => {
    let dir: string;
    let input: string;
    beforeEach(() => {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), "katex-cli-"));
        input = path.join(dir, "input");
    });
    afterEach(() => fs.rmSync(dir, {recursive: true}));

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
});
