import { generateMap, Grid, Cell } from "./map.js"
import { loadConfig } from "./config.js";

export interface Player {
    name: string,
    color: string,
    score: number,
    online: boolean,
    x: number,
    y: number
}
interface updateCell {
    x: number,
    y: number,
    cell: Cell
}
export class Game {
    players: Record<string, Player>;
    map: Grid;
    flagged: number;
    correct_flag: number;
    total_mines: number;
    width: number;
    height: number;
    static CHUNK_SIZE = 50;

    constructor() {
        this.players = {};
        this.map = generateMap(loadConfig());
        this.flagged = 0;
        this.correct_flag = 0;
        this.total_mines = 0;
        this.height = this.map.length;
        this.width = this.map[0].length;
        for(let x = 0; x < this.map.length; x++) {
            for(let y = 0; y < this.map[x].length; y++) {
                if(this.map[x][y].isMine) {
                    this.total_mines++;
                }
            }
        }
        Object.values(this.players).every(p => {
            p.score = 0;
        });
    }

    //add player
    addPlayer(name: string, color: string) {
        if(this.players[name]) {
            if(this.players[name].online) {
                throw new Error(`玩家名已经存在，请更换名称`);
            }
            else {
                this.players[name].online = true;
            }
        }
        else {
            this.players[name] = {
                name: name,
                score: 0,
                color: color,
                online: true,
                x: 0,
                y: 0
            };
        }
    }

    //remove player
    removePlayer(name: string) {
        if(this.players[name] != undefined) {
            this.players[name].online = false;
        }
    }

    //更新分数
    updateScore(name: string, dt: number) {
        const player = this.players[name];
        if(player == undefined) return;
        player.score += dt;
    }

    //重置地图
    resetMap() {
        this.flagged = 0;
        this.correct_flag = 0;
        this.total_mines = 0;
        this.map = generateMap(loadConfig());
        this.height = this.map.length;
        this.width = this.map[0].length;
        for(let x = 0; x < this.map.length; x++) {
            for(let y = 0; y < this.map[x].length; y++) {
                if(this.map[x][y].isMine) {
                    this.total_mines++;
                }
            }
        }
        Object.values(this.players).every(p => {
            p.score = p.x = p.y = 0;
        });
    }

    //dfs扩展
    expand(name: string, x: number, y:number, arr: updateCell[]) {
        this.map[x][y].opened = true;
        arr.push({x:x, y:y, cell:this.map[x][y]});
        if(this.map[x][y].beside > 0) return this.map[x][y].beside;
        if(this.map[x][y].isMine) {
            this.map[x][y].flaggedBy = name;
            return 0;
        }
        let cnt = 0;
        for(let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
                if ((dx !== 0 || dy !== 0) && x + dx >= 0 && x + dx < this.height && y + dy >= 0 && y + dy < this.width && !this.map[x + dx][y + dy].opened && this.map[x + dx][y + dy].flaggedBy === undefined) {
                    cnt += this.expand(name, x + dx, y + dy, arr);
                }
            }
        }
        return cnt;
    }

    encode(arr: updateCell[]) {
        let buffers: ArrayBuffer[] = [];
        arr.forEach(({x, y, cell}) => {
            const encoder = new TextEncoder();
            const safeString = cell.flaggedBy ?? "";
            const strBytes = encoder.encode(safeString);

            let cellBuf: Uint8Array;
            if (cell.isMine && cell.opened) {
                cellBuf = new Uint8Array(1 + strBytes.length);
                cellBuf[0] = 'B'.charCodeAt(0);
                cellBuf.set(strBytes, 1);
            }
            else if (cell.cancel) {
                cellBuf = new Uint8Array(1);
                cellBuf[0] = 'C'.charCodeAt(0);
                cell.cancel = false;
            }
            else if (cell.flaggedBy) {
                cellBuf = new Uint8Array(1 + strBytes.length);
                cellBuf[0] = 'A'.charCodeAt(0);
                cellBuf.set(strBytes, 1);
            }
            else if (cell.opened) {
                cellBuf = new Uint8Array([cell.beside]);
            }
            else {
                cellBuf = new Uint8Array([9]);
            }

            const coordBuf = new Uint8Array(5);
            coordBuf[0] = (x >> 8) & 0xFF;
            coordBuf[1] = x & 0xFF;
            coordBuf[2] = (y >> 8) & 0xFF;
            coordBuf[3] = y & 0xFF;
            coordBuf[4] = 0x20;

            const finalBuf = new Uint8Array(coordBuf.length + cellBuf.length + 1);
            finalBuf.set(coordBuf, 0);
            finalBuf.set(cellBuf, coordBuf.length);
            finalBuf[finalBuf.length - 1] = 0x20; // cellData 末尾空格

            buffers.push(finalBuf.buffer);
        });
        return Buffer.concat(buffers.map(b => Buffer.from(b)));
    }

    //开格子
    openCell(name: string, x: number, y: number, click: number) {
        let arr: updateCell[] = [];
        if (click === 1) {
            if (this.map[x][y].flaggedBy === name || this.map[x][y].flaggedBy == undefined) {
                if (this.map[x][y].flaggedBy !== undefined && !this.map[x][y].opened) {
                    this.map[x][y].cancel = true;
                    this.map[x][y].flaggedBy = undefined;
                    this.flagged--;
                    if (this.map[x][y].isMine) {
                        this.correct_flag--;
                    }
                    arr.push({x: x, y: y, cell: this.map[x][y]});
                } else if (this.map[x][y].isMine) {
                    this.map[x][y].opened = true;
                    this.map[x][y].flaggedBy = name;
                    this.correct_flag++;
                    this.flagged++;
                    this.map[x][y].first_flagged = true;
                    this.updateScore(name, -100);
                    arr.push({x:x, y:y, cell:this.map[x][y]});
                } else if (!this.map[x][y].opened) {
                    this.map[x][y].opened = true
                    this.updateScore(name, this.expand(name, x, y, arr));
                } else if (this.map[x][y].opened) {
                    let cnt = 0;
                    for (let dx = -1; dx <= 1; dx++) {
                        for (let dy = -1; dy <= 1; dy++) {
                            if (x + dx >= 0 && x + dx < this.map.length && y + dy >= 0 && y + dy < this.map[x + dx].length) {
                                if (this.map[x + dx][y + dy].flaggedBy != undefined) {
                                    cnt++;
                                }
                            }
                        }
                    }
                    if (cnt == this.map[x][y].beside) {
                        for (let dx = -1; dx <= 1; dx++) {
                            for (let dy = -1; dy <= 1; dy++) {
                                if (x + dx >= 0 && x + dx < this.map.length && y + dy >= 0 && y + dy < this.map[x + dx].length) {
                                    if (!this.map[x + dx][y + dy].opened && this.map[x + dx][y + dy].flaggedBy === undefined) {
                                        this.updateScore(name, this.expand(name, x + dx, y + dy, arr));
                                    }
                                }
                            }
                        }
                    }
                }
            }
        } else if (click == 2 && !this.map[x][y].opened) {
            if (this.map[x][y].flaggedBy === name && !this.map[x][y].opened) {
                this.map[x][y].cancel = true;
                this.map[x][y].flaggedBy = undefined;
                this.flagged--;
                if (this.map[x][y].isMine) {
                    this.correct_flag--;
                }
                arr.push({x:x, y:y, cell:this.map[x][y]});
            } else if (this.map[x][y].flaggedBy == undefined) {
                this.map[x][y].flaggedBy = name;
                this.flagged++;
                if (this.map[x][y].isMine) {
                    this.correct_flag++;
                    if(!this.map[x][y].first_flagged) {
                        this.updateScore(name, 50);
                    }
                    this.map[x][y].first_flagged = true;
                }
                else {
                    this.updateScore(name, -50);
                }
                arr.push({x:x, y:y, cell:this.map[x][y]});
            }
        }
        const finalArr = this.encode(arr);
        return {finalArr, cleared: this.total_mines == this.correct_flag};
    }

    packChunk(chunkX: number, chunkY: number) {
        const encoder = new TextEncoder();
        let buffers: Buffer[] = [];

        for(let i = chunkX * Game.CHUNK_SIZE; i < chunkX * Game.CHUNK_SIZE + Game.CHUNK_SIZE && i < this.height; i++) {
            for(let  j = chunkY * Game.CHUNK_SIZE; j < chunkY * Game.CHUNK_SIZE + Game.CHUNK_SIZE && j < this.width; j++) {
                const cell = this.map[i][j];
                const name = cell.flaggedBy ?? "";
                const nameBytes = encoder.encode(name);

                if (!cell.opened && this.map[i][j].flaggedBy === undefined) {
                    // 未开：1 字节
                    buffers.push(Buffer.from([9]));
                }
                else if(this.map[i][j].isMine && this.map[i][j].opened) {
                    // 踩雷格子，用 'B' 开头 + 名字
                    buffers.push(Buffer.concat([
                        Buffer.from([0x42]),
                        Buffer.from(nameBytes)
                    ]));
                }
                else if(this.map[i][j].flaggedBy !== undefined) {
                    // 标记格子，用 'A' 开头 + 名字
                    buffers.push(Buffer.concat([
                        Buffer.from([0x41]),    // 'A'
                        Buffer.from(nameBytes)
                    ]));
                }
                else {
                    // 普通已开格子，beside 0~8
                    buffers.push(Buffer.from([cell.beside & 0xF]));
                }
                buffers.push(Buffer.from([0x20]));
            }
        }
        return Buffer.concat(buffers.map(b => Buffer.from(b)));
    }

    packRegion(arr: []) {
        let buffers: Buffer[] = [];

        arr.forEach(({i, j}) => {
            buffers.push(this.packChunk(i, j));
        });

        return Buffer.concat(buffers);
    }
}