/**
 * Copyright (c) 2017-present, Facebook, Inc.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

// See https://docusaurus.io/docs/site-config.html for all the possible
// site configuration options.

/* List of projects/orgs using your project for the users page */
const users = [
    {
        caption: 'Khan Academy',
        image: '/img/khan-academy.png',
        infoLink: 'https://www.khanacademy.org/',
    },
    {
        caption: 'ArabyBot',
        image: 'https://arabybot.com/assets/img/app/app-icon-512.png',
        infoLink: 'https://arabybot.com/tools/math-equation-to-image',
    },
    {
        caption: 'Automatio',
        image: 'https://automatio.ai/icons/icon_180x180.png',
        infoLink: 'https://automatio.ai/',
    },
    {
        caption: 'AxiomStory',
        image: 'https://axiomstory.com/icon-512.png',
        infoLink: 'https://axiomstory.com/',
    },
    {
        caption: 'BearBei 貝貝',
        image: 'https://bearbei.com/pic/3D/%E8%B2%9D%E8%B2%9D.png',
        infoLink: 'https://bearbei.com',
    },
    {
        caption: 'CindyJS',
        image: 'https://cindyjs.org/assets/img/logo.png',
        infoLink: 'https://cindyjs.org/',
    },
    {
        caption: 'CoCalc',
        image: '/img/cocalc_logo.svg',
        infoLink: 'https://cocalc.com/',
    },
    {
        caption: 'Coddy',
        image: 'https://coddy.tech/apple-touch-icon.png',
        infoLink: 'https://coddy.tech/math',
    },
    {
        caption: 'Doctave',
        image: 'https://www.doctave.com/assets/img/katex-integration-logo.webp',
        infoLink: 'https://www.doctave.com/',
    },
    {
        caption: 'Dropbox Paper',
        image: 'https://aem.dropbox.com/cms/content/dam/dropbox/www/en-us/branding/app-paper-ios@2x.png',
        infoLink: 'https://paper.dropbox.com/',
    },
    {
        caption: 'Editor.md',
        image: 'https://pandao.github.io/editor.md/images/logos/editormd-logo-180x180.png',
        infoLink: 'https://pandao.github.io/editor.md/en.html',
    },
    {
        caption: 'Educase Tools',
        image: 'https://images.educasetools.com/educase-logos/educase-primary-transparent-logo.png',
        infoLink: 'https://www.educasetools.com',
    },
    {
        caption: 'Expii',
        image: '/img/expii_logo.png',
        infoLink: 'https://www.expii.com/',
    },
    {
        caption: 'Fanout',
        image: 'https://fanout.sh/apple-touch-icon.png',
        infoLink: 'https://fanout.sh/math-decoder',
    },
    {
        caption: 'GitLab',
        image: 'https://gitlab.com/gitlab-com/gitlab-artwork/raw/master/logo/logo-square.png',
        infoLink: 'https://gitlab.com/',
    },
    {
        caption: 'Gatsby',
        image: 'https://www.gatsbyjs.com/Gatsby-Monogram.svg',
        infoLink: 'https://www.gatsbyjs.com/',
    },
    {
        caption: 'Gitter',
        image: 'https://blog.gitter.im/content/images/2016/01/gitter-logo.png',
        infoLink: 'https://gitter.im/',
    },
    {
        caption: 'Gradescope',
        image: '/img/gradescope_logo.png',
        infoLink: 'https://www.gradescope.com/',
    },
    {
        caption: 'hack.chat',
        image: 'https://hack.chat/apple-icon-180x180.png',
        infoLink: 'https://hack.chat/',
    },
    {
        caption: 'Idyll',
        image: 'https://idyll-lang.org/static/images/logo.svg',
        infoLink: 'https://idyll-lang.org/',
    },
    {
        caption: 'Interactive Mathematics',
        image: 'https://www.intmath.com/intmath-logo.svg',
        infoLink: 'https://www.intmath.com/',
    },
    {
        caption: 'Knovum',
        image: 'https://raw.githubusercontent.com/madebyzan/knovum/main/src-tauri/icons/128x128@2x.png',
        infoLink: 'https://madebyzan.github.io/knovum/',
    },
    {
        caption: 'Linear',
        image: '/img/linear_logo.svg',
        infoLink: 'https://linear.app/',
    },
    {
        caption: 'Liubai',
        image: 'https://raw.githubusercontent.com/echoVic/liubai/main/resources/icon.png',
        infoLink: 'https://liubai.echovic.com/en/',
    },
    {
        caption: 'Mark Pro Editor',
        image: 'https://markproeditor.com/apple-touch-icon.png',
        infoLink: 'https://markproeditor.com/',
    },
    {
        caption: 'Markdific',
        image: 'https://markdific.com/assets/favicon-markdific-ti.png',
        infoLink: 'https://markdific.com/',
    },
    {
        caption: 'Markdown to PDF',
        image: 'https://markdowntopdf.app/icon-512.png',
        infoLink: 'https://markdowntopdf.app/',
    },
    {
        caption: 'markdownview',
        image: 'https://markdownview.net/apple-touch-icon.png',
        infoLink: 'https://markdownview.net/',
    },
    {
        caption: 'Marker',
        image: 'https://raw.githubusercontent.com/fabiocolacio/Marker/master/data/com.github.fabiocolacio.marker.svg',
        infoLink: 'https://fabiocolacio.github.io/Marker/',
    },
    {
        caption: 'MathWills',
        image: '/img/mathwills_logo.svg',
        infoLink: 'https://www.mathwills.com/',
    },
    {
        caption: 'Messenger',
        image: 'https://upload.wikimedia.org/wikipedia/commons/b/be/Facebook_Messenger_logo_2020.svg',
        infoLink: 'https://www.messenger.com/',
    },
    {
        caption: 'MintApps',
        image: '/img/mintapps_logo.png',
        infoLink: 'https://mintapps.org',
    },
    {
        caption: 'MonsterWriter',
        image: 'https://www.monsterwriter.com/assets/logo-200.png',
        infoLink: 'https://www.monsterwriter.com/',
    },
    {
        caption: 'namu.wiki',
        image: '/img/namuwiki_logo.png',
        infoLink: 'https://namu.wiki/',
    },
    {
        caption: 'Nodecode',
        image: 'https://nodecode.ai/apple-icon.png',
        infoLink: 'https://nodecode.ai/',
    },
    {
        caption: 'Notable',
        image: 'https://notable.app/static/images/logo_app.png',
        infoLink: 'https://notable.app',
    },
    {
        caption: 'Observable',
        image: 'https://avatars0.githubusercontent.com/u/30080011',
        infoLink: 'https://observablehq.com/',
    },
    {
        caption: 'Quill',
        image: 'https://quilljs.com/assets/images/logo.svg',
        infoLink: 'https://quilljs.com/',
    },
    {
        caption: 'Rocket.Chat',
        image: '/img/rocketchat_logo.svg',
        infoLink: 'https://rocket.chat/',
    },
    {
        caption: 'Skim',
        image: 'https://skim.md/assets/icon-512.png',
        infoLink: 'https://skim.md/',
    },
    {
        caption: 'Slab',
        image: '/img/slab-logo.png',
        infoLink: 'https://slab.com/',
    },
    {
        caption: 'Slides',
        image: 'https://static.slid.es/logo/slides-logo-495x479.png',
        infoLink: 'https://slides.com/',
    },
    {
        caption: 'SnapXam',
        image: 'https://www.snapxam.com/assets/images/snapxam-logo2-transparent.png',
        infoLink: 'https://www.snapxam.com',
    },
    {
        caption: 'Snip',
        image: '/img/snip.png',
        infoLink: 'https://getsnip.io',
    },
    {
        caption: 'Spinning Numbers',
        image: 'https://spinningnumbers.org/i/sn_logo2.svg',
        infoLink: 'https://spinningnumbers.org/',
    },
    {
        caption: 'StackEdit',
        image: '/img/stackedit_logo.svg',
        infoLink: 'https://stackedit.io/',
    },
    {
        caption: 'Tamasha',
        image: 'https://github.com/kookma/TW-Tamasha/raw/main/docs/tamasha.png',
        infoLink: 'https://kookma.github.io/TW-Tamasha/',
    },
    {
        caption: 'Techambition',
        image: '/img/techambition.png',
        infoLink: 'https://techambition.com',
    },
    {
        caption: 'Tembrica Calculus Solver',
        image: 'https://tembrica.com/android-chrome-512x512.png',
        infoLink: 'https://tembrica.com/en/calculus-solver',
    },
    {
        caption: 'TeXglass',
        image: 'https://klepo0.github.io/TeXglass/icons/icon-512.png',
        infoLink: 'https://klepo0.github.io/TeXglass/',
    },
    {
        caption: 'TiddlyWiki',
        image: '/img/tiddlywiki_logo.svg',
        infoLink: 'https://tiddlywiki.com/',
    },
    {
        caption: 'Tutti Quanti Shelf',
        image: 'https://codeberg.org/tonton-pixel/tutti-quanti-shelf/media/branch/master/icons/icon-256.png',
        infoLink: 'https://codeberg.org/tonton-pixel/tutti-quanti-shelf',
    },
    {
        caption: 'Vade Mecum Shelf',
        image: '/img/vade_mecum_shelf_logo.png',
        infoLink: 'https://github.com/tonton-pixel/vade-mecum-shelf/',
    },
    {
        caption: 'Whiteboard',
        image: 'https://whiteboard.marcopontili.com/apple-touch-icon.png',
        infoLink: 'https://whiteboard.marcopontili.com/',
    },
    {
        caption: 'zzllrr Mather',
        image: 'https://github.com/zzllrr/mather/raw/master/img/logo.jpg',
        infoLink: 'https://github.com/zzllrr/mather',
    },
    {
        caption: 'XiMaths',
        image: 'https://ximaths.fr/icons/icon-512.png',
        infoLink: 'https://ximaths.fr/',
    },
];

const {version} = require('../package.json');

const siteConfig = {
    title: 'KaTeX',
    tagline: 'The fastest math typesetting library for the web',
    url: 'https://katex.org',
    baseUrl: '/',

    // Used for publishing and more
    projectName: 'KaTeX',
    organizationName: 'KaTeX',

    headerLinks: [
        {href: '/#demo', label: 'Try'},
        {doc: 'node', label: 'Docs'},
        // always link to the latest version page
        {href: 'https://katex.org/versions.html', label: 'v' + version},
        {page: 'users', label: 'Users'},
        {href: 'https://github.com/KaTeX/KaTeX', label: 'GitHub'},
        {search: true},
    ],
    users,

    /* path to images for header/footer */
    headerIcon: 'img/katex-logo.svg',
    footerIcon: 'img/katex-logo.svg',
    favicon: '../favicon.ico',

    disableHeaderTitle: true,
    scrollToTop: true,

    /* colors for website */
    colors: {
        primaryColor: '#329894',
        secondaryColor: '#266e6c',
    },

    // This copyright info is used in /core/Footer.js and blog rss/atom feeds.
    copyright:
    'Copyright © ' +
    new Date().getFullYear() +
    ' Khan Academy and other contributors',

    highlight: {
        // Highlight.js theme to use for syntax highlighting in code blocks
        theme: 'default',
    },

    markdownPlugins: [
        require('./lib/remarkable-katex'),
        require('./lib/empty-thead'),
    ],

    scripts: [
        'https://buttons.github.io/buttons.js',
    ],

    separateCss: ['static/static', 'static\\static'],

    algolia: {
        apiKey: '46ecd80046d78d4e5d9a5c06f559dfaa',
        indexName: 'katex',
        algoliaOptions: {
            facetFilters: ['language:LANGUAGE'],
        },
    },

    /* On page navigation for the current documentation page */
    onPageNav: 'separate',

    /* Open Graph and Twitter card images */
    ogImage: 'img/og_logo.png',
    twitterImage: 'img/og_logo.png',

    repoUrl: 'https://github.com/KaTeX/KaTeX',
};

module.exports = siteConfig;
