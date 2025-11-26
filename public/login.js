const canvas = document.getElementById('flagCanvas');
const flag_app = new PIXI.Application({
    view: canvas,
    width: 64,
    height: 64,
    backgroundColor: "rgba(50,50,50,0)",
});

const flagTexture = PIXI.Texture.from('assets/flag.png');  // 你自己的 png 路径

const flagSprite = new PIXI.Sprite(flagTexture);
flagSprite.anchor.set(0.5);
flagSprite.x = flag_app.view.width / 2;
flagSprite.y = flag_app.view.height / 2;
flagSprite.scale.set(2);

flag_app.stage.addChild(flagSprite);

const colorPicker = document.getElementById('color');
const filter = new PIXI.ColorMatrixFilter();
flagSprite.filters = [filter];

// 透明像素 alpha=0 不会受影响
filter.matrix = [
    1,0,0,0,0,
    0,0,0,0,0,
    0,0,0,0,0,
    0,0,0,1,0
];

colorPicker.addEventListener('input', () => {
    const hex = colorPicker.value;
    const r = parseInt(hex.slice(1, 3),16) / 255;
    const g = parseInt(hex.slice(3, 5),16) / 255;
    const b = parseInt(hex.slice(5, 7),16) / 255;

    // 透明像素 alpha=0 不会受影响
    filter.matrix = [
        r,0,0,0,0,
        0,g,0,0,0,
        0,0,b,0,0,
        0,0,0,1,0
    ];
});