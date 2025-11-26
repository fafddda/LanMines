import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

export interface Config {
    width: number;
    height: number;
    density: number;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const configPath = path.join(__dirname, "config.json");

export function loadConfig(): Config {
    if (!fs.existsSync(configPath)) {
        throw new Error(`Config file not found: ${configPath}`);
    }

    const raw = fs.readFileSync(configPath, "utf-8");
    let cfg: Config;

    try {
        cfg = JSON.parse(raw);
    } catch {
        throw new Error("Config JSON format error");
    }

    // --- 校验配置 ---
    if (typeof cfg.width !== "number" || cfg.width <= 10 || !Number.isInteger(cfg.width)) {
        throw new Error("Invalid config: width");
    }
    if (typeof cfg.height !== "number" || cfg.height <= 10 || !Number.isInteger(cfg.width)) {
        throw new Error("Invalid config: height");
    }
    if (typeof cfg.density !== "number" || cfg.density < 0.1 || cfg.density > 0.25) {
        throw new Error("Invalid config: mineDensity must be between 0.1 and 0.25");
    }
    if (cfg.width * cfg.height > 1e8) {
        throw new Error("Invalid config: too large");
    }
    return cfg;
}
