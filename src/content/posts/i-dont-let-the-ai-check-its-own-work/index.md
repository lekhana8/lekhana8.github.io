---
title: I don't let the AI check its own work
summary: Some of an AI's mistakes can be caught with a ruler. Here's how I check translated company names, and what still gets through.
promise: Some wrong answers look fine until you measure them.
date: 2027-01-01
order: 1
cover: ./cover.svg
coverAlt: An exam page with arms and a smile ticks all its own answers, while a ruler waits beside it.
coverCaption: full marks, suspiciously
next: ask-before-you-build
---

AI makes mistakes. I see it when I check restaurants, and with plenty of other things too, so I don't expect it to be 100% right. A restaurant I can check for myself. At work, a wrong name can slip into a supplier's record, so it needs a check.

Take ミカン運輸株式会社. I made that example up. Suppose an AI translates it as "Co". The answer is neat, confident, and useless.

At Infosys I build Vendor Master, which cleans up supplier records. Some of those records have company names in other scripts, and an AI turns them into English. It doesn't get to decide whether the English is any good.

I could ask it. "Is this translation right?" It would answer, and then I'd have two answers to worry about. So I work the other way around: if a program can check a result, a program should.

## A ruler catches the short ones

The Japanese name has nine characters. "Co" has two. English usually needs more letters than Japanese needs characters, so an answer that much shorter has lost something.

Code can spot that without knowing any Japanese:

```python
def looks_like_a_name(original, translated):
    answer = translated.strip()
    long_enough = len(answer) >= len(original) / 2
    only_digits = answer.replace(" ", "").isdigit()
    return long_enough and not only_digits
```

Give it that name and "Co" fails, because two is less than half of nine.

:::note
yours will be different
:::

"Half the length" is a number I picked for this example, not the one I use at work. The right number depends on the languages you handle. Japanese packs a lot into one character, and Arabic doesn't, so they shouldn't share a limit.

When a translation fails, the original name stays. A name still in Japanese looks unfinished, which makes it easier to notice. A wrong one in English looks done.

## Some answers aren't names at all

Suppose the AI returns "90210" instead. That's five characters, which is long enough to pass the ruler. It still isn't a company name, and that's what the `only_digits` line is for.

Neither check is clever, and neither needs to be. They give the same verdict every time, and I can test them without calling the AI at all. If a check fails, I can read the line that failed it.

Asking the AI to grade itself would mean a second call for every name, with its own cost and its own chance of being wrong. These two lines run the moment the answer arrives.

## Count the answers too

An AI can also lose an answer completely. I send it names in batches, so the code counts what comes back. Ten names in should mean ten answers out. If the count is off, it asks again, and after a few tries it sends the names one at a time.

![Rows of boxes, each with a tick, except for one empty box.](./count-the-answers.svg "count them, one is missing")

## What a ruler can't tell you

Now suppose the answer is "Mandarin Transport". It's long enough, it isn't digits, and it arrived on time. Every check passes.

It may still be wrong. Mikan is a small Japanese citrus fruit, often called a mandarin in English. It could also simply be the company's name, in which case it should stay "Mikan Transport". You can't settle that by measuring.

:::note
over to a person
:::

So these checks can tell me an answer is bad. They can't tell me it's good. That part goes to a person, who sees the original and the cleaned name together and makes the call.

Each check saves that person from reading one more obvious mistake. None of them removes the need to read.

## Try it on your own AI

Take one thing your AI returns and write down what must be true of every good answer. It might be a length, a count, a date that exists, or a total that adds up. Hand each of those to ordinary code. Keep people for what's left.

What's the simplest check that has ever saved you?
