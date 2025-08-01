export interface AngularWorkspace {
    version?: number;
    defaultProject?: string;
    projects: Record<string, AngularProjectDefinition>;
}

export interface AngularProjectDefinition {
    /**
     * Project type: 'application' or 'library'
     */
    projectType: 'application' | 'library';

    /**
     * Relative path to the project root
     */
    root?: string;

    /**
     * Relative path to the source files
     */
    sourceRoot?: string;

    /**
     * Architect/build configurations
     */
    architect?: Record<string, unknown>;

    /**
     * Custom properties (ignored but retained)
     */
    [key: string]: unknown;
}
