---
title: "Ask before you build: what my AI agent does first"
summary: '"Remove everything after the comma" sounds clear until a name has two. Here''s why my AI agent asks questions before it writes a rule.'
promise: '"After the comma" is clear until there are two.'
date: 2027-01-01
order: 2
cover: ./cover.svg
coverAlt: A company name with two commas in it, and a pencil hovering between them.
coverCaption: one comma was never the problem
next: i-dont-let-the-ai-check-its-own-work
---

Someone asks for a rule: "Remove everything after the comma." It sounds finished. Then a row turns up that says "Fennelquay Paper, Leeds, UK".

I invented that company, and I gave it one comma too many on purpose.

The person knows which comma they meant. They just didn't say, because they weren't picturing this row. That detail is in their head, so no prompt I write can supply it. Something has to ask them first.

## One sentence, two correct rules

There are two fair ways to follow that instruction:

- Cut at the first comma, and you get "Fennelquay Paper".
- Cut at the last comma, and you get "Fennelquay Paper, Leeds".

![The name "Fennelquay Paper, Leeds, UK" shown twice, cut at the first comma and then at the last.](./two-commas.svg "both are right, only one is wanted")

Both did what they were told. Only one is what the person wanted, and nothing in the sentence says which.

I could add a line to the prompt: "If there are several commas, use the first." That would only be me guessing once, on behalf of everyone who uses it. The next person might be keeping the city on purpose.

## A good question changes the rule

At Infosys I build Vendor Master, which cleans up supplier records. Part of it is an AI agent that turns a plain sentence into a cleaning rule. Before it writes anything, it can ask.

For our row, a useful question looks like this:

> Some names have more than one comma. Where should I cut?
>
> 1. At the first comma
> 2. At the last comma

:::note
if the answer changes nothing, skip it
:::

Here's a simple test for a question like that. If every answer leads to the same rule, don't ask it. Here each answer leads to a different rule, so it earns its place.

The agent also shouldn't ask what it can look up. Mine gets the list of columns and the existing rules before it starts, so it doesn't need to ask whether there's a column for the name.

Say the person picks the first comma. Now there's only one rule to write:

> In the vendor name, find the first comma. Remove it and everything after it.

"Fennelquay Paper, Leeds, UK" becomes "Fennelquay Paper". It took one question and one click.

## Three questions at a time, and no more

An agent that asks about everything is a form with better manners. So mine asks at most three questions at a time, and a question that offers choices gives no more than four.

The prompt tells the AI about those limits. Ordinary code then enforces them by dropping anything extra, because a limit in a prompt is only a request.

The cap is on each round, not on the whole conversation. If the answers leave something unclear, the agent can ask again.

## It can only ask about what it notices

This is the weak spot. If the agent never considers a second comma, it won't ask about one. It'll write a confident rule for the wrong reading.

So asking is the first safeguard and not the last one. Ordinary code checks the finished rule. Then it runs on sample rows, and the person sees the names before and after. Nothing is saved until they accept it.

If the agent misses the question, "Fennelquay Paper, Leeds" can still show up in that preview and look wrong to the one person who'd know. That depends on the sample including such a row, so it isn't a guarantee either.

## Before you make the prompt longer

Next time an AI gives you the wrong thing, look at what it was missing. If you knew it, put it in the prompt. If only the person asking knew it, a longer prompt won't help, and a question might.

When has one question saved you from building the wrong thing?
