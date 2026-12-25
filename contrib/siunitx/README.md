# siunitx extension

This extension supports a subset of LaTeX's siunitx package. Use `\num` for
numbers, `\unit` for units and `\qty` for quantities. The older `\si` and `\SI`
commands also work.

## Browser

Load the extension after KaTeX and before calling auto-render. Use the same
release for the stylesheet, KaTeX and all extensions.

```html
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.19.1/dist/katex.min.js" integrity="sha384-a1WQdjRj162i159OYq041X6I4K8NenkrI09LlPmiHg0YOb7CR+wJOraXwK9abpnE" crossorigin="anonymous"></script>
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.19.1/dist/contrib/siunitx.min.js" integrity="sha384-yJHt5lXzY+KL+muWwfhiWGrNx0BsfvrWw2KNppH96i6rXhwLimuMq51buUMONV63" crossorigin="anonymous"></script>
```

## Node.js and bundlers

The side-effect import registers the commands on the imported KaTeX instance.

```js
import katex from "katex";
import "katex/contrib/siunitx";

const html = katex.renderToString("\\qty{9.81}{\\metre\\per\\second\\squared}");
```

With CommonJS, use `const katex = require("katex")` followed by
`require("katex/contrib/siunitx")`.

## Settings and declarations

Options in square brackets apply to one command. For example,
`\unit[per-mode=symbol]{\km\per\s}` renders as km/s.
Use `\sisetup` to change defaults for the rest of the current TeX group.
The same scoping rules apply to `\DeclareSIUnit`, `\DeclareSIPrefix`,
`\DeclareSIPower` and `\DeclareSIQualifier`.

To reuse defaults across expressions, render the setup once with
`globalGroup: true` and pass the same `macros` object to subsequent calls.

```js
const macros = {};
katex.renderToString(
    "\\sisetup{output-decimal-marker={,},per-mode=symbol}\\DeclareSIUnit\\widget{wd}",
    {macros, globalGroup: true}
);
katex.renderToString("\\qty{1.5}{\\widget}", {macros}); // 1,5 wd
katex.renderToString("\\qty{3}{\\metre\\per\\second}", {macros}); // 3 m/s
```

Use a separate `macros` object for each independent document or user.
For auto-render, pass the initialized `macros` in the options to
`renderMathInElement`.

## Other commands

- `\numlist{1;2;3}`, `\numproduct{2 x 3}` and `\numrange{1}{5}`
- `\qtylist{1;2;3}{\m}`, `\qtyproduct{2 x 3}{\m}` and `\qtyrange{1}{5}{\s}`
- `\ang{12;34;56}`, `\duration{8;33;36}`, `\complexnum{1+i}` and `\complexqty{1+i}{\ohm}`

The extension supports user-defined macros in arguments and a limited set of
symbols and text wrappers in options. Use `\num[parse-numbers=false]{\sqrt{2}}`
to typeset a number as a KaTeX expression. Table columns and the full set of
siunitx options are outside the supported subset.
