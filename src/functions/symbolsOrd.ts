import {defineFunctionBuilders} from "../defineFunction";
import {makeOrd} from "../buildCommon";
import {MathNode} from "../mathMLTree";
import {mathVariantCharacter} from "../wide-character";

import * as mml from "../buildMathML";

import type {TextNode} from "../mathMLTree";
import type {Mode} from "../types";
import type {FontVariant} from "../types/fonts";
import type {ParseNode} from "../types/nodes";

// "mathord" and "textord" ParseNodes created in Parser.js from symbol Groups in
// src/symbols.js.

const defaultVariant: Record<string, string> = {
    "mi": "italic",
    "mn": "normal",
    "mtext": "normal",
};

/**
 * Applies a math variant to a node with a single character. MathML Core only
 * supports mathvariant="normal", so use the Unicode character of the variant.
 * Fall back to the attribute if there is none. In text mode, keep the letters,
 * so that words can still be searched and read aloud.
 */
const setVariant = (
    node: MathNode,
    text: TextNode,
    variant: FontVariant,
    mode: Mode,
): void => {
    if (variant === defaultVariant[node.type]) {
        return;
    }
    const char = mode === "math" && mathVariantCharacter(text.text, variant);
    if (char) {
        text.text = char;
    } else {
        node.setAttribute("mathvariant", variant);
    }
};

defineFunctionBuilders({
    type: "mathord",
    htmlBuilder(group, options) {
        return makeOrd(group, options);
    },
    mathmlBuilder(group: ParseNode<"mathord">, options) {
        const text = mml.makeText(group.text, group.mode, options);
        const node = new MathNode("mi", [text]);

        const variant = mml.getVariant(group, options) || "italic";
        setVariant(node, text, variant, group.mode);
        return node;
    },
});

defineFunctionBuilders({
    type: "textord",
    htmlBuilder(group, options) {
        return makeOrd(group, options);
    },
    mathmlBuilder(group: ParseNode<"textord">, options) {
        const text = mml.makeText(group.text, group.mode, options);
        const variant = mml.getVariant(group, options) || "normal";

        let node;
        if (group.mode === 'text') {
            node = new MathNode("mtext", [text]);
        } else if (/[0-9]/.test(group.text)) {
            node = new MathNode("mn", [text]);
        } else if (group.text === "\\prime") {
            node = new MathNode("mo", [text]);
        } else {
            node = new MathNode("mi", [text]);
        }
        setVariant(node, text, variant, group.mode);

        return node;
    },
});
