# Maintaining the content

## Add or update a project

Every project is one YAML file in `src/content/projects/`; its file name is its URL slug. The schema in `src/content.config.ts` is
enforced at build time, so a missing field or a wrong type fails `npm run build` with the file and field named.

```yaml
title: Full title
short: Short title for lists and the browser tab
summary: Two sentences. Inline math as $Re$ = 200, **bold**, [links](/lab/).
section: research | engineering | projects   # decides the URL: /<section>/<slug>/
group: Course project · Heat Transfer I        # shown above the title
categories: [thermal, cfd]                     # archive filters, see CATEGORIES in src/content.config.ts
period: Jun 2026 – Jul 2026
sort: 2026-06                                  # orders the archive, newest first
status: Complete
result: { value: '5.3%', label: 'What the number is, with its conditions' }
facts: [{ value: '1.3%', label: '...' }]
links: { repo: https://github.com/..., report: https://github.com/.../docs/... .pdf, lab: /lab/airfoil/ }
cover: { src: ../../assets/projects/<slug>/<file>.png, alt: 'Describe what the figure shows' }
figures:
  - { src: ../../assets/projects/<slug>/<file>.png, alt: '...', caption: '...', after: 1 }  # after section 1 (0-based)
sections:
  - heading: Model
    body: |
      Paragraphs separated by blank lines. Display math between $$ and $$.
    table: { head: [A, B], rows: [[a, b]], numeric: [1] }
limitations: [What it does not show.]
related: [other-slug]
```

Use `page: false` and `anchor: /engineering/#smaller-tools` for an entry that should appear in the archive without a page of its own.
Put figures in `src/assets/projects/<slug>/`; Astro converts them to AVIF and WebP at several widths. `npm run validate` fails on a
figure that no page uses, on a link to a private repository, on placeholders, on client names that must not be published, and on em
dashes.

## Research pages

The two lab studies have hand-written pages in `src/pages/research/` because they carry their own diagrams and charts. Their YAML
entries (with `custom: true`) still feed the archive and the lists. Numbers on those pages come only from my research records, and the
pages say that nothing there is peer reviewed. Update both the page and the YAML entry when a result changes.

## Diagrams and charts

`src/components/Diagram.astro` draws boxes and arrows from coordinates; `ArchDiagram.astro` holds the software architecture diagrams.
`BarChart.astro` draws reported values from zero on a linear axis and always includes a data table. Diagrams are schematic and should
not contain hosts, endpoints, credentials or business data.

## Math in page templates

In `.astro` files, pass TeX to `<Tex>` as a raw template literal: `expr={String.raw`\frac{a}{b}`}`. A plain quoted attribute
processes backslash escapes, so `\frac` would arrive as a form feed followed by `rac` and fail the build. In YAML content, write math
between `$` signs as usual.

## The Lab

The numerical code lives in `src/lib/` and is shared by the Lab, the hero and the unit tests. Any change there should keep
`npm test` green: the tests compare the panel method with the exact Joukowski solution, the Cahn–Hilliard solver with an independent
NumPy run, and the network gradients with finite differences.

## Writing style

First person, past tense for work, present tense for facts, SI units, concrete numbers with their conditions. Short intros (hero,
About) carry no metrics; numbers belong on project pages. No em dashes, no promotional adjectives.
