#!/usr/bin/env node
import { BuildRunner } from './build-runner.js';
import { parseArgs } from './cli.js';
import { DependencyGraph } from './dependency-graph.js';
import { detectMonorepo } from './detect.js';
import { BuildTask } from './types/build-task.js';

async function main() {
    const options = parseArgs();

    console.log(`Scanning monorepo in: ${options.root}`);
    if (options.verbose) {
        console.log('Options: ', options);
    }

    const result = await detectMonorepo(options.root);
    console.log(`Detected: ${result.type}`);

    let buildProjects: BuildTask[];
    if (options.selfOnly && options.project) {
        if (options.verbose) {
            console.log('Building only one project: ', options.project);
        }

        const proj = result.projects.find(x => x.id === options.project || x.packageName === options.project);
        if (!proj) {
            throw new Error(`Target project "${options.project}" not found`);
        }
        buildProjects = [{
            id: proj.id,
            path: proj.path,
            force: true,
        }];
    }
    else {
        const graph = new DependencyGraph(result.projects);

        if (options.project) {
            const byName = new Map(result.projects.map(p => [p.packageName ?? p.id, p]));
            const byId = new Map(result.projects.map(p => [p.id, p]));
            const target = byName.get(options.project) ?? byId.get(options.project);

            if (!target) {
                throw new Error(`Target project "${options.project}" not found`);
            }

            const neededIds = graph.collectDependenciesOf(target.id);
            const subGraphProjects = result.projects.filter(p => neededIds.includes(p.id));

            const subGraph = new DependencyGraph(subGraphProjects);
            buildProjects = subGraph.topologicalSort().map(x => ({
                id: x.id,
                path: x.path,
                force: options.force || x.id === options.project || x.packageName === options.project
            }));
        } else {
            buildProjects = graph.topologicalSort().map(x => ({
                id: x.id,
                path: x.path,
                force: options.force || false
            }));
        }

        if (options.exclude?.length) {
            const excludeSet = new Set(options.exclude);
            buildProjects = buildProjects.filter(p => {
                const project = result.projects.find(rp => rp.id === p.id || rp.packageName === p.id);
                return project &&
                    !excludeSet.has(project.id) &&
                    !(project.packageName && excludeSet.has(project.packageName));
            });
        }
    }

    if (buildProjects.length === 0) {
        console.log('⚠️  No projects to build.');
        return;
    }


    const runner = new BuildRunner(options.root, options.verbose);
    await runner.loadCache();

    for (const task of buildProjects) {
        let buildCommand: string | undefined = options.buildCmd;
        if (!buildCommand) {
            buildCommand = result.getDefaultBuildCommand(task.id);
        }
        if (await runner.needsBuild(task)) {
            await runner.runBuild(task, buildCommand);
            await runner.saveCache();
        } else if (options.verbose) {
            console.log(`✅ Skipping ${task.id}, up to date. Task definitions: `, task);
        } else {
            console.log(`✅ Skipping ${task.id}, up to date.`);
        }
    }
}

main().then(() => process.exit(0))
    .catch(err => {
        if (err instanceof Error) {
            err = err.message;
        }

        console.error(`${err}`);
        process.exit(1);
    });