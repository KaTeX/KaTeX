import defineFunction from "../defineFunction";
import {makeSpan, makeVList} from "../buildCommon";
import {isCharacterBox} from "../utils";
import {hasHtmlDomChildren, SymbolNode} from "../domTree";
import {MathNode} from "../mathMLTree";
import {stretchyEnclose} from "../stretchy";
import {makeEm} from "../units";
import Style from "../Style";

import * as html from "../buildHTML";
import * as mml from "../buildMathML";
import type {HtmlDomNode} from "../domTree";
import type {StyleInterface} from "../Style";

// By default, the cancel package sets the value in \textstyle if the expression
// is in \displaystyle. Otherwise, the value is one size smaller.
const valueStyle = (style: StyleInterface): StyleInterface =>
    style.size === Style.DISPLAY.size ? Style.TEXT : style.sup();

// The cancel package gives an expression a steeper arrow if it is at least as
// tall as it is wide. The height has a lower limit of 4pt. This takes the HTML
// node of a single character, since we do not know the width of other nodes.
const isTallCharacter = (node: HtmlDomNode): boolean => {
    while (hasHtmlDomChildren(node) && node.children.length === 1) {
        node = node.children[0];
    }
    return node instanceof SymbolNode &&
        Math.max(node.height + node.depth, 0.4) >= node.width + node.italic;
};

// \cancelto{value}{expression}, from the LaTeX cancel package, draws a diagonal
// arrow through the expression and writes the value at the tip of the arrow.
defineFunction({
    type: "cancelto",
    names: ["\\cancelto"],
    numArgs: 2,

    handler({parser}, args) {
        return {
            type: "cancelto",
            mode: parser.mode,
            to: args[0],
            body: args[1],
        };
    },

    htmlBuilder(group, options) {
        const inner = makeSpan(
            [], [html.buildGroup(group.body, options)], options);
        // Like \cancel, assume that anything but a single character is wide.
        const tall = isCharacterBox(group.body) && isTallCharacter(inner);

        // The distances by which the arrow extends beyond the expression, and
        // the position of the value's baseline relative to the arrow's tip.
        // These approximate the output of LaTeX at a font size of 10pt.
        const leftPad = tall ? 0 : 0.15;
        const rightPad = tall ? 0.1 : 0.4;
        const topPad = tall ? 0.4 : 0.2;
        const bottomPad = tall ? 0.2 : 0;
        const valueRaise = tall ? 0.15 : -0.05;
        const valueRight = tall ? -0.05 : 0.1;

        if (leftPad) {
            inner.style.paddingLeft = makeEm(leftPad);
        }
        inner.style.paddingRight = makeEm(rightPad);

        const arrow = stretchyEnclose(
            inner, "cancelto", topPad, bottomPad, options);

        // Like the arrow, the value overlaps what follows, as in \mathrlap.
        const valueOptions = options.havingStyle(valueStyle(options.style));
        const value = makeSpan([], [html.buildGroup({
            type: "lap",
            mode: group.mode,
            alignment: "rlap",
            body: group.to,
        }, valueOptions, options)], options);
        value.style.marginRight = makeEm(-valueRight);
        // Raise a deep value, such as a fraction, above the tip of the arrow.
        // ref: cancel package: \boxmaxdepth.5\p@
        const valueShift = inner.height + topPad + valueRaise +
            Math.max(0, value.depth - 0.05);

        const vlist = makeVList({
            positionType: "individualShift",
            children: [
                {type: "elem", elem: inner, shift: 0},
                {
                    type: "elem",
                    elem: arrow,
                    shift: inner.depth + bottomPad,
                    wrapperClasses: ["svg-align"],
                },
                {
                    type: "elem",
                    elem: value,
                    shift: -valueShift,
                    wrapperStyle: {textAlign: "right"},
                },
            ],
        }, options);

        // Like \cancel, neither the arrow nor the value affects the horizontal
        // spacing. Unlike \cancel, they do add their height to the expression.
        const node = makeSpan(["mord"], [vlist], options);
        if (leftPad) {
            node.style.marginLeft = makeEm(-leftPad);
        }
        node.style.marginRight = makeEm(-rightPad);
        return node;
    },

    mathmlBuilder(group, options) {
        const node = new MathNode(
            "menclose", [mml.buildGroup(group.body, options)]);
        // Renderers that do not support the arrows can still draw the strike.
        node.setAttribute(
            "notation", "updiagonalstrike updiagonalarrow northeastarrow");

        // Unlike in HTML, the value takes up space. Without the arrow, which
        // some browsers do not draw, it would collide with what follows.
        const valueOptions = options.havingStyle(valueStyle(options.style));
        return new MathNode(
            "msup", [node, mml.buildGroup(group.to, valueOptions)]);
    },
});
