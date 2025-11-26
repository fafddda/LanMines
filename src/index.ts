console.log("index.ts 开始执行");
import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { Game } from "./core.js"
import os from "os";
import "./config.js"
import { getPort } from "./config.js";

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer);

app.use(express.static("public"));

const game = new Game();
const socketNameMap: Record<string, string> = {};

io.on("connection", (socket) => {
    console.log("Player connected:", socket.id);

    // 玩家加入，前端发送 { name, color }
    socket.on("join", msg => {
        console.log("player joined");
        const name = msg.name, color = msg.color;
        try {
            game.addPlayer(name, color);
            socketNameMap[socket.id] = name;

            io.to(socket.id).emit("joinState", { state: true, x: game.players[name].x, y: game.players[name].y, height: game.height, width: game.width});

            const add = Object.entries(game.players)
                .filter(([_name, _]) => _name === name)
                .map(([_name, data]) => ({ name: _name, color: game.players[_name].color }));
            io.emit("getPlayer", { arr: add });
            const result = Object.entries(game.players)
                .filter(([_name, _]) => _name !== name)
                .map(([_name, data]) => ({ name: _name,  color: game.players[_name].color }));
            io.to(socket.id).emit("getPlayer", { arr: result });
        } catch (err) {
            io.to(socket.id).emit("joinState", { state: false, text: err.toString() });
        }
    });

    // 玩家操作，前端发送 { action, x, y, name, click }
    socket.on("action", (msg) => {
        const { x, y, name, click } = msg;
        let updatedCells = game.openCell(name, x, y, click); // 返回更新的格子数组

        io.emit("update", {
            cells: updatedCells
        });
    });

    // 玩家断开
    socket.on("disconnect", () => {
        console.log("Player disconnected:", socket.id);
        const name = socketNameMap[socket.id];
        io.emit("deletePlayer", {
            name: name
        });
        game.removePlayer(socketNameMap[socket.id]);
        delete socketNameMap[socket.id];
    });

    //绘制地图
    socket.on("map", (msg) => {
        if(msg.name !== undefined) {
            game.players[msg.name].x = msg.x;
            game.players[msg.name].y = msg.y;
        }
        io.to(socket.id).emit("sendMap", { grid: game.packRegion(msg.arr)});
    });
});

setInterval(() => {
    const arr: [string, number][] = Object.values(game.players).map(p => [p.name, p.score]);

    arr.sort((a, b) => a[1] - b[1]);
    io.emit("updateScore", {
        scores: arr,
        nowMines: game.flagged,
        totalMines: game.total_mines
    });
}, 1000);

const port = getPort();

httpServer.listen(port, "0.0.0.0", () => {
    const interfaces = os.networkInterfaces();
    let ipList = [];
    for (let name in interfaces) {
        for (let iface of interfaces[name]) {
            if (iface.family === "IPv4" && !iface.internal) ipList.push(iface.address);
        }
    }
    console.log(`服务器启动，局域网可访问IP: ${ipList.join(", ")}: ${port}`);
});