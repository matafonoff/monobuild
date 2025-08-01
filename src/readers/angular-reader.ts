import * as path from 'path';

import { existsSync } from 'fs';
import * as fs from 'fs/promises';

import { MonorepoDetectionResult, MonorepoReader, Project } from './base.js';

import type { AngularWorkspace } from '../types/angular';
/**
 * Reader for Angular CLI monorepos based on `angular.json`.
 */
export class AngularReader extends MonorepoReader {
    /**
     * Checks whether the given directory contains an `angular.json` file.
     * @param root Absolute path to the monorepo root
     */
    async detect(root: string): Promise<boolean> {
        return existsSync(path.join(root, 'angular.json'));
    }

    /**
     * Parses `angular.json` and returns the list of defined Angular projects.
     * @param root Absolute path to the monorepo root
     */
    async getProjects(root: string): Promise<MonorepoDetectionResult> {
        const configPath = path.join(root, 'angular.json');
        const raw = await fs.readFile(configPath, 'utf-8');
        const parsed = JSON.parse(raw) as AngularWorkspace;

        const projects: Project[] = [];

        for (const [id, entry] of Object.entries(parsed.projects ?? {})) {
            const projectRoot = path.resolve(root, entry.root ?? entry.sourceRoot ?? '');
            const relativePath = path.relative(root, projectRoot);

            const project: Project = {
                id,
                path: projectRoot,
                relativePath,
                type: entry.projectType, // 'application' or 'library'
            };

            const pkgPath = path.join(projectRoot, 'package.json');
            if (existsSync(pkgPath)) {
                try {
                    const pkgRaw = await fs.readFile(pkgPath, 'utf-8');
                    const pkg = JSON.parse(pkgRaw);
                    project.packageName = pkg.name;

                    const allDeps = {
                        ...pkg.dependencies,
                        ...pkg.peerDependencies,
                        ...pkg.optionalDependencies
                    };

                    project.dependencies = Object.keys(allDeps);
                } catch {
                    // ignore malformed package.json
                }
            }

            projects.push(project);
        }

        return {
            type: 'angular',
            configFile: configPath,
            projects,
            getDefaultBuildCommand: (projId) => `ng build ${projId}`
        };
    }
}
