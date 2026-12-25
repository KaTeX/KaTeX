FROM texlive/texlive:latest@sha256:24face11dc1c64a6e650356a90ea8624d28ebabd83c2d5d7e4f611816d204b68

LABEL org.opencontainers.image.authors="Grigoriy Reshetniak <grigoriy.reshetniak@gmail.com>"

RUN apt-get update \
 && DEBIAN_FRONTEND=noninteractive \
    apt-get install -qy --no-install-recommends \
        imagemagick \
        nodejs \
        npm \
 && apt-get clean \
 && rm -rf /var/lib/apt/lists/*

RUN useradd --create-home --home-dir /KaTeX katex \
 && mkdir -p /KaTeX/dockers/texcmp /KaTeX/test/screenshotter

ADD package.json /KaTeX/dockers/texcmp/package.json

RUN ( cd /KaTeX/dockers/texcmp && npm install ) \
 && ( cd /KaTeX/test/screenshotter && npm install js-yaml@4 ) \
 && chown -R katex:katex /KaTeX

USER katex
