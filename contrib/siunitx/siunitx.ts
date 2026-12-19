import type katex from "../../katex";
import type Parser from "../../src/Parser";
import type {Token} from "../../src/Token";
import type {MacroExpansion} from "../../src/defineMacro";
import {
    canonicalOptionKey, DEFAULT_OPTIONS, parseOptions, SIUNITX_OPTIONS_MACRO,
} from "./options";
import type {OptionItems, SiunitxOptions} from "./options";
import {
    commands, parseComplexInput, parseDurationInput, renderQuantity, validateUnitInput,
} from "./format";
import type {Quantity} from "./format";

// Store immutable snapshots in KaTeX's macro namespace so that grouping,
// globalGroup and reuse of the macros object work just as they do for \def.
type State = MacroExpansion & {options: SiunitxOptions};

const currentOptions = (parser: Parser): SiunitxOptions => {
    const state = parser.gullet.macros.get(SIUNITX_OPTIONS_MACRO);
    return typeof state === "object" && "options" in state
        ? (state as State).options : DEFAULT_OPTIONS;
};

// Expand user macros with KaTeX's argument handling and expansion budget.
// Keep built-ins such as \dots, \degree and ~ intact for the siunitx grammar.
const readTokens = (parser: Parser, optional = false): Token[] => {
    const gullet = parser.gullet;
    if (!gullet.scanArgument(optional)) {
        return [];
    }
    const tokens: Token[] = [];
    while (gullet.future().text !== "EOF") {
        const name = gullet.future().text;
        if (Object.prototype.hasOwnProperty.call(gullet.macros.current, name) &&
            gullet.expandOnce() !== false) {
            continue;
        }
        tokens.push(gullet.popToken());
    }
    gullet.popToken();
    return tokens;
};

const tokenText = (token: Token): string => token.text;

// Recognize whole control sequences, including escaped delimiters. Group
// delimiters and the supported text wrappers do not contribute literal text.
const optionText = (token: Token): string => {
    switch (token.text) {
        case "{": case "}": case "\\text": case "\\mathrm": case "\\ensuremath":
            return "";
        case "\\{": return "{";
        case "\\}": return "}";
        case "\\cdot": return "⋅";
        case "\\times": return "×";
        case "\\,": return " ";
        case "\\ ": case "~": return "\u00a0";
        case "\\textdegree": return "°";
        default: return token.text;
    }
};

const readOptions = (parser: Parser, optional: boolean): OptionItems => {
    const items: OptionItems = [];
    const tokens = readTokens(parser, optional);
    let depth = 0;
    let start = 0;
    let equals = -1;
    for (let i = 0; i <= tokens.length; i++) {
        const text = tokens[i]?.text;
        if (text === "{") {
            depth++;
        } else if (text === "}") {
            depth--;
        } else if (!depth && text === "=" && equals < 0) {
            equals = i;
        } else if (!depth && (text === "," || i === tokens.length)) {
            const key = tokens.slice(start, equals < 0 ? i : equals)
                .map(tokenText).join("").trim();
            if (!key && equals >= 0) {
                throw new Error("Missing option name");
            }
            if (key) {
                let value = "true";
                if (equals >= 0) {
                    let left = equals + 1;
                    let right = i;
                    while (left < right && tokens[left].text === " ") {
                        left++;
                    }
                    while (right > left && tokens[right - 1].text === " ") {
                        right--;
                    }
                    value = tokens.slice(left, right).map(optionText).join("");
                }
                items.push([canonicalOptionKey(key), value]);
            }
            start = i + 1;
            equals = -1;
        }
        if (depth < 0 || (i === tokens.length && depth)) {
            throw new Error("Unbalanced option group");
        }
    }
    return items;
};

const readName = (parser: Parser): string => {
    // The target of a declaration must not itself expand.
    const {tokens} = parser.gullet.consumeArg();
    if (tokens.length !== 1 || !/^\\[a-zA-Z@]+$/.test(tokens[0].text)) {
        throw new Error("Expected a single control sequence");
    }
    return tokens[0].text.slice(1);
};

const declarations = [
    "\\sisetup", "\\DeclareSIUnit", "\\DeclareSIPrefix",
    "\\DeclareSIPower", "\\DeclareSIQualifier",
] as const;

const declare = (parser: Parser, command: typeof declarations[number]): SiunitxOptions => {
    const opts = Object.assign({}, currentOptions(parser));
    if (command === "\\sisetup") {
        return parseOptions(readOptions(parser, false), opts);
    }
    const options = command === "\\DeclareSIUnit" ? readOptions(parser, true) : [];
    const name = readName(parser);
    if (command === "\\DeclareSIPower") {
        const after = readName(parser);
        const power = readTokens(parser).map(tokenText).join("").trim();
        if (!power) {
            throw new Error("Expected a power");
        }
        opts["__declared-powers-before__"] = Object.assign(
            {}, opts["__declared-powers-before__"], {[name]: power},
        );
        opts["__declared-powers-after__"] = Object.assign(
            {}, opts["__declared-powers-after__"], {[after]: power},
        );
    } else {
        const symbol = readTokens(parser).map(optionText).join("");
        if (command === "\\DeclareSIUnit") {
            parseOptions(options, opts);
            opts["__declared-units__"] = Object.assign(
                {}, opts["__declared-units__"], {[name]: {symbol, options}},
            );
        } else if (command === "\\DeclareSIPrefix") {
            const value = readTokens(parser).map(tokenText).join("").trim();
            const exponent = Number(value);
            if (!value || !Number.isInteger(exponent)) {
                throw new Error("Expected an integer prefix exponent");
            }
            opts["__declared-prefixes__"] = Object.assign(
                {}, opts["__declared-prefixes__"], {[name]: {symbol, exponent}},
            );
        } else {
            opts["__declared-qualifiers__"] = Object.assign(
                {}, opts["__declared-qualifiers__"], {[name]: symbol},
            );
        }
    }
    return opts;
};

// Functions allow us to parse literal math in the current parser and return
// ordinary nodes directly, without serializing user input into a TeX expansion.
export const registerSiunitx = ({__defineFunction, ParseError}: typeof katex) => {
    __defineFunction({
        type: "internal",
        names: declarations,
        numArgs: 0,
        allowedInText: true,
        handler({parser, funcName, token}) {
            try {
                const state: State = {
                    tokens: [], numArgs: 0, options: declare(parser, funcName),
                };
                parser.gullet.macros.set(SIUNITX_OPTIONS_MACRO, state);
            } catch (error) {
                if (error instanceof ParseError) {
                    throw error;
                }
                throw new ParseError(funcName + ": " + (error as Error).message, token);
            }
            return {type: "internal", mode: parser.mode};
        },
    });

    __defineFunction({
        type: "ordgroup",
        names: commands,
        numArgs: 0,
        allowedInText: true,
        handler({parser, funcName, token}) {
            let location = token;
            try {
                const items = readOptions(parser, true);
                const options = parseOptions(items, currentOptions(parser));
                const quantity: Quantity = {
                    command: funcName, options,
                    optionKeys: new Set(items.map(([key]) => key)),
                };
                const unitOnly = funcName === "\\si" || funcName === "\\unit";
                const range = funcName === "\\qtyrange" || funcName === "\\SIrange";
                const single = funcName === "\\qty" || funcName === "\\SI";
                if (!unitOnly) {
                    if (!options["parse-numbers"] && (single || funcName === "\\num")) {
                        quantity.body = parser.parseArgumentGroup(false, "math")!.body;
                    } else {
                        location = parser.gullet.future();
                        const n = readTokens(parser).map(tokenText).join("");
                        if (funcName === "\\duration" && !parseDurationInput(n, options)) {
                            throw new Error("Invalid duration");
                        }
                        if ((funcName === "\\complexnum" || funcName === "\\complexqty") &&
                            !parseComplexInput(n, options)) {
                            throw new Error("Invalid complex number");
                        }
                        quantity.number = n;
                    }
                }
                if (range || funcName === "\\numrange") {
                    quantity.numberB = readTokens(parser).map(tokenText).join("");
                }
                if (unitOnly || single || range || funcName === "\\complexqty" ||
                    funcName === "\\qtylist" || funcName === "\\qtyproduct") {
                    parser.gullet.consumeSpaces();
                    location = parser.gullet.future();
                    quantity.unit = readTokens(parser).map(tokenText).join("");
                    validateUnitInput(quantity.unit, options);
                }
                return {type: "ordgroup", mode: parser.mode, body: renderQuantity(quantity)};
            } catch (error) {
                if (error instanceof ParseError) {
                    throw error;
                }
                throw new ParseError(funcName + ": " + (error as Error).message, location);
            }
        },
    });
};
