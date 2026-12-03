# 05. Data model

Loopd v2 implements Member, Account, Event, Event folder, User asset, Event invite, Event editor, Audit entry, and Event add-on. Member and Account are the user scheme. User asset is the object library. Those two schemes match Authory's, and the pools and stores stay separate. Document 04 is the boundary.

Book, page, block, book folder, book authorisation, and print order appear below so the shared history is written down. They are Authory's tables. Loopd does not create them.

Table names and DynamoDB keys are v1 storage details. A new database may use different physical keys. It may not drop a Loopd field or change its meaning.

The forthcoming schema design can replace the Loopd entities. Until it arrives, this is the schema.

Greenfield means Loopd's tables start empty. It does not mean the shape is free to redesign.

## Account

One account has one owner. An owner account has many events. An agency account has a bundle of sub-accounts and no events of its own.

| Field | Meaning |
| --- | --- |
| `id` | Account id |
| `owner_id` | The single owner |
| `kind` | `owner` or `agency` |
| `parent_account_id` | Set on a sub-account. Points at the agency. Empty for a direct owner |
| `bundle_size` | For an agency: 5, 10, or 20. Empty otherwise. Price and total storage come from the parameters in document 03 |
| `bundle_interval` | For an agency: `monthly` or `annual`. Empty otherwise |
| `bundle_period_start` / `bundle_period_end` | Annual term bounds used for upgrade pro-rata. Empty on monthly |
| `suspended` | Account flag. A suspended owner can only see the contact-the-agency message. A suspended sub-account still uses a bundle seat |
| `closed_at` | When a sub-account was closed and its seat was freed |
| `type` | `authory`, `partner`, or `loopd` |
| `account_name` | Display name |
| `partner_id` | Optional partner reference |
| `assets_id` | Optional asset-library id |
| `transfer_token` | Token used for file transfer |
| `delivery_addresses` | Stored delivery details |
| `last_accessed` | Last access time |
| `onboarding_setting` | Onboarding flag |
| `hints_tips_setting` | Hints preference |
| `newsletter_offers_setting` | Newsletter preference |
| `competitions_setting` | Competitions preference |
| `loopd_account_type` | Defaults to `basic`. Not the event plan |
| `created_at`, `updated_at` | Timestamps |

## Event invite

One row per invitation to one event.

| Field | Meaning |
| --- | --- |
| `id` | Invite id |
| `event_id` | Event |
| `email` | Address the Resend email is sent to |
| `phone` | Number the Twilio SMS is sent to |
| `status` | `pending`, `accepted`, or `revoked` |
| `created_at`, `updated_at` | Timestamps |

## Event editor

The accepted member on one event. Created when an invite is accepted.

| Field | Meaning |
| --- | --- |
| `id` | Editor id |
| `event_id` | Event |
| `member_id` | Loopd member |
| `created_at`, `updated_at` | Timestamps |

## Audit entry

Append-only. Written when an invite or editor is created, updated, or deleted.

| Field | Meaning |
| --- | --- |
| `id` | Entry id |
| `event_id` | Event |
| `actor_id` | Who made the change |
| `action` | Create, update, or delete |
| `subject` | Invite or editor id |
| `before`, `after` | Status before and after |
| `at` | Timestamp |

## Event add-on

A purchase on one event that adds storage for a fixed time and does not change `event_level`.

| Field | Meaning |
| --- | --- |
| `id` | Add-on id |
| `event_id` | Event |
| `bytes` | Storage added. The starting purchase is 10 GB |
| `price_gbp` | Price charged before VAT. The starting price is 10.00 |
| `starts_at` | Purchase time |
| `ends_at` | `starts_at` plus the duration parameter. The starting duration is 3 months |
| `payment_id` | Stripe payment |

## Authory records, not built by Loopd

The entities from here through Order, except Event and User asset, belong to Authory. They are listed so the object and user schemes can be compared. Loopd does not provision these tables.

## Account authorisation

Authory only. Grants one member a role on one book inside an account.

| Field | Meaning |
| --- | --- |
| `account_id` | Account |
| `authorised_id` | The other member |
| `book_id` | Book |
| `role` | `COLLABORATOR`, `REVIEWER`, or `AUTHOR` |
| `created_at`, `updated_at` | Timestamps. v1 uses the creation time as part of the key |

## Event

| Field | Meaning |
| --- | --- |
| `event_uuid` | Internal UUID. This is `event_id` on the Authory API |
| `owner_uuid` | The account owner. v1's `agent_uuid` is not a second owner |
| `event_id` | Public 8-character id used on guest links and the Loopd product API |
| `event_name` | Name |
| `event_date` | Date |
| `event_type` | Wedding, Party, Conference, Birthday, Other |
| `event_level` | `free`, `plus`, or `pro` |
| `event_logo` | Logo URL |
| `locale` | Event language |
| `theme_colour` | Hex colour |
| `custom_link`, `custom_link_value` | v1's remove-branding flag. Not a custom URL, and not the v2 control |
| `album_background` | Album background URL |
| `theme_shade` | Shade flag |
| `show_speed` | `{ Image, video }` seconds |
| `wall_background` | Wall background URL |
| `side_images` | Side-image flag |
| `qr_code` | QR flag |
| `video_sound` | Sound flag |
| `caption` | Caption flag |
| `approval_needed` | Moderation flag |
| `allowed_media` | `{ photos, videos, "text posts" }` as enabled flags. v1 stored videos under the key `images` |
| `album_rights` | 1 view-upload, 2 view-only, 3 upload-only |
| `guest_download` | Guest download flag |
| `public_upload` | When true, an upload URL can be issued with no session. Default false |
| `wall_opacity` | `{ opacity, blur }` |
| `welcome_title` | Welcome title |
| `welcome_font` | `{ font, size }` |
| `welcome_description` | Welcome body |
| `welcome_submit` | Submit label |
| `welcome_background` | Background URL |
| `welcome_background_animate` | Animation flag |
| `guest_consent_message` | Consent copy |
| `guest_terms_link` | Optional terms URL |
| `guest_require_consent` | Consent required flag |
| `custom_datafields` | Guest form fields. The API accepts only the types and rules in document 03 |
| `date_created`, `date_updated` | Timestamps |

Guest rows are not a DynamoDB entity in v1. They are CSV records associated with the event. v2 may store them as rows, and must still be able to export the same columns: Name, Email, Marketing Opt-In, Event ID, Timestamp, Guest ID, Custom Data.

## User asset

This is the object-library scheme both products share. Loopd stores event media as user assets. Authory stores its own objects in its own library, using the same fields. `books` stays on the record so the schemes match. Loopd does not fill it. `folder_id` on a Loopd asset points at an event folder.

| Field | Meaning |
| --- | --- |
| `created_by` | Uploader id |
| `filename` | Name, unique per uploader in v1 |
| `file_url` | Object URL |
| `thumbnail_url` | Thumbnail URL |
| `account_id` | Account |
| `folder_id` | Zero or more folder ids |
| `source` | Where the file came from |
| `books` | Book ids that use the file |
| `image_origin` | Origin marker |
| `note` | Note or caption |
| `archive_time` | When it was archived |
| `event_id` | Event public id, when this is event media. The Authory media path uses `event_uuid` |
| `approved` | 1 approved, 0 waiting |
| `asset_visible` | 1 visible, 0 hidden |
| `deleted` | 1 deleted, 0 active |
| `guest_name`, `guest_email` | Guest attribution |
| `content_type` | `photo`, `video`, or `text_post` |
| `is_text_post` | Text-post flag |
| `created_at`, `updated_at` | Timestamps |

## Event folder

A Loopd event folder. Names are unique on one event. This is the `folders` list on the Authory event API.

| Field | Meaning |
| --- | --- |
| `event_uuid` | Event |
| `id` | Folder id |
| `name` | Name, unique on the event |
| `created_at`, `updated_at` | Timestamps |

## Folder

Authory book folders only. Loopd does not build that management.

| Field | Meaning |
| --- | --- |
| `account_id` | Account |
| `id` | Folder id |
| `name` | Name |
| `created_at`, `updated_at` | Timestamps |

## Book

Authory only. Loopd does not store books.

All print-specification fields below are required in Authory's model even when a given book leaves them empty.

Identity and editorial fields: `id`, `owner_id`, `name`, `title`, `author_name`, `thumbnail`, `total_page`, `default_setting`, `template_id`, `templates`, `publishing_date`, `min_page`, `max_page`, `linen_colour`, `text_colour`, `foil_text`.

Interior: `interior_bleed_margin`, `interior_safety_margin`, `interior_page_dimension`, `interior_cchip_bleedbox`, `interior_cchip_cropbox`, `interior_cchip_trimbox`, `interior_print_size_modifier`, `interior_print_size`, `interior_crop_margin`, `interior_print_margin`, `interior_crop_origin_offset`, `physical_page_direction`, `gutter_margin`, `paper_finish`, `paper_weight`, `paper_lamination`, `lay_flat`.

Cover: `cover_bleed_margin`, `cover_safety_margin`, `cover_spine`, `hard_cover_wrap_margin`, `binding_template_id`, `cover_print_size`, `cover_cchip_bleedbox`, `cover_cchip_cropbox`, `cover_cchip_trimbox`, `cover_hinge`, `cover_board_thickness`, `cover_finish`, `cover_print_margin`, `cover_crop_margin`, `cover_crop_origin_offset`, `cover_thumbnail_last_generated`.

Dust jacket: `dust_template_id`, `dust_jacket_size`, `dust_spine`, `dust_bleed_margin`, `dust_safety_margin`, `dust_print_margin`, `dust_flap_width`, `dust_fold_margin`, `dust_crop_margin`, `dust_cchip_bleedbox`, `dust_cchip_cropbox`, `dust_cchip_trimbox`, `dust_print_size`.

Process flags: `pdf_schema`, `whitespace`, `print_padding`, `total_document_size`, `is_export_pdf_pending`, `is_layout_overlap`, `is_deleted`, `is_ordering`, `created_at`, `updated_at`.

## Page

Authory only.

| Field | Meaning |
| --- | --- |
| `book_id` | Book |
| `id` | Page id |
| `index` | Order in the book |
| `status` | Page status |
| `contributor_ids` | Assigned contributors |
| `first_contributor_id` | Defaults to `none` |
| `visible_for` | Who can see it |
| `private_for` | Who it is private from |
| `locked_by` | Lock holder |
| `is_private` | Privacy flag, default false |
| `in_editing` | Current editor marker |
| `created_at`, `updated_at` | Timestamps |

## Block

Authory only.

| Field | Meaning |
| --- | --- |
| `book_id` | Book |
| `page_id` | Page |
| `id` | Block id |
| `type` | Block type |
| `content` | Content payload |
| `styles` | Style payload |
| `top_left`, `bottom_right` | Box |
| `z_index` | Stack order |
| `layout` | Layout id |
| `editor_id` | Last editor |
| `file_url` | Linked file |
| `visible_for` | Visibility |
| `comments` | Comments |
| `created_at`, `updated_at` | Timestamps |

`content` and `styles` are stored as strings in v1. v2 must preserve their exact text, including JSON inside the string.

## Order

Authory only. Print orders are not Loopd payments. Loopd's Stripe use is the event plan in document 03.

| Field | Meaning |
| --- | --- |
| `customer_id` | Member who ordered |
| `book_id` | Book |
| `id` | Order id |
| `payment_id` | Stripe payment or session reference |
| `supplier_id` | Print supplier |
| `order_date` | When the order was placed |
| `customer_email`, `customer_name`, `customer_phone` | Contact |
| `customer_deliver_address` | Delivery address |
| `customer_deliver_id` | Delivery reference |
| `product_sku_code` | Generated SKU |
| `order_units` | Quantity |
| `shipping_method` | Shipping method |
| `page_number` | Page count at order time |
| `status` | Order status |
| `created_at`, `updated_at` | Timestamps |

## Objects

Loopd has its own object store. It does not mount the Authory or v1 buckets.

Objects that must exist:

- Original event uploads and thumbnails.
- Event logos and backgrounds.
- Guest export files.

Paths may change. Download URLs returned to clients must keep working for the life of the object. Private account files are not public. Guest-visible event media and the photo wall must be readable without a member session.

## Member

v1 stores the person in Cognito, not in DynamoDB. v2 stores the person in its own account system. The attributes the rest of the product reads are:

| Attribute | Meaning |
| --- | --- |
| id | Stable member id. This is what `owner_id` and `owner_uuid` point at |
| email | Sign-in email |
| given name, family name | Profile |
| locale | UI language preference |
| role | `user`, `admin`, or `designer` |
| avatar | Profile image |

Deleting a member removes their account, authorisations, and stored objects.
