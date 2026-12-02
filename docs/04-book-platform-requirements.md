# 04. Authory boundary

Books, pages, blocks, templates, PDF export, book folders, and print orders are Authory. Loopd does not build them, does not expose their APIs, and does not run their workers. Event folders are a Loopd feature.

The v1 backend contains that code because Loopd and Authory shared one service. That code is Authory's product. The Loopd frontend never implemented it.

## Where the products meet

Two things are shared in scheme, and not shared as one live system.

### User scheme

Authory and Loopd each have their own user pool. A Loopd account is not an Authory login, and an Authory account is not a Loopd login.

The records have the same shape, so a contract can talk about the same kind of person:

| Attribute | Meaning |
| --- | --- |
| id | Stable id inside that product's pool |
| email | Sign-in email |
| given name, family name | Profile |
| locale | Language preference |
| avatar | Profile image |
| role | `user`, `admin`, or `designer` on that product |
| account type | `authory`, `partner`, or `loopd` |

Loopd accounts are type `loopd` and live only in the Loopd pool. Authory accounts live only in the Authory pool.

### Object library

Both products store objects with the same kind of record: owner, file URL, thumbnail URL, source, and the flags and guest fields in document 05. Loopd uses that library for event media. Authory uses it for book and folder objects.

Loopd does not implement Authory book folders, file transfer between authors, or attaching an object to a book. Loopd does implement event folders. An event folder is not an Authory book folder.

## How they connect

`X-1` The only connection between the pools is OAuth. Authory is the client and Loopd is the authorization server. The endpoints, scopes, and token rules are in `docs/StartBrief/loopd-integration-briefing.md` and `docs/StartBrief/loopd-authory-api.openapi.yaml`. Loopd does not call Authory to sign a member in.

`X-2` OAuth does not merge the pools. A successful link means "this Loopd user corresponds to this Authory user". It does not let either system read the other's password store or session store.

`X-3` Loopd writes only under `loopd/accounts/{loopd_account_id}/events/…`. Authory writes only under `accounts/{authory_account_id}/…`. The same bucket is allowed. Authory copies Loopd bytes into its own prefix before a book uses them. Loopd does not write Authory's prefix.

`X-4` Guest sign-in stays inside Loopd. A guest is not an Authory user and is not taken through the OAuth link.

## What Loopd must not build

- Book create, edit, archive, restore, or delete.
- Pages, blocks, page locks, or the book realtime API.
- System templates, template review, or template publish.
- PDF export, HTML book render, flip-book, or print-file generation.
- Print checkout, print SKUs, invoices for printed books, or supplier submission.
- Authory book-folder create, rename, list, or delete. Event folders are in document 03.
- Book collaborator roles `COLLABORATOR`, `REVIEWER`, and `AUTHOR`, and the Novu reminder for those roles.

Designer and admin checks that exist only to review templates are Authory's. Loopd event access is the owner and the editors they invite, as in document 03.
