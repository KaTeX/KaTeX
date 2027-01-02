import {NonAtoms} from "./atoms";
import ParseError from "./ParseError";
import type {AnyParseNode, NodeType, ParseNode, SymbolParseNode} from "./types/nodes";

/**
 * Asserts that the node is of the given type and returns it with stricter
 * typing. Throws if the node's type does not match.
 */
export function assertNodeType<NODETYPE extends NodeType>(
    node: AnyParseNode | null | undefined,
    type: NODETYPE,
): ParseNode<NODETYPE> {
    if (!node || node.type !== type) {
        throw new Error(
            `Expected node of type ${type}, but got ` +
            (node ? `node of type ${node.type}` : String(node)));
    }

    return node as ParseNode<NODETYPE>;
}

/**
 * Returns the node more strictly typed iff it is of the given type. Otherwise,
 * returns null.
 */
export function assertSymbolNodeType(node: AnyParseNode): SymbolParseNode {
    const typedNode = checkSymbolNodeType(node);
    if (!typedNode) {
        throw new Error(
            `Expected node of symbol group type, but got ` +
            (node ? `node of type ${node.type}` : String(node)));
    }
    return typedNode;
}

/**
 * Returns the node more strictly typed if it is of the given type. Otherwise,
 * returns null.
 */
export function checkSymbolNodeType(node: AnyParseNode): SymbolParseNode | null {
    if (node.type === "atom" || NonAtoms.has(node.type)) {
        return node as SymbolParseNode;
    }
    return null;
}

/**
 * Returns the string spelled out by a group of plain characters, throwing the
 * given ParseError if the group holds anything else. With allowSpaces, a
 * literal space counts as a character; `~` and `\ ` do not.
 */
export function assertCharacterGroup(
    group: ParseNode<"ordgroup">,
    errorMessage: string,
    allowSpaces?: boolean,
): string {
    let text = "";
    for (const node of group.body) {
        if (!isPlainCharacter(node, allowSpaces)) {
            throw new ParseError(errorMessage, group);
        }
        text += node.text;
    }
    return text;
}

export function isPlainCharacter(
    node: AnyParseNode,
    allowSpaces?: boolean,
): node is ParseNode<"textord"> | ParseNode<"spacing"> {
    return node.type === "textord" ||
        (!!allowSpaces && node.type === "spacing" && node.text === " ");
}
