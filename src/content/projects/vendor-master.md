---
title: Vendor Master
summary: Supplier records arrive with names in other languages, misplaced addresses, and missing cities. I built Vendor Master at Infosys, end to end, to clean them. Describe a rule in one sentence, and its AI agent writes it and tests it before you save.
when: Infosys, Sep 2025 to now
status: Live
linkLabel: Read how the agent works
picture: vendor-master.svg
picturePhone: vendor-master-phone.svg
pictureAlt: Three messy spellings of one invented company, joined by arrows into a single clean supplier record.
caption: every company here is made up, misspellings included
order: 1
caseStudy: true
metaDescription: Follow one plain sentence as an AI agent turns it into a data-cleaning rule, and see how code and a person check it before it’s saved.
study:
  title: "Vendor Master: how one sentence becomes a tested rule"
  intro: Companies keep long lists of suppliers, and the lists get messy. I built a system that cleans them, with an AI agent you can ask for new rules. This page follows one request from the first sentence to the saved rule.
  facts: [Infosys, Senior Systems Engineer, Built end to end]
  card:
    title: How one sentence becomes a tested rule
    before: "__oddmoth__ __lanterns__ ((l.l.c.))"
    after: Oddmoth Lanterns LLC
    alt: The words “How one sentence becomes a tested rule”, above a messy supplier name and its tidy version.
  problem:
    text: A supplier can be in the same list several times and never look the same twice. Names arrive in different languages. Addresses land in the wrong boxes, and the city or country may be missing.
    sample: [oddmoth lanterns l.l.c., Oddmoth Lanterns LLC, ODDMOTH LANTRENS]
    note: one company or three?
    label: Invented sample
  built:
    - name: The screens
      text: Where people upload a list, choose rules, talk to the agent, and review the results. Built in Angular.
    - name: The services
      text: They store each project, decide who can see it, and pass the work along. Built in Python.
    - name: The cleaning steps
      text: More than 30 rules run in a set order. Records wait in a queue, so a large file doesn’t freeze the screen.
    - name: The agent
      text: It turns a request in plain English into a rule the cleaning steps can run.
  agent:
    title: One request, six steps
    label: Invented sample
    steps:
      - name: Ask
        who: AI
        text: The agent asks up to three questions at a time until the request is clear.
        example: “Remove everything in the vendor name after a ((comma)).”
        note: what if there are two?
        related: { post: ask-before-you-build, label: Read why it asks first }
      - name: Write
        who: AI
        text: It writes the rule in a fixed format that the system can read.
        example: "Column: Vendor.\nKeep: the text before the first comma."
      - name: Check
        who: Code
        text: Ordinary code checks the rule and lists anything wrong with it.
        example: "Column: ((Vendor))"
        note: there’s no column with that name
      - name: Fix
        who: AI
        text: The errors go back to the AI, which gets up to two more tries.
        change: { before: "Column: ~~Vendor~~", after: "Column: __Vendor Name__" }
      - name: Try
        who: Code
        text: The rule runs on sample rows, and the person sees each name before and after.
        change: { before: "Oddmoth Lanterns~~, formerly Oddmoth & Sons~~", after: "**Oddmoth Lanterns**" }
      - name: Accept
        who: Person
        text: Nothing is saved until a person says yes.
        picture: yes-save-it.svg
        note: saved for this project
  decisions:
    - title: Code checks the AI
      text: Some mistakes can be measured, such as a translation that’s far too short. I wrote those checks in ordinary Python, so they give the same answer every time.
      related: { post: i-dont-let-the-ai-check-its-own-work, label: Read how I check its work }
    - title: No agent framework
      text: A framework is ready-made code for running an AI’s steps. I wrote the steps directly instead. The order is set in code, and Fix runs only when Check finds a problem.
    - title: Every change leaves a trail
      text: Reviewers see the original next to the cleaned version, with the rules that changed it. They can question a result without guessing where it came from.
  next: ask-before-you-build
  learned: "The AI is useful where the input is unclear: what someone meant, a name in another script, a city buried in an address. Wherever a program could do the checking, I gave it that job."
---
