const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('fs');
const path = require('path');
const {pathToFileURL} = require('url');

const rootDir = path.resolve(__dirname, '..');
const packageJsonPath = path.resolve(rootDir, 'package.json');
const {version: packageVersion} = JSON.parse(
    fs.readFileSync(packageJsonPath, 'utf8'),
);

const distDir = path.resolve(rootDir, 'dist');

// Ensure contrib ESM modules import KaTeX relatively (no bundling).
const contribDir = path.resolve(distDir, 'contrib');
for (const filename of [
    'auto-render.mjs',
    'mathtex-script-type.mjs',
    'mhchem.mjs',
    'render-a11y-string.mjs',
    'siunitx.mjs',
]) {
    const source = fs.readFileSync(path.resolve(contribDir, filename), 'utf8');
    const relativeImport = /(^|\n)import katex from '\.\.\/katex\.mjs';\n/;
    if (!relativeImport.test(source)) {
        throw new Error(
            `dist/contrib/${filename} is missing a relative katex import.`);
    }
    if (source.includes("import katex from 'katex';")) {
        throw new Error(
            `dist/contrib/${filename} still imports katex by package name.`);
    }
}

// Ensure __VERSION__ is resolved in katex.*js
const distEsmPath = path.resolve(distDir, 'katex.mjs');
const distCjsPath = path.resolve(distDir, 'katex.js');

for (const distPath of [distEsmPath, distCjsPath]) {
    const source = fs.readFileSync(distPath, 'utf8');
    if (source.includes('__VERSION__')) {
        throw new Error(
            `dist/${path.basename(distPath)} still contains __VERSION__.`);
    }
}

const assertVersion = (katex, bundlePath) => {
    if (!katex || typeof katex.version !== 'string' || katex.version.length === 0) {
        throw new Error(`dist/${bundlePath} has missing or invalid version.`);
    }

    if (katex.version !== packageVersion) {
        throw new Error(
            `dist/${bundlePath} exports version ${katex.version}, `
            + `expected ${packageVersion}.`,
        );
    }
};

const checkSiunitx = katex => {
    const markup = katex.renderToString(
        '\\qty{9.81}{\\metre\\per\\second\\squared}',
    );
    assert.match(markup, /<msup>/);
    assert.match(markup, /<mn>9\.81<\/mn>/);
    assert.match(markup, /<mn>2<\/mn>/);
};

assertVersion(require(distCjsPath), 'katex.js');
const cjs = require('katex');
require('katex/contrib/siunitx');
checkSiunitx(cjs);

// Run the browser bundles in order, without Node or AMD module globals.
for (const suffix of ['.js', '.min.js']) {
    const browser = vm.createContext({});
    browser.self = browser;
    for (const name of ['katex', 'contrib/mhchem', 'contrib/siunitx']) {
        const filename = path.resolve(distDir, name + suffix);
        vm.runInContext(fs.readFileSync(filename, 'utf8'), browser, {filename});
    }
    checkSiunitx(browser.katex);
    assert.match(browser.katex.renderToString('\\ce{H2O}'), /<msub>/);
}

(async() => {
    const katexModule = await import(pathToFileURL(distEsmPath).href);
    const katex = katexModule.default;
    assertVersion(katex, 'katex.mjs');
    await import('katex/contrib/siunitx');
    checkSiunitx(katex);
})();
