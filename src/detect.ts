import { AngularReader } from './readers/angular-reader.js';
import { MonorepoDetectionResult, MonorepoReader } from './readers/base.js';
import { LernaReader } from './readers/lerna-reader.js';
import { NxReader } from './readers/nx-reader.js';
import { WorkspacesReader } from './readers/workspaces-reader.js';

/**
 * Returns the first applicable MonorepoReader that matches the given root.
 * @param root Absolute path to the monorepo root
 * @returns MonorepoDetectionResult or throws if none matched
 */
export async function detectMonorepo(root: string): Promise<MonorepoDetectionResult> {
    const readers: MonorepoReader[] = [
        new NxReader(),
        new AngularReader(),
        new LernaReader(),
        new WorkspacesReader(),
    ];

    for (const reader of readers) {
        if (await reader.detect(root)) {
            return await reader.getProjects(root);
        }
    }

    throw new Error(`No supported monorepo type detected in: ${root}`);
}
