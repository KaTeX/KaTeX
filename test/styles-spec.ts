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
    const forcedRules = Array.from(media.cssRules) as CSSStyleRule[];
    const importantRule = (property: string, value: string) => {
        const rule = forcedRules.find(({style}) =>
            style.getPropertyValue(property) === value);
        expect(rule?.style.getPropertyPriority(property)).toBe("important");
        return rule!;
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
        expect(root.style.background).toBe("Canvas");

        const children = importantRule("background", "transparent");
        expect(children.selectorText).toBe(".katex *");
        expect(children.style.getPropertyValue("forced-color-adjust")).toBe("none");
        expect(children.style.color).toBe("inherit");
        expect(importantRule("border-color", "currentColor").selectorText)
            .toContain(".katex *");
    });

    it("should highlight only the colored boxes and their content", () => {
        const math = document.createElement("div");
        katex.render(r`\colorbox{aqua}{a}\fcolorbox{red}{blue}{\textcolor{lime}{b}}
            \fbox{c}`, math, {output: "html"});
        const background = importantRule("background", "Highlight");
        const boxes = math.querySelectorAll(background.selectorText);
        expect(boxes).toHaveLength(2);
        expect(boxes[0].matches(".colorbox")).toBe(true);
        expect(boxes[1].matches(".fcolorbox")).toBe(true);

        const foreground = importantRule("color", "HighlightText");
        expect(foreground.style.getPropertyValue("--katex-contrast-color"))
            .toBe("HighlightText");
        const content = math.querySelectorAll(foreground.selectorText);
        expect(Array.from(content, el => el.textContent).join("")).toBe("ab");
    });

    it("should distinguish text colors from box colors and phantoms", () => {
        const tex = r`\textcolor{red}{y}{\color{green}z}\phantom{x}
            \fcolorbox{red}{yellow}{a}`;
        const math = document.createElement("div");
        const color = importantRule("color",
            "var(--katex-contrast-color, ActiveText)");
        const colored = () => Array.from(math.querySelectorAll(color.selectorText),
            el => el.textContent);
        katex.render(tex, math, {output: "html"});
        expect(colored()).toEqual(["y", "z"]);
        math.innerHTML = katex.renderToString(tex, {output: "html"});
        expect(colored()).toEqual(["y", "z"]);
    });
});
