import * as path from 'path';

import glob from 'fast-glob';
import { existsSync } from 'fs';
import * as fs from 'fs/promises';

import { MonorepoDetectionResult, MonorepoReader, Project } from './base.js';

/**
 * Reader for Lerna monorepos using lerna.json and package.json files.
 */
export class LernaReader extends MonorepoReader {
    /**
     * Checks whether the given directory contains a lerna.json file.
     * @param root Absolute path to the monorepo root
     */
    async detect(root: string): Promise<boolean> {
        return existsSync(path.join(root, 'lerna.json'));
    }

    /**
     * Reads lerna.json and extracts project metadata based on workspace patterns.
     * @param root Absolute path to the monorepo root
     */
    async getProjects(root: string): Promise<MonorepoDetectionResult> {
        const configPath = path.join(root, 'lerna.json');
        const raw = await fs.readFile(configPath, 'utf-8');
        const lernaConfig = JSON.parse(raw);

        const workspaces: string[] =
            lernaConfig.packages ??
            (await this.getWorkspacesFromPackageJson(root)) ??
            ['packages/*'];

        const matchedDirs = await glob(workspaces, {
            cwd: root,
            onlyDirectories: true,
            absolute: true,
        });

        const projects: Project[] = [];

        for (const dir of matchedDirs) {
            const pkgPath = path.join(dir, 'package.json');
            if (!existsSync(pkgPath)) continue;

            try {
                const pkgRaw = await fs.readFile(pkgPath, 'utf-8');
                const pkg = JSON.parse(pkgRaw);

                const allDeps = {
                    ...pkg.dependencies,
                    ...pkg.peerDependencies,
                    ...pkg.optionalDependencies,
                };

                const project: Project = {
                    id: pkg.name ?? path.basename(dir),
                    path: dir,
                    relativePath: path.relative(root, dir),
                    type: 'lib', // Lerna doesn't distinguish type explicitly
                    packageName: pkg.name,
                    dependencies: Object.keys(allDeps ?? {}),
                };

                projects.push(project);
            } catch {
                // skip bad package.json
            }
        }

        return {
            type: 'lerna',
            configFile: configPath,
            projects,
            getDefaultBuildCommand: () => undefined
        };
    }

    /**
     * Fallback for extracting workspace globs from root package.json
     */
    private async getWorkspacesFromPackageJson(root: string): Promise<string[] | undefined> {
        const pkgPath = path.join(root, 'package.json');
        if (!existsSync(pkgPath)) return undefined;

        try {
            const raw = await fs.readFile(pkgPath, 'utf-8');
            const pkg = JSON.parse(raw);
            const ws = pkg.workspaces;
            if (Array.isArray(ws)) return ws;
            if (typeof ws === 'object' && Array.isArray(ws.packages)) return ws.packages;
        } catch {
            // skip invalid package.json
        }

        return undefined;
    }
}
