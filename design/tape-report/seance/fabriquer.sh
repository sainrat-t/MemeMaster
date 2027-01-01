#!/bin/sh
# Regroupe les morceaux du jeu utilisés par la maquette dans jeu.js. Les images viennent de rendre.ts.
cd "$(dirname "$0")/../../../app" && NODE_PATH=node_modules npx esbuild ../design/tape-report/seance/jeu.entree.ts --bundle --format=iife --global-name=Jeu --outfile=../design/tape-report/seance/jeu.js --banner:js="/* Fabriqué par fabriquer.sh : partition, particules et sons repris de l’app. */" --log-level=error
