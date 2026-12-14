# The Engawa Bridge

How Tsugite brings reflections from [Engawa](https://github.com/bowo-prasetyo/engawa)'s journal in as fragments (design §2.3). This is also the **contract** between the two apps: the few things in Engawa that Tsugite relies on. A change to any of them in Engawa should be checked against this page.

Engawa keeps the same contract from its side in [docs/TSUGITE_CONTRACT.md](https://github.com/bowo-prasetyo/engawa/blob/main/docs/TSUGITE_CONTRACT.md), and its `tests/tsugite-contract.test.js` checks each item against Engawa's own code. The two pages describe one contract: when one changes, update the other, and change this bridge (`src/services/engawaBridge.js`) to match.

## 1. Principles

* **Only when asked.** Nothing is read until the visitor presses "Look for Engawa's journal" or chooses a file. Tsugite never reads Engawa's data in the background.
* **Read-only.** Tsugite never writes to, upgrades, creates or deletes Engawa's database, keys or caches.
* **Never decrypts.** Reflections sealed by Engawa's passphrase lock are counted and described, never opened. Tsugite never asks for, receives or stores that passphrase.
* **Version-tolerant.** Tsugite reads a small set of fields and skips anything it does not recognise. An Engawa change outside this contract cannot break the bridge; a change inside it makes the bridge report "nothing found" rather than fail.
* **The visitor chooses.** Every reflection is listed; the visitor ticks the ones to bring in.

## 2. Two Ways In

| Source | When | How |
|---|---|---|
| **This browser** | Engawa has been used in the same browser (same origin). | Read Engawa's IndexedDB database directly, read-only. |
| **An export file** | Another browser or device, or a locked journal. | Engawa's *Export (JSON)* file, chosen on the bridge page. |

Both lead to the same list. The page is `/#/engawa`, linked from the Workbench and from Settings. Choosing an Engawa export in Settings' *Import a backup* explains that it is an Engawa file and links to the bridge page.

## 3. The Contract

### 3.1 The database (same browser)

| Item | Tsugite relies on |
|---|---|
| Database name | `engawa` |
| Object store | `entries` (key path `id`) |
| Plain reflection | `id` (string, ≤ 100 characters), `createdAt` (milliseconds since the epoch), `text` (non-empty string) |
| Sealed reflection | `encrypted: true` (its other fields are not read) |

Other fields (`updatedAt`, `mood`, `promptId`, the `meta` store and its lock record) are ignored. A record that does not match is skipped and not counted.

### 3.2 The export file

```json
{ "format": "engawa-journal", "version": 1, "entries": [ { "id": "…", "createdAt": 0, "text": "…" } ] }
```

* `version: 1` (plain): read with the same rules as §3.1.
* `version: 2` (a *locked copy*): refused with a message. It opens only with the passphrase, which Tsugite never handles. The message suggests unlocking the journal in Engawa and using *Export (JSON)*, which makes a plain copy.
* A higher version: refused with a message asking the visitor to tell the project, since Tsugite needs updating.

## 4. Opening Engawa's Database Safely

Opening an IndexedDB database that does not exist **creates** it. An empty `engawa` database at version 1 would break Engawa: its upgrade step creates the `entries` store only when upgrading from version 0. So the bridge:

1. Asks `indexedDB.databases()` first, where the browser offers it, and stops if there is no `engawa` database.
2. Opens with **no version number**, so an existing database opens at its own version and is never upgraded.
3. Aborts the open if an upgrade is requested anyway (which happens only when the database does not exist), so nothing is created.
4. Reads in one read-only transaction, then closes the connection at once, and closes it early if Engawa asks to upgrade (`versionchange`).

`tests/engawa-bridge.test.js` checks that looking for a journal that is not there leaves no `engawa` database behind, and that Engawa's records are byte-for-byte unchanged after a read.

## 5. Bringing a Reflection In

Each chosen reflection becomes a fragment:

| Field | Value |
|---|---|
| `id` | `engawa-<reflection id>`, so bringing the same reflection in twice does nothing |
| `kind` | `engawa` |
| `text` | the reflection's text (no `parts`) |
| `createdAt` | the reflection's `createdAt`, so it keeps the day it was written |
| `updatedAt` | the time it was brought in |
| `source` | `{ "type": "engawa", "entryId": "<reflection id>" }` |

A reflection already brought in is shown as *Already here* and cannot be ticked. Its Tsugite copy is independent: editing it in Tsugite does not touch Engawa, and later edits in Engawa are not copied over.

In lists, these fragments carry a *From Engawa* tag. They are edited with a single text field, since they have no three-part structure, and they can be bound into vignettes like any scrap.
