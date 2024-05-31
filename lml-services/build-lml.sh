#!/bin/bash

##
# Importante, usar node v14.21.3
##

VERSION_EDITOR=dev

rm -rf build-lml editor
mkdir build-lml

cd build-lml

# LearningML editor build
#########################

git clone git@gitlab.com:lml-corp/lml-editor.git
cd lml-editor
git checkout $VERSION_EDITOR
npm install
cp ../../.browserslistrc .
./node_modules/@angular/cli/bin/ng build --base-href /editor/ --configuration production 
mv dist/learningml ../../editor
cp ../../config.prod.json ../../editor/assets/config/config.prod.json
sed -i 's|/assets|/editor/assets|g' ../../editor/*.css
rm -rf ~/.config/echidnaml/Cache/*
cd ..