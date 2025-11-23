#!/bin/bash

rm -rf scratch
mkdir scratch

cd build-scratch

cd echidna-scratch-l10n
npm install
export NODE_OPTIONS=--openssl-legacy-provider
npm run build
npm link
cd ../echidna-scratch-vm
git checkout $VERSION_SCRATCH_VM
npm install
npm link
npm link scratch-l10n
cd ../echidna-scratch-gui
git checkout $VERSION_SCRATCH_GUI
npm install
npm link scratch-vm scratch-l10n

npm run build
mkdir -p ../../scratch
mv build/* ../../scratch