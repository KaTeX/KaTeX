import type {KatexOptions} from "../katex";

declare function renderMathInElement(
    elem: HTMLElement,
    options?: renderMathInElement.RenderMathInElementOptions,
): void;

declare namespace renderMathInElement {
    interface DelimiterSpec {
        left: string;
        right: string;
        display: boolean;
    }

    interface RenderMathInElementOptions extends KatexOptions {
        delimiters?: readonly DelimiterSpec[];
        preProcess?: (math: string) => string;
        /**
         * Lowercase tag names. Elements with any of these tags are skipped
         * along with their subtrees.
         *
         * @default
         * ["script", "noscript", "style", "textarea", "pre", "code", "option"]
         */
        ignoredTags?: readonly string[];
        /**
         * Case-sensitive class names. Elements with any of these classes are
         * skipped along with their subtrees.
         *
         * @default []
         */
        ignoredClasses?: readonly string[];
        /**
         * Specifies whether to skip an element and its subtree. Called on the
         * root element and every descendant not otherwise ignored, including
         * SVG and MathML elements.
         */
        ignoreElement?: (elem: Element) => boolean;
        errorCallback?: (msg: string, err: Error) => void;
    }
}

export = renderMathInElement;
