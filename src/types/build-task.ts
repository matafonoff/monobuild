import { Project } from '../readers/base';

export type BuildTask = Pick<Project, 'id' | 'path'> & {
    force: boolean
};