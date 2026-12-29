# ![Smart Team](public/team-48.png) Smart Team

[繁體中文](README.md) · **English**

**Bring people and AI assistants from different platforms into one conversation.** Chat privately with ChatGPT, Claude, Gemini, Grok or DeepSeek, or invite several assistants to a group. They can divide up tasks and build on earlier replies as the conversation unfolds.

Smart Team is an unofficial Traditional Chinese adaptation of [OpenTeam 1.0.3](https://github.com/afumu/openteam/releases/tag/v1.0.3) using the [OpenTeam UI](https://github.com/afumu/openteam).

## Download and install

[Latest release](https://github.com/Aenemu/Smart-Team/releases/latest) · Browser extension **1.5.18** · Windows helper **1.5** (build 1.5.14)

| Download | How to use it |
| --- | --- |
| [Smart-Team-Firefox-1.5.18.xpi](https://github.com/Aenemu/Smart-Team/releases/download/v1.5.18/Smart-Team-Firefox-1.5.18.xpi) | **Firefox.** Open `about:addons`, click the gear icon, choose **Install Add-on From File**, then select the downloaded XPI. |
| [Smart-Team-Firefox-1.5.18.zip](https://github.com/Aenemu/Smart-Team/releases/download/v1.5.18/Smart-Team-Firefox-1.5.18.zip) | **Firefox temporary installation.** Extract the ZIP, open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on** and select `manifest.json`. Reload this unsigned build after each browser restart. |
| [Smart-Team-Chrome-1.5.18.zip](https://github.com/Aenemu/Smart-Team/releases/download/v1.5.18/Smart-Team-Chrome-1.5.18.zip) | **Chrome.** Extract the ZIP, open `chrome://extensions`, enable **Developer mode**, click **Load unpacked** and select the extracted folder. |
| [Smart-Team-1.5.exe](https://github.com/Aenemu/Smart-Team/releases/download/v1.5.18/Smart-Team-1.5.exe) | **Optional Windows x64 helper.** This unsigned Rust executable provides local CLI access, waits for task results and manages local copies of reports. It runs without Node.js. |

Before updating, download an encrypted backup from **Settings → Backup and Restore** and save important reports separately. Keep the same browser profile and extension ID. Avoid uninstalling the existing extension first.

## Start a conversation

1. Sign in to each assistant’s website in the same browser profile. Web mode uses your existing sessions without an API key. Each platform’s account and usage limits still apply.
2. Choose a contact for a private chat, or create a group and add assistants from the members panel. Each group supports one assistant per website.
3. Send a message to everyone or type `@name` to choose who replies. In a group message, click an avatar to chat privately or a name to mention that assistant.
4. Set the speaking order and number of rounds in group settings. Assistants can ask to go first, keep their place, defer, let someone speak first, give up their turn or stay silent. Polling for preferences and running multiple rounds generate extra requests to the websites.
5. Click your avatar at the bottom left to change your picture or your name to edit it. Leave your group nickname blank to use your personal name.

## Tasks and reports

Start the Windows helper and enable local agent control. The CLI can select a sender, assign tasks and wait for the first report, a particular member or the end of a round. See the [Windows guide (Traditional Chinese)](windows/README.md).

Smart Team saves the marked portion of a report locally as Markdown. The group sees a file button and any public comment. Open the group members panel or a contact’s details to view, download or delete reports. **Delete all** affects only the current conversation and the helper’s matching copies. The chat retains a deletion notice and any public comment. Files you downloaded separately and conversations on the original websites remain untouched.

## Data and permissions

- **Group content goes to participating third-party websites.** Mentions select who replies this turn. Other members may receive the message as context later. Avoid sharing sensitive information.
- Automatic delivery overwrites drafts in embedded website input fields. Site changes, expired sessions and usage limits can interrupt delivery or reply collection.
- Chats and settings stay in local browser storage. Protect your backups, which may contain private agent notes and saved keys. Chat backups exclude avatars, separate report files and unsent drafts.
- The extension accesses the five assistant websites and the clipboard. It adjusts response headers to let those sites load in embedded frames. Local control is off by default. When enabled, it can connect to `127.0.0.1:19305`. See the [manifest](public/manifest.json) and [user guide (Traditional Chinese)](public/使用說明.txt).

## Build and test

Use Node.js 24. No npm dependencies are required.

```sh
node build.cjs
node verify.mjs
```

Rebuild after editing and load the extension from `dist/Chrome` or `dist/Firefox`. Tests use simulated data and send no live messages. Node.js 24 may print an ExperimentalWarning when using its built-in TypeScript support.

## Source guide

| Feature | Start here |
| --- | --- |
| Message composer, Enter key and @ menu | [composerView.ts](src/teamPage/composerView.ts) |
| Mentions and broadcasts | [mentionParser.ts](src/group/mentionParser.ts) |
| Embedded sites and keyboard focus | [iframeHost.ts](src/teamPage/iframeHost.ts), [composerFocus.js](src/teamPage/composerFocus.js) |
| Chat layout and scroll position | [messagesView.js](src/teamPage/messagesView.js), [team.html](public/team.html), [team.css](public/team.css) |
| Speaking order and rounds | [replyOrder.js](src/background/replyOrder.js) |
| Silence, handoffs and private notes | [privateNotes.js](src/background/privateNotes.js) |
| Prompts, mentions and relay conversations | [exchange.js](src/background/exchange.js), [promptBuilder.js](src/background/promptBuilder.js) |
| Reading replies from websites | [Site adapters](src/content/sites), [replyObserver.js](src/content/replyObserver.js) |
| Message delivery and retry protection | [webComposer.js](src/content/webComposer.js), [promptDeliveryRetry.ts](src/background/promptDeliveryRetry.ts) |
| Chat data and settings | [store.js](src/group/store.js), [types.ts](src/group/types.ts) |

## Architecture and limitations

[entries.json](entries.json) sets the load order for four entry points. Each TypeScript file has its own scope and uses named imports. The manifest’s `inputs` connect external JavaScript functions, while `exports` expose selected functions within the same entry point. The content script runs as a single file. Edit `src` or `public` and rebuild to regenerate `dist`.

The TypeScript modules were ported from OpenTeam 1.0.3 and retain Smart Team’s custom behavior. The remaining JavaScript combines new features with code recovered from earlier releases. Some local variables still have short names. The project does not fully reproduce the original TypeScript types, comments or upstream Vite toolchain.

The `vendor` directory contains upstream third-party libraries for the AI SDK, Markdown and the X6 graph editor. The Windows helper lives in `windows` and builds separately from the browser extension.

## License

Required Notice: Copyright (c) 2026 OpenTeam contributors.

Use is limited to noncommercial purposes permitted by the [PolyForm Noncommercial License 1.0.0](LICENSE).
