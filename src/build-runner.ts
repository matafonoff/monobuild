import { exec } from 'child_process';
import * as path from 'path';

import * as fs from 'fs/promises';

import { Project } from './readers/base.js';
import { BuildTask } from './types/build-task.js';

type BuildCache = Record<string, string>; // project.id → ISO timestamp

export class BuildRunner {
    readonly #cachePath: string;
    readonly #verbose: boolean;
    #cache: BuildCache = {};

    constructor(
        root: string,
        verbose: boolean,
    ) {
        this.#verbose = verbose;
        this.#cachePath = path.join(root, '.build-cache.json');
    }

    async loadCache(): Promise<void> {
        try {
            const raw = await fs.readFile(this.#cachePath, 'utf-8');
            this.#cache = JSON.parse(raw);
        } catch {
            this.#cache = {};
        }
    }

    async saveCache(): Promise<void> {
        await fs.writeFile(this.#cachePath, JSON.stringify(this.#cache, null, 2), 'utf-8');
    }

    async needsBuild(project: BuildTask): Promise<boolean> {
        if (project.force) {
            return true;
        }
        const lastBuild = this.#cache[project.id];
        if (!lastBuild) {
            return true;
        }
        const lastBuildTime = new Date(lastBuild).getTime();
        const mtime = await this.#getLatestModificationTime(project.path);
        return mtime > lastBuildTime;
    }

    async #getLatestModificationTime(dir: string): Promise<number> {
        const walk = async (folder: string): Promise<number[]> => {
            const entries = await fs.readdir(folder, { withFileTypes: true });
            const times = await Promise.all(entries.map(async entry => {
                const full = path.join(folder, entry.name);
                if (entry.isDirectory()) {
                    return await walk(full);
                }
                const stat = await fs.stat(full);
                return [stat.mtimeMs];
            }));
            return times.flat();
        };
        const allTimes = await walk(dir);
        return Math.max(...allTimes);
    }

    async runBuild(project: BuildTask, command: string | undefined): Promise<void> {
        command = command?.trim() || 'npm run build';
        console.log(`📦 Building ${project.id} using: ${command}`);

        return new Promise((resolve, reject) => {
            const proc = exec(command, {
                cwd: project.path,
                env: process.env,
            });

            if (this.#verbose) {
                proc.stdout?.pipe(process.stdout);
                proc.stderr?.pipe(process.stderr);
            }

            let errorOut = '';
            proc.stderr?.on('data', (chunk) => {
                if (!this.#verbose) errorOut += chunk.toString();
            });

            proc.on('exit', code => {
                if (code === 0) {
                    this.#cache[project.id] = new Date().toISOString();
                    this.saveCache().then(resolve, reject);
                } else {
                    if (!this.#verbose && errorOut) {
                        process.stderr.write(errorOut);
                    }
                    reject(new Error(`Build failed for ${project.id} with code ${code}`));
                }
            });
        });
    }
}

