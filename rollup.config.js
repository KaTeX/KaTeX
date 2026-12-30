import babel from '@rollup/plugin-babel';
import commonjs from '@rollup/plugin-commonjs';
import typescript from '@rollup/plugin-typescript';
import fs from 'fs';
import path from 'path';

const {targets} = require('./webpack.common');

process.env.NODE_ENV = 'esm';

const modules = targets
.filter(({entry}) => entry.endsWith('js') || entry.endsWith('ts'))
.map(({name, entry}) => {
    const input = entry.replace('.webpack', '');
    const tsInput = input.replace(/\.js$/, '.ts');
    const outputFile = `dist/${name}.mjs`;
    return {
        input: !fs.existsSync(input) && fs.existsSync(tsInput) ? tsInput : input,
        output: {
            file: outputFile,
            format: 'es',
            paths: {
                katex: '../katex.mjs',
            },
        },
        plugins: [
            typescript({
                compilerOptions: {
                    noEmit: false,
                    outDir: path.dirname(outputFile),
                },
            }),
            commonjs(),
            babel({
                babelHelpers: 'runtime',
                extensions: ['.js', '.mjs', '.cjs', '.ts'],
            }),
        ],
        external: 'katex',
    };
});

// The Node CLI loads the adjacent CommonJS renderer at runtime.
const cli = {
    input: 'cli.ts',
    output: {
        file: 'dist/cli.js',
        format: 'cjs',
        banner: '#!/usr/bin/env node',
    },
    external: id => id.startsWith('node:') || id === 'commander',
    plugins: [
        typescript({compilerOptions: {noEmit: false, outDir: 'dist'}}),
        {
            name: 'executable',
            writeBundle({file}) {
                fs.chmodSync(file, 0o755);
            },
        },
    ],
};

export default [...modules, cli];
