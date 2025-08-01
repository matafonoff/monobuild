import { Command } from 'commander';

export interface CliOptions {
    root: string;
    project?: string;
    order?: string;
    force?: boolean;
    verbose: boolean;
    buildCmd: string;
    selfOnly: boolean;
    exclude: string[];
}

export function parseArgs(argv: string[] = process.argv): CliOptions {
    const program = new Command();

    program
        .name('monorepo-rebuilder')
        .option('--project <id>', 'Target project ID to build (with its dependencies)')
        .option('--order <file>', 'Path to a file with manual build order (JSON or YAML)')
        .option('--force', 'Force rebuild even if nothing changed', false)
        .option('--verbose', 'Enable verbose output (build stdout/stderr)', false)
        .option('--build-cmd <command>', 'Build command to run per project')
        .option('--root <dir>', 'Monorepo root directory', process.cwd())
        .option('--self-only', 'Only build the specified project, not its dependencies', false)
        .option('--exclude <names...>', 'Exclude one or more projects by ID or package name')
        .parse(argv);

    const opts = program.opts();

    return {
        root: opts.root,
        project: opts.project,
        order: opts.order,
        force: opts.force ?? false,
        verbose: opts.verbose ?? false,
        buildCmd: opts.buildCmd,
        selfOnly: opts.selfOnly ?? false,
        exclude: opts.exclude ?? [],
    };
}
