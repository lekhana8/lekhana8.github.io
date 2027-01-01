# Adding a post

A post is one folder with one text file in it. The folder's name becomes the address:

`src/content/posts/my-first-post/index.md` becomes `/writing/my-first-post/`

Use small letters, numbers and hyphens in the name. Don't change it later, because links to the post would stop working.

> **Anyone can read this repository once it is public, drafts included.** `draft: true` keeps a post off the site, but not secret. Keep private writing somewhere else until it is ready.

## Add it on the GitHub website

1. Open the repository and choose **Add file**, then **Create new file**.
2. In the name box, type `src/content/posts/my-first-post/index.md`. Each `/` makes a folder.
3. Paste this, and change it:

       ---
       title: My first post
       summary: One sentence that says what the reader gets.
       date: 2027-01-05
       ---

       Write here. Leave an empty line between paragraphs.

4. Choose **Commit changes**, and commit to the `main` branch.

For pictures, open the new folder, then choose **Add file** and **Upload files**. Upload the pictures **before** you name them in the text, or the site will stop and say that a picture is missing.

**On a computer:** make the same folder and file. Run `npm ci` once, then `npm run dev`, and open the address it prints. Drafts show there. Then commit and push to `main`.

## The lines at the top

| Line | Needed? | What to write |
|---|---|---|
| `title` | Yes | Up to 90 characters |
| `shortTitle` | When the title has 60 characters or more | Under 60 characters. Search results, shared links, the sharing picture and the "Newest post" line on the home page show it. Everywhere else shows the full title |
| `summary` | Yes | Under 155 characters. Search results and shared links show it |
| `date` | Yes | Year-month-day. Newest posts come first |
| `promise` | No | Up to 20 words for the home page, in place of the summary |
| `order` | No | `1`, `2` and so on, when two posts share a date. Lower comes first |
| `updated` | No | The day you changed the post in a way readers should know about |
| `cover` | No | `./cover.svg` or `./cover.png`, a picture in the same folder |
| `coverAlt` | With a cover | What the cover shows, for people who can't see it |
| `coverCaption` | No | A short line under the cover |
| `next` | No | The folder name of the post to suggest at the end |
| `firstPublished` | No | The Medium address, when the post was on Medium first |
| `canonical` | No | Only when the original lives on another site and should stay the main one |
| `draft` | No | `true` keeps the post off the site |

If a value has a colon or a quote mark in it, put the whole value in "double quotes".

## Inside the text

| For | Write |
|---|---|
| A heading | `## Heading`, or `### Smaller heading`. Not a single `#`, because the title is that one |
| A link | `[the words](https://address)` |
| Strong words | `**words**` |
| A list | `- item`, or `1. item` |
| A quote | `> The words` |
| A picture | `![What it shows](./picture.png)` |
| A picture with a caption | `![What it shows](./picture.png "The caption")` alone on its line |
| A key or a short command | `` `Ctrl+B` `` |

A drawing can follow the site's colors. Save it as an SVG with a `viewBox`, and use names from `src/styles/colors.css` in place of fixed colors, such as `stroke="var(--line)"`. If something in the file can't be used, the site stops and says what. Any other picture is shown as it is.

A note is three lines. Code starts and ends with three backticks, with the language after the first three. Readers get a copy button.

    :::note
    Something useful that would interrupt the text.
    :::

    ```python
    print("hello")
    ```

## What happens after you save

Open the **Actions** tab. GitHub checks the site and then publishes it, which takes a few minutes. A green tick means the post is live. A red cross means nothing changed on the site: open the run, and the message names the file and says how to fix it.

**To correct a post,** open its `index.md`, choose the pencil, change it and commit. For a small typo that is all. For a real change, add `updated`. **To take a post down,** add `draft: true`.

## Copy it to Medium

Publish here first, so that search engines see this site as the original.

1. Copy the post into a new Medium story.
2. Before you publish it, open the story's settings, then **Advanced settings**.
3. Tick **This story was originally published elsewhere**, and paste the post's address on this site as the canonical link.

Medium explains it here: https://help.medium.com/hc/en-us/articles/360033930293-Set-a-canonical-link
