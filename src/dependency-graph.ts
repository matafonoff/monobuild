import { Project } from './readers/base.js';

export class DependencyGraph {
    readonly #projectsByName: Map<string, Project>;
    readonly #adjacency: Map<string, Set<string>> = new Map();

    constructor(projects: Project[]) {
        this.#projectsByName = new Map(projects.map(p => [p.packageName ?? p.id, p]));

        for (const project of projects) {
            const deps = project.dependencies ?? [];

            for (const dep of deps) {
                if (this.#projectsByName.has(dep)) {
                    if (!this.#adjacency.has(project.id)) {
                        this.#adjacency.set(project.id, new Set());
                    }
                    this.#adjacency.get(project.id)!.add(this.#projectsByName.get(dep)!.id);
                }
            }

            if (!this.#adjacency.has(project.id)) {
                this.#adjacency.set(project.id, new Set()); // ensure all nodes exist
            }
        }
    }

    /**
     * Topologically sorts the project graph.
     * Throws if a cycle is detected.
     */
    public topologicalSort(): Project[] {
        const visited = new Set<string>();
        const temp = new Set<string>();
        const result: string[] = [];
        const path: string[] = [];

        const visit = (id: string) => {
            if (visited.has(id)) return;
            if (temp.has(id)) {
                const cycleStart = path.indexOf(id);
                const cyclePath = [...path.slice(cycleStart), id];
                const cycleNames = cyclePath.map(pid => this.#projectsByName.get(pid)?.packageName ?? pid);
                throw new Error(`Cyclic dependency detected:\n  ${cycleNames.join(' → ')}`);
            }

            temp.add(id);
            path.push(id);
            for (const depId of this.#adjacency.get(id) ?? []) {
                visit(depId);
            }
            path.pop();
            temp.delete(id);
            visited.add(id);
            result.push(id);
        };

        for (const id of this.#adjacency.keys()) {
            visit(id);
        }

        return result.map(id => {
            const proj = [...this.#projectsByName.values()].find(p => p.id === id);
            if (!proj) throw new Error(`Missing project for id ${id}`);
            return proj;
        });
    }

    /**
 * Returns all project IDs that are dependencies of the given target (recursive), including the target itself.
 */
    public collectDependenciesOf(targetId: string): string[] {
        const collected = new Set<string>();

        const visit = (id: string) => {
            if (collected.has(id)) return;
            collected.add(id);
            for (const dep of this.#adjacency.get(id) ?? []) {
                visit(dep);
            }
        };

        visit(targetId);
        return Array.from(collected);
    }
}
