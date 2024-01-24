#!/bin/bash

##
# Importante, usar node v14.21.3
##

VERSION_SCRATCH_GUI=dev
VERSION_SCRATCH_VM=dev

rm -rf build-scratch scratch
mkdir build-scratch scratch

cd build-scratch

# Scratch build
###############

git clone git@gitlab.com:lml-corp/lml-scratch-l10n.git
git clone git@gitlab.com:lml-corp/lml-scratch-vm.git
git clone git@gitlab.com:lml-corp/lml-scratch-gui.git

cd lml-scratch-l10n
npm install
npm run build
npm link
cd ../lml-scratch-vm
git checkout $VERSION_SCRATCH_VM
npm install
npm link
npm link scratch-l10n
cd ../lml-scratch-gui
git checkout $VERSION_SCRATCH_GUI
npm install
npm link scratch-vm scratch-l10n

npm run build
mkdir -p ../../scratch
mv build/* ../../scratch