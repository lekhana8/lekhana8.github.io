# Portfolio

Static site built with Astro. Node 22.

    npm ci
    npm run dev             work on the site, drafts included
    npm run check           type check, build, and test the built site, with and without drafts
    npm run check:release   the same, and fail if a launch fact or a published post is missing
    npm run build:preview   fold the real site into one file, for a private preview

The site's address is one setting, `SITE_URL`. Its default is in `astro.config.mjs`, and `deploy.yml` sets it for the live site.

A push to `main` publishes the site once the repository is public. Work on a branch.

Before every push, run `check:release` with `DENYLIST_FILE` set to the private list of terms. GitHub does not have that list.

## Changing content

Everything the site says is in `src/content/`. A missing optional fact is left off the page.

- **New post:** see [docs/adding-a-post.md](docs/adding-a-post.md).
- **New project:** add a Markdown file to `projects/`. `caseStudy: true` gives it its own page, which also needs `study`, `metaDescription` and `linkLabel`.
- **Small words** such as button labels are in `labels.yaml`.

- **A photo of you:** put the file in `src/content/`, at least 800 pixels wide, and add `photo` and `photoAlt` to `about.yaml`. It replaces the drawing of the desk.
- **The toy on the home page** has its words and examples in `toy.yaml`.

## Changing the look

- **Colors** are all in `src/styles/colors.css`. Change one there and the pages, the drawings, the icon and the sharing pictures follow. `npm run check` fails if text becomes hard to read, or if a color is written anywhere else.
- **Type and spacing** are in `src/styles/tokens.css`, and everything else in `site.css`. The fonts are npm packages, so nothing loads from another site. Their licenses are at `/fonts.txt`.
- **Drawings** are SVG files in `src/drawings/`. They name colors, such as `fill="var(--mark)"`.

## How it fits together

- `src/lib/posts.ts` has `getPosts()`, the one place that decides which posts are published.
- `integrations/` checks the posts before a build, turns Markdown into HTML, and draws the sharing pictures and the icon.
- `src/scripts/` holds everything that moves. Each part works, or is left out, without JavaScript and when a reader asks for less movement.
- `scripts/checks/` holds the tests. They read the post files themselves, so a mistake in the site's code cannot hide.
