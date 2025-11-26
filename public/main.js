const socket = io(`${window.location.origin}`);
const app = new PIXI.Application({
    width: window.innerWidth,
    height: window.innerHeight - 40,
    backgroundColor: 0x1099bb, // 背景颜色
    resolution: window.devicePixelRatio || 1
});
document.body.appendChild(app.view);

const unopened = PIXI.Texture.from('assets/unopened.png');
const opened = [
    PIXI.Texture.from('assets/opened.png'),
    PIXI.Texture.from('assets/opened-1.png'),
    PIXI.Texture.from('assets/opened-2.png'),
    PIXI.Texture.from('assets/opened-3.png'),
    PIXI.Texture.from('assets/opened-4.png'),
    PIXI.Texture.from('assets/opened-5.png'),
    PIXI.Texture.from('assets/opened-6.png'),
    PIXI.Texture.from('assets/opened-7.png'),
    PIXI.Texture.from('assets/opened-8.png')
];
const mine = PIXI.Texture.from('assets/mine.png');
const selectTex = PIXI.Texture.from('assets/select.png');


const stage = new PIXI.Container();
app.view.style.display = 'none'; // 隐藏 canvas
app.view.classList.add("fadeIn");
app.stage.addChild(stage);
app.view.style.position = "absolute";
app.view.style.left = "0px";
app.view.style.top = "40px";
app.view.style.margin = "0";
app.view.style.padding = "0";
const world = new PIXI.Container();
app.stage.addChild(world);
let prepare = false;
const mines_info = document.getElementById("mines_info");

const select = new PIXI.Sprite(selectTex);
app.stage.addChild(select);

const texture = PIXI.Texture.from('assets/flag.png');

app.stage.eventMode = "static";
app.stage.hitArea = app.renderer.screen; // 必须，让 stage 可接收事件

const joinBtn = document.getElementById("joinBtn");
const loginDiv = document.getElementById("login");
let username = document.getElementById("username").value.trim();
const scoreBoard = document.getElementById("scoreBoard");
const CELL_SIZE = 24; // 每个格子像素大小
const CHUNK_SIZE = 50;
const DRAG_THRESHOLD = 15;
const TOTAL_SIZE = CHUNK_SIZE * CELL_SIZE;
let nowX, nowY, height, width;
let startX, startY, isDragging, hasMoved, dx, dy;
let Request = [];

let flags = new Map();

// 计算可视格子数量（VIEW）
const VIEW_ROWS = Math.ceil(window.innerHeight / CELL_SIZE);
const VIEW_COLS = Math.ceil(window.innerWidth / CELL_SIZE);
const VIEW_ROWS_TOTAL_SIZE = window.innerHeight;
const VIEW_COLS_TOTAL_SIZE = window.innerWidth;

const yourself = document.getElementById("yourself");

let grid = new Map();
let fadeIn = [];

app.ticker.add(() => {
    fadeIn.forEach(({sprite, direction, to_delete}) => {
        if(direction === 1) {
            sprite.alpha += 0.08;
            if(sprite.alpha >= 1) {
                if(to_delete !== undefined) {
                    to_delete.destroy();
                }
            }
        }
        else if(direction === -1) {
            sprite.alpha -= 0.08;
            if(sprite.alpha <= 0) {
                to_delete.removeChild(sprite);
                sprite.destroy();
            }
        }
    });
    fadeIn = fadeIn.filter(({sprite, direction}) => {
        return direction === 1 && sprite.alpha < 1 || direction === -1 && sprite.alpha > 0;
    });
});

joinBtn.addEventListener("click", () => {
    username = document.getElementById("username").value.trim();
    const name = username;
    const color = document.getElementById("color").value;
    if(!name) {
        alert("请输入用户名！");
        return;
    }
    if(name.includes(' ')) {
        alert("用户名不能包含空格！");
        return;
    }

    // 发送 join
    socket.emit("join", { name, color });
});

function waitForPrepare() {
    return new Promise((resolve) => {
        const interval = setInterval(() => {
            if (prepare) {
                clearInterval(interval);
                resolve();
            }
        }, 50);
    });
}

socket.on("joinState", (msg) => {
    if(msg.state) {
        console.log(msg.x, msg.y);
        nowX = msg.x;
        nowY = msg.y;
        height = msg.height;
        width = msg.width;
        loginDiv.classList.remove("fadeIn");
        loginDiv.classList.add("fadeOut");
        mines_info.style.display = "block";

        scoreBoard.style.display = "block";

        app.view.style.display = "block";

        for (let i = Math.floor(nowX / TOTAL_SIZE); i < (nowX / CELL_SIZE + VIEW_ROWS) / CHUNK_SIZE; i++) {
            for (let j = Math.floor(nowY / TOTAL_SIZE); j < (nowY / CELL_SIZE + VIEW_COLS) / CHUNK_SIZE; j++) {
                Request.push({i, j});
            }
        }

        (async () => {
            await waitForPrepare();
        })();

        socket.emit("map", { arr: Request });
    }
    else {
        alert(msg.text);
    }
});

function keyToString(x, y) {
    return `${x},${y}`;
}

function decode(buffer) {
    const decoder = new TextDecoder("utf-8");

    const arr = new Uint8Array(buffer);
    let p = 0;

    Request.forEach(({i, j}) => {
        let end = p;
        const container = new PIXI.Container();

        let new_grid = Array.from({ length: 50 }, ()=> Array(50));
        for(let x = 0; x < CHUNK_SIZE && i * CHUNK_SIZE + x < height; x++) {
            for(let y = 0; y < CHUNK_SIZE  && j * CHUNK_SIZE + y < width; y++) {
                let tex;

                while(end < arr.length && arr[end] !== 0x20) {
                    end++;
                }
                const get = arr.slice(p, end);
                if(get[0] === 0x41) {
                    tex = unopened;

                    const sprite = new PIXI.Sprite(tex);
                    sprite.alpha = 0;
                    sprite.x = y * CELL_SIZE;
                    sprite.y = x * CELL_SIZE;
                    container.addChild(sprite);

                    fadeIn.push({
                        sprite: sprite,
                        direction: 1,
                        to_delete: undefined
                    });

                    const original = flags.get(decoder.decode(get.slice(1))); // 获取原始 sprite

                    const new_sprite = new PIXI.Sprite();
                    new_sprite.x = y * CELL_SIZE;
                    new_sprite.y = x * CELL_SIZE
                    new_sprite.filters = original.filters;
                    new_sprite.texture = original.texture;

                    container.addChild(new_sprite);
                    new_grid[x][y] = {opened: 0, flaggedBy: decoder.decode(get.slice(1)), flag: new_sprite, sprite: sprite};

                    fadeIn.push({
                        sprite: new_sprite,
                        direction: 1,
                        to_delete: undefined
                    });
                }
                else {
                    if (get[0] === 0x42) {
                        new_grid[x][y] = {opened: 2, flaggedBy: decoder.decode(get.slice(1))};
                        tex = mine
                    } else if (get[0] !== 9) {
                        new_grid[x][y] = {beside: get[0], opened: 1};
                        tex = opened[get[0]];
                    } else {
                        new_grid[x][y] = {opened: 0};
                        tex = unopened;
                    }
                    const sprite = new PIXI.Sprite(tex);
                    sprite.alpha = 0;
                    new_grid[x][y].sprite = sprite;
                    sprite.x = y * CELL_SIZE;
                    sprite.y = x * CELL_SIZE;
                    container.addChild(sprite);

                    fadeIn.push({
                        sprite: sprite,
                        direction: 1,
                        to_delete: undefined
                    });
                }
                p = ++end;
            }
        }
        container.x = j * TOTAL_SIZE;
        container.y = i * TOTAL_SIZE;

        world.addChild(container);
        grid.set(keyToString(i * TOTAL_SIZE, j * TOTAL_SIZE), { new_grid , container });
    });
    Request.length = 0;
}

function decode_update(buffer) {
    const decoder = new TextDecoder("utf-8");

    const arr = new Uint8Array(buffer);
    let p = 0;

    let end = p;
    let tex;
    while(p < arr.length) {
        while (end < arr.length && arr[end] !== 0x20) {
            end++;
        }

        const x = (arr[p] << 8) | arr[p + 1];
        const y = (arr[p + 2] << 8) | arr[p + 3];
        p += 5; // 跳过 x,y 和空格
        end = p;

        while (end < arr.length && arr[end] !== 0x20) {
            end++;
        }
        if(x * CELL_SIZE < Math.floor(nowX / TOTAL_SIZE) * TOTAL_SIZE || x * CELL_SIZE > Math.ceil((nowX + VIEW_ROWS_TOTAL_SIZE) / TOTAL_SIZE) * TOTAL_SIZE || y * CELL_SIZE < Math.floor(nowY / TOTAL_SIZE) * TOTAL_SIZE || y * CELL_SIZE > Math.ceil((nowY + VIEW_COLS_TOTAL_SIZE) / TOTAL_SIZE) * TOTAL_SIZE) {
            p = ++end;
            continue
        }

        let ar = grid.get(keyToString(Math.floor(x / CHUNK_SIZE) * TOTAL_SIZE, Math.floor(y / CHUNK_SIZE) * TOTAL_SIZE));
        const g = ar.new_grid[x % CHUNK_SIZE][y % CHUNK_SIZE];
        const container = ar.container;

        const get = arr.slice(p, end);
        if (get[0] === 0x41) {
            g.opened = 0;
            g.flaggedBy = decoder.decode(get.slice(1));

            const original = flags.get(decoder.decode(get.slice(1))); // 获取原始 sprite

            const new_sprite = new PIXI.Sprite();
            new_sprite.x = y % CHUNK_SIZE * CELL_SIZE;
            new_sprite.y = x % CHUNK_SIZE * CELL_SIZE;
            new_sprite.alpha = 0;
            new_sprite.filters = original.filters;
            new_sprite.texture = original.texture;

            container.addChild(new_sprite);
            g.flag = new_sprite;

            fadeIn.push({
                sprite: new_sprite,
                direction: 1,
                to_delete: undefined
            });
        }
        else if (get[0] === 0x43) {
            fadeIn.push({
                sprite: g.flag,
                direction: -1,
                to_delete: container
            });
            g.flag = undefined;
            g.opened = 0;
            g.flaggedBy = undefined;
        }
        else {
            let tex;
            if (get[0] === 0x42) {
                g.opened = 2;
                g.flaggedBy = decoder.decode(get.slice(1));
                tex = mine;
            }
            else if (get[0] !== 9) {
                g.beside = get[0];
                g.opened = 1;
                tex = opened[get[0]];
            }

            const new_sprite = new PIXI.Sprite(tex);
            new_sprite.alpha = 0;
            new_sprite.x = y % CHUNK_SIZE * CELL_SIZE;
            new_sprite.y = x % CHUNK_SIZE * CELL_SIZE;

            container.addChild(new_sprite);
            fadeIn.push({
                sprite: new_sprite,
                direction: 1,
                to_delete: g.sprite
            });
        }
        p = ++end;
    }
}

function renderMap() {
    grid.forEach((value, key) => {
        const [i, j] = key.split(",").map(Number);
        if(i < nowX - TOTAL_SIZE|| i > nowX + VIEW_ROWS_TOTAL_SIZE || j < nowY - TOTAL_SIZE || j > nowY + VIEW_COLS_TOTAL_SIZE) {
            grid.delete(key);
            world.removeChild(value.container);
            value.container.destroy({ children: true, texture: false, baseTexture: true});
        }
    });

    world.x = -nowY;
    world.y = -nowX;
}

socket.on("sendMap", (msg) => {
    decode(msg.grid);
    renderMap();
});

socket.on("update", (msg) => {
    if(!loginDiv.classList.contains("fadeOut")) return;
    decode_update(msg.cells.finalArr);
    renderMap();
});

socket.on("getPlayer", (msg) => {
    msg.arr.forEach(({name, color}) => {
        console.log(name, color);
        const texture = PIXI.Texture.from('assets/flag.png');
        const sprite = new PIXI.Sprite(texture);
        const cmFilter = new PIXI.ColorMatrixFilter();

        const r = parseInt(color.slice(1, 3),16) / 255;
        const g = parseInt(color.slice(3, 5),16) / 255;
        const b = parseInt(color.slice(5, 7),16) / 255;

        cmFilter.matrix = [
            r,0,0,0,0,
            0,g,0,0,0,
            0,0,b,0,0,
            0,0,0,1,0
        ];

        sprite.filters = [cmFilter];
        flags.set(name, sprite);
    });

    prepare = true;
});

socket.on("deletePlayer", (msg) => {
    flags.delete(msg.name);
});

socket.on("updateScore", (msg) => {
    mines_info.textContent = `Mines: ${msg.nowMines}/${msg.totalMines}`
    const myIndex = msg.scores.findIndex(([name, _score]) => name === username);
    if(myIndex !== -1) {
        const [_, myScore] = msg.scores[myIndex];
        yourself.textContent = `你的分数：${myScore}`;
    }

    const entries = document.querySelectorAll('#scoreBoard .rank-entry');

    const scores = msg.scores.slice(0, 10);
    scores.reverse();

    entries.forEach((entry, index) => {
        if(index >= 10) return;

        const left = entry.querySelector('.rank-left');
        const right = entry.querySelector('.rank-right');
        if (index < scores.length) {
            left.textContent = `${index + 1}: ${scores[index][0]}`;
            right.textContent = `${scores[index][1]}`;
            entry.style.display = 'flex';
        } else {
            entry.style.display = 'none';
        }
    });
})

app.stage.addEventListener('pointerdown', e => {
    isDragging = true;
    startX = e.clientX;
    startY = e.clientY;
    select.alpha = 0;
});

app.stage.addEventListener('pointermove', e => {
    if(e.button === 2) return;
    if (!isDragging) {
        select.x = Math.floor((e.clientX + nowY % CELL_SIZE) / CELL_SIZE) * CELL_SIZE - nowY % CELL_SIZE;
        select.y = Math.floor((e.clientY - 40 + nowX % CELL_SIZE) / CELL_SIZE) * CELL_SIZE - nowX % CELL_SIZE;
        return;
    }
    const deltaX = e.clientX - startX;
    const deltaY = e.clientY - startY;
    if (!hasMoved && Math.abs(deltaX) + Math.abs(deltaY) > DRAG_THRESHOLD) {
        hasMoved = true; // 认定为拖动
    }
    if (hasMoved) {
        nowY -= deltaX;
        nowX -= deltaY;

        startX = e.clientX;
        startY = e.clientY;

        if(nowX < 0) nowX = 0;
        if(nowY < 0) nowY = 0;

        if(VIEW_ROWS_TOTAL_SIZE > height * CELL_SIZE) {
            nowX = 0;
        }
        else if(nowX > height * CELL_SIZE - VIEW_ROWS_TOTAL_SIZE) nowX = height * CELL_SIZE - VIEW_ROWS_TOTAL_SIZE;
        if(VIEW_COLS_TOTAL_SIZE > width * CELL_SIZE) {
            nowY = 0;
        }
        else if(nowY > width * CELL_SIZE - VIEW_COLS_TOTAL_SIZE) nowY = width * CELL_SIZE - VIEW_COLS_TOTAL_SIZE;

        if(Request.length === 0) {
            for (let i = Math.floor(nowX / TOTAL_SIZE); i < (nowX / CELL_SIZE + VIEW_ROWS) / CHUNK_SIZE && i < height / 50; i++) {
                for (let j = Math.floor(nowY / TOTAL_SIZE); j < (nowY / CELL_SIZE + VIEW_COLS) / CHUNK_SIZE && j < width / 50; j++) {
                    const x = i * TOTAL_SIZE;
                    const y = j * TOTAL_SIZE;
                    if(!grid.has(keyToString(x, y))) {
                        Request.push({i, j});
                    }
                }
            }
            if(Request.length !== 0) {
                socket.emit("map", { arr: Request, x: nowX, y:nowY, name: username });
            }
        }

        renderMap();
    }
});

app.stage.addEventListener('pointerleave', () => {
    isDragging = false;
});

app.stage.addEventListener('pointerup', e => {
    if (!hasMoved) {
        socket.emit("action", { x: Math.floor(nowX / CELL_SIZE + (e.clientY - 40) / CELL_SIZE), y: Math.floor(nowY / CELL_SIZE + e.clientX / CELL_SIZE), name: username, click: e.button === 0 ? 1 : 2})
    }
    hasMoved = false;
    isDragging = false;
    select.alpha = 1;
});

app.view.addEventListener("contextmenu", (e) => {
    e.preventDefault();
});

let RankState = false;

function showRank() {
    RankState = !RankState;
    if(RankState) {
        scoreBoard.style.zIndex = "1";
        scoreBoard.classList.remove("fadeOut");
        scoreBoard.classList.add("fadeIn");
    }
    else {
        scoreBoard.style.zIndex = "-1";
        scoreBoard.classList.remove("fadeIn");
        scoreBoard.classList.add("fadeOut");
    }
}