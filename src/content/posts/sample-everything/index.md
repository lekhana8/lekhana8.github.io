---
title: "Sample post: everything a post can hold, with a title too long for search results"
shortTitle: "Sample post: everything a post can hold"
summary: A sample for testing. It uses every element a post can have, and it is long enough to scroll.
date: 2026-12-30
cover: ./cover.svg
coverAlt: A circle, a square and a triangle in a row, drawn with dark lines
draft: true
---

This is a sample for testing the site. It is not a real post, and nothing in it is about a real person or a real project. It is here so that every part of a post can be seen and checked before the first real one goes live.

The paragraphs are ordinary on purpose. A page that only ever holds one short line per paragraph hides the problems that real writing brings, such as lines that run too wide, gaps that are too small, and headings that sit closer to the text above them than to the text below. This paragraph is long enough to fill several lines at any width, which is what the line length check needs.

## Words inside a line

A sentence can hold **strong words**, *words with emphasis*, a [link to another sample](/writing/sample-circle/), and a little code such as `git status`. None of these should change the height of the line they sit in. A link must be easy to see without relying on color alone, and it must still look like part of the sentence.

Some words are long. A file path such as `/a/folder/with/a/long/name/and/another/folder/inside/it/and/one/more/file.txt` has no spaces in it, so on a phone it has to break across lines. If it doesn't, the whole page becomes wider than the screen and every other line is harder to read.

### A smaller heading

Smaller headings split up a long section. They should look clearly smaller than the heading above, and clearly different from a line of strong text. Most posts won't need them.

## Lists

A list with dots suits items that could go in any order:

- a kettle
- a cup, which needs to be larger than it looks in the shop
- two biscuits, one of which may be gone before the tea is ready

A list with numbers suits steps:

1. Fill the kettle with fresh water.
2. Boil it, and warm the cup while you wait.
3. Pour the water over the tea and leave it for four minutes. Longer is fine if you like it strong, but the taste changes quickly after the fifth minute.
4. Add milk last.

## Pictures

A wide picture takes the full width of the text and keeps its shape.

![Six squares in a row, drawn with dark lines](./wide.png "A wide picture with a caption, which explains what to look at")

A tall picture is harder. On a phone it can fill more than one screen, and on a large screen it can push everything else out of view.

![Five circles stacked from top to bottom, drawn with dark lines](./tall.png "A tall picture with a caption")

A picture can also go without a caption:

![A circle, a square and a triangle in a row](./cover.svg)

A drawing can also follow the colors of the site, so it changes when they do:

![A box with a tick in it, drawn in the colors of the site](./follows-colors.svg "A drawing in the site's own colors")

Every picture has a description for people who can't see it. The site stops the build when one is missing, so nobody has to remember it.

## Code

A short block of code keeps its spaces and its line breaks:

```python
def tidy(name: str) -> str:
    """Remove extra spaces and use capital letters at the start of words."""
    words = name.split()
    return " ".join(word.capitalize() for word in words)


print(tidy("  a   sample    name "))  # A Sample Name
```

One very long line must scroll inside its own block and never move the page:

```bash
echo "this is one long line that keeps going well past the edge of a phone and past the edge of the text on a large screen too" | tr 'a-z' 'A-Z' | fold --width=40 | head --lines=3
```

Code can hold characters that mean something in a web page, and the copy button has to give them back exactly:

```html
<p class="greeting">Tea & biscuits < dinner</p>
```

## Notes, quotes and tables

:::note
This is a note. It holds something useful that would interrupt the text if it were in the middle of a paragraph. It can have **strong words** and a [link](/writing/) too.
:::

> This is a quote. It is set apart from the text so that a reader can tell at once that somebody else said it, or that it is worth reading twice.

A table suits small sets of facts that share the same shape:

| Drink | Water | Minutes |
|---|---|---|
| Black tea | Just boiled | 4 |
| Green tea | Cooler, about 80 degrees | 2 |
| Herbal tea | Just boiled | 6 |

Some tables hold keys, and every key has to appear exactly as it is typed:

| Key | What it does | When it helps |
|---|---|---|
| `Ctrl+b` | Starts a command | Before every other key in this table |
| `%` | Splits the screen into a left and a right half | Comparing two files |
| `"` | Splits the screen into a top and a bottom half | Watching a log under the command that writes it |

On a phone, a table that is too wide scrolls on its own. The page around it stays still.

---

## Why the samples stay

Once real posts exist, this one still has a job. It is the longest page with every kind of element on it, so a change to the styles can be checked here in one look. A change that breaks tables or code would otherwise go unseen until somebody wrote a post that used them.

It also gives the automatic checks something to work on. They measure the length of the lines, press the copy buttons, compare the text that was copied with the text in the file, and look for anything that makes the page wider than a phone. They do this on every post, but a short post would pass most of them without proving much.

Because it is marked as a draft, it never reaches the live site. It can be seen only when the site runs on a computer, or in a build made for testing. If you can read this sentence at the public address, something has gone wrong, and the check that guards against it has failed too.

That leaves the ending. Posts here usually close with a question, and the question is part of the text. So: which of these elements would you leave out first?
