import { Config } from "./config.js";
export interface Cell {
    isMine: boolean;
    beside: number;
    opened: boolean;
    flaggedBy?: string;
    first_flagged: boolean;
    cancel: boolean
}

export type Grid = Cell[][];

export function generateMap(config: Config): Grid {
    const { width, height, density } = config;
    console.log(height, width, density);

    // 1. 创建空格子
    const grid: Grid = Array.from({ length: height }, () =>
        Array.from({ length: width }, () => ({
            isMine: false,
            beside: 0,
            opened: false,
            flaggedBy: undefined,
            first_flagged: false,
            cancel: false
        }))
    );

    // 2. 放雷
    for(let x = 0; x < height; x++) {
        for(let y = 0; y < width; y++) {
            let rd = Math.random();
            if(rd <= density) {
                grid[x][y].isMine = true;
            }
        }
    }

    // 3. 计算每个格子周围雷数
    for(let x = 0; x < height; x++) {
        for(let y = 0; y < width; y++) {
            if(grid[x][y].isMine) continue;
            let cnt = 0;
            for (let dx = -1; dx <= 1; dx++) {
                for (let dy = -1; dy <= 1; dy++) {
                    if (dx == 0 && dy == 0) continue;
                    const nx = x + dx;
                    const ny = y + dy;
                    if (nx >= 0 && nx < height && ny >= 0 && ny < width && grid[nx][ny].isMine) {
                        cnt++;
                    }
                }
            }
            grid[x][y].beside = cnt;
        }
    }

    return grid;
}
