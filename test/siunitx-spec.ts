/** @jest-environment jsdom */
/* eslint max-len:0 */

import core from "../katex";
import type {SettingsOptions} from "../src/Settings";
import {r} from "./helpers";

// The command registries live in modules, so copying the exported object
// would still modify the instance used by the shared test helpers.
let katex: typeof core;
beforeAll(() => {
    jest.isolateModules(() => {
        katex = jest.requireActual("../katex").default;
        jest.requireActual("../contrib/siunitx/register");
    });
});

const render = (expr: string, options: SettingsOptions = {}) =>
    katex.renderToString(expr, options);

// Exclude the TeX source annotation and normalize spacing for text comparisons.
// Separate MathML tests below check the structure of scripts and fractions.
const text = (expr: string, options: SettingsOptions = {}) => {
    const container = document.createElement("div");
    katex.render(expr, container, {...options, output: "html"});
    return container.textContent.replace(/\u00a0/g, " ").replace(/\u200b/g, "");
};

describe("siunitx integration", () => {
    it("keeps the original KaTeX registry unchanged", () => {
        expect(() => core.renderToString(r`\qty{1}{\m}`, {})).toThrow(core.ParseError);
        expect(text(r`\qty{1}{\m}`)).toBe("1 m");
    });

    it("restores setup and declarations at the end of a group", () => {
        const input = r`\DeclareSIUnit\widget{A}{\sisetup{output-decimal-marker={,}}\DeclareSIUnit\widget{B}\qty{1.5}{\widget}}\qty{1.5}{\widget}`;
        expect(text(input)).toBe("1,5 B1.5 A");
    });

    it("shares top-level settings and declarations only with globalGroup and shared macros", () => {
        const macros = {};
        const setup = r`\sisetup{output-decimal-marker={,}}\DeclareSIUnit\widget{wd}`;
        const expr = r`\qty{2.5}{\widget}`;
        expect(katex.__parse(setup, {macros})).toEqual([]);
        expect(macros).toEqual({});
        render(setup, {macros, globalGroup: true});
        expect(text(expr, {macros})).toBe("2,5 wd");
        expect(text(r`\sisetup{output-decimal-marker=.}\num{2.5}`, {macros})).toBe("2.5");
        expect(text(expr, {macros})).toBe("2,5 wd");
        expect(text(r`\num{2.5}`)).toBe("2.5");
        expect(() => render(expr)).toThrow(katex.ParseError);
    });

    it("expands user macros in options, numbers and units, including arguments", () => {
        const macros = {"\\value": "12#1", "\\separator": "{,}", "\\speed": "\\m\\per\\s"};
        expect(text(r`\qty[group-separator=\separator,per-mode=symbol]{\value{345}}{\speed}`, {macros}))
            .toBe("12,345 m/s");
        expect(text(r`\def\value{3}\num[parse-numbers=false]{\sqrt{\value}}`)).toBe("3");
        expect(text(r`\def\opts{per-mode=symbol}\unit[\opts]{\m\per\s}`)).toBe("m/s");
    });

    it("preserves escaped delimiters and commas in nested groups", () => {
        expect(text(r`\numlist[list-pair-separator={ < }]{1;2}`)).toBe("1 < 2");
        expect(text(r`\num[group-separator={\}},group-minimum-digits=4]{1234}`)).toBe("1}234");
        expect(text(r`\numlist[list-pair-separator={\text{, or }}]{1;2}`)).toBe("1, or 2");
        expect(text(r`\num[group-separator={\,}]{12345}`)).toBe("12 345");
    });

    it("honors KaTeX's expansion budget", () => {
        expect(() => render(r`\def\loop{\loop}\num{\loop}`, {maxExpand: 10}))
            .toThrow("Too many expansions");
    });

    it.each([
        [r`x+\num[per-mode=bad]{1}`, 2],
        [r`\sisetup{unknown-option}`, 0],
        [r`\num[=true]{1}`, 0],
        [r`\num[group-digits=never]{1}`, 0],
        [r`\unit{\metre\per}`, 5],
        [r`\unit{\metre\tothe{}}`, 5],
        [r`\unit{\unknownunit}`, 5],
        [r`\si[forbid-literal-units=true]{m/s}`, 30],
        [r`\DeclareSIUnit{\foo\bar}{x}`, 0],
        [r`\DeclareSIPrefix\bad{b}{1.2}`, 0],
        [r`\DeclareSIPower\a\b{}`, 0],
        [r`\num[group-separator={,}{123}`, 29],
    ] as const)("reports a ParseError at the source position for %s", (expr: string, position: number) => {
        expect(() => render(expr)).toThrow(expect.objectContaining({name: "ParseError", position}));
        expect(render(expr, {throwOnError: false})).toContain('class="katex-error"');
    });

    it("reports positions in the original input after setting defaults", () => {
        const macros = {};
        render(r`\sisetup{group-separator={,}}`, {macros, globalGroup: true});
        expect(() => render(r`1+\unknown`, {macros})).toThrow(expect.objectContaining({position: 2}));
    });
});

describe("siunitx-compatible commands", () => {
    // Reference results checked using pdfLaTeX with siunitx v3.4.14.
    // Compile each expression in an article with \usepackage{siunitx}.
    it.each([
        [r`\num{12345.67}`, "12 345.67"],
        [r`\def\myvalue{12345}\num[group-separator={,}]{\myvalue}`, "12,345"],
        [r`\num[output-decimal-marker={,}]{1.23}`, "1,23"],
        [r`\num{9.99 +- 0.09}`, "9.99(9)"],
        [r`\numlist{1;2;3}`, "1, 2 and 3"],
        [r`\numproduct{2 x 3 x 4}`, "2 × 3 × 4"],
        [r`\numrange{1}{5}`, "1 to 5"],
        [r`\qty{5.0}{\kg}`, "5.0 kg"],
        [r`\qtylist{1;2;3}{\m}`, "1 m, 2 m and 3 m"],
        [r`\qtyproduct{2 x 3 x 4}{\m}`, "2 m × 3 m × 4 m"],
        [r`\qtyrange{2}{8}{\s}`, "2 s to 8 s"],
        [r`\unit[per-mode=symbol]{\km\per\s}`, "km/s"],
        [r`\def\myunit{\metre\per\second}\unit[per-mode=symbol]{\myunit}`, "m/s"],
        [r`\qty{9.81}{\metre\per\second\squared}`, "9.81 m s−2"],
    ])("matches siunitx for %s", (input: string, expected: string) => {
        expect(text(input)).toBe(expected);
    });

    it.each([
        [r`\num{12345}`, "12 345"],
        [r`\numproduct{2;3;4}`, "2 × 3 × 4"],
        [r`\duration{8.56}`, "8.56 h"],
        [r`\complexnum{1+i}`, "1 + i"],
        [r`\si{\km\per\s}`, "km s−1"],
        [r`\unit{\km\per\s}`, "km s−1"],
        [r`\SI{12.3}{\m}`, "12.3 m"],
        [r`\qty{4.5}{\kg}`, "4.5 kg"],
        [r`\complexqty{1+i}{\ohm}`, "1 + i Ω"],
        [r`\qtyproduct{2;3;4}{\m}`, "2 m × 3 m × 4 m"],
        [r`\ang{12;34;56}`, "12°34'56\""],
        [r`\numrange{1}{10}`, "1 to 10"],
        [r`\SIrange{1}{10}{\m}`, "1 m to 10 m"],
        [r`\duration{8;33;36}`, "8 h 33 min 36 s"],
        [r`\num[group-separator={,},group-minimum-digits=4]{12345}`, "12,345"],
        [r`\num[retain-explicit-decimal-marker]{10.}`, "10."],
        [r`\num[input-digits={0123456789\pi}]{4\pi e-7}`, "4π × 10−7"],
        [r`\num[exponent-mode=scientific]{1200}`, "1.200 × 103"],
        [r`\num[exponent-mode=fixed,fixed-exponent=2]{1200}`, "12.00 × 102"],
        [r`\qty[evaluate-expression]{2 + 4 * 3}{\joule}`, "14 J"],
        [r`\qty[evaluate-expression,expression={10 * (#1)}]{2 + 4 * 3}{\joule}`, "140 J"],
        [r`\num[retain-zero-uncertainty]{12.3(0)}`, "12.3(0)"],
        [r`\num[retain-negative-zero]{-0}`, "−0"],
        [r`\si[per-mode=reciprocal]{\m\per\s}`, "m s−1"],
        [r`\si[per-mode=power]{\m\per\s}`, "m s−1"],
        [r`\si[per-mode=power-positive-first]{\ampere\per\mole\second}`, "A s mol−1"],
        [r`\si[per-mode=repeated-symbol]{\joule\per\mole\per\kelvin}`, "J/mol/K"],
        [r`\si[per-mode=single-symbol]{\metre\per\second}`, "m/s"],
        [r`\si[display-per-mode=fraction,inline-per-mode=symbol]{\joule\per\mole\per\kelvin}`, "J/(mol K)"],
        [r`\si[sticky-per]{\pascal\per\gray\henry}`, "Pa Gy−1 H−1"],
        [r`\qty[parse-units=false]{300}{\MHz}`, "300 MHz"],
        [r`\unit[qualifier-mode=bracket]{\kilogram\of{pol}}`, "kg(pol)"],
        [r`\qty[prefix-mode=combine-exponent]{1e3}{\metre\second}`, "1 km s"],
        [r`\qty[prefix-mode=extract-exponent]{7.5}{\gram}`, "7.5 × 10−3 kg"],
        [r`\SI[number-unit-separator={~}]{1e3}{\m}`, "1 × 103 m"],
        [r`\numrange[range-phrase={ to }]{1}{5}`, "1 to 5"],
        [r`\SIrange[range-phrase={ to }]{1}{5}{\kg}`, "1 kg to 5 kg"],
        [r`\ang[output-decimal-marker={,}]{12,5}`, "12,5°"],
        [r`\ang[angle-mode=arc]{2.67}`, "2°40'12\""],
        [r`\duration[duration-mode=component]{8.56}`, "8 h 33 min 36 s"],
        [r`\sisetup{group-separator={,},group-minimum-digits=4}\num{12345}`, "12,345"],
        [r`\sisetup{per-mode=reciprocal}\si{\m\per\s}`, "m s−1"],
        [r`\num[input-decimal-markers={,.},output-decimal-marker={,}]{12,34}`, "12,34"],
        [r`\num[separate-uncertainty=true]{1.23(45)}`, "1.23 ± 0.45"],
        [r`\num[exponent-product={\cdot}]{1.2e3}`, "1.2 ⋅ 103"],
        [r`\num[exponent-product={\cdot}]{1.2D3}`, "1.2 ⋅ 103"],
        [r`\num[exponent-product={\cdot}]{d-6}`, "1 ⋅ 10−6"],
        [r`\numlist[list-pair-separator={ and },list-final-separator={, and }]{1;2;3}`, "1, 2, and 3"],
        [r`\numproduct[product-symbol={\ensuremath{\cdot}}]{5 x 100 x 2}`, "5 ⋅ 100 ⋅ 2"],
        [r`\numproduct[product-mode=phrase,product-phrase={ by }]{5 x 100 x 2}`, "5 by 100 by 2"],
        [r`\duration[duration-mode=decimal]{8;33;36}`, "8.56 h"],
        [r`\duration[duration-separator={, }]{6;7;6.5}`, "6 h, 7 min, 6.5 s"],
        [r`\duration{1;;}`, "1 h"],
        [r`\duration{;2;}`, "2 min"],
        [r`\duration{;;3}`, "3 s"],
        [r`\sisetup{fill-duration-hours}\duration{;2;}`, "0 h 2 min"],
        [r`\sisetup{fill-duration-hours}\duration{;;3}`, "0 h 3 s"],
        [r`\sisetup{fill-duration-minutes}\duration{1;;}`, "1 h 0 min"],
        [r`\sisetup{fill-duration-minutes}\duration{;;3}`, "0 min 3 s"],
        [r`\sisetup{fill-duration-seconds}\duration{1;;}`, "1 h 0 s"],
        [r`\sisetup{fill-duration-seconds}\duration{;2;}`, "2 min 0 s"],
        [r`\sisetup{duration-unit-hour=d,duration-unit-minute=m,duration-unit-second=s}\duration{1;3;4.5}`, "1 d 3 m 4.5 s"],
        [r`\complexnum{9.99 + 88.8i}`, "9.99 + 88.8i"],
        [r`\complexnum{9.99 + i88.8}`, "9.99 + 88.8i"],
        [r`\complexnum[complex-mode=cartesian,round-mode=places]{1:45}`, "0.71 + 0.71i"],
        [r`\complexqty[complex-angle-unit=radians]{1:1}{\ohm}`, "1∠1 Ω"],
        [r`\complexqty[complex-symbol-degree=d]{1:1}{\ohm}`, "1∠1 d Ω"],
        [r`\complexqty[complex-phase-command=\phase]{1:1}{\ohm}`, "1 1° Ω"],
        [r`\complexqty[output-complex-root=j]{1+2i}{\ohm}`, "1 + 2j Ω"],
        [r`\complexqty[complex-root-position=before-number]{67-0.9i}{\ohm}`, "67 − i0.9 Ω"],
        [r`\complexqty[print-complex-unity]{1i}{\ohm}`, "1i Ω"],
        [r`\ang{2.67}`, "2.67°"],
        [r`\ang{2;3;4}`, "2°3'4\""],
        [r`\ang[angle-mode=arc]{2;3;4}`, "2°3'4\""],
        [r`\ang[angle-mode=decimal]{2.67}`, "2.67°"],
        [r`\ang{-1;;}`, "−1°"],
        [r`\ang{;-2;}`, "−2'"],
        [r`\ang{;;-3}`, "−3\""],
        [r`\sisetup{fill-angle-degrees}\ang{;-2;}`, "−0°2'"],
        [r`\sisetup{fill-angle-degrees}\ang{;;-3}`, "−0°3\""],
        [r`\sisetup{fill-angle-minutes}\ang{-1;;}`, "−1°0'"],
        [r`\sisetup{fill-angle-minutes}\ang{;;-3}`, "−0'3\""],
        [r`\sisetup{fill-angle-seconds}\ang{-1;;}`, "−1°0\""],
        [r`\sisetup{fill-angle-seconds}\ang{;-2;}`, "−2'0\""],
        [r`\qtylist[list-units=repeat]{1;2;3}{\m}`, "1 m, 2 m and 3 m"],
        [r`\qtyproduct[product-mode=phrase]{5 x 100 x 2}{\m}`, "5 m by 100 m by 2 m"],
        [r`\qtyproduct[product-units=bracket-power]{2 x 4}{\metre}`, "(2 × 4) m2"],
        [r`\qtyproduct[product-units=power]{2 x 4}{\metre}`, "2 × 4 m2"],
        [r`\qtyproduct[product-units=bracket-power]{2 x 4 x 5}{\metre\squared\per\second\newton\cubed}`, "(2 × 4 × 5) m6 s−3 N9"],
        [r`\qtylist{2;4;6;8}{\tesla}`, "2 T, 4 T, 6 T and 8 T"],
        [r`\qtylist[list-units=bracket]{2;4;6;8}{\tesla}`, "(2, 4, 6 and 8) T"],
        [r`\qtylist[list-units=single]{2;4;6;8}{\tesla}`, "2, 4, 6 and 8 T"],
        [r`\qtyrange{2}{4}{\degreeCelsius}`, "2 °C to 4 °C"],
        [r`\qtyrange[range-units=bracket]{2}{4}{\degreeCelsius}`, "(2 to 4) °C"],
        [r`\qtyrange[range-units=single]{2}{4}{\degreeCelsius}`, "2 to 4 °C"],
        [r`\si[multi-part-units=brackets]{\J\per\mol\K}`, "J mol−1 K"],
        [r`\SIrange[range-units=repeat]{1}{5}{\m}`, "1 m to 5 m"],
    ])("formats %s", (input: string, expected: string) => {
        expect(text(input)).toBe(expected);
    });

    it.each([
        [r`\num[retain-explicit-plus]{+1e+003}`, "+1 × 10+3"],
        [r`\num[exponent-mode=scientific]{0}`, "0 × 100"],
        [r`\num[scientific-notation=fixed,fixed-exponent=3]{1}`, "0.001 × 103"],
        [r`\num[scientific-notation=engineering]{12345}`, "12.345 × 103"],
        [r`\num[evaluate-expression]{-(3.5e2 / 2) + 1}`, "−174"],
        [r`\num[evaluate-expression]{1.5e+2 - 0.1}`, "149.9"],
        [r`\num[input-open-uncertainty={<},input-close-uncertainty={>}]{1.2<3>}`, "1.2(3)"],
        [r`\num[input-uncertainty-signs={?}]{1.2 ? 0.3}`, "1.2(3)"],
        [r`\num[exponent-product={\times}]{-2e10}`, "−2 × 1010"],
        [r`\numlist{1}`, "1"],
        [r`\numlist{1;2}`, "1 and 2"],
        [r`\numrange[range-phrase-text={ through }]{1}{2}`, "1 through 2"],
        [r`\complexnum{5}`, "5"],
        [r`\complexnum{-i}`, "−i"],
        [r`\complexnum[input-complex-root=k,output-complex-root=j]{1+2k}`, "1 + 2j"],
        [r`\complexnum[complex-mode=polar]{2:0}`, "2∠0°"],
        [r`\complexnum[complex-mode=cartesian]{1-2i}`, "1 − 2i"],
        [r`\complexnum[complex-mode=cartesian,complex-angle-unit=radians]{2:0}`, "2"],
        [r`\ang[angle-mode=decimal]{-1;30;0}`, "−1.5°"],
        [r`\ang[angle-mode=arc]{-1.5}`, "−1°30'0\""],
        [r`\unit[per-mode=symbol]{\per\second}`, "1/s"],
        [r`\unit[per-mode=symbol,sticky-per]{\m\per\s\kg}`, "m/(s kg)"],
        [r`\unit[per-mode=symbol]{kg.m/s^{2}}`, "kg m/s2"],
        [r`\unit[per-mode=symbol]{\metre\per\second\tothe{3}}`, "m/s3"],
        [r`\unit[per-mode=single-symbol]{\m\per\s\per\kg}`, "m s−1 kg−1"],
        [r`\unit[inter-unit-product={\cdot}]{\metre\second}`, "m ⋅ s"],
        [r`\qty[prefix-mode=combine-exponent]{1e3}{\km}`, "1 Mm"],
        [r`\qty[prefix-mode=combine-exponent]{1e3}{\milli\metre}`, "1 m"],
        [r`\qty[prefix-mode=combine-exponent]{1e3}{\kilo\metre}`, "1 Mm"],
        [r`\qty[prefix-mode=combine-exponent]{1e6}{\metre\squared}`, "1 km2"],
        [r`\qty[prefix-mode=extract-exponent]{2}{\km\squared}`, "2 × 106 m2"],
        [r`\qty[prefix-mode=extract-exponent]{2}{\milli\metre\cubed}`, "2 × 10−9 m3"],
        [r`\qty[prefix-mode=extract-exponent]{3}{\km\per\ms}`, "3 × 106 m s−1"],
        [r`\qty[prefix-mode=extract-exponent]{3}{\cm\tothe{1.5}}`, "3 × 10−3 m1.5"],
        [r`\qtyproduct[product-units=single]{2 x 4}{\m}`, "2 × 4 m"],
        [r`\qtyproduct[product-units=bracket]{2 x 4}{\m}`, "(2 × 4) m"],
    ])("handles %s", (expr: string, expected: string) => {
        expect(text(expr)).toBe(expected);
    });

    it.each([
        [r`\qtyrange[per-mode=fraction]{1}{2}{\m\per\s}`, 2],
        [r`\qtyrange[range-units=bracket,per-mode=fraction]{1}{2}{\m\per\s}`, 1],
        [r`\qtyrange[range-units=single,per-mode=fraction]{1}{2}{\m\per\s}`, 1],
        [r`\qtylist[list-units=single,per-mode=fraction]{1;2}{\m\per\s}`, 1],
        [r`\qtylist[list-units=bracket,per-mode=fraction]{1;2}{\m\per\s}`, 1],
        [r`\qtylist[per-mode=fraction]{1;2}{\m\per\s}`, 2],
        [r`\qtyproduct[product-units=power,per-mode=fraction]{2 x 3}{\m\per\s}`, 1],
        [r`\qtyproduct[product-units=bracket-power,per-mode=fraction]{2 x 3}{\m\per\s}`, 1],
        [r`\qtyproduct[product-units=bracket,per-mode=fraction]{2 x 3}{\m\per\s}`, 1],
        [r`\qtyproduct[product-units=single,per-mode=fraction]{2 x 3}{\m\per\s}`, 1],
        [r`\complexqty[per-mode=fraction]{1+i}{\m\per\s}`, 1],
        [r`\qty[parse-numbers=false,per-mode=fraction]{\sqrt{2}}{\m\per\s}`, 1],
    ])("renders the expected number of fractions for %s", (expr: string, count: number) => {
        expect(render(expr, {output: "mathml"}).match(/<mfrac>/g)).toHaveLength(count);
    });

    it.each([
        r`\num{1.2.3}`, r`\num{invalid}`, r`\num[evaluate-expression]{1/0}`,
        r`\num[evaluate-expression]{1+}`, r`\num[evaluate-expression]{(1+2}`,
        r`\num[evaluate-expression]{1..2}`, r`\num[evaluate-expression]{x}`,
        r`\num[exponent-mode=fixed]{1e1000000}`, r`\num[exponent-mode=bad]{1}`,
        r`\num[fixed-exponent=x]{1}`, r`\num[scientific-notation=bad]{1}`,
        r`\num[group-minimum-digits=0]{1}`, r`\num[round-precision=-1]{1}`,
        r`\numproduct[product-mode=bad]{1;2}`, r`\ang[angle-mode=bad]{1}`,
        r`\duration[duration-mode=bad]{1}`, r`\duration{1;two;3}`,
        r`\complexnum[complex-mode=bad]{1}`, r`\complexnum{1:}`, r`\complexnum{1:x}`,
        r`\complexnum{1+ii}`, r`\unit{\kilo}`, r`\unit{\squared}`,
        r`\unit{\tothe{2}}`, r`\unit{m/}`, r`\unit{\m\per\per\s}`,
        r`\DeclareSIUnit\again{\again}\unit{\again}`,
    ])("rejects malformed input %s", (expr: string) => {
        expect(() => render(expr)).toThrow(katex.ParseError);
    });

    it("should render per-mode=symbol using slash notation", function() {
        const markup = render(
            r`\unit[multi-part-units=brackets,per-mode=symbol]{\kJ\per\kg\K}`,
        ).replace(/\u00a0/g, " ");
        expect(markup).toContain("kJ K/kg");
    });

    it("should merge repeated per terms in SI output", function() {
        const markup = render(
            r`\SI[per-mode=symbol]{4180}{\kilo\joule\per\kilogram\per\kelvin}`,
        ).replace(/\u00a0/g, " ");
        expect(markup).toContain("4180 kJ/(kg K)");
    });

    it("should support repeated-symbol and per-symbol options", function() {
        const repeated = render(
            r`\unit[per-mode=repeated-symbol]{\joule\per\mole\per\kelvin}`,
        );
        expect(repeated).toContain("J/mol/K");

        const custom = render(
            r`\unit[per-mode=symbol,per-symbol={\text{ div }},bracket-unit-denominator=false]{\joule\per\mole\per\kelvin}`,
        ).replace(/\u00a0/g, " ");
        expect(custom).toContain("J div mol K");
    });

    it("should support single-symbol and style-specific per-mode", function() {
        const single = render(
            r`\unit[per-mode=single-symbol]{\metre\per\second}`,
        );
        expect(single).toContain("m/s");

        const inline = render(
            r`\unit[display-per-mode=fraction,inline-per-mode=symbol]{\joule\per\mole\per\kelvin}`,
        ).replace(/\u00a0/g, " ");
        expect(inline).toContain("J/(mol K)");

        const display = render(
            r`\unit[display-per-mode=fraction,inline-per-mode=symbol]{\joule\per\mole\per\kelvin}`,
            {displayMode: true},
        );
        expect(display).toContain("<mfrac>");
    });

    it("should render real fractions for qty-like commands", function() {
        const si = render(
            r`\SI[per-mode=fraction]{4180}{\kilo\joule\per\kilogram\per\kelvin}`,
        );
        expect(si).toContain("<mfrac>");
        expect(si).not.toContain("---");

        const qty = render(
            r`\qty[per-mode=fraction]{20}{\joule\per\mole\per\kelvin}`,
        );
        expect(qty).toContain("<mfrac>");
        expect(qty).not.toContain("---");

        const scopedPer = render(
            r`\SI[per-mode=fraction]{4180}{\kilo\joule\per\kilogram\per\kelvin\per\newton\second}`,
        );
        expect(scopedPer).toContain("<mfrac>");
        expect(scopedPer).toContain("kJ\u00a0s");
        expect(scopedPer).toContain("kg\u00a0K\u00a0N");
    });

    it("should avoid dashed fallback in non-fraction-builder paths", function() {
        const list = render(
            r`\qtylist[per-mode=fraction]{2;4;6}{\joule\per\mole\per\kelvin}`,
        );
        expect(list).toContain("<mfrac>");
        expect(list).not.toContain("---");

        const product = render(
            r`\qtyproduct[per-mode=fraction]{2 x 4}{\joule\per\mole\per\kelvin}`,
        );
        expect(product).toContain("<mfrac>");
        expect(product).not.toContain("---");
    });

    it("should keep trailing positive units in numerator for symbol mode", function() {
        const markup = render(
            r`\SI[per-mode=symbol]{4180}{\metre\per\second\per\newton\kelvin}`,
        );
        expect(markup).toContain("4180 m K/(s N)");
    });

    it("should render raw TeX numbers when parse-numbers=false", function() {
        const num = render(
            r`\num[parse-numbers=false]{\sqrt{2}}`,
            {output: "mathml"},
        );
        expect(num).toContain("<msqrt>");
        expect(num).toContain("<mn>2</mn>");

        const qty = render(
            r`\qty[parse-numbers=false]{\sqrt{3}}{\metre}`,
            {output: "mathml"},
        );
        expect(qty).toContain("<msqrt>");
        expect(qty).toContain("<mn>3</mn>");
        expect(qty).toContain("mathvariant=\"normal\">m");
    });

    it("should support explicit marker/sign/zero retention options", function() {
        expect(render(r`\num{10.}`)).toContain(">10<");
        expect(
            render(
                r`\num[retain-explicit-decimal-marker]{10.}`,
            ),
        ).toContain(">10.<");

        expect(render(r`\num{+345}`)).toContain(">345<");
        expect(
            render(r`\num[retain-explicit-plus]{+345}`),
        ).toContain(">+345<");

        expect(render(r`\num{-0}`)).toContain(">0<");
        expect(
            render(r`\num[retain-negative-zero]{-0}`),
        ).toContain(">−0<");

        expect(render(r`\num{12.3(0)}`)).toContain(">12.3<");
        expect(
            render(r`\num[retain-zero-uncertainty]{12.3(0)}`),
        ).toContain(">12.3(0)<");
    });

    it("should support declared SI units, prefixes, powers, and qualifiers", function() {
        const degree = render(
            String.raw`\DeclareSIUnit[quantity-product={}]{\degree}{\text{\textdegree}}\qty{3.1415}{\degree}`,
        );
        expect(degree).toContain("3.1415°");

        const degreeOverride = render(
            String.raw`\DeclareSIUnit[quantity-product={}]{\degree}{\text{\textdegree}}\qty[quantity-product={x}]{67890}{\degree}`,
        );
        expect(degreeOverride).toContain("67");
        expect(degreeOverride).toContain("890x°");

        const prefixed = render(
            String.raw`\DeclareSIPrefix\mykilo{k}{3}\unit{\mykilo\gram}`,
        );
        expect(prefixed).toContain("kg");

        const powers = render(
            String.raw`\DeclareSIPower\quartic\tothefourth{4}\unit{\kilogram\tothefourth}\ \unit{\quartic\metre}`,
            {output: "mathml"},
        );
        expect(powers).toContain("<mn>4</mn>");

        const qualified = render(
            String.raw`\DeclareSIQualifier\polymer{pol}\DeclareSIQualifier\catalyst{cat}\qty{1.234}{\gram\polymer\per\mole\catalyst\per\hour}`,
            {output: "mathml"},
        );
        expect(qualified).toContain("pol");
        expect(qualified).toContain("cat");
    });

    it("should keep declared qualifiers in denominator units", function() {
        const markup = render(
            String.raw`\DeclareSIQualifier\cat{cat}\unit[per-mode=symbol]{\gram\per\mole\cat\per\hour}`,
        );
        expect(markup).toContain("g/(");
        expect(markup).toContain("h)");
        expect(markup).toContain("cat");
        expect(markup).not.toMatch(/g(?:\u00a0| )cat/u);
    });

    it("should allow declared unit literal symbols when literals are forbidden", function() {
        const markup = render(
            String.raw`\sisetup{forbid-literal-units=true}\DeclareSIUnit\foo{f}\unit{\foo}`,
        );
        expect(markup).toContain(">f<");
    });

    it("should parse literal siunitx unit syntax with ., ~, _ and ^", function() {
        const one = render(
            String.raw`\unit{kg.m/s^2}`,
            {output: "mathml"},
        );
        expect(one).toContain("kg");
        expect(one).toContain("m");
        expect(one).toContain("s");
        expect(one).toContain("<msup>");
        expect(one).toContain("<mn>2</mn>");

        const two = render(
            String.raw`\unit{g_{polymer}~mol_{cat}.s^{-1}}`,
            {output: "mathml"},
        );
        expect(two).toContain("polymer");
        expect(two).toContain("cat");
        expect(two).toContain("<msub>");
        expect(two).toContain("−");
        expect(two).not.toContain("nobreakspace");
    });

    it("should evaluate expressions when enabled", function() {
        const direct = render(
            r`\qty[evaluate-expression]{2 + 4 * 3}{\joule}`,
        );
        expect(direct).toContain("14");
        expect(direct).toContain("J");

        const wrapped = render(
            r`\qty[evaluate-expression,expression={10 * (#1)}]{2 + 4 * 3}{\joule}`,
        );
        expect(wrapped).toContain("140");
        expect(wrapped).toContain("J");
    });

    it("should support exponent-mode formatting options", function() {
        const scientific = render(
            r`\num[exponent-mode=scientific]{0.0100}`,
            {output: "mathml"},
        );
        expect(scientific).toContain("<mn>1.00</mn>");
        expect(scientific).toContain("<mn>10</mn>");
        expect(scientific).toContain("−");
        expect(scientific).toContain("<mn>2</mn>");

        const engineering = render(
            r`\num[exponent-mode=engineering]{0.0100}`,
            {output: "mathml"},
        );
        expect(engineering).toContain("<mn>10.0</mn>");
        expect(engineering).toContain("<mn>10</mn>");
        expect(engineering).toContain("−");
        expect(engineering).toContain("<mn>3</mn>");

        const fixed = render(
            r`\num[exponent-mode=fixed,fixed-exponent=2]{1200}`,
            {output: "mathml"},
        );
        expect(fixed).toContain("<mn>12.00</mn>");
        expect(fixed).toContain("<mn>10</mn>");
        expect(fixed).toContain("<mn>2</mn>");

        const removeSci = render(
            r`\num[exponent-mode=fixed,fixed-exponent=0]{1.23e4}`,
            {output: "mathml"},
        );
        expect(removeSci).toContain("<mn>12</mn>");
        expect(removeSci).toContain("<mn>300</mn>");
        expect(removeSci).not.toContain("10");
    });

    it("should support custom input-digits tokens", function() {
        const piDigits = render(
            r`\sisetup{input-digits = 0123456789\pi}\num{4\pi e-7}`,
            {output: "mathml"},
        );
        expect(piDigits).toContain("<mn>4</mn>");
        expect(piDigits).toContain("π");
        expect(piDigits).toContain("<mn>10</mn>");
        expect(piDigits).toContain("−");
        expect(piDigits).toContain("<mn>7</mn>");

        const dotsDigits = render(
            r`\sisetup{input-digits = 0123456789\dots}\qty{0,4066\dots}{\metre\squared}`,
            {output: "mathml"},
        );
        expect(dotsDigits).toContain("<mn>0.406</mn>");
        expect(dotsDigits).toContain("<mn>6</mn>");
        expect(dotsDigits).toContain("…");
        expect(dotsDigits).toContain("mathvariant=\"normal\">m");
        expect(dotsDigits).toContain("<mn>2</mn>");
    });

    it("should render \\of qualifiers as subscripts", function() {
        const qualifier = render(
            r`\unit[per-mode=symbol]{\kilogram\of{pol}\per\mole\of{cat}\per\hour}`,
        );
        expect(qualifier).toContain("<msub>");
        expect(qualifier).toContain("pol");
        expect(qualifier).toContain("cat");
    });

    it("should align power and qualifier on same unit base", function() {
        const qualifierPower = render(
            r`\unit[per-mode=symbol]{\kilogram\of{pol}\squared\per\mole\of{cat}\per\hour}`,
            {output: "mathml"},
        );
        expect(qualifierPower).toContain("<msub>");
        expect(qualifierPower).toContain("mathvariant=\"normal\">k");
        expect(qualifierPower).toContain("mathvariant=\"normal\">g");
        expect(qualifierPower).toContain("pol");
        expect(qualifierPower).toContain("<msubsup>");
        expect(qualifierPower).toContain("<mn>2</mn>");
    });

    it("should support bracket qualifier mode", function() {
        const qualifierBracket = render(
            r`\unit[qualifier-mode=bracket]{\kilogram\of{pol}\mole\of{cat}}`,
        );
        expect(qualifierBracket).toContain("kg(pol)");
        expect(qualifierBracket).toContain("mol(cat)");
    });

    it("should support \\tothe and sqrt-half power option", function() {
        const explicitPower = render(
            r`\unit{\Hz\tothe{0.5}}`,
        );
        expect(explicitPower).toContain("<msup>");
        expect(explicitPower).toContain("0.5");

        const explicitPowerComma = render(
            r`\unit[output-decimal-marker={,}]{\Hz\tothe{0.5}}`,
        );
        expect(explicitPowerComma).toContain("<msup>");
        expect(explicitPowerComma).toContain("0,5");

        const explicitPowerFraction = render(
            r`\unit{\Hz\tothe{1/2}}`,
        );
        expect(explicitPowerFraction).toContain("<msup>");
        expect(explicitPowerFraction).toContain("<mfrac>");

        const sqrtPower = render(
            r`\unit[power-half-as-sqrt]{\Hz\tothe{0.5}}`,
        );
        expect(sqrtPower).toContain("<msqrt>");

        const sqrtPowerComma = render(
            r`\unit[power-half-as-sqrt]{\Hz\tothe{0,5}}`,
        );
        expect(sqrtPowerComma).toContain("<msqrt>");

        const sqrtPowerFraction = render(
            r`\unit[power-half-as-sqrt]{\Hz\tothe{1/2}}`,
        );
        expect(sqrtPowerFraction).toContain("<msqrt>");

        const disabledLocal = render(
            r`\unit[power-half-as-sqrt=false]{\Hz\tothe{0.5}}`,
        );
        expect(disabledLocal).toContain("<msup>");
        expect(disabledLocal).toContain("0.5");
        expect(disabledLocal).not.toContain("<msqrt>");

        const disabledAfterSetup = render(
            r`\sisetup{power-half-as-sqrt}\unit[power-half-as-sqrt=false]{\Hz\tothe{0.5}}`,
        );
        expect(disabledAfterSetup).toContain("<msup>");
        expect(disabledAfterSetup).toContain("0.5");
        expect(disabledAfterSetup).not.toContain("<msqrt>");

        const disabledFraction = render(
            r`\unit[power-half-as-sqrt=false]{\Hz\tothe{1/2}}`,
        );
        expect(disabledFraction).toContain("<msup>");
        expect(disabledFraction).toContain("<mfrac>");
        expect(disabledFraction).not.toContain("<msqrt>");

        const fractionThenQualifier = render(
            r`\unit{\kilogram\tothe{1/2}\of{pol}}`,
        );
        expect(fractionThenQualifier).toContain("<msubsup>");
        expect(fractionThenQualifier).toContain("<mfrac>");
        expect(fractionThenQualifier).not.toContain("__SIQ__");
    });

    it("scales the extracted exponent by a fractional unit power", () => {
        const math = render(r`\qty[prefix-mode=extract-exponent]{3}{\cm\tothe{1/2}}`, {output: "mathml"});
        expect(math).toContain('<msup><mn>10</mn><mrow><mi mathvariant="normal">−</mi><mn>1</mn></mrow></msup>');
        expect(math).toContain('<mfrac><mn>1</mn><mn>2</mn></mfrac>');
    });

    it("should support prefix-mode transformations", function() {
        const combine = render(
            r`\qty[prefix-mode=combine-exponent]{1e3}{\metre\second}`,
            {output: "mathml"},
        );
        expect(combine).toContain(
            "mathvariant=\"normal\">k</mi><mi mathvariant=\"normal\">m",
        );
        expect(combine).toContain("s");

        const extractKg = render(
            r`\qty[prefix-mode=extract-exponent]{7.5}{\gram}`,
            {output: "mathml"},
        );
        expect(extractKg).toContain(
            "mathvariant=\"normal\">k</mi><mi mathvariant=\"normal\">g",
        );

        const extractG = render(
            r`\qty[prefix-mode=extract-exponent,extract-mass-in-kilograms=false]{7.5}{\gram}`,
            {output: "mathml"},
        );
        expect(extractG).toContain("<mn>7.5</mn>");
        expect(extractG).toContain("mathvariant=\"normal\">g");
    });

    it("should normalize uncertainty sign input to bracket form", function() {
        const bracket = render(r`\num{9.99(9)}`);
        expect(bracket).toContain("9.99(9)");

        const plusMinus = render(r`\num{9.99 +- 0.09}`);
        expect(plusMinus).toContain("9.99(9)");

        const pmCommand = render(r`\num{9.99 \pm 0.09}`);
        expect(pmCommand).toContain("9.99(9)");

        const integerBase = render(r`\num{123 +- 4.5}`);
        expect(integerBase).toContain("123.0(45)");

        const decimalBase = render(r`\num{12.3 +- 6}`);
        expect(decimalBase).toContain("12.3(60)");
    });

    it("should support asymmetric compact uncertainties", function() {
        const compactInteger = render(
            r`\num{10.56(12:34)}`,
            {output: "mathml"},
        );
        expect(compactInteger).toContain("<msubsup>");
        expect(compactInteger).toContain("<mn>10.56</mn>");
        expect(compactInteger).toContain("<mn>0.12</mn>");
        expect(compactInteger).toContain("<mn>0.34</mn>");

        const compactDecimal = render(
            r`\num{123.4(4.6:7.8)}`,
            {output: "mathml"},
        );
        expect(compactDecimal).toContain("<msubsup>");
        expect(compactDecimal).toContain("<mn>123.4</mn>");
        expect(compactDecimal).toContain("<mn>4.6</mn>");
        expect(compactDecimal).toContain("<mn>7.8</mn>");
    });

    it("should support multiple symmetric and mixed uncertainties", function() {
        const compactByDefault = render(
            r`\num{6.45(2)(3:4)}`,
        );
        expect(compactByDefault).toContain("6.45(2)(3:4)");

        const compactLongDefault = render(
            r`\num{123.4 \pm 1.2 \pm 4.5}`,
        );
        expect(compactLongDefault).toContain("123.4(12)(45)");

        const multipleShort = render(
            r`\num[separate-uncertainty=true]{123.4(12)(45)}`,
            {output: "mathml"},
        );
        expect(multipleShort).toContain("<mn>123.4</mn>");
        expect(multipleShort).toContain("±");
        expect(multipleShort).toContain("<mn>1.2</mn>");
        expect(multipleShort).toContain("<mn>4.5</mn>");

        const multipleLong = render(
            r`\num[separate-uncertainty=true]{123.4 \pm 1.2 \pm 4.5}`,
            {output: "mathml"},
        );
        expect(multipleLong).toContain("<mn>123.4</mn>");
        expect(multipleLong).toContain("±");
        expect(multipleLong).toContain("<mn>1.2</mn>");
        expect(multipleLong).toContain("<mn>4.5</mn>");

        const mixedA = render(
            r`\num[separate-uncertainty=true]{10.56(1:2)(3)}`,
            {output: "mathml"},
        );
        expect(mixedA).toContain("<msubsup>");
        expect(mixedA).toContain("<mn>10.56</mn>");
        expect(mixedA).toContain("<mn>0.01</mn>");
        expect(mixedA).toContain("<mn>0.02</mn>");
        expect(mixedA).toContain("±");
        expect(mixedA).toContain("<mn>0.03</mn>");

        const mixedB = render(
            r`\num[separate-uncertainty=true]{6.45(2)(3:4)}`,
            {output: "mathml"},
        );
        expect(mixedB).toContain("<msubsup>");
        expect(mixedB).toContain("<mn>6.45</mn>");
        expect(mixedB).toContain("<mn>0.03</mn>");
        expect(mixedB).toContain("<mn>0.04</mn>");
        expect(mixedB).toContain("±");
        expect(mixedB).toContain("<mn>0.02</mn>");
        expect(mixedB.indexOf("<mn>0.02</mn>")).toBeLessThan(
            mixedB.indexOf("<mn>0.03</mn>"),
        );
    });
});
