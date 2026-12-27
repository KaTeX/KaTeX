import defineFunction from "../defineFunction";
import {makeSpan, makeVList} from "../buildCommon";
import {isCharacterBox} from "../utils";
import {MathNode} from "../mathMLTree";
import {stretchyEnclose} from "../stretchy";
import {makeEm} from "../units";
import Style from "../Style";

import * as html from "../buildHTML";
import * as mml from "../buildMathML";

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
        // As in \cancel, test for a single character as a proxy for a subject
        // that is taller than it is wide. It gets a steeper arrow.
        const isSingleChar = isCharacterBox(group.body);

        // The distances by which the arrow extends beyond the subject, and the
        // height of the value's baseline above the tip of the arrow. These
        // approximate the results of \@cancelto at a font size of 10pt.
        const leftPad = isSingleChar ? 0 : 0.2;
        const rightPad = isSingleChar ? 0.1 : 0.4;
        const topPad = isSingleChar ? 0.4 : 0.2;
        const bottomPad = isSingleChar ? 0.2 : 0;
        const valueRaise = isSingleChar ? 0.15 : -0.05;

        const inner = makeSpan(
            [], [html.buildGroup(group.body, options)], options);
        if (leftPad) {
            inner.style.paddingLeft = makeEm(leftPad);
        }
        inner.style.paddingRight = makeEm(rightPad);

        const arrow = stretchyEnclose(
            inner, "cancelto", topPad, bottomPad, options);

        // By default, the cancel package sets the value in \textstyle if the
        // subject is in \displaystyle. Otherwise, it is one size smaller.
        const valueStyle = options.style.size === Style.DISPLAY.size
            ? Style.TEXT
            : options.style.sup();
        const value = makeSpan(
            ["cancelto-value"],
            [html.buildGroup(
                group.to, options.havingStyle(valueStyle), options)],
            options);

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
                    shift: -(inner.height + topPad + valueRaise),
                    wrapperClasses: ["cancelto-tip"],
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
        return new MathNode("msup", [node, mml.buildGroup(group.to, options)]);
    },
});
