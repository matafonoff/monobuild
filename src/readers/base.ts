/**
 * Describes a single project within a monorepo.
 */
export interface Project {
    /**
     * Unique project identifier.
     * Typically taken from `name` in package.json, `angular.json`, etc.
     */
    id: string;

    /**
     * Absolute filesystem path to the project.
     */
    path: string;

    /**
     * Relative path from the root of the monorepo.
     */
    relativePath: string;

    /**
     * Optional project type (e.g., 'app', 'lib', 'tool').
     */
    type?: 'app' | 'lib' | 'tool' | string;

    /**
     * NPM package name, if applicable.
     */
    packageName?: string;

    /**
     * List of other project IDs this project depends on.
     * Includes regular, peer and optional dependencies.
     */
    dependencies?: string[];
}

/**
 * Describes a successful detection of a monorepo structure.
 */
export interface MonorepoDetectionResult {
    /**
     * The type of monorepo (e.g., 'nx', 'angular', 'lerna').
     */
    type: string;

    /**
     * Path to the primary config file that defines the monorepo.
     */
    configFile: string;

    /**
     * List of discovered projects in the monorepo.
     */
    projects: Project[];

    /**
     * Get default build command for specific project
     * @param project 
     * @returns 
     */
    getDefaultBuildCommand: (project: Project['id']) => (string | undefined);
}

/**
 * Abstract base class for monorepo readers.
 * Each reader implements detection and project extraction logic for a specific monorepo format.
 */
export abstract class MonorepoReader {
    /**
     * Checks if this reader is applicable to the given monorepo root.
     * @param root Absolute path to the monorepo root directory
     * @returns `true` if this reader supports the given structure
     */
    abstract detect(root: string): Promise<boolean>;

    /**
     * Extracts the list of projects and other metadata for the given monorepo.
     * @param root Absolute path to the monorepo root directory
     * @returns A structured monorepo detection result
     */
    abstract getProjects(root: string): Promise<MonorepoDetectionResult>;
}
