/**
 * @jest-environment jsdom
 */
import {compile} from "sass";
import katex from "../katex";
import {r} from "./helpers";

describe("Forced colors", () => {
    const style = document.createElement("style");
    style.textContent = compile("src/styles/katex.scss").css;
    document.head.appendChild(style);

    const rules = Array.from(style.sheet!.cssRules);
    const media = rules.find((rule): rule is CSSMediaRule =>
        rule instanceof CSSMediaRule &&
        rule.conditionText === "(forced-colors: active)")!;

    // jsdom doesn't apply forced colors. Check the compiled selectors against
    // rendered math and the declarations that must override inline styles.
    const forcedRules = (Array.from(media.cssRules) as CSSStyleRule[])
        .filter(rule => rule instanceof CSSStyleRule);
    const activeText = "var(--katex-contrast-color, ActiveText)";
    const colorRule = (value: string) =>
        forcedRules.find(rule => rule.style.color === value)!;
    const importantRule = (property: string, value: string) => {
        const rule = forcedRules.find(({style}) =>
            style.getPropertyValue(property) === value);
        expect(rule?.style.getPropertyPriority(property)).toBe("important");
        return rule!;
    };
    // An element matches when any rule declaring the property and value does.
    const matching = (math: HTMLElement, property: string, value: string) => {
        const selectors = forcedRules
            .filter(({style}) => style.getPropertyValue(property) === value)
            .map(rule => rule.selectorText);
        return Array.from(math.querySelectorAll(selectors.join(", ")));
    };
    const renderTrusted = (tex: string) => {
        const math = document.createElement("div");
        katex.render(tex, math, {trust: true, strict: false});
        return math;
    };

    it("should keep the legacy adjustment for IE", () => {
        const legacy = rules.find((rule): rule is CSSStyleRule =>
            rule instanceof CSSStyleRule && rule.selectorText === ".katex *")!;
        const property = "-ms-high-contrast-adjust";
        expect(legacy.style.getPropertyValue(property)).toBe("none");
        expect(legacy.style.getPropertyPriority(property)).toBe("important");
    });

    it("should give the formula a single background", () => {
        const root = forcedRules.find(rule => rule.selectorText === ".katex")!;
        expect(root.style.getPropertyValue("forced-color-adjust")).toBe("none");
        expect(root.style.color).toBe("CanvasText");
        expect(root.style.getPropertyValue("background-color")).toBe("Canvas");

        const children = importantRule("background-color", "transparent");
        expect(children.selectorText).toBe(".katex *");
        expect(children.style.getPropertyValue("forced-color-adjust")).toBe("none");
        expect(children.style.color).toBe("inherit");
    });

    it("should preserve background images and clear ordinary fills", () => {
        const math = document.createElement("div");
        katex.render(r`\htmlStyle{background-image:url(x.png)}{x}
            \htmlStyle{--background-color:red}{y}
            \htmlStyle{background-color:red}{z}`, math, {trust: true, strict: false});
        const clear = importantRule("background-color", "transparent");
        expect(math.querySelectorAll(".enclosing")).toHaveLength(3);
        expect(math.querySelector("[style*='background-image']")!
            .matches(clear.selectorText)).toBe(true);
        for (const {style} of forcedRules) {
            expect(style.getPropertyValue("background")).toBe("");
        }
        const image = math.querySelector("[style*='background-image']")!;
        expect(matching(math, "background-image", "none")).not.toContain(image);
        const highlight = importantRule("background-color", "Highlight");
        expect(math.querySelector(highlight.selectorText)).toBeNull();
        expect(math.querySelector(colorRule("HighlightText").selectorText)).toBeNull();
    });

    it("should use link colors only for HTML anchors and respect explicit colors", () => {
        const math = document.createElement("div");
        katex.render(r`\href{https://example.com}{x}\url{https://example.com}
            \textcolor{red}{\href{https://example.com}{y}}`, math, {trust: true});
        const link = colorRule("var(--katex-contrast-color, LinkText)");
        const visited = colorRule("var(--katex-contrast-color, VisitedText)");
        const anchors = math.querySelectorAll("a[href]");
        expect(anchors).toHaveLength(3);
        expect(math.querySelectorAll(link.selectorText)).toEqual(anchors);
        // Browsers hide visited state from selector queries.
        expect(visited.selectorText).toBe(link.selectorText + ":visited");
        expect(link.style.getPropertyPriority("color")).toBe("");
        expect(visited.style.getPropertyPriority("color")).toBe("");
        const explicit = importantRule("color", activeText);
        expect(anchors[2].matches(explicit.selectorText)).toBe(true);
        const inherit = colorRule("inherit");
        for (const anchor of [anchors[0], anchors[1]]) {
            expect(anchor.matches(explicit.selectorText)).toBe(false);
            expect(anchor.firstElementChild!.matches(inherit.selectorText)).toBe(true);
        }
    });

    describe.each(["render", "renderToString"])("%s", (method: string) => {
        const render = (tex: string) => {
            const math = document.createElement("div");
            if (method === "render") {
                katex.render(tex, math, {});
            } else {
                math.innerHTML = katex.renderToString(tex, {});
            }
            return math;
        };

        it("should highlight filled boxes and their padded content", () => {
            const math = render(r`\colorbox{aqua}{a}\fcolorbox{red}{blue}{\textcolor{lime}{b}}
                \fcolorbox{transparent}{yellow}{c}`);
            const background = importantRule("background-color", "Highlight");
            const boxes = ".colorbox, .fcolorbox, mpadded[mathbackground]";
            expect(math.querySelectorAll(background.selectorText))
                .toEqual(math.querySelectorAll(boxes));

            const foreground = importantRule("color", "HighlightText");
            expect(foreground.style.getPropertyValue("--katex-contrast-color"))
                .toBe("HighlightText");
            expect(matching(math, "color", "HighlightText"))
                .toEqual(Array.from(math.querySelectorAll(boxes + ", .boxpad")));

            // Browsers without :has() drop only the rule for the padded content.
            const plain = forcedRules.filter(rule =>
                rule.style.color === "HighlightText" &&
                !rule.selectorText.includes(":has("));
            expect(plain).toHaveLength(1);
            expect(math.querySelectorAll(plain[0].selectorText))
                .toEqual(math.querySelectorAll(boxes));
        });

        it("should leave unfilled boxes and their content unhighlighted", () => {
            const math = render(r`\fbox{a}\fcolorbox{red}{transparent}{b}
                \colorbox{transparent}{c}`);
            const background = importantRule("background-color", "Highlight");
            expect(math.querySelector(background.selectorText)).toBeNull();
            expect(math.querySelector(colorRule("HighlightText").selectorText)).toBeNull();
        });

        it("should preserve transparent and phantom frames", () => {
            const math = render(r`\fcolorbox{transparent}{yellow}{x}
                \fcolorbox{red}{transparent}{y}\phantom{\fbox{z}}`);
            const border = importantRule("border-color", "currentColor");
            for (const selector of [".fcolorbox", "mpadded[mathbackground]"]) {
                const frames = math.querySelectorAll(selector);
                expect(frames[0].matches(border.selectorText)).toBe(false);
                expect(frames[1].matches(border.selectorText)).toBe(true);
            }
            const phantom = math.querySelector<HTMLElement>(".fbox")!;
            expect(phantom.style.color).toBe("transparent");
            expect(phantom.matches(border.selectorText)).toBe(true);
            expect(phantom.matches(colorRule("HighlightText").selectorText)).toBe(false);
            expect(phantom.matches(colorRule(activeText).selectorText)).toBe(false);
        });

        it("should distinguish text colors from transparent text, boxes and phantoms", () => {
            const math = render(r`\textcolor{red}{y}{\color{green}z}\phantom{x}
                \fcolorbox{red}{yellow}{a}{\color{transparent}b}\textcolor{transparent}{c}`);
            const color = importantRule("color", activeText);
            for (const layer of [".katex-html", ".katex-mathml"]) {
                const colored = math.querySelector(layer)!.querySelectorAll(color.selectorText);
                expect(Array.from(colored, el => el.textContent)).toEqual(["y", "z"]);
            }
            const transparent = colorRule("transparent");
            const hidden = math.querySelectorAll(transparent.selectorText);
            expect(Array.from(hidden, el => el.textContent)).toEqual(["b", "c"]);
        });
    });

    it("should keep filled boxes readable without :has() support", () => {
        const fallback = (Array.from(media.cssRules) as CSSSupportsRule[])
            .find(rule => rule.constructor.name === "CSSSupportsRule" &&
                rule.conditionText === "not selector(:has(*))");
        const inner = Array.from(fallback!.cssRules) as CSSStyleRule[];
        expect(inner).toHaveLength(1);
        expect(inner[0].style.getPropertyValue("background-color"))
            .toBe("transparent");
        expect(inner[0].style.getPropertyPriority("background-color"))
            .toBe("important");
        const math = renderTrusted(
            r`\colorbox{aqua}{a}\fcolorbox{red}{blue}{b}\fbox{c}`);
        expect(math.querySelectorAll(inner[0].selectorText))
            .toEqual(math.querySelectorAll(".colorbox, .fcolorbox"));
    });

    it("should use the box text color for links inside filled boxes", () => {
        const math = renderTrusted(
            r`\colorbox{yellow}{\href{https://example.com}{x}}
            \href{https://example.com}{y}
            \colorbox{transparent}{\href{https://example.com}{z}}
            \fbox{\href{https://example.com}{w}}`);
        const anchors = math.querySelectorAll("a[href]");
        expect(anchors).toHaveLength(4);
        const contrast = matching(math, "--katex-contrast-color", "HighlightText");
        expect(contrast.some(box => box.contains(anchors[0]))).toBe(true);
        for (const anchor of Array.from(anchors).slice(1)) {
            expect(contrast.some(box => box.contains(anchor))).toBe(false);
        }
        const link = colorRule("var(--katex-contrast-color, LinkText)");
        expect(link.style.getPropertyValue("color"))
            .toBe("var(--katex-contrast-color, LinkText)");
    });

    it("should remove gradient backgrounds but keep image backgrounds", () => {
        const math = renderTrusted(
            r`\htmlStyle{background-image:linear-gradient(black,black)}{x}
            \htmlStyle{background:radial-gradient(black,black)}{y}
            \htmlStyle{background-image:url(x.png)}{z}`);
        const none = importantRule("background-image", "none");
        const enclosing = math.querySelectorAll(".enclosing");
        expect(enclosing).toHaveLength(3);
        expect(enclosing[0].matches(none.selectorText)).toBe(true);
        expect(enclosing[1].matches(none.selectorText)).toBe(true);
        expect(enclosing[2].matches(none.selectorText)).toBe(false);
    });

    it("should not skip visible borders because of custom properties or outlines", () => {
        const math = renderTrusted(
            r`\htmlStyle{border:1px solid red;--border-color:transparent}{x}
            \htmlStyle{outline:1px solid transparent;border:1px solid red}{y}
            \htmlStyle{border:1px solid transparent}{z}
            \fcolorbox{transparent}{yellow}{w}`);
        const border = importantRule("border-color", "currentColor");
        const enclosing = math.querySelectorAll(".enclosing");
        expect(enclosing).toHaveLength(3);
        for (const el of Array.from(enclosing)) {
            expect(el.matches(border.selectorText)).toBe(true);
        }
        expect(math.querySelector(".fcolorbox")!.matches(border.selectorText))
            .toBe(false);
    });
});
