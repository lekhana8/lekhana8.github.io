import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { typeset } from './lib/typeset.mjs';

// Facts that may still be missing are optional. Leave them out of the content
// file and the page leaves them out too. Never write a placeholder.

const day = z.string().regex(/^\d{4}(-\d{2}(-\d{2})?)?$/, 'Use "2025", "2025-09" or "2025-09-19", in quotes');

// Front matter dates may be written with or without quotes. Without them, YAML
// gives a Date. integrations/post-rules.mjs checks that the date is real.
const fullDate = z.preprocess(
  (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v),
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Write the date as year-month-day, such as 2027-01-05'),
);

const posts = defineCollection({
  loader: glob({ pattern: '*/index.md', base: './src/content/posts', generateId: ({ entry }) => entry.split('/')[0] }),
  schema: z.strictObject({
      title: z.string().max(90).transform(typeset),
      /** Needed when the title is over 59. integrations/post-rules.mjs checks that. */
      shortTitle: z.string().max(59).transform(typeset).optional(),
      summary: z.string().max(154).transform(typeset),
      promise: z.string().transform(typeset).optional(),
      date: fullDate,
      order: z.number().optional(),
      updated: fullDate.optional(),
      cover: z.string().optional(),
      coverAlt: z.string().optional(),
      coverCaption: z.string().transform(typeset).optional(),
      next: z.string().optional(),
      canonical: z.url({ protocol: /^https$/ }).optional(),
      firstPublished: z.url({ protocol: /^https$/, hostname: /(^|\.)medium\.com$/ }).optional(),
      draft: z.boolean().default(false),
    }),
});

const writing = defineCollection({
  loader: glob({ pattern: 'writing.yaml', base: './src/content' }),
  schema: z.strictObject({
    title: z.string(),
    metaTitle: z.string().max(59),
    metaDescription: z.string().max(154),
    intro: z.string().optional(),
    /** Two lines under every post. */
    authorNote: z.array(z.string()).length(2),
    /** The link to the contact area after them. */
    writeToMe: z.string().optional(),
  }),
});

const profile = defineCollection({
  loader: glob({ pattern: 'profile.yaml', base: './src/content' }),
  schema: z.strictObject({
    name: z.string(),
    metaTitle: z.string().max(59),
    metaDescription: z.string().max(154),
    // The large line is `before`, then the underlined `name`.
    hello: z.strictObject({
      /** What the handwritten hello says, for screen readers. */
      spoken: z.string().optional(),
      before: z.string().optional(),
      name: z.string(),
      role: z.string().optional(),
      paragraphs: z.array(z.string()).min(1),
      /** The words before the newest post, and the ones that fit the time of day. */
      newest: z.string().optional(),
      greetings: z.strictObject({ morning: z.string(), afternoon: z.string(), evening: z.string(), night: z.string() }).optional(),
    }),
    contact: z.strictObject({ title: z.string(), text: z.string().optional(), emailSubject: z.string().optional(), emailOpening: z.string().optional(), more: z.string().optional(), /** The name of the mug button. Without it there is no mug. */ bye: z.string().optional() }),
    email: z.email().optional(),
    linkedin: z.url({ protocol: /^https$/, hostname: /(^|\.)linkedin\.com$/ }).optional(),
    github: z.url({ protocol: /^https$/, hostname: /^github\.com$/ }).optional(),
    medium: z.url({ protocol: /^https$/, hostname: /(^|\.)medium\.com$/ }).optional(),
  }),
});

const about = defineCollection({
  loader: glob({ pattern: 'about.yaml', base: './src/content' }),
  schema: z
    .strictObject({
      title: z.string(),
      /** What the drawing of the desk shows. */
      drawing: z.string().optional(),
      /** A photo in src/content takes the place of the drawing: 400 by 460, at least 800 wide. */
      photo: z.string().optional(),
      photoAlt: z.string().optional(),
      story: z.strictObject({ title: z.string(), paragraphs: z.array(z.string()).min(1) }).optional(),
      short: z.strictObject({ title: z.string(), text: z.string() }).optional(),
      dates: z.strictObject({ title: z.string(), skillsTitle: z.string(), tabs: z.string().optional() }),
    })
    .refine((a) => !a.photo || a.photoAlt, { message: 'A photo needs a photoAlt that says what it shows' }),
});

const work = defineCollection({
  loader: glob({ pattern: 'work.yaml', base: './src/content' }),
  schema: z.strictObject({
    title: z.string(),
    story: z
      .strictObject({ title: z.string(), text: z.string(), picture: z.string().optional(), pictureAlt: z.string().optional() })
      .refine((s) => !s.picture || s.pictureAlt, { message: 'A picture needs a pictureAlt that says what it shows' })
      .optional(),
  }),
});

// Small words used on more than one page.
const labels = defineCollection({
  loader: glob({ pattern: 'labels.yaml', base: './src/content' }),
  schema: z.record(z.string(), z.string()),
});

const notFound = defineCollection({
  loader: glob({ pattern: 'not-found.yaml', base: './src/content' }),
  schema: z.strictObject({ metaTitle: z.string(), title: z.string(), text: z.string(), picture: z.string().optional(), pictureAlt: z.string().optional() }),
});

// A link to a post. It shows only while that post is published.
const related = z.strictObject({ post: z.string(), label: z.string() });

// A value before and after it was cleaned. Leave out "before" when it was empty.
// Examples can hold pen marks: ((circled)), __underlined__, ~~struck out~~ and **bold**.
const change = z.strictObject({ before: z.string().optional(), after: z.string() });

// The sections of a case study page. Each is optional, so a shorter study works too.
const study = z.strictObject({
  title: z.string(),
  intro: z.string(),
  facts: z.array(z.string()).min(1),
  problem: z.strictObject({ text: z.string(), sample: z.array(z.string()).optional(), note: z.string().optional(), label: z.string().optional() }).optional(),
  built: z.array(z.strictObject({ name: z.string(), text: z.string() })).optional(),
  agent: z
    .strictObject({
      title: z.string(),
      label: z.string(),
      steps: z.array(z.strictObject({ name: z.string(), who: z.string(), text: z.string(), example: z.string().optional(), change: change.optional(), picture: z.string().optional(), note: z.string().optional(), related: related.optional() })),
    })
    .optional(),
  decisions: z.array(z.strictObject({ title: z.string(), text: z.string(), related: related.optional() })).optional(),
  learned: z.string().optional(),
  // The post to read next. Without it, or while it is not published, the newest post.
  next: z.string().optional(),
  // What the sharing image says. Without it, the image shows the title.
  card: z.strictObject({ title: z.string(), before: z.string(), after: z.string(), alt: z.string() }).optional(),
});

// The small form on the home page. Without this file, the home page leaves it out.
const toy = defineCollection({
  loader: glob({ pattern: 'toy.yaml', base: './src/content' }),
  schema: z.strictObject({
    title: z.string(),
    hint: z.string(),
    button: z.string(),
    borrow: z.string(),
    tidied: z.string(),
    empty: z.string(),
    already: z.string(),
    honest: z.string(),
    examples: z.array(z.string().max(34)).min(2),
    /** One line for each of the five rules in src/lib/tidy.ts, in order. */
    rules: z.array(z.string()).length(5),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/projects' }),
  schema: z
      .strictObject({
        title: z.string(),
        summary: z.string(),
        when: z.string().optional(),
        status: z.string().optional(),
        linkLabel: z.string().optional(),
        order: z.number(),
        caseStudy: z.boolean().default(false),
        draft: z.boolean().default(false),
        picture: z.string().optional(),
        picturePhone: z.string().optional(),
        pictureAlt: z.string().optional(),
        caption: z.string().optional(),
        study: study.optional(),
        metaDescription: z.string().max(160).optional(),
      })
      .refine((p) => !p.caseStudy || (p.study && p.metaDescription && p.linkLabel), { message: 'A case study needs study, metaDescription and linkLabel' })
      .refine((p) => !p.picture || p.pictureAlt, { message: 'A picture needs a pictureAlt that says what it shows' }),
});

const experience = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/experience' }),
  schema: z.discriminatedUnion('kind', [
    z.strictObject({
      kind: z.literal('job'),
      company: z.string(),
      title: z.string().optional(),
      start: day,
      end: day.optional(),
      detail: z.string().optional(),
    }),
    z.strictObject({
      kind: z.literal('education'),
      field: z.string(),
      degree: z.string().optional(),
      college: z.string().optional(),
      grade: z.string().optional(),
      start: day,
      end: day,
    }),
  ]),
});

const skills = defineCollection({
  loader: glob({ pattern: 'skills.yaml', base: './src/content' }),
  schema: z.strictObject({
    groups: z.array(z.strictObject({ name: z.string(), items: z.array(z.string()).min(1) })).length(4),
  }),
});

export const collections = { profile, about, work, labels, notFound, posts, writing, toy, projects, experience, skills };
