export type PerMode =
    "power" |
    "power-positive-first" |
    "symbol" |
    "repeated-symbol" |
    "single-symbol" |
    "fraction" |
    "reciprocal";
type StylePerMode =
    "auto" |
    "power" |
    "power-positive-first" |
    "symbol" |
    "repeated-symbol" |
    "single-symbol" |
    "fraction";
type ScientificNotation = "auto" | "fixed" | "engineering";
export type ExponentMode = "input" | "fixed" | "engineering" | "scientific" | "threshold";
type ProductMode = "symbol" | "phrase";
type ProductUnitsMode = "single" | "repeat" | "bracket" | "power" |
    "bracket-power";
type ComplexMode = "input" | "cartesian" | "polar";
type ComplexRootPosition = "before-number" | "after-number";
type ComplexAngleUnit = "degrees" | "radians";
type RoundMode = "off" | "places";
type AngleMode = "input" | "arc" | "decimal";
type DurationMode = "input" | "component" | "decimal";
type QualifierMode = "subscript" | "bracket";
type PrefixMode = "input" | "combine-exponent" | "extract-exponent";
export type DeclaredUnit = {
    symbol: string;
    options: OptionItems;
};
type DeclaredPrefix = {
    symbol: string;
    exponent: number;
};

export type SiunitxOptions = {
    "detect-all": boolean;
    "separate-uncertainty": boolean;
    "input-open-uncertainty": string;
    "input-close-uncertainty": string;
    "input-uncertainty-signs": string[];
    "input-uncertainty-divider": string;
    "input-digits": string[];
    "group-digits": boolean;
    "group-separator": string;
    "group-minimum-digits": number;
    "input-decimal-markers": string[];
    "output-decimal-marker": string;
    "exponent-product": string;
    "retain-explicit-decimal-marker": boolean;
    "retain-explicit-plus": boolean;
    "retain-zero-uncertainty": boolean;
    "retain-negative-zero": boolean;
    "evaluate-expression": boolean;
    "expression": string;
    "exponent-mode": ExponentMode;
    "fixed-exponent": number;
    "scientific-notation": ScientificNotation;
    "per-mode": PerMode;
    "display-per-mode": StylePerMode;
    "inline-per-mode": StylePerMode;
    "per-symbol": string;
    "fraction-command": string;
    "bracket-unit-denominator": boolean;
    "sticky-per": boolean;
    "per-symbol-script-correction": string;
    "multi-part-units": "brackets" | "single";
    "inter-unit-product": string;
    "number-unit-separator": string;
    "range-units": "single" | "repeat" | "bracket";
    "range-phrase": string;
    "forbid-literal-units": boolean;
    "list-separator": string;
    "list-pair-separator": string;
    "list-final-separator": string;
    "product-mode": ProductMode;
    "product-units": ProductUnitsMode;
    "product-symbol": string;
    "product-phrase": string;
    "list-units": "single" | "repeat" | "bracket";
    "complex-mode": ComplexMode;
    "complex-root-position": ComplexRootPosition;
    "complex-angle-unit": ComplexAngleUnit;
    "complex-symbol-degree": string;
    "complex-phase-command": string;
    "input-complex-root": string;
    "output-complex-root": string;
    "print-complex-unity": boolean;
    "round-mode": RoundMode;
    "round-precision": number;
    "angle-mode": AngleMode;
    "fill-angle-degrees": boolean;
    "fill-angle-minutes": boolean;
    "fill-angle-seconds": boolean;
    "duration-mode": DurationMode;
    "duration-separator": string;
    "fill-duration-hours": boolean;
    "fill-duration-minutes": boolean;
    "fill-duration-seconds": boolean;
    "duration-unit-hour": string;
    "duration-unit-minute": string;
    "duration-unit-second": string;
    "parse-numbers": boolean;
    "parse-units": boolean;
    "qualifier-mode": QualifierMode;
    "qualifier-phrase": string;
    "power-half-as-sqrt": boolean;
    "prefix-mode": PrefixMode;
    "extract-mass-in-kilograms": boolean;
    "__declared-units__"?: Record<string, DeclaredUnit>;
    "__declared-prefixes__"?: Record<string, DeclaredPrefix>;
    "__declared-powers-before__"?: Record<string, string>;
    "__declared-powers-after__"?: Record<string, string>;
    "__declared-qualifiers__"?: Record<string, string>;
};

export const DEFAULT_OPTIONS: SiunitxOptions = {
    "detect-all": false,
    "separate-uncertainty": false,
    "input-open-uncertainty": "(",
    "input-close-uncertainty": ")",
    "input-uncertainty-signs": ["+-", "\\pm", "±"],
    "input-uncertainty-divider": ":",
    "input-digits": ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"],
    "group-digits": true,
    "group-separator": " ",
    "group-minimum-digits": 5,
    "input-decimal-markers": [".", ","],
    "output-decimal-marker": ".",
    "exponent-product": "×",
    "retain-explicit-decimal-marker": false,
    "retain-explicit-plus": false,
    "retain-zero-uncertainty": false,
    "retain-negative-zero": false,
    "evaluate-expression": false,
    "expression": "#1",
    "exponent-mode": "input",
    "fixed-exponent": 0,
    "scientific-notation": "auto",
    "per-mode": "power",
    "display-per-mode": "auto",
    "inline-per-mode": "auto",
    "per-symbol": "/",
    "fraction-command": "\\frac",
    "bracket-unit-denominator": true,
    "sticky-per": false,
    "per-symbol-script-correction": "\\!",
    "multi-part-units": "single",
    "inter-unit-product": " ",
    "number-unit-separator": " ",
    "range-units": "repeat",
    "range-phrase": " to ",
    "forbid-literal-units": false,
    "list-separator": ", ",
    "list-pair-separator": " and ",
    "list-final-separator": " and ",
    "product-mode": "symbol",
    "product-units": "repeat",
    "product-symbol": "×",
    "product-phrase": " by ",
    "list-units": "repeat",
    "complex-mode": "input",
    "complex-root-position": "after-number",
    "complex-angle-unit": "degrees",
    "complex-symbol-degree": "\\degree",
    "complex-phase-command": "\\angle",
    "input-complex-root": "ij",
    "output-complex-root": "i",
    "print-complex-unity": false,
    "round-mode": "off",
    "round-precision": 2,
    "angle-mode": "input",
    "fill-angle-degrees": false,
    "fill-angle-minutes": false,
    "fill-angle-seconds": false,
    "duration-mode": "input",
    "duration-separator": " ",
    "fill-duration-hours": false,
    "fill-duration-minutes": false,
    "fill-duration-seconds": false,
    "duration-unit-hour": "h",
    "duration-unit-minute": "min",
    "duration-unit-second": "s",
    "parse-numbers": true,
    "parse-units": true,
    "qualifier-mode": "subscript",
    "qualifier-phrase": " ",
    "power-half-as-sqrt": false,
    "prefix-mode": "input",
    "extract-mass-in-kilograms": true,
    "__declared-units__": {},
    "__declared-prefixes__": {},
    "__declared-powers-before__": {},
    "__declared-powers-after__": {},
    "__declared-qualifiers__": {},
};

export const SIUNITX_OPTIONS_MACRO = "\\@siunitx@options";
const parseBoolean = (v: string): boolean => {
    const x = v.trim().toLowerCase();
    if (x === "true" || x === "t" || x === "yes" || x === "y" || x === "on") {
        return true;
    }
    if (x === "false" || x === "f" || x === "no" || x === "n" || x === "off") {
        return false;
    }
    throw new Error(`Invalid boolean "${v}"`);
};

const parseInputDecimalMarkers = (value: string): string[] => {
    const cleaned = value.trim();
    if (!cleaned) {
        return [".", ","];
    }
    const out: string[] = [];
    for (const ch of cleaned) {
        if ((ch === "." || ch === ",") && !out.includes(ch)) {
            out.push(ch);
        }
    }
    return out.length > 0 ? out : ["."];
};

const parseInputDigits = (value: string): string[] => {
    const cleaned = value.replace(/\s+/g, "");
    if (!cleaned) {
        return ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
    }
    const tokens: string[] = cleaned.match(/\\[a-zA-Z@]+|\\.|./g) || [];
    if (tokens.includes("\\dots") && !tokens.includes("\\ldots")) {
        tokens.push("\\ldots");
    }
    return tokens.length > 0
        ? tokens
        : ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
};

const parsePerMode = (value: string, keyName: string): PerMode => {
    const v = value as PerMode;
    if (
        v !== "power" &&
        v !== "power-positive-first" &&
        v !== "symbol" &&
        v !== "repeated-symbol" &&
        v !== "single-symbol" &&
        v !== "fraction" &&
        v !== "reciprocal"
    ) {
        throw new Error(`Invalid ${keyName} "${value}"`);
    }
    return v;
};

const parseStylePerMode = (value: string, keyName: string): StylePerMode => {
    if (value === "auto") {
        return "auto";
    }
    const parsed = parsePerMode(value, keyName);
    return parsed === "reciprocal" ? "power" : parsed;
};

export type OptionItems = [key: string, value: string][];

export const parseOptions = (
    items: OptionItems,
    base: SiunitxOptions = DEFAULT_OPTIONS,
): SiunitxOptions => {
    const opts = Object.assign({}, base);
    for (const [key, rawValue] of items) {
        switch (key) {
            case "detect-all":
                opts["detect-all"] = parseBoolean(rawValue);
                break;
            case "separate-uncertainty":
                opts["separate-uncertainty"] = parseBoolean(rawValue);
                break;
            case "input-open-uncertainty":
                opts["input-open-uncertainty"] = rawValue || "(";
                break;
            case "input-close-uncertainty":
                opts["input-close-uncertainty"] = rawValue || ")";
                break;
            case "input-uncertainty-signs": {
                const parsed = rawValue.trim();
                const signs = parsed
                    ? parsed.split(/\s+/).filter(Boolean)
                    : ["+-", "\\pm", "±"];
                opts["input-uncertainty-signs"] = signs;
                break;
            }
            case "input-uncertainty-divider":
                opts["input-uncertainty-divider"] =
                    rawValue || ":";
                break;
            case "input-digits":
                opts["input-digits"] = parseInputDigits(rawValue);
                break;
            case "group-digits":
                opts["group-digits"] = parseBoolean(rawValue);
                break;
            case "group-separator":
                opts["group-separator"] = rawValue;
                break;
            case "group-minimum-digits": {
                const n = Number(rawValue);
                if (!Number.isFinite(n) || n < 1) {
                    throw new Error(
                        `Invalid group-minimum-digits "${rawValue}"`,
                    );
                }
                opts["group-minimum-digits"] = Math.floor(n);
                break;
            }
            case "input-decimal-markers":
                opts["input-decimal-markers"] = parseInputDecimalMarkers(rawValue);
                break;
            case "output-decimal-marker":
                opts["output-decimal-marker"] = rawValue || ".";
                break;
            case "exponent-product":
                opts["exponent-product"] = rawValue || "×";
                break;
            case "retain-explicit-decimal-marker":
                opts["retain-explicit-decimal-marker"] = parseBoolean(rawValue);
                break;
            case "retain-explicit-plus":
                opts["retain-explicit-plus"] = parseBoolean(rawValue);
                break;
            case "retain-zero-uncertainty":
                opts["retain-zero-uncertainty"] = parseBoolean(rawValue);
                break;
            case "retain-negative-zero":
                opts["retain-negative-zero"] = parseBoolean(rawValue);
                break;
            case "evaluate-expression":
                opts["evaluate-expression"] = parseBoolean(rawValue);
                break;
            case "expression":
                opts["expression"] = rawValue || "#1";
                break;
            case "exponent-mode": {
                const v = rawValue as ExponentMode;
                if (
                    v !== "input" &&
                    v !== "fixed" &&
                    v !== "engineering" &&
                    v !== "scientific" &&
                    v !== "threshold"
                ) {
                    throw new Error(`Invalid exponent-mode "${rawValue}"`);
                }
                opts["exponent-mode"] = v;
                break;
            }
            case "fixed-exponent": {
                const n = Number(rawValue);
                if (!rawValue || !Number.isFinite(n)) {
                    throw new Error(`Invalid fixed-exponent "${rawValue}"`);
                }
                opts["fixed-exponent"] = Math.trunc(n);
                break;
            }
            case "scientific-notation": {
                const v = rawValue as ScientificNotation;
                if (v !== "auto" && v !== "fixed" && v !== "engineering") {
                    throw new Error(
                        `Invalid scientific-notation "${rawValue}"`,
                    );
                }
                opts["scientific-notation"] = v;
                break;
            }
            case "per-mode": {
                opts["per-mode"] = parsePerMode(rawValue, "per-mode");
                break;
            }
            case "display-per-mode": {
                opts["display-per-mode"] =
                    parseStylePerMode(rawValue, "display-per-mode");
                break;
            }
            case "inline-per-mode": {
                opts["inline-per-mode"] =
                    parseStylePerMode(rawValue, "inline-per-mode");
                break;
            }
            case "per-symbol":
                opts["per-symbol"] = rawValue || "/";
                break;
            case "fraction-command":
                opts["fraction-command"] = rawValue || "\\frac";
                break;
            case "bracket-unit-denominator":
                opts["bracket-unit-denominator"] = parseBoolean(rawValue);
                break;
            case "sticky-per":
                opts["sticky-per"] = parseBoolean(rawValue);
                break;
            case "per-symbol-script-correction":
                opts["per-symbol-script-correction"] = rawValue || "\\!";
                break;
            case "multi-part-units":
                opts["multi-part-units"] = rawValue === "brackets"
                    ? "brackets"
                    : "single";
                break;
            case "inter-unit-product":
                opts["inter-unit-product"] = rawValue;
                break;
            case "quantity-product":
            case "number-unit-product":
            case "number-unit-separator":
                opts["number-unit-separator"] = rawValue;
                break;
            case "range-units":
                opts["range-units"] = rawValue === "repeat"
                    ? "repeat"
                    : rawValue === "bracket"
                    ? "bracket"
                    : "single";
                break;
            case "range-phrase":
            case "range-phrase-text":
                opts["range-phrase"] = rawValue || "-";
                break;
            case "forbid-literal-units":
                opts["forbid-literal-units"] = parseBoolean(rawValue);
                break;
            case "parse-numbers":
                opts["parse-numbers"] = parseBoolean(rawValue);
                break;
            case "parse-units":
                opts["parse-units"] = parseBoolean(rawValue);
                break;
            case "list-separator":
                opts["list-separator"] = rawValue || ", ";
                break;
            case "list-pair-separator":
                opts["list-pair-separator"] =
                    rawValue || " and ";
                break;
            case "list-final-separator":
                opts["list-final-separator"] =
                    rawValue || " and ";
                break;
            case "product-mode": {
                const v = rawValue as ProductMode;
                if (v !== "symbol" && v !== "phrase") {
                    throw new Error(`Invalid product-mode "${rawValue}"`);
                }
                opts["product-mode"] = v;
                break;
            }
            case "product-units":
                opts["product-units"] =
                    rawValue === "repeat"
                        ? "repeat"
                        : rawValue === "bracket"
                        ? "bracket"
                        : rawValue === "power"
                        ? "power"
                        : rawValue === "bracket-power"
                        ? "bracket-power"
                        : "single";
                break;
            case "product-symbol":
                opts["product-symbol"] = rawValue || "×";
                break;
            case "product-phrase":
                opts["product-phrase"] = rawValue || " by ";
                break;
            case "list-units":
                opts["list-units"] = rawValue === "repeat"
                    ? "repeat"
                    : rawValue === "bracket"
                    ? "bracket"
                    : "single";
                break;
            case "complex-mode": {
                const v = rawValue as ComplexMode;
                if (v !== "input" && v !== "cartesian" && v !== "polar") {
                    throw new Error(`Invalid complex-mode "${rawValue}"`);
                }
                opts["complex-mode"] = v;
                break;
            }
            case "complex-root-position":
                opts["complex-root-position"] =
                    rawValue === "before-number" ? "before-number" : "after-number";
                break;
            case "complex-angle-unit":
                opts["complex-angle-unit"] =
                    rawValue === "radians" ? "radians" : "degrees";
                break;
            case "complex-symbol-degree":
                opts["complex-symbol-degree"] = rawValue || "\\degree";
                break;
            case "complex-phase-command":
                opts["complex-phase-command"] = rawValue || "\\angle";
                break;
            case "input-complex-root":
                opts["input-complex-root"] =
                    rawValue.replace(/\s+/g, "") || "ij";
                break;
            case "output-complex-root":
                opts["output-complex-root"] = rawValue || "i";
                break;
            case "print-complex-unity":
                opts["print-complex-unity"] = parseBoolean(rawValue);
                break;
            case "round-mode":
                opts["round-mode"] = rawValue === "places" ? "places" : "off";
                break;
            case "round-precision": {
                const n = Number(rawValue);
                if (!rawValue || !Number.isFinite(n) || n < 0 || n > 100) {
                    throw new Error(`Invalid round-precision "${rawValue}"`);
                }
                opts["round-precision"] = Math.floor(n);
                break;
            }
            case "angle-mode": {
                const v = rawValue as AngleMode;
                if (v !== "input" && v !== "arc" && v !== "decimal") {
                    throw new Error(`Invalid angle-mode "${rawValue}"`);
                }
                opts["angle-mode"] = v;
                break;
            }
            case "fill-angle-degrees":
                opts["fill-angle-degrees"] = parseBoolean(rawValue);
                break;
            case "fill-angle-minutes":
                opts["fill-angle-minutes"] = parseBoolean(rawValue);
                break;
            case "fill-angle-seconds":
                opts["fill-angle-seconds"] = parseBoolean(rawValue);
                break;
            case "duration-mode": {
                const v = rawValue as DurationMode;
                if (v !== "input" && v !== "component" && v !== "decimal") {
                    throw new Error(`Invalid duration-mode "${rawValue}"`);
                }
                opts["duration-mode"] = v;
                break;
            }
            case "duration-separator":
                opts["duration-separator"] = rawValue || " ";
                break;
            case "fill-duration-hours":
                opts["fill-duration-hours"] = parseBoolean(rawValue);
                break;
            case "fill-duration-minutes":
                opts["fill-duration-minutes"] = parseBoolean(rawValue);
                break;
            case "fill-duration-seconds":
                opts["fill-duration-seconds"] = parseBoolean(rawValue);
                break;
            case "duration-unit-hour":
                opts["duration-unit-hour"] = rawValue || "h";
                break;
            case "duration-unit-minute":
                opts["duration-unit-minute"] = rawValue || "min";
                break;
            case "duration-unit-second":
                opts["duration-unit-second"] = rawValue || "s";
                break;
            case "qualifier-mode":
                opts["qualifier-mode"] = rawValue === "bracket"
                    ? "bracket"
                    : "subscript";
                break;
            case "qualifier-phrase":
                opts["qualifier-phrase"] = rawValue || " ";
                break;
            case "power-half-as-sqrt":
                opts["power-half-as-sqrt"] = parseBoolean(rawValue);
                break;
            case "prefix-mode":
                opts["prefix-mode"] = rawValue === "combine-exponent"
                    ? "combine-exponent"
                    : rawValue === "extract-exponent"
                    ? "extract-exponent"
                    : "input";
                break;
            case "extract-mass-in-kilograms":
                opts["extract-mass-in-kilograms"] = parseBoolean(rawValue);
                break;
            default:
                throw new Error("Unknown option " + key);
        }
    }

    return opts;
};

export const canonicalOptionKey = (key: string): string => {
    switch (key) {
        case "number-unit-product":
        case "quantity-product":
            return "number-unit-separator";
        case "range-phrase-text":
            return "range-phrase";
        default:
            return key;
    }
};
