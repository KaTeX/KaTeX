import buildMathMLOrig from "../src/buildMathML";
import parseTreeOrig from "../src/parseTree";
import Options from "../src/Options";
import Settings from "../src/Settings";
import Style from "../src/Style";

// TODO(ts)
const buildMathML: any = buildMathMLOrig;
const parseTree: any = parseTreeOrig;

const getMathML = function(expr: any, settings: any = new Settings()) {
    let startStyle = Style.TEXT;
    if (settings.displayMode) {
        startStyle = Style.DISPLAY;
    }

    // Setup the default options
    const options = new Options({
        style: startStyle,
        maxSize: Infinity,
        minRuleThickness: 0,
        strict: "warn",
    });

    const built = buildMathML(parseTree(expr, settings), expr, options,
        settings.displayMode);

    // Strip off the surrounding <span>
    return built.children[0].toMarkup();
};

describe("A MathML builder", function() {
    it('should generate the right types of nodes', () => {
        expect(getMathML("\\sin{x}+1\\;\\text{a}")).toMatchSnapshot();
    });

    it('should concatenate digits into single <mn>', () => {
        expect(getMathML("\\sin{\\alpha}=0.34=.34^1")).toMatchSnapshot();
        expect(getMathML("1{,}000{,}000")).toMatchSnapshot();
    });

    it('should make prime operators into <mo> nodes', () => {
        expect(getMathML("f'")).toMatchSnapshot();
    });

    it('should generate <mphantom> nodes for \\phantom', () => {
        expect(getMathML("\\phantom{x}")).toMatchSnapshot();
    });

    it('should use <munderover> for large operators', () => {
        expect(getMathML("\\displaystyle\\sum_a^b")).toMatchSnapshot();
    });

    it('should use <msupsub> for integrals', () => {
        expect(getMathML("\\displaystyle\\int_a^b + " +
            "\\oiint_a^b + \\oiiint_a^b")).toMatchSnapshot();
    });

    it('should use <msupsub> for regular operators', () => {
        expect(getMathML("\\textstyle\\sum_a^b")).toMatchSnapshot();
    });

    it("should output \\limsup_{x \\rightarrow \\infty} correctly in " +
            "\\textstyle", () => {
        const mathml = getMathML("\\limsup_{x \\rightarrow \\infty}");
        expect(mathml).toMatchSnapshot();
    });

    it("should output \\limsup_{x \\rightarrow \\infty} in " +
            "displaymode correctly", () => {
        const settings = new Settings({displayMode: true});
        const mathml = getMathML("\\limsup_{x \\rightarrow \\infty}", settings);
        expect(mathml).toMatchSnapshot();
    });

    it("should keep a plain \\operatorname in a single <mi>", () => {
        expect(getMathML("\\operatorname{sin}")).toContain(
            '<mi mathvariant="normal">sin</mi><mo>\u2061</mo>');
    });

    it("should use <mrow> instead of <mi> for nested content in " +
            "\\operatorname", () => {
        const settings = new Settings({displayMode: true});
        const G = '<mi mathvariant="normal">G</mi>';
        const L = '<mi mathvariant="normal">L</mi>';
        const GL2 = `<mrow>${G}<msub>${L}<mn>2</mn></msub></mrow>` +
            "<mo>\u2061</mo>";

        expect(getMathML("\\operatorname{GL_2}")).toContain(GL2);
        expect(getMathML("\\operatorname{GL^2}")).toContain(
            `<mrow>${G}<msup>${L}<mn>2</mn></msup></mrow><mo>\u2061</mo>`);
        expect(getMathML("\\operatorname{\\frac G L}")).toContain(
            `<mrow><mfrac>${G}${L}</mfrac><mo>\u2061</mo></mrow>`);
        expect(getMathML("\\operatorname{GL_2}^3")).toContain(
            `<msup><mrow>${GL2}</mrow><mn>3</mn></msup>`);
        expect(getMathML("\\operatorname*{GL_2}_3", settings)).toContain(
            `<munder><mrow>${GL2}</mrow><mn>3</mn></munder>`);
    });

    it("should not add space around operators in \\operatorname", () => {
        expect(getMathML("\\operatorname{co-GL_2}")).toContain(
            '<mi mathvariant="normal">-</mi>');
        expect(getMathML("\\operatorname{co-GL}")).toContain(
            '<mi mathvariant="normal">co-GL</mi>');
        expect(getMathML("\\operatorname{PSL(2,7^2)}")).toContain(
            '<mn>2</mn><mi mathvariant="normal">,</mi>' +
            "<msup><mn>7</mn><mn>2</mn></msup>");
    });

    it("should not treat \\ldotp as a decimal point in \\operatorname", () => {
        expect(getMathML("\\operatorname{F1\\ldotp 2^3}")).toContain(
            '<mn>1</mn><mo separator="true" lspace="0em" rspace="0em">.</mo>' +
            "<msup><mn>2</mn><mn>3</mn></msup>");
        expect(getMathML("\\operatorname{F1.2^3}")).toContain(
            "<msup><mn>1.2</mn><mn>3</mn></msup>");
    });

    it("should keep the space of \\mathbin and \\mathrel in \\operatorname", () => {
        expect(getMathML("\\operatorname{GL_2\\mathbin{+}R}")).toContain(
            '<mo lspace="0.22em" rspace="0.22em">+</mo>');
        expect(getMathML("\\operatorname{GL_2\\mathrel{+}R}")).toContain(
            "<mo>+</mo>");
    });

    it("should not put the <mover> of \\varlimsup inside <mi>", () => {
        const mathml = getMathML("\\varlimsup_n");
        expect(mathml).toContain("<msub><mrow><mover");
        expect(mathml).not.toContain('<mi mathvariant="normal"><m');
    });

    it('should use <mpadded> for raisebox', () => {
        expect(getMathML("\\raisebox{0.25em}{b}")).toMatchSnapshot();
    });

    it('should wrap \\vcenter in <mrow> inside relation operators', () => {
        const mathml = getMathML("\\mathrel{\\vcenter{\\frac{a}{b}}}");
        expect(mathml).toContain("<mo><mrow><mpadded");
        expect(mathml).not.toContain("<mo><mpadded");
    });

    it('should size delimiters correctly', () => {
        expect(getMathML("(M) \\big(M\\big) \\Big(M\\Big) \\bigg(M\\bigg)" +
        " \\Bigg(M\\Bigg)")).toMatchSnapshot();
    });

    it('should use <menclose> for colorbox', () => {
        expect(getMathML("\\colorbox{red}{b}")).toMatchSnapshot();
    });

    it('should build the CD environment properly', () => {
        const displaySettings = new Settings({displayMode: true, strict: false});
        const mathml = getMathML("\\begin{CD} A @>a>> B\\\\ @VVbV @VVcV\\\\" +
            " C @>d>> D \\end{CD}", displaySettings);
        expect(mathml).toMatchSnapshot();
    });

    it('should set href attribute for href appropriately', () => {
        expect(
            getMathML("\\href{http://example.org}{\\alpha}", new Settings({trust: true})),
        ).toMatchSnapshot();
        expect(getMathML("p \\Vdash \\beta \\href{http://example.org}{+ \\alpha} \\times \\gamma"));
    });

    it('should render mathchoice as if there was nothing', () => {
        const cmd = "\\sum_{k = 0}^{\\infty} x^k";
        expect(getMathML(`\\displaystyle\\mathchoice{${cmd}}{T}{S}{SS}`))
            .toMatchSnapshot();
        expect(getMathML(`\\mathchoice{D}{${cmd}}{S}{SS}`))
            .toMatchSnapshot();
        expect(getMathML(`x_{\\mathchoice{D}{T}{${cmd}}{SS}}`))
            .toMatchSnapshot();
        expect(getMathML(`x_{y_{\\mathchoice{D}{T}{S}{${cmd}}}}`))
            .toMatchSnapshot();
    });

    it("should render boldsymbol with the correct mathvariants", () => {
        expect(getMathML(`\\boldsymbol{Ax2k\\omega\\Omega\\imath+}`))
            .toMatchSnapshot();
    });

    it('accents turn into <mover accent="true"> in MathML', () => {
        expect(getMathML("über fiancée", {unicodeTextInMathMode: true}))
            .toMatchSnapshot();
    });

    it('tags use <mlabeledtr>', () => {
        expect(getMathML("\\tag{hi} x+y^2", {displayMode: true}))
            .toMatchSnapshot();
    });

    it('normal spaces render normally', function() {
        expect(getMathML("\\kern1em\\kern1ex")).toMatchSnapshot();
    });
    it('special spaces render specially', function() {
        expect(getMathML(
            "\\,\\thinspace\\:\\>\\medspace\\;\\thickspace" +
            "\\!\\negthinspace\\negmedspace\\negthickspace" +
            "\\mkern1mu\\mkern3mu\\mkern4mu\\mkern5mu" +
            "\\mkern-1mu\\mkern-3mu\\mkern-4mu\\mkern-5mu")).toMatchSnapshot();
    });

    it('ligatures render properly', () => {
        expect(getMathML("\\text{```Hi----'''}--" +
                         "\\texttt{```Hi----'''}" +
                         "\\text{\\tt ```Hi----'''}")).toMatchSnapshot();
    });

    it('\\text fonts become mathvariant', () => {
        expect(getMathML("\\text{" +
            "roman\\textit{italic\\textbf{bold italic}}\\textbf{bold}" +
            "\\textsf{ss\\textit{italic\\textbf{bold italic}}\\textbf{bold}}" +
            "\\texttt{tt\\textit{italic\\textbf{bold italic}}\\textbf{bold}}}"))
            .toMatchSnapshot();
    });

    it("should preserve math font across style changes", () => {
        const styles = [
            "\\displaystyle",
            "\\textstyle",
            "\\scriptstyle",
            "\\scriptscriptstyle",
        ];

        for (const style of styles) {
            const mathml = getMathML(`\\mathsf{x ${style} y}`);
            expect(mathml).toContain("<mi mathvariant=\"sans-serif\">x</mi>");
            expect(mathml).toContain("<mi mathvariant=\"sans-serif\">y</mi>");
        }
    });

    it("should preserve math font in forced-style fractions", () => {
        const expressions = [
            "\\mathsf{\\dfrac{ABC123}{xyz456}}",
            "\\mathsf{\\tfrac{ABC123}{xyz456}}",
            "\\mathsf{\\cfrac{ABC123}{xyz456}}",
            "\\mathsf{\\genfrac{}{}{0.8pt}{0}{ABC123}{xyz456}}",
        ];

        for (const expression of expressions) {
            const mathml = getMathML(expression);
            expect(mathml).toContain("<mi mathvariant=\"sans-serif\">A</mi>");
            expect(mathml).toContain("<mn mathvariant=\"sans-serif\">123</mn>");
            expect(mathml).toContain("<mi mathvariant=\"sans-serif\">x</mi>");
            expect(mathml).toContain("<mn mathvariant=\"sans-serif\">456</mn>");
        }
    });

    it("should reset math font when switching from text to math", () => {
        for (const expression of ["\\text{\\sf $x$}", "\\textsf{$x$}"]) {
            const mathml = getMathML(expression);
            expect(mathml).toContain("<mi>x</mi>");
            expect(mathml).not.toContain("<mi mathvariant=\"sans-serif\">x</mi>");
            expect(mathml).not.toContain("<mtext>x</mtext>");
        }
    });

    it("should preserve text font after switching back from math to text", () => {
        const mathml = getMathML("\\textsf{$\\text{x}$}");
        expect(mathml).toContain("<mtext mathvariant=\"sans-serif\">x</mtext>");
        expect(mathml).not.toContain("<mi>x</mi>");
        expect(mathml).not.toContain("<mi mathvariant=\"sans-serif\">x</mi>");
    });

    it("should reset math font in array style wrappers", () => {
        for (const expression of [
            "\\mathsf{\\begin{matrix}x\\end{matrix}}",
            "\\mathsf{\\begin{array}{c}x\\end{array}}",
        ]) {
            const mathml = getMathML(expression);
            expect(mathml).toContain("<mi>x</mi>");
            expect(mathml).not.toContain("<mi mathvariant=\"sans-serif\">x</mi>");
        }
    });

    it("should reset math font in CD style wrappers", () => {
        const cdMathml = getMathML(
            "\\mathsf{\\begin{CD}A @>x>> B\\end{CD}}",
            new Settings({displayMode: true}),
        );
        expect(cdMathml).toContain("<mi>A</mi>");
        expect(cdMathml).toContain("<mi>B</mi>");
        expect(cdMathml).toContain("<mi>x</mi>");
        expect(cdMathml).not.toContain("<mi mathvariant=\"sans-serif\">A</mi>");
        expect(cdMathml).not.toContain("<mi mathvariant=\"sans-serif\">B</mi>");
        expect(cdMathml).not.toContain("<mi mathvariant=\"sans-serif\">x</mi>");
    });

    it("should not leak math font into hbox/text contexts", () => {
        for (const expression of [
            "\\mathsf{\\text{x}}",
            "\\mathsf{\\raisebox{2pt}{x}}",
            "\\mathsf{\\fbox{x}}",
            "\\mathsf{\\colorbox{red}{x}}",
            "\\mathsf{\\fcolorbox{blue}{red}{x}}",
            "\\mathsf{\\angl{x}}",
            "\\mathsf{\\hbox{x}}",
        ]) {
            const mathml = getMathML(expression);
            expect(mathml).toContain("<mtext>x</mtext>");
            expect(mathml).not.toContain("<mtext mathvariant=\"sans-serif\">x</mtext>");
        }
    });

    it("should reset hbox math to textstyle", () => {
        const scriptMathml = getMathML("\\scriptstyle x");
        expect(scriptMathml).toContain("<mstyle scriptlevel=\"1\"");

        for (const expression of [
            "\\scriptstyle \\hbox{$x$}",
            "\\scriptstyle \\fbox{$x$}",
            "\\scriptstyle \\colorbox{red}{$x$}",
            "\\scriptstyle \\fcolorbox{blue}{red}{$x$}",
        ]) {
            const mathml = getMathML(expression);
            expect(mathml).toContain("<mstyle scriptlevel=\"1\"");
            expect(mathml).toContain("<mstyle scriptlevel=\"0\"");
            expect(mathml).toContain("<mi>x</mi>");
        }
    });

    it('\\html@mathml makes clean symbols', () => {
        expect(getMathML("\\copyright\\neq\\notin\u2258\\KaTeX"))
            .toMatchSnapshot();
    });

    it("should preserve reflected content in MathML", () => {
        expect(getMathML("\\reflectbox{$x^2$}")).toMatchSnapshot();
    });

    it("should use the mapsfrom character in MathML", () => {
        expect(getMathML("\\mapsfrom")).toContain("↤");
        expect(getMathML("a\\mapsfrom b")).toMatchSnapshot();
    });

    it("should preserve mathreflectbox content and script style in MathML", () => {
        expect(getMathML("x_{\\mathreflectbox{\\frac{a}{b}}}")).toMatchSnapshot();
    });

    it("should wrap a lone text operator in <mrow> when it is an argument", () => {
        const fn = "<mi>min</mi><mo>\u2061</mo>";
        expect(getMathML("x_{\\min}")).toContain(
            `<msub><mi>x</mi><mrow>${fn}</mrow></msub>`);
        expect(getMathML("x^{\\operatorname{foo}}")).toContain(
            '<mrow><mi mathvariant="normal">foo</mi><mo>\u2061</mo></mrow>');
        expect(getMathML("\\frac{\\min}{2}")).toContain(
            `<mfrac><mrow>${fn}</mrow><mn>2</mn></mfrac>`);
        expect(getMathML("\\sqrt[\\min]{x}")).toContain(
            `<mroot><mi>x</mi><mrow>${fn}</mrow></mroot>`);
    });
});
