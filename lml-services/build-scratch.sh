#!/bin/bash

##
# Importante, usar node v20.18.0
##

VERSION_SCRATCH_GUI=develop
VERSION_SCRATCH_VM=develop

rm -rf build-scratch scratch
mkdir build-scratch scratch

cd build-scratch

# Scratch build
###############

git clone git@github.com:EchidnaEducacion/echidna-scratch-l10n.git
git clone git@github.com:EchidnaEducacion/echidna-scratch-vm.git
git clone git@github.com:EchidnaEducacion/echidna-scratch-gui.git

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
