import { getCollection, type CollectionEntry } from 'astro:content';

export type Project = CollectionEntry<'projects'>;

export function projectHref(p: Project): string {
  if (!p.data.page) return p.data.anchor ?? `/${p.data.section}/`;
  return `/${p.data.section}/${p.id}/`;
}

export async function allProjects(): Promise<Project[]> {
  const list = await getCollection('projects');
  return list.sort((a, b) => b.data.sort.localeCompare(a.data.sort) || a.data.title.localeCompare(b.data.title));
}

export async function bySection(section: Project['data']['section']): Promise<Project[]> {
  return (await allProjects()).filter((p) => p.data.section === section);
}

export async function byIds(ids: string[]): Promise<Project[]> {
  const all = await allProjects();
  return ids.map((id) => all.find((p) => p.id === id)).filter((p): p is Project => Boolean(p));
}
