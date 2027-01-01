---
title: "Understanding tmux"
summary: My deployment commands lived in Notepad until a colleague showed me tmux. Sessions, windows, and panes gave each one its own place.
promise: Sessions, windows, and panes, explained by someone who's still learning them.
date: 2026-10-21
firstPublished: https://medium.com/@lekhanaundela8/understanding-tmux-from-terminal-chaos-to-sessions-windows-and-panes-be7236d00748
cover: ./cover.svg
coverAlt: A tangle of cables that ends in four neat boxes.
coverCaption: same cables, now with addresses
next: my-first-face-to-face-interview
---

The deployment wasn’t the hard part. Finding the right command was.

Before I started using tmux (terminal multiplexer), I was handling the frontend, backend, and several microservices from a single terminal. I was constantly switching directories with `cd` and `ls`, running Docker commands, and trying to keep track of what was running in each service. I kept deployment commands in Notepad, so whenever I needed one, I had to find the right note, copy the command, and paste it into the terminal. Sometimes finding the command felt like a task of its own.

A colleague introduced me to tmux. At first, the shortcuts felt confusing. It clicked when I understood its basic structure: sessions, windows, and panes.

## Sessions hold windows, and windows hold panes

A session is your workspace. It keeps your terminal work together and can remain running after you detach from it. Start a named session with:

```sh
tmux new -s my-project
```

A window is like a tab inside a session. Create one by pressing `Ctrl+B`, releasing the keys, and then pressing `c`. Use `Ctrl+B` followed by `n` or `p` to move between windows.

A pane is a split terminal inside a window. I find panes especially useful when working with multiple services. I can keep the frontend in one pane, the backend in another, a microservice in a third, and logs in another. Their output stays visible together, making it easier to monitor deployments.

![One terminal window split into frontend, backend, and logs.](./terminal.svg)

To split a pane left and right, press `Ctrl+B`, then `%`. To split it top and bottom, press `Ctrl+B`, then `"`. Move between panes with `Ctrl+B` followed by an arrow key.

Press `Ctrl+B` first and release it, then press the key in the table:

| Key | What it does |
|---|---|
| `c` | Create a window |
| `n` | Go to the next window |
| `p` | Go to the previous window |
| `%` | Split the pane left and right |
| `"` | Split the pane top and bottom |
| An arrow key | Move to the pane on that side |
| `z` | Fill the window with one pane, then press again to go back |
| `d` | Detach and leave the session running |

## Give each service its own pane

I might start a named session, then use separate panes for the frontend, backend, a Docker Compose service, and application logs. For example, the panes could run:

```sh
npm start
python app.py
docker compose up
tail -f app.log
```

Each command has its own place, so I don’t have to keep reusing one terminal or searching through notes.

Another small convenience is the shell history in each pane. When I need to repeat a recent command in the same shell, I can press the up arrow instead of finding it in Notepad and copying it again.

## The session stays when your connection drops

If a deployment is running inside a tmux session on a remote VM and my laptop or network connection disconnects, the process can continue running on the VM. Once I reconnect to the same VM, I can list sessions with `tmux ls` and reattach with:

```sh
tmux attach -t my-project
```

The VM itself still needs to stay up. If it shuts down or reboots, tmux cannot keep the deployment running.

## One key starts every shortcut

`Ctrl+B` is tmux’s default prefix key. Press it first, release it, and then press the command key. It took me a little while to get used to that sequence. Once familiar, the shortcuts stopped feeling like a collection of random keys.

I’m still learning tmux, but understanding sessions, windows, and panes has helped me organize terminal work and follow what is happening across multiple services.

If you use tmux, what is the shortcut you rely on most?
