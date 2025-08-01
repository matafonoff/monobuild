import * as path from 'path';

import { existsSync } from 'fs';
import * as fs from 'fs/promises';

import { MonorepoDetectionResult, MonorepoReader, Project } from './base.js';

import type { AngularWorkspace } from '../types/angular';
/**
 * Reader for Nx-based monorepos (nx.json + workspace.json or angular.json).
 */
export class NxReader extends MonorepoReader {
    /**
     * Checks whether the given directory contains an Nx workspace.
     * @param root Absolute path to the monorepo root
     */
    async detect(root: string): Promise<boolean> {
        return existsSync(path.join(root, 'nx.json'));
    }

    /**
     * Reads the Nx workspace configuration and returns the list of projects.
     * @param root Absolute path to the monorepo root
     */
    async getProjects(root: string): Promise<MonorepoDetectionResult> {
        const configFile = await this.findWorkspaceConfig(root);
        const raw = await fs.readFile(configFile, 'utf-8');
        const parsed: AngularWorkspace = JSON.parse(raw);

        const projects: Project[] = [];

        for (const [id, entry] of Object.entries(parsed.projects ?? {})) {
            const projectDef = await this.normalizeProject(entry, root);
            if (!projectDef.path) continue;

            const project: Project = {
                id,
                path: projectDef.path,
                relativePath: path.relative(root, projectDef.path),
                type: projectDef.type,
            };

            // Read package.json if available
            const pkgPath = path.join(project.path, 'package.json');
            if (existsSync(pkgPath)) {
                try {
                    const pkgRaw = await fs.readFile(pkgPath, 'utf-8');
                    const pkg = JSON.parse(pkgRaw);
                    project.packageName = pkg.name;

                    const allDeps = {
                        ...pkg.dependencies,
                        ...pkg.peerDependencies,
                        ...pkg.optionalDependencies,
                    };

                    project.dependencies = Object.keys(allDeps ?? {});
                } catch {
                    // ignore bad JSON
                }
            }

            projects.push(project);
        }

        return {
            type: 'nx',
            configFile,
            projects,
            getDefaultBuildCommand: (projId) => `nx build ${projId}`
        };
    }

    /**
     * Locates the main workspace configuration file.
     */
    private async findWorkspaceConfig(root: string): Promise<string> {
        const candidates = ['workspace.json', 'angular.json'];
        for (const name of candidates) {
            const fullPath = path.join(root, name);
            if (existsSync(fullPath)) {
                return fullPath;
            }
        }
        throw new Error('Nx workspace config not found (workspace.json or angular.json)');
    }

    /**
     * Resolves the absolute path and type of a project entry.
     */
    private async normalizeProject(entry: any, root: string): Promise<{ path?: string; type?: string }> {
        if (typeof entry === 'string') {
            const projectPath = path.resolve(root, entry);
            const projectJson = path.join(projectPath, 'project.json');
            if (existsSync(projectJson)) {
                try {
                    const raw = await fs.readFile(projectJson, 'utf-8');
                    const parsed = JSON.parse(raw);
                    return {
                        path: projectPath,
                        type: parsed.projectType,
                    };
                } catch {
                    return { path: projectPath };
                }
            }
            return { path: projectPath };
        }

        // Angular-style structure
        const projectPath = path.resolve(root, entry.root ?? entry.sourceRoot ?? '');
        return {
            path: projectPath,
            type: entry.projectType,
        };
    }
}
