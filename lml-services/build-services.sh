EDITOR=0
SCRATCH=1
#VERSION_DESKTOP=v1.5.0
#VERSION_EDITOR=v1.5.0-desktop
VERSION_SCRATCH_GUI=dev
VERSION_SCRATCH_VM=dev

if [[ $1 == "editor"  ]]
then
    rm -rf build editor
    mkdir build editor
    EDITOR=1
    SCRATCH=0
fi

if [[ $1 == "scratch"  ]]
then
    rm -rf build scratch
    mkdir build scratch
    EDITOR=0
    SCRATCH=1
fi

if [[ $1 == ""  ]]
then
    rm -rf build scratch editor
    mkdir build scratch editor
fi

cd build

# LearningML editor build
#########################

if [[ $EDITOR == 1 ]]
then    
    git clone https://gitlab.com/learningml/learningml-editor.git
    cd learningml-editor
    git checkout $VERSION_EDITOR
    npm install
    ng build --base-href /editor/ --configuration production
    mkdir -p ../../editor 
    mv dist/learningml/* ../../editor/
    cp ../../config.prod.json ../../editor/assets/config/config.prod.json
    cd ..
fi

# Scratch build
###############

if [[ $SCRATCH == 1 ]]
then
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
fi