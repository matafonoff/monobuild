import * as path from 'path';

import glob from 'fast-glob';
import { existsSync } from 'fs';
import * as fs from 'fs/promises';

import { MonorepoDetectionResult, MonorepoReader, Project } from './base.js';

/**
 * Generic reader for monorepos using "workspaces" field in package.json (Yarn, npm, pnpm).
 */
export class WorkspacesReader extends MonorepoReader {
    /**
     * Checks if root package.json contains a "workspaces" field.
     * @param root Absolute path to the monorepo root
     */
    async detect(root: string): Promise<boolean> {
        const pkgPath = path.join(root, 'package.json');
        if (!existsSync(pkgPath)) return false;

        try {
            const raw = await fs.readFile(pkgPath, 'utf-8');
            const pkg = JSON.parse(raw);
            return Boolean(pkg.workspaces);
        } catch {
            return false;
        }
    }

    /**
     * Parses "workspaces" globs from package.json and resolves all projects.
     * @param root Absolute path to the monorepo root
     */
    async getProjects(root: string): Promise<MonorepoDetectionResult> {
        const configFile = path.join(root, 'package.json');
        const raw = await fs.readFile(configFile, 'utf-8');
        const pkg = JSON.parse(raw);

        const globs: string[] =
            Array.isArray(pkg.workspaces)
                ? pkg.workspaces
                : Array.isArray(pkg.workspaces?.packages)
                    ? pkg.workspaces.packages
                    : [];

        const matchedDirs = await glob(globs, {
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
                const pkgInner = JSON.parse(pkgRaw);

                const allDeps = {
                    ...pkgInner.dependencies,
                    ...pkgInner.peerDependencies,
                    ...pkgInner.optionalDependencies,
                };

                const project: Project = {
                    id: pkgInner.name ?? path.basename(dir),
                    path: dir,
                    relativePath: path.relative(root, dir),
                    type: 'lib', // could be improved heuristically later
                    packageName: pkgInner.name,
                    dependencies: Object.keys(allDeps ?? {}),
                };

                projects.push(project);
            } catch {
                // skip malformed package.json
            }
        }

        return {
            type: 'workspaces',
            configFile,
            projects,
            getDefaultBuildCommand: () => undefined
        };
    }
}
