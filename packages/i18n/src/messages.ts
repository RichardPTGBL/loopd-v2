import { fallbackLocale, type Locale } from "@loopd/domain";

export type MessageKey =
  | "nav.events"
  | "nav.profile"
  | "nav.agency"
  | "nav.home"
  | "nav.photos"
  | "nav.upload"
  | "nav.settings"
  | "nav.plans"
  | "nav.wall"
  | "language.label"
  | "common.save"
  | "common.signOut"
  | "common.loading"
  | "common.cancel"
  | "events.title"
  | "events.subtitle"
  | "events.create"
  | "events.empty"
  | "events.freePlan"
  | "events.plusPlan"
  | "events.proPlan"
  | "profile.title"
  | "profile.givenName"
  | "profile.familyName"
  | "profile.avatar"
  | "profile.noAvatar"
  | "profile.deleteAccount"
  | "profile.deleteConfirm"
  | "agency.title"
  | "agency.subtitle"
  | "agency.seats"
  | "agency.create"
  | "agency.name"
  | "agency.suspend"
  | "agency.restore"
  | "agency.close"
  | "agency.suspendSelf"
  | "agency.suspendSelfConfirm"
  | "agency.restoreSelf"
  | "agency.voluntarySuspended"
  | "agency.closeSelf"
  | "agency.closeSelfConfirm"
  | "admin.openAgencies"
  | "admin.openSubAccounts"
  | "admin.mrr"
  | "admin.directory"
  | "admin.suspend"
  | "admin.restore"
  | "admin.close"
  | "admin.cancelEvent"
  | "admin.title"
  | "admin.invite"
  | "admin.inviteEmail"
  | "admin.inviteSent"
  | "admin.failedPayments"
  | "admin.failedPaymentsEmpty"
  | "admin.closeAgency"
  | "agency.active"
  | "agency.suspended"
  | "agency.bundleFull"
  | "guest.welcome"
  | "guest.addMedia"
  | "guest.openWall"
  | "guest.madeWith"
  | "guest.signinHint"
  | "guest.name"
  | "guest.email"
  | "guest.marketing"
  | "guest.terms"
  | "guest.loading"
  | "guest.notFound"
  | "guest.uploadTitle"
  | "guest.signInTitle"
  | "account.suspended"
  | "error.access_denied"
  | "error.account_closed"
  | "error.account_suspended"
  | "error.addon_not_available"
  | "error.agency_storage_cap"
  | "error.already_admin"
  | "error.auth_error"
  | "error.billing_customer_missing"
  | "error.billing_subscription_missing"
  | "error.billing_suspended"
  | "error.billing_unavailable"
  | "error.bundle_full"
  | "error.cannot_accept_own_event"
  | "error.checkout_failed"
  | "error.checkout_url_missing"
  | "error.consent_required"
  | "error.downgrade_limits_exceeded"
  | "error.duration_elapsed"
  | "error.email_mismatch"
  | "error.email_not_verified"
  | "error.email_taken"
  | "error.event_cancelled"
  | "error.event_not_accepting_uploads"
  | "error.folder_exists"
  | "error.forbidden"
  | "error.internal_error"
  | "error.interval_change_not_supported"
  | "error.invalid_amount"
  | "error.invalid_bundle"
  | "error.invalid_credentials"
  | "error.invalid_image"
  | "error.invalid_request"
  | "error.invalid_scope"
  | "error.invalid_signature"
  | "error.invite_not_pending"
  | "error.invite_revoked"
  | "error.item_cap"
  | "error.missing_signature"
  | "error.no_authorization"
  | "error.not_active"
  | "error.not_billing_suspended"
  | "error.not_found"
  | "error.not_stored"
  | "error.not_suspended"
  | "error.period_ended"
  | "error.period_missing"
  | "error.photo_not_allowed"
  | "error.plan_not_upgrade"
  | "error.plan_required"
  | "error.plan_unchanged"
  | "error.rate_limited"
  | "error.raw_body_required"
  | "error.refund_failed"
  | "error.request_failed"
  | "error.resend_down"
  | "error.signed_out"
  | "error.start_not_later"
  | "error.storage_cap"
  | "error.stripe_cancel_failed"
  | "error.subscription_update_failed"
  | "error.text_not_allowed"
  | "error.token_invalid"
  | "error.upload_failed"
  | "error.video_not_allowed"
  | "error.video_processing_unavailable"
  | "error.video_too_large"
  | "error.generic"
  | "common.signIn"
  | "common.createAccount"
  | "common.email"
  | "common.password"
  | "common.working"
  | "common.or"
  | "auth.signInHint"
  | "auth.signUpHint"
  | "auth.verifyTitle"
  | "auth.verifyHint"
  | "auth.code"
  | "auth.checkEmail"
  | "auth.emailVerified"
  | "auth.newHere"
  | "auth.createAnAccount"
  | "auth.haveAccount"
  | "auth.resend"
  | "auth.codeSent"
  | "auth.resendFailed"
  | "auth.backToSignIn"
  | "invite.title"
  | "invite.editorTitle"
  | "invite.invitedToEdit"
  | "invite.email"
  | "invite.notFound"
  | "invite.alreadyEditor"
  | "invite.signInToAccept"
  | "invite.signInAs"
  | "invite.ownEvent"
  | "invite.revoked"
  | "invite.openEvent"
  | "invite.accept"
  | "invite.accepting"
  | "admin.inviteTitle"
  | "admin.inviteHint"
  | "admin.open"
  | "common.back"
  | "common.name"
  | "common.date"
  | "common.delete"
  | "common.notSet"
  | "common.cancelled"
  | "common.saved"
  | "common.starts"
  | "common.ends"
  | "events.dateLabel"
  | "events.created"
  | "events.view"
  | "events.delete"
  | "events.deleteConfirm"
  | "home.loading"
  | "home.fallbackName"
  | "home.addToAlbum"
  | "home.mediaCount"
  | "home.downloadCsv"
  | "billing.title"
  | "billing.suspended"
  | "billing.deleteMarked"
  | "billing.reactivated"
  | "billing.opening"
  | "billing.update"
  | "profile.avatarUploaded"
  | "status.active"
  | "status.scheduled"
  | "status.suspended"
  | "status.cancelled"
  | "status.closed"
  | "bundle.title"
  | "bundle.pricingNote"
  | "bundle.annual"
  | "bundle.monthly"
  | "bundle.seats"
  | "bundle.priceAnnual"
  | "bundle.priceMonthly"
  | "bundle.storage"
  | "bundle.storageShared"
  | "bundle.upgrade"
  | "bundle.downgrade"
  | "bundle.checkout"
  | "bundle.starting"
  | "agency.downgraded"
  | "agency.downgradedRefund"
  | "agency.unexpectedCheckout"
  | "agency.cannotDowngrade"
  | "agency.seatsInUse"
  | "agency.storageUsed"
  | "agency.planUnchanged"
  | "agency.closeSubConfirm"
  | "agency.subClosed"
  | "agency.subCreated"
  | "agency.renews"
  | "agency.paymentReceived"
  | "agency.checkoutCancelled"
  | "directory.storage"
  | "directory.price"
  | "directory.priceYear"
  | "directory.priceMonth"
  | "directory.search"
  | "directory.status"
  | "directory.any"
  | "directory.sort"
  | "directory.sortAccount"
  | "directory.sortEvent"
  | "directory.sortEnd"
  | "directory.apply"
  | "directory.noEvents"
  | "directory.ends"
  | "directory.closed"
  | "directory.bytes"
  | "directory.agencies"
  | "directory.standalone"
  | "signup.title"
  | "signup.intro"
  | "signup.checking"
  | "signup.signedInAs"
  | "signup.paid"
  | "signup.openDashboard"
  | "signup.bookmark"
  | "signup.emailTakenSignIn"
  | "signup.codeRequired"
  | "signup.home"
  | "guest.choose"
  | "guest.other"
  | "guest.otherFor"
  | "guest.backToWelcome"
  | "guest.signedInAs"
  | "guest.publicUpload"
  | "guest.viewOnly"
  | "guest.uploaded"
  | "guest.pickPhoto"
  | "guest.pickPhotoHint"
  | "guest.textPost"
  | "guest.addTextPost"
  | "upload.title"
  | "upload.subtitle"
  | "upload.pick"
  | "upload.pickHint"
  | "upload.textPlaceholder"
  | "upload.addTextPost"
  | "wall.loading"
  | "wall.empty"
  | "wall.notFound"
  | "wall.textPost"
  | "wall.text"
  | "wall.photo"
  | "media.published"
  | "media.needsApproval"
  | "media.hidden"
  | "media.deleted"
  | "media.empty"
  | "media.emptyHint"
  | "media.approvedWaiting"
  | "media.updated"
  | "media.captionSaved"
  | "media.approveAll"
  | "media.approveAllConfirm"
  | "media.approveAllButton"
  | "media.deleteTitle"
  | "media.deleteConfirm"
  | "media.thisItem"
  | "media.folder"
  | "media.allFolders"
  | "media.selected"
  | "media.approve"
  | "media.hide"
  | "media.show"
  | "media.restore"
  | "media.download"
  | "media.caption"
  | "media.saveCaption"
  | "media.captionsOff"
  | "media.photo"
  | "media.textPost"
  | "plan.free"
  | "plan.plus"
  | "plan.pro"
  | "upgrade.intro"
  | "upgrade.loading"
  | "upgrade.paymentReceived"
  | "upgrade.cancelled"
  | "upgrade.startsNotice"
  | "upgrade.suspendedNotice"
  | "upgrade.endsNotice"
  | "upgrade.startTitle"
  | "upgrade.startHint"
  | "upgrade.startNow"
  | "upgrade.startLater"
  | "upgrade.blurbFree"
  | "upgrade.blurbPlus"
  | "upgrade.blurbPro"
  | "upgrade.incl"
  | "upgrade.toUpgrade"
  | "upgrade.current"
  | "upgrade.continue"
  | "upgrade.storageTitle"
  | "upgrade.storageBlurb"
  | "upgrade.buyStorage"
  | "upgrade.timeTitle"
  | "upgrade.timeBlurb"
  | "upgrade.addDays"
  | "upgrade.eventCancelled"
  | "upgrade.backToSettings"
  | "status.pending"
  | "status.accepted"
  | "status.revoked"
  | "status.owner"
  | "status.editor"
  | "eventType.Wedding"
  | "eventType.Party"
  | "eventType.Conference"
  | "eventType.Birthday"
  | "eventType.Other"
  | "settings.general"
  | "settings.appearance"
  | "settings.photoWall"
  | "settings.moderation"
  | "settings.collaborators"
  | "settings.type"
  | "settings.title"
  | "settings.description"
  | "settings.welcomeSaved"
  | "settings.welcomeTitle"
  | "settings.welcomeHint"
  | "settings.submitLabel"
  | "settings.requireConsent"
  | "settings.consentMessage"
  | "settings.termsLink"
  | "settings.saveWelcome"
  | "settings.colour"
  | "settings.darkerShade"
  | "settings.removeBranding"
  | "settings.logo"
  | "settings.albumBackground"
  | "settings.wallBackground"
  | "settings.welcomeBackground"
  | "settings.logoUploaded"
  | "settings.albumBackgroundUploaded"
  | "settings.wallBackgroundUploaded"
  | "settings.welcomeBackgroundUploaded"
  | "settings.noImage"
  | "settings.imageTime"
  | "settings.videoTime"
  | "settings.opacity"
  | "settings.blur"
  | "settings.videoSound"
  | "settings.captions"
  | "settings.sideImages"
  | "settings.qrCode"
  | "settings.photos"
  | "settings.videos"
  | "settings.textPosts"
  | "settings.approveUploads"
  | "settings.albumPermissions"
  | "settings.viewUpload"
  | "settings.viewOnly"
  | "settings.uploadOnly"
  | "settings.guestDownload"
  | "settings.publicUpload"
  | "settings.guestForm"
  | "settings.guestFormHint"
  | "settings.typeText"
  | "settings.typeNumber"
  | "settings.typePhone"
  | "settings.typeList"
  | "settings.prompt"
  | "settings.listOptions"
  | "settings.required"
  | "settings.allowOther"
  | "settings.removeField"
  | "settings.addField"
  | "settings.newField"
  | "settings.option1"
  | "settings.removeEditor"
  | "settings.removeEditorConfirm"
  | "settings.thisEditor"
  | "settings.remove"
  | "settings.phone"
  | "settings.inviteEditor"
  | "settings.delivery"
  | "settings.sendAgain"
  | "settings.revoke"
  | "settings.inviteRevoked"
  | "settings.editorRemoved"
  | "settings.inviteSentBoth"
  | "settings.inviteNotConfigured"
  | "settings.inviteSaved"
  | "settings.requires"
  | "settings.requiresPlan"
  | "common.close"
  | "nav.openMenu"
  | "nav.closeMenu"
  | "shell.continueLocal"
  | "shell.localUnavailable"
  | "admin.closeConfirm"
  | "admin.cancelEventConfirm"
  | "common.endsInline"
  | "common.closedInline";

type Catalog = Record<MessageKey, string>;

const en: Catalog = {
  "nav.events": "My Events",
  "nav.profile": "Profile",
  "nav.agency": "Agency",
  "nav.home": "Home",
  "nav.photos": "Photos & Videos",
  "nav.upload": "Upload",
  "nav.settings": "Settings",
  "nav.plans": "Plans",
  "nav.wall": "Photo wall",
  "language.label": "Language",
  "common.save": "Save",
  "common.signOut": "Sign out",
  "common.loading": "Loading",
  "common.cancel": "Cancel",
  "events.title": "My Events",
  "events.subtitle": "Here you can find all your events or create new ones",
  "events.create": "Create new event",
  "events.empty": "No events found",
  "events.freePlan": "Free plan",
  "events.plusPlan": "Plus plan",
  "events.proPlan": "Pro plan",
  "profile.title": "Profile",
  "profile.givenName": "Given name",
  "profile.familyName": "Family name",
  "profile.avatar": "Avatar",
  "profile.noAvatar": "No avatar yet",
  "profile.deleteAccount": "Delete account",
  "profile.deleteConfirm": "Delete your Loopd account and all of your events? This cannot be undone.",
  "agency.title": "Agency",
  "agency.subtitle": "Manage sub-accounts in your bundle. You cannot open their events from here.",
  "agency.seats": "Seats used {used} of {seats}",
  "agency.create": "Create sub-account",
  "agency.name": "New sub-account name",
  "agency.suspend": "Suspend",
  "agency.restore": "Restore",
  "agency.close": "Close",
  "agency.suspendSelf": "Suspend this agency",
  "agency.suspendSelfConfirm":
    "Suspend this agency and its open sub-accounts? Guests and editors can still use existing events. You can restore access later.",
  "agency.restoreSelf": "Restore agency",
  "agency.voluntarySuspended":
    "This agency is suspended. Open sub-accounts are suspended too. Restore access or sign out.",
  "agency.closeSelf": "Close this agency",
  "agency.closeSelfConfirm":
    "Close this agency? Sub-accounts become their own Loopd accounts and keep their events. One you suspended, or one suspended after the open period ended, stays suspended. The subscription ends at the period end, with no refund.",
  "admin.openAgencies": "Open agencies",
  "admin.openSubAccounts": "Open sub-accounts",
  "admin.mrr": "Monthly recurring revenue, ex VAT",
  "admin.directory": "Directory",
  "admin.suspend": "Suspend",
  "admin.restore": "Restore",
  "admin.close": "Close",
  "admin.cancelEvent": "Cancel event",
  "admin.title": "Admin",
  "admin.invite": "Invite an admin",
  "admin.inviteEmail": "Email",
  "admin.inviteSent": "Invite sent. They finish sign-up and email verification, or accept if they already have an account.",
  "admin.failedPayments": "Failed payments",
  "admin.failedPaymentsEmpty": "No agencies are waiting on a failed payment.",
  "admin.closeAgency": "Close agency",
  "agency.active": "Active",
  "agency.suspended": "Suspended",
  "agency.bundleFull": "All seats in this bundle are used.",
  "guest.welcome": "Welcome",
  "guest.addMedia": "Add media",
  "guest.openWall": "Open the photo wall",
  "guest.madeWith": "Made with Loopd",
  "guest.signinHint": "Share your name so the organiser knows who uploaded.",
  "guest.name": "Name",
  "guest.email": "Email",
  "guest.marketing": "Keep me updated about this event",
  "guest.terms": "Terms",
  "guest.loading": "Loading the event",
  "guest.notFound": "This event was not found.",
  "guest.uploadTitle": "Add media",
  "guest.signInTitle": "Sign in",
  "account.suspended": "Your account is suspended. Contact your agency, or sign out.",
  "error.access_denied": "You do not have access to this.",
  "error.account_closed": "This account is closed.",
  "error.account_suspended": "Your account is suspended. Contact your agency, or sign out.",
  "error.addon_not_available": "Storage add-on is only for Free or Plus events.",
  "error.agency_storage_cap": "The agency storage limit has been reached.",
  "error.already_admin": "That person is already an admin.",
  "error.auth_error": "Sign-in failed. Try again.",
  "error.billing_customer_missing": "No billing account is set up yet.",
  "error.billing_subscription_missing": "No active subscription was found.",
  "error.billing_suspended": "Billing is suspended. Update your payment to continue.",
  "error.billing_unavailable": "Billing is not available right now. Try again later.",
  "error.bundle_full": "All seats in this bundle are in use.",
  "error.cannot_accept_own_event": "You own this event, so there is nothing to accept.",
  "error.checkout_failed": "Checkout could not be started. Try again.",
  "error.checkout_url_missing": "Checkout could not be started. Try again.",
  "error.consent_required": "Please accept the terms to continue.",
  "error.downgrade_limits_exceeded": "This event is over the limits of the lower plan, so it cannot be downgraded.",
  "error.duration_elapsed": "This event has already ended.",
  "error.email_mismatch": "Sign in with the email address the invite was sent to.",
  "error.email_not_verified": "Verify your email before signing in.",
  "error.email_taken": "That email is already registered.",
  "error.event_cancelled": "This event was cancelled.",
  "error.event_not_accepting_uploads": "This event is not accepting uploads.",
  "error.folder_exists": "A folder with that name already exists.",
  "error.forbidden": "You are not allowed to do that.",
  "error.internal_error": "Something went wrong on our side. Try again.",
  "error.interval_change_not_supported": "Switching between monthly and annual billing is not supported here.",
  "error.invalid_amount": "That amount is not valid.",
  "error.invalid_bundle": "That bundle is not valid.",
  "error.invalid_credentials": "Email or password is wrong.",
  "error.invalid_image": "That image could not be read.",
  "error.invalid_request": "That request was not valid. Check the details and try again.",
  "error.invalid_scope": "That permission is not valid.",
  "error.invalid_signature": "The request signature was not valid.",
  "error.invite_not_pending": "This invite is no longer pending.",
  "error.invite_revoked": "This invite was revoked.",
  "error.item_cap": "This event has reached its limit of photos and videos.",
  "error.missing_signature": "The request signature is missing.",
  "error.no_authorization": "Sign in to continue.",
  "error.not_active": "This is not active right now.",
  "error.not_billing_suspended": "This agency is not suspended for billing.",
  "error.not_found": "That was not found.",
  "error.not_stored": "That file was not stored. Try again.",
  "error.not_suspended": "This is not suspended.",
  "error.period_ended": "The billing period has ended.",
  "error.period_missing": "The billing period is missing.",
  "error.photo_not_allowed": "Photos are not allowed for this event.",
  "error.plan_not_upgrade": "That plan is already active or lower.",
  "error.plan_required": "A higher plan is required for this.",
  "error.plan_unchanged": "The plan has not changed.",
  "error.rate_limited": "Too many requests. Wait a moment and try again.",
  "error.raw_body_required": "The request body is required.",
  "error.refund_failed": "The refund could not be processed.",
  "error.request_failed": "The request failed. Try again.",
  "error.resend_down": "Email sending is unavailable right now. Try again later.",
  "error.signed_out": "Sign-in is not available yet. These screens need a Loopd session.",
  "error.start_not_later": "Choose a start date after today.",
  "error.storage_cap": "This event has reached its storage limit.",
  "error.stripe_cancel_failed": "The subscription could not be cancelled.",
  "error.subscription_update_failed": "The subscription could not be updated.",
  "error.text_not_allowed": "Text posts are not allowed for this event.",
  "error.token_invalid": "Your session has expired. Sign in again.",
  "error.upload_failed": "Upload failed. Try again.",
  "error.video_not_allowed": "Videos are not allowed for this event.",
  "error.video_processing_unavailable": "Video processing is unavailable right now. Try again later.",
  "error.video_too_large": "That video is too large.",
  "error.generic": "Something went wrong ({code}).",
  "common.signIn": "Sign in",
  "common.createAccount": "Create account",
  "common.email": "Email",
  "common.password": "Password",
  "common.working": "Working…",
  "common.or": "or",
  "auth.signInHint": "Use your Loopd email and password.",
  "auth.signUpHint": "Members sign up here. Guests use the event link.",
  "auth.verifyTitle": "Verify email",
  "auth.verifyHint": "Enter the code from your email, then sign in.",
  "auth.code": "Code",
  "auth.checkEmail": "Check your email for a verification code.",
  "auth.emailVerified": "Email verified. You can sign in.",
  "auth.newHere": "New here?",
  "auth.createAnAccount": "Create an account",
  "auth.haveAccount": "Already have an account?",
  "auth.resend": "Resend code",
  "auth.codeSent": "A new code is on its way.",
  "auth.resendFailed": "Could not resend just now.",
  "auth.backToSignIn": "Back to sign in",
  "invite.title": "Invite",
  "invite.editorTitle": "Editor invite",
  "invite.invitedToEdit": "You are invited to edit {event}.",
  "invite.email": "Invite email: {email}",
  "invite.notFound": "This invite was not found.",
  "invite.alreadyEditor": "You already edit this event.",
  "invite.signInToAccept": "Sign in to accept",
  "invite.signInAs": "Sign in as {email} to accept this invite.",
  "invite.ownEvent": "You own this event, so there is nothing to accept.",
  "invite.revoked": "This invite was revoked.",
  "invite.openEvent": "Open event",
  "invite.accept": "Accept invite",
  "invite.accepting": "Accepting…",
  "admin.inviteTitle": "Admin invite",
  "admin.inviteHint": "Sign in with the invited email, then accept. A new address signs up and verifies email first.",
  "admin.open": "Open admin",
  "common.back": "Back",
  "common.name": "Name",
  "common.date": "Date",
  "common.delete": "Delete",
  "common.notSet": "Not set",
  "common.cancelled": "Cancelled",
  "common.saved": "Saved",
  "common.starts": "Starts {date}",
  "common.ends": "Ends {date}",
  "events.dateLabel": "Event Date {date}",
  "events.created": "Created on {date}",
  "events.view": "View Event",
  "events.delete": "Delete Event",
  "events.deleteConfirm": "Delete {name}? This cannot be undone.",
  "home.loading": "Loading event",
  "home.fallbackName": "Event",
  "home.addToAlbum": "Add To Album",
  "home.mediaCount": "{count} photos & videos",
  "home.downloadCsv": "Download guest CSV",
  "billing.title": "Payment required",
  "billing.suspended": "Your agency account is suspended because the renewal payment failed. Update your payment method to reactivate. If payment is not received, the account and all event data will be deleted.",
  "billing.deleteMarked": "This account is marked for deletion. Pay as soon as possible to keep your data.",
  "billing.reactivated": "If Stripe confirmed payment, refresh after a moment for access to restore.",
  "billing.opening": "Opening…",
  "billing.update": "Update payment method",
  "profile.avatarUploaded": "Avatar uploaded",
  "status.active": "active",
  "status.scheduled": "scheduled",
  "status.suspended": "suspended",
  "status.cancelled": "cancelled",
  "status.closed": "closed",
  "bundle.title": "Agency bundle",
  "bundle.pricingNote": "Prices are before VAT at {vat} percent. Annual is 12 months for the price of {months}. Upgrades and downgrades apply immediately when usage fits the target plan; the current partial month counts as a full month. Annual upgrades charge (and downgrades refund) the seat-price delta for remaining months. Monthly downgrades have no refund.",
  "bundle.annual": "Annual",
  "bundle.monthly": "Monthly",
  "bundle.seats": "{size} seats",
  "bundle.priceAnnual": "£{price}/yr ({free} months free) · £{inclusive} incl. VAT",
  "bundle.priceMonthly": "£{price}/mo · £{inclusive} incl. VAT",
  "bundle.storage": "{gb} GB",
  "bundle.storageShared": "{gb} GB shared storage",
  "bundle.upgrade": "Upgrade and pay",
  "bundle.downgrade": "Downgrade",
  "bundle.checkout": "Continue to Checkout",
  "bundle.starting": "Starting…",
  "agency.downgraded": "Downgraded to {size} seats.",
  "agency.downgradedRefund": "Downgraded to {size} seats. A refund of £{amount} (incl. VAT) is on the way.",
  "agency.unexpectedCheckout": "Unexpected checkout response.",
  "agency.cannotDowngrade": "You cannot downgrade until sub-accounts and storage are at or below the target plan.",
  "agency.seatsInUse": "Seats in use: {used} (max {max}).",
  "agency.storageUsed": "Storage used: {used} GB (max {max} GB).",
  "agency.planUnchanged": "That is already your current plan.",
  "agency.closeSubConfirm": "Close {name}?",
  "agency.subClosed": "Sub-account closed",
  "agency.subCreated": "Sub-account created",
  "agency.renews": "renews {date}",
  "agency.paymentReceived": "Payment received. Bundle updates when Stripe confirms the webhook.",
  "agency.checkoutCancelled": "Checkout cancelled. Your bundle is unchanged.",
  "directory.storage": "Storage {used} of {cap}",
  "directory.price": "Bundle price {price}",
  "directory.priceYear": "£{price}/yr ex VAT",
  "directory.priceMonth": "£{price}/mo ex VAT",
  "directory.search": "Search",
  "directory.status": "Status",
  "directory.any": "Any",
  "directory.sort": "Sort",
  "directory.sortAccount": "Account name",
  "directory.sortEvent": "Event name",
  "directory.sortEnd": "Event end date",
  "directory.apply": "Apply",
  "directory.noEvents": "No events",
  "directory.ends": "ends {date}",
  "directory.closed": "closed {date}",
  "directory.bytes": "{value} bytes",
  "directory.agencies": "Agencies",
  "directory.standalone": "Standalone",
  "signup.title": "Agency signup",
  "signup.intro": "Choose a seat bundle and billing period, create your agency account, then continue to Stripe Checkout. Annual is 12 months for the price of {months}. Prices are before VAT at {vat} percent.",
  "signup.checking": "Checking session…",
  "signup.signedInAs": "Signed in as {name}. Continue opens Stripe Checkout for the {size}-seat bundle.",
  "signup.paid": "Already paid?",
  "signup.openDashboard": "Open agency dashboard",
  "signup.bookmark": "After email verification you will return here to pay for the selected bundle. Bookmark {path} if you close this tab.",
  "signup.emailTakenSignIn": "That email is already registered. Sign in instead.",
  "signup.codeRequired": "You need a valid invite code to access this page. Contact Loopd support if you were expecting a link.",
  "signup.home": "Return to homepage",
  "guest.choose": "Choose",
  "guest.other": "Other",
  "guest.otherFor": "{title}: other",
  "guest.backToWelcome": "Back to welcome",
  "guest.signedInAs": "Signed in as {name}",
  "guest.publicUpload": "Public upload",
  "guest.viewOnly": "This album is view only.",
  "guest.uploaded": "Uploaded",
  "guest.pickPhoto": "Pick a photo",
  "guest.pickPhotoHint": "Tap to choose a photo, or drop it here.",
  "guest.textPost": "Text post",
  "guest.addTextPost": "Add text post",
  "upload.title": "Add to album",
  "upload.subtitle": "Pick photos or videos, or add a text post.",
  "upload.pick": "Pick media",
  "upload.pickHint": "Click to choose a photo or video, or drop it here.",
  "upload.textPlaceholder": "What's on your mind?",
  "upload.addTextPost": "Add Text Post",
  "wall.loading": "Loading the wall",
  "wall.empty": "No media yet",
  "wall.notFound": "This wall was not found.",
  "wall.textPost": "Text post",
  "wall.text": "Text",
  "wall.photo": "Photo",
  "media.published": "Published",
  "media.needsApproval": "Needs approval",
  "media.hidden": "Hidden",
  "media.deleted": "Deleted",
  "media.empty": "No media yet",
  "media.emptyHint": "Photos and videos from guests appear here.",
  "media.approvedWaiting": "Waiting items approved",
  "media.updated": "Updated",
  "media.captionSaved": "Caption saved",
  "media.approveAll": "Approve all waiting",
  "media.approveAllConfirm": "Every item waiting for approval will be published.",
  "media.approveAllButton": "Approve all",
  "media.deleteTitle": "Delete media",
  "media.deleteConfirm": "Delete {name}? You can restore it from the Deleted tab.",
  "media.thisItem": "this item",
  "media.folder": "Folder",
  "media.allFolders": "All folders",
  "media.selected": "Selected media",
  "media.approve": "Approve",
  "media.hide": "Hide",
  "media.show": "Show",
  "media.restore": "Restore",
  "media.download": "Download",
  "media.caption": "Caption",
  "media.saveCaption": "Save caption",
  "media.captionsOff": "Captions are off for this event.",
  "media.photo": "Photo",
  "media.textPost": "Text post",
  "plan.free": "Free",
  "plan.plus": "Plus",
  "plan.pro": "Pro",
  "upgrade.intro": "Prices are before VAT at {vat} percent. Continue opens Stripe Checkout for this event only.",
  "upgrade.loading": "Loading plans",
  "upgrade.paymentReceived": "Payment received. Your plan updates when Stripe confirms the webhook.",
  "upgrade.cancelled": "Checkout cancelled. Your plan is unchanged.",
  "upgrade.startsNotice": "Starts {date}. Uploads open on that date.",
  "upgrade.suspendedNotice": "This event is suspended. A time add-on opens it again until the new end date.",
  "upgrade.endsNotice": "Ends {date}.",
  "upgrade.startTitle": "Start date for Plus or Pro",
  "upgrade.startHint": "Free always starts today. Plus and Pro can start now or on a later date, and can be paid before they start.",
  "upgrade.startNow": "Start now",
  "upgrade.startLater": "Start on a later date",
  "upgrade.blurbFree": "100 items or 1 GB. Active for {days} days from today.",
  "upgrade.blurbPlus": "500 items or 10 GB. Active for {days} days from the start date.",
  "upgrade.blurbPro": "Unlimited items and storage. Active for {days} days from the start date.",
  "upgrade.incl": "£{amount} incl. VAT",
  "upgrade.toUpgrade": "£{amount} to upgrade (incl. VAT)",
  "upgrade.current": "Current plan",
  "upgrade.continue": "Continue",
  "upgrade.storageTitle": "Loopd Storage Add-on",
  "upgrade.storageBlurb": "Adds 10 GB for {months} months. Does not change the plan or item cap.",
  "upgrade.buyStorage": "Buy storage add-on",
  "upgrade.timeTitle": "Loopd Time Add-on",
  "upgrade.timeBlurb": "Adds {days} days. Does not change the plan or storage. A suspended event becomes active again.",
  "upgrade.addDays": "Add {days} days",
  "upgrade.eventCancelled": "A cancelled event cannot be extended.",
  "upgrade.backToSettings": "Back to settings",
  "status.pending": "pending",
  "status.accepted": "accepted",
  "status.revoked": "revoked",
  "status.owner": "owner",
  "status.editor": "editor",
  "eventType.Wedding": "Wedding",
  "eventType.Party": "Party",
  "eventType.Conference": "Conference",
  "eventType.Birthday": "Birthday",
  "eventType.Other": "Other",
  "settings.general": "General",
  "settings.appearance": "Appearance",
  "settings.photoWall": "Photo Wall",
  "settings.moderation": "Moderation",
  "settings.collaborators": "Collaborators",
  "settings.type": "Type",
  "settings.title": "Title",
  "settings.description": "Description",
  "settings.welcomeSaved": "Welcome screen saved",
  "settings.welcomeTitle": "Welcome screen",
  "settings.welcomeHint": "Copy guests see before sign-in.",
  "settings.submitLabel": "Submit label",
  "settings.requireConsent": "Require consent",
  "settings.consentMessage": "Consent message",
  "settings.termsLink": "Terms link",
  "settings.saveWelcome": "Save welcome",
  "settings.colour": "Colour",
  "settings.darkerShade": "Darker shade",
  "settings.removeBranding": "Remove Loopd branding",
  "settings.logo": "Logo",
  "settings.albumBackground": "Album background",
  "settings.wallBackground": "Wall background",
  "settings.welcomeBackground": "Welcome background",
  "settings.logoUploaded": "Logo uploaded",
  "settings.albumBackgroundUploaded": "Album background uploaded",
  "settings.wallBackgroundUploaded": "Wall background uploaded",
  "settings.welcomeBackgroundUploaded": "Welcome background uploaded",
  "settings.noImage": "No image yet",
  "settings.imageTime": "Image time, 3 to 15 seconds",
  "settings.videoTime": "Video time, 3 to 15 seconds",
  "settings.opacity": "Opacity",
  "settings.blur": "Blur",
  "settings.videoSound": "Video sound",
  "settings.captions": "Captions",
  "settings.sideImages": "Side images",
  "settings.qrCode": "QR code",
  "settings.photos": "Photos",
  "settings.videos": "Videos",
  "settings.textPosts": "Text posts",
  "settings.approveUploads": "Approve guest uploads",
  "settings.albumPermissions": "Album permissions",
  "settings.viewUpload": "View and upload",
  "settings.viewOnly": "View only",
  "settings.uploadOnly": "Upload only",
  "settings.guestDownload": "Guest download",
  "settings.publicUpload": "Public upload link",
  "settings.guestForm": "Guest form",
  "settings.guestFormHint": "Custom fields shown on guest sign-in.",
  "settings.typeText": "Text",
  "settings.typeNumber": "Number",
  "settings.typePhone": "Phone",
  "settings.typeList": "List",
  "settings.prompt": "Prompt",
  "settings.listOptions": "List options, one per line",
  "settings.required": "Required",
  "settings.allowOther": "Allow other",
  "settings.removeField": "Remove field",
  "settings.addField": "Add field",
  "settings.newField": "New field",
  "settings.option1": "Option 1",
  "settings.removeEditor": "Remove editor",
  "settings.removeEditorConfirm": "Remove {name} from this event?",
  "settings.thisEditor": "this editor",
  "settings.remove": "Remove",
  "settings.phone": "Phone",
  "settings.inviteEditor": "Invite editor",
  "settings.delivery": "Email {email} · SMS {sms}",
  "settings.sendAgain": "Send again",
  "settings.revoke": "Revoke",
  "settings.inviteRevoked": "Invite revoked",
  "settings.editorRemoved": "Editor removed",
  "settings.inviteSentBoth": "Invite sent by email and SMS.",
  "settings.inviteNotConfigured": "Invite saved. Email and SMS are not configured.",
  "settings.inviteSaved": "Invite saved. Email {email}. SMS {sms}.",
  "settings.requires": "Requires {plan}",
  "settings.requiresPlan": "Requires the {plan} plan.",
  "common.close": "Close",
  "nav.openMenu": "Open menu",
  "nav.closeMenu": "Close menu",
  "shell.continueLocal": "Continue on this computer",
  "shell.localUnavailable": "The local session is not available.",
  "admin.closeConfirm": "Close {name}?",
  "admin.cancelEventConfirm": "Cancel {name}?",
  "common.endsInline": "ends {date}",
  "common.closedInline": "closed {date}",
};

const de: Catalog = {
  ...en,
  "nav.events": "Meine Events",
  "nav.profile": "Profil",
  "nav.agency": "Agentur",
  "nav.home": "Start",
  "nav.photos": "Fotos & Videos",
  "nav.upload": "Hochladen",
  "nav.settings": "Einstellungen",
  "nav.plans": "Tarife",
  "nav.wall": "Fotowand",
  "language.label": "Sprache",
  "common.save": "Speichern",
  "common.signOut": "Abmelden",
  "common.loading": "Wird geladen",
  "common.cancel": "Abbrechen",
  "events.title": "Meine Events",
  "events.subtitle": "Hier findest du alle Events oder kannst neue erstellen",
  "events.create": "Neues Event erstellen",
  "events.empty": "Keine Events gefunden",
  "events.freePlan": "Free-Tarif",
  "events.plusPlan": "Plus-Tarif",
  "events.proPlan": "Pro-Tarif",
  "profile.title": "Profil",
  "profile.givenName": "Vorname",
  "profile.familyName": "Nachname",
  "profile.avatar": "Avatar",
  "profile.noAvatar": "Noch kein Avatar",
  "profile.deleteAccount": "Konto löschen",
  "profile.deleteConfirm": "Loopd-Konto und alle Events löschen? Das kann nicht rückgängig gemacht werden.",
  "agency.title": "Agentur",
  "agency.subtitle": "Verwalte Unterkonten in deinem Bundle. Du kannst deren Events hier nicht öffnen.",
  "agency.seats": "Belegte Plätze {used} von {seats}",
  "agency.create": "Unterkonto erstellen",
  "agency.name": "Name des Unterkontos",
  "agency.suspend": "Sperren",
  "agency.restore": "Wiederherstellen",
  "agency.close": "Schliessen",
  "agency.active": "Aktiv",
  "agency.suspended": "Gesperrt",
  "agency.bundleFull": "Alle Plätze in diesem Bundle sind belegt.",
  "guest.welcome": "Willkommen",
  "guest.addMedia": "Medien hinzufügen",
  "guest.openWall": "Fotowand öffnen",
  "guest.madeWith": "Erstellt mit Loopd",
  "guest.signinHint": "Teile deinen Namen, damit der Organisator weiss, wer hochgeladen hat.",
  "guest.name": "Name",
  "guest.email": "E-Mail",
  "guest.marketing": "Halte mich zu diesem Event auf dem Laufenden",
  "guest.terms": "Bedingungen",
  "guest.loading": "Event wird geladen",
  "guest.notFound": "Dieses Event wurde nicht gefunden.",
  "guest.uploadTitle": "Medien hinzufügen",
  "guest.signInTitle": "Anmelden",
  "account.suspended": "Dein Konto ist gesperrt. Kontaktiere deine Agentur oder melde dich ab.",
};

const ar: Catalog = {
  ...en,
  "nav.events": "فعالياتي",
  "nav.profile": "الملف الشخصي",
  "nav.agency": "الوكالة",
  "nav.home": "الرئيسية",
  "nav.photos": "الصور والفيديو",
  "nav.upload": "رفع",
  "nav.settings": "الإعدادات",
  "nav.plans": "الخطط",
  "nav.wall": "جدار الصور",
  "language.label": "اللغة",
  "common.save": "حفظ",
  "common.signOut": "تسجيل الخروج",
  "common.loading": "جارٍ التحميل",
  "common.cancel": "إلغاء",
  "events.title": "فعالياتي",
  "events.subtitle": "هنا تجد كل فعالياتك أو يمكنك إنشاء فعاليات جديدة",
  "events.create": "إنشاء فعالية جديدة",
  "events.empty": "لا توجد فعاليات",
  "events.freePlan": "الخطة المجانية",
  "events.plusPlan": "خطة بلس",
  "events.proPlan": "خطة برو",
  "profile.title": "الملف الشخصي",
  "profile.givenName": "الاسم الأول",
  "profile.familyName": "اسم العائلة",
  "profile.avatar": "الصورة الشخصية",
  "profile.noAvatar": "لا توجد صورة بعد",
  "profile.deleteAccount": "حذف الحساب",
  "profile.deleteConfirm": "هل تريد حذف حساب Loopd وجميع فعالياتك؟ لا يمكن التراجع عن ذلك.",
  "agency.title": "الوكالة",
  "agency.subtitle": "إدارة الحسابات الفرعية في الباقة. لا يمكنك فتح فعالياتها من هنا.",
  "agency.seats": "المقاعد المستخدمة {used} من {seats}",
  "agency.create": "إنشاء حساب فرعي",
  "agency.name": "اسم الحساب الفرعي",
  "agency.suspend": "تعليق",
  "agency.restore": "استعادة",
  "agency.close": "إغلاق",
  "agency.active": "نشط",
  "agency.suspended": "معلق",
  "agency.bundleFull": "كل المقاعد في هذه الباقة مستخدمة.",
  "guest.welcome": "مرحباً",
  "guest.addMedia": "إضافة وسائط",
  "guest.openWall": "فتح جدار الصور",
  "guest.madeWith": "صُنع باستخدام Loopd",
  "guest.signinHint": "شارك اسمك حتى يعرف المنظم من قام بالرفع.",
  "guest.name": "الاسم",
  "guest.email": "البريد الإلكتروني",
  "guest.marketing": "أبقني على اطلاع بهذه الفعالية",
  "guest.terms": "الشروط",
  "guest.loading": "جارٍ تحميل الفعالية",
  "guest.notFound": "لم يتم العثور على هذه الفعالية.",
  "guest.uploadTitle": "إضافة وسائط",
  "guest.signInTitle": "تسجيل الدخول",
  "account.suspended": "حسابك معلق. تواصل مع وكالتك أو سجّل الخروج.",
};

const fr: Catalog = {
  ...en,
  "nav.events": "Mes événements",
  "nav.profile": "Profil",
  "nav.agency": "Agence",
  "nav.home": "Accueil",
  "nav.photos": "Photos et vidéos",
  "nav.upload": "Téléverser",
  "nav.settings": "Paramètres",
  "nav.plans": "Forfaits",
  "nav.wall": "Mur de photos",
  "language.label": "Langue",
  "common.save": "Enregistrer",
  "common.signOut": "Se déconnecter",
  "common.loading": "Chargement",
  "common.cancel": "Annuler",
  "events.title": "Mes événements",
  "events.subtitle": "Retrouvez tous vos événements ou créez-en de nouveaux",
  "events.create": "Créer un nouvel événement",
  "events.empty": "Aucun événement trouvé",
  "events.freePlan": "Forfait gratuit",
  "events.plusPlan": "Forfait Plus",
  "events.proPlan": "Forfait Pro",
  "profile.title": "Profil",
  "profile.givenName": "Prénom",
  "profile.familyName": "Nom de famille",
  "profile.avatar": "Avatar",
  "profile.noAvatar": "Pas encore d’avatar",
  "profile.deleteAccount": "Supprimer le compte",
  "profile.deleteConfirm":
    "Supprimer votre compte Loopd et tous vos événements ? Cette action est irréversible.",
  "agency.title": "Agence",
  "agency.subtitle":
    "Gérez les sous-comptes de votre forfait. Vous ne pouvez pas ouvrir leurs événements depuis ici.",
  "agency.seats": "Places utilisées {used} sur {seats}",
  "agency.create": "Créer un sous-compte",
  "agency.name": "Nom du nouveau sous-compte",
  "agency.suspend": "Suspendre",
  "agency.restore": "Restaurer",
  "agency.close": "Fermer",
  "agency.active": "Actif",
  "agency.suspended": "Suspendu",
  "agency.bundleFull": "Toutes les places de ce forfait sont utilisées.",
  "guest.welcome": "Bienvenue",
  "guest.addMedia": "Ajouter des médias",
  "guest.openWall": "Ouvrir le mur de photos",
  "guest.madeWith": "Créé avec Loopd",
  "guest.signinHint": "Indiquez votre nom pour que l’organisateur sache qui a téléversé.",
  "guest.name": "Nom",
  "guest.email": "E-mail",
  "guest.marketing": "Tenez-moi informé de cet événement",
  "guest.terms": "Conditions",
  "guest.loading": "Chargement de l’événement",
  "guest.notFound": "Cet événement est introuvable.",
  "guest.uploadTitle": "Ajouter des médias",
  "guest.signInTitle": "Se connecter",
  "account.suspended": "Votre compte est suspendu. Contactez votre agence ou déconnectez-vous.",
};

const es: Catalog = {
  ...en,
  "nav.events": "Mis eventos",
  "nav.profile": "Perfil",
  "nav.agency": "Agencia",
  "nav.home": "Inicio",
  "nav.photos": "Fotos y videos",
  "nav.upload": "Subir",
  "nav.settings": "Ajustes",
  "nav.plans": "Planes",
  "nav.wall": "Muro de fotos",
  "language.label": "Idioma",
  "common.save": "Guardar",
  "common.signOut": "Cerrar sesión",
  "common.loading": "Cargando",
  "common.cancel": "Cancelar",
  "events.title": "Mis eventos",
  "events.subtitle": "Aquí puedes ver todos tus eventos o crear otros nuevos",
  "events.create": "Crear un nuevo evento",
  "events.empty": "No se encontraron eventos",
  "events.freePlan": "Plan gratuito",
  "events.plusPlan": "Plan Plus",
  "events.proPlan": "Plan Pro",
  "profile.title": "Perfil",
  "profile.givenName": "Nombre",
  "profile.familyName": "Apellido",
  "profile.avatar": "Avatar",
  "profile.noAvatar": "Aún no hay avatar",
  "profile.deleteAccount": "Eliminar cuenta",
  "profile.deleteConfirm":
    "¿Eliminar tu cuenta de Loopd y todos tus eventos? Esta acción no se puede deshacer.",
  "agency.title": "Agencia",
  "agency.subtitle":
    "Gestiona las subcuentas de tu paquete. No puedes abrir sus eventos desde aquí.",
  "agency.seats": "Plazas usadas {used} de {seats}",
  "agency.create": "Crear subcuenta",
  "agency.name": "Nombre de la nueva subcuenta",
  "agency.suspend": "Suspender",
  "agency.restore": "Restaurar",
  "agency.close": "Cerrar",
  "agency.active": "Activa",
  "agency.suspended": "Suspendida",
  "agency.bundleFull": "Todas las plazas de este paquete están en uso.",
  "guest.welcome": "Bienvenido",
  "guest.addMedia": "Añadir medios",
  "guest.openWall": "Abrir el muro de fotos",
  "guest.madeWith": "Hecho con Loopd",
  "guest.signinHint": "Comparte tu nombre para que el organizador sepa quién subió.",
  "guest.name": "Nombre",
  "guest.email": "Correo electrónico",
  "guest.marketing": "Manténme informado sobre este evento",
  "guest.terms": "Términos",
  "guest.loading": "Cargando el evento",
  "guest.notFound": "No se encontró este evento.",
  "guest.uploadTitle": "Añadir medios",
  "guest.signInTitle": "Iniciar sesión",
  "account.suspended": "Tu cuenta está suspendida. Contacta con tu agencia o cierra sesión.",
};

const ru: Catalog = {
  ...en,
  "nav.events": "Мои события",
  "nav.profile": "Профиль",
  "nav.agency": "Агентство",
  "nav.home": "Главная",
  "nav.photos": "Фото и видео",
  "nav.upload": "Загрузить",
  "nav.settings": "Настройки",
  "nav.plans": "Тарифы",
  "nav.wall": "Фотостена",
  "language.label": "Язык",
  "common.save": "Сохранить",
  "common.signOut": "Выйти",
  "common.loading": "Загрузка",
  "common.cancel": "Отмена",
  "events.title": "Мои события",
  "events.subtitle": "Здесь вы найдёте все свои события или сможете создать новые",
  "events.create": "Создать новое событие",
  "events.empty": "События не найдены",
  "events.freePlan": "Бесплатный тариф",
  "events.plusPlan": "Тариф Plus",
  "events.proPlan": "Тариф Pro",
  "profile.title": "Профиль",
  "profile.givenName": "Имя",
  "profile.familyName": "Фамилия",
  "profile.avatar": "Аватар",
  "profile.noAvatar": "Аватара пока нет",
  "profile.deleteAccount": "Удалить аккаунт",
  "profile.deleteConfirm":
    "Удалить аккаунт Loopd и все ваши события? Это действие нельзя отменить.",
  "agency.title": "Агентство",
  "agency.subtitle":
    "Управляйте подчинёнными аккаунтами в вашем пакете. Открыть их события отсюда нельзя.",
  "agency.seats": "Занято мест {used} из {seats}",
  "agency.create": "Создать подчинённый аккаунт",
  "agency.name": "Название нового подчинённого аккаунта",
  "agency.suspend": "Приостановить",
  "agency.restore": "Восстановить",
  "agency.close": "Закрыть",
  "agency.active": "Активен",
  "agency.suspended": "Приостановлен",
  "agency.bundleFull": "Все места в этом пакете заняты.",
  "guest.welcome": "Добро пожаловать",
  "guest.addMedia": "Добавить медиа",
  "guest.openWall": "Открыть фотостену",
  "guest.madeWith": "Сделано с Loopd",
  "guest.signinHint": "Укажите имя, чтобы организатор знал, кто загрузил файлы.",
  "guest.name": "Имя",
  "guest.email": "Эл. почта",
  "guest.marketing": "Держите меня в курсе этого события",
  "guest.terms": "Условия",
  "guest.loading": "Загрузка события",
  "guest.notFound": "Это событие не найдено.",
  "guest.uploadTitle": "Добавить медиа",
  "guest.signInTitle": "Войти",
  "account.suspended": "Ваш аккаунт приостановлен. Свяжитесь с агентством или выйдите.",
};

const vi: Catalog = {
  ...en,
  "nav.events": "Sự kiện của tôi",
  "nav.profile": "Hồ sơ",
  "nav.agency": "Đại lý",
  "nav.home": "Trang chủ",
  "nav.photos": "Ảnh & video",
  "nav.upload": "Tải lên",
  "nav.settings": "Cài đặt",
  "nav.plans": "Gói",
  "nav.wall": "Tường ảnh",
  "language.label": "Ngôn ngữ",
  "common.save": "Lưu",
  "common.signOut": "Đăng xuất",
  "common.loading": "Đang tải",
  "common.cancel": "Hủy",
  "events.title": "Sự kiện của tôi",
  "events.subtitle": "Tại đây bạn có thể xem tất cả sự kiện hoặc tạo sự kiện mới",
  "events.create": "Tạo sự kiện mới",
  "events.empty": "Không tìm thấy sự kiện",
  "events.freePlan": "Gói miễn phí",
  "events.plusPlan": "Gói Plus",
  "events.proPlan": "Gói Pro",
  "profile.title": "Hồ sơ",
  "profile.givenName": "Tên",
  "profile.familyName": "Họ",
  "profile.avatar": "Ảnh đại diện",
  "profile.noAvatar": "Chưa có ảnh đại diện",
  "profile.deleteAccount": "Xóa tài khoản",
  "profile.deleteConfirm":
    "Xóa tài khoản Loopd và tất cả sự kiện của bạn? Thao tác này không thể hoàn tác.",
  "agency.title": "Đại lý",
  "agency.subtitle":
    "Quản lý tài khoản phụ trong gói của bạn. Bạn không thể mở sự kiện của họ từ đây.",
  "agency.seats": "Số chỗ đã dùng {used} trên {seats}",
  "agency.create": "Tạo tài khoản phụ",
  "agency.name": "Tên tài khoản phụ mới",
  "agency.suspend": "Tạm ngưng",
  "agency.restore": "Khôi phục",
  "agency.close": "Đóng",
  "agency.active": "Đang hoạt động",
  "agency.suspended": "Đã tạm ngưng",
  "agency.bundleFull": "Tất cả chỗ trong gói này đã được sử dụng.",
  "guest.welcome": "Chào mừng",
  "guest.addMedia": "Thêm phương tiện",
  "guest.openWall": "Mở tường ảnh",
  "guest.madeWith": "Được tạo với Loopd",
  "guest.signinHint": "Chia sẻ tên của bạn để người tổ chức biết ai đã tải lên.",
  "guest.name": "Tên",
  "guest.email": "Email",
  "guest.marketing": "Cập nhật cho tôi về sự kiện này",
  "guest.terms": "Điều khoản",
  "guest.loading": "Đang tải sự kiện",
  "guest.notFound": "Không tìm thấy sự kiện này.",
  "guest.uploadTitle": "Thêm phương tiện",
  "guest.signInTitle": "Đăng nhập",
  "account.suspended": "Tài khoản của bạn đã bị tạm ngưng. Liên hệ đại lý hoặc đăng xuất.",
};

const it: Catalog = {
  ...en,
  "nav.events": "I miei eventi",
  "nav.profile": "Profilo",
  "nav.agency": "Agenzia",
  "nav.home": "Home",
  "nav.photos": "Foto e video",
  "nav.upload": "Carica",
  "nav.settings": "Impostazioni",
  "nav.plans": "Piani",
  "nav.wall": "Muro fotografico",
  "language.label": "Lingua",
  "common.save": "Salva",
  "common.signOut": "Esci",
  "common.loading": "Caricamento",
  "common.cancel": "Annulla",
  "events.title": "I miei eventi",
  "events.subtitle": "Qui trovi tutti i tuoi eventi o puoi crearne di nuovi",
  "events.create": "Crea un nuovo evento",
  "events.empty": "Nessun evento trovato",
  "events.freePlan": "Piano gratuito",
  "events.plusPlan": "Piano Plus",
  "events.proPlan": "Piano Pro",
  "profile.title": "Profilo",
  "profile.givenName": "Nome",
  "profile.familyName": "Cognome",
  "profile.avatar": "Avatar",
  "profile.noAvatar": "Nessun avatar ancora",
  "profile.deleteAccount": "Elimina account",
  "profile.deleteConfirm":
    "Eliminare il tuo account Loopd e tutti i tuoi eventi? L’operazione non può essere annullata.",
  "agency.title": "Agenzia",
  "agency.subtitle":
    "Gestisci i sotto-account del tuo pacchetto. Non puoi aprire i loro eventi da qui.",
  "agency.seats": "Posti usati {used} di {seats}",
  "agency.create": "Crea sotto-account",
  "agency.name": "Nome del nuovo sotto-account",
  "agency.suspend": "Sospendi",
  "agency.restore": "Ripristina",
  "agency.close": "Chiudi",
  "agency.active": "Attivo",
  "agency.suspended": "Sospeso",
  "agency.bundleFull": "Tutti i posti di questo pacchetto sono occupati.",
  "guest.welcome": "Benvenuto",
  "guest.addMedia": "Aggiungi media",
  "guest.openWall": "Apri il muro fotografico",
  "guest.madeWith": "Creato con Loopd",
  "guest.signinHint": "Condividi il tuo nome così l’organizzatore sa chi ha caricato.",
  "guest.name": "Nome",
  "guest.email": "Email",
  "guest.marketing": "Tienimi aggiornato su questo evento",
  "guest.terms": "Termini",
  "guest.loading": "Caricamento dell’evento",
  "guest.notFound": "Questo evento non è stato trovato.",
  "guest.uploadTitle": "Aggiungi media",
  "guest.signInTitle": "Accedi",
  "account.suspended": "Il tuo account è sospeso. Contatta la tua agenzia o esci.",
};

const hi: Catalog = {
  ...en,
  "nav.events": "मेरे इवेंट",
  "nav.profile": "प्रोफ़ाइल",
  "nav.agency": "एजेंसी",
  "nav.home": "होम",
  "nav.photos": "फ़ोटो और वीडियो",
  "nav.upload": "अपलोड",
  "nav.settings": "सेटिंग्स",
  "nav.plans": "प्लान",
  "nav.wall": "फ़ोटो वॉल",
  "language.label": "भाषा",
  "common.save": "सेव करें",
  "common.signOut": "साइन आउट",
  "common.loading": "लोड हो रहा है",
  "common.cancel": "रद्द करें",
  "events.title": "मेरे इवेंट",
  "events.subtitle": "यहाँ आप अपने सभी इवेंट देख सकते हैं या नए बना सकते हैं",
  "events.create": "नया इवेंट बनाएँ",
  "events.empty": "कोई इवेंट नहीं मिला",
  "events.freePlan": "मुफ़्त प्लान",
  "events.plusPlan": "प्लस प्लान",
  "events.proPlan": "प्रो प्लान",
  "profile.title": "प्रोफ़ाइल",
  "profile.givenName": "पहला नाम",
  "profile.familyName": "उपनाम",
  "profile.avatar": "अवतार",
  "profile.noAvatar": "अभी कोई अवतार नहीं",
  "profile.deleteAccount": "खाता हटाएँ",
  "profile.deleteConfirm":
    "अपना Loopd खाता और आपके सभी इवेंट हटाएँ? इसे पूर्ववत नहीं किया जा सकता।",
  "agency.title": "एजेंसी",
  "agency.subtitle":
    "अपने बंडल में सब-अकाउंट प्रबंधित करें। आप यहाँ से उनके इवेंट नहीं खोल सकते।",
  "agency.seats": "उपयोग की गई सीटें {used} में से {seats}",
  "agency.create": "सब-अकाउंट बनाएँ",
  "agency.name": "नए सब-अकाउंट का नाम",
  "agency.suspend": "निलंबित करें",
  "agency.restore": "पुनर्स्थापित करें",
  "agency.close": "बंद करें",
  "agency.active": "सक्रिय",
  "agency.suspended": "निलंबित",
  "agency.bundleFull": "इस बंडल की सभी सीटें उपयोग में हैं।",
  "guest.welcome": "स्वागत है",
  "guest.addMedia": "मीडिया जोड़ें",
  "guest.openWall": "फ़ोटो वॉल खोलें",
  "guest.madeWith": "Loopd के साथ बनाया गया",
  "guest.signinHint": "अपना नाम साझा करें ताकि आयोजक जान सके किसने अपलोड किया।",
  "guest.name": "नाम",
  "guest.email": "ईमेल",
  "guest.marketing": "इस इवेंट के बारे में मुझे अपडेट रखें",
  "guest.terms": "नियम",
  "guest.loading": "इवेंट लोड हो रहा है",
  "guest.notFound": "यह इवेंट नहीं मिला।",
  "guest.uploadTitle": "मीडिया जोड़ें",
  "guest.signInTitle": "साइन इन",
  "account.suspended": "आपका खाता निलंबित है। अपनी एजेंसी से संपर्क करें, या साइन आउट करें।",
};

const pl: Catalog = {
  ...en,
  "nav.events": "Moje wydarzenia",
  "nav.profile": "Profil",
  "nav.agency": "Agencja",
  "nav.home": "Start",
  "nav.photos": "Zdjęcia i filmy",
  "nav.upload": "Prześlij",
  "nav.settings": "Ustawienia",
  "nav.plans": "Plany",
  "nav.wall": "Ściana zdjęć",
  "language.label": "Język",
  "common.save": "Zapisz",
  "common.signOut": "Wyloguj się",
  "common.loading": "Ładowanie",
  "common.cancel": "Anuluj",
  "events.title": "Moje wydarzenia",
  "events.subtitle": "Tutaj znajdziesz wszystkie swoje wydarzenia lub utworzysz nowe",
  "events.create": "Utwórz nowe wydarzenie",
  "events.empty": "Nie znaleziono wydarzeń",
  "events.freePlan": "Plan darmowy",
  "events.plusPlan": "Plan Plus",
  "events.proPlan": "Plan Pro",
  "profile.title": "Profil",
  "profile.givenName": "Imię",
  "profile.familyName": "Nazwisko",
  "profile.avatar": "Awatar",
  "profile.noAvatar": "Brak awatara",
  "profile.deleteAccount": "Usuń konto",
  "profile.deleteConfirm":
    "Usunąć konto Loopd i wszystkie Twoje wydarzenia? Tej operacji nie można cofnąć.",
  "agency.title": "Agencja",
  "agency.subtitle":
    "Zarządzaj kontami podrzędnymi w swoim pakiecie. Nie możesz stąd otwierać ich wydarzeń.",
  "agency.seats": "Zajęte miejsca {used} z {seats}",
  "agency.create": "Utwórz konto podrzędne",
  "agency.name": "Nazwa nowego konta podrzędnego",
  "agency.suspend": "Zawieś",
  "agency.restore": "Przywróć",
  "agency.close": "Zamknij",
  "agency.active": "Aktywne",
  "agency.suspended": "Zawieszone",
  "agency.bundleFull": "Wszystkie miejsca w tym pakiecie są zajęte.",
  "guest.welcome": "Witamy",
  "guest.addMedia": "Dodaj media",
  "guest.openWall": "Otwórz ścianę zdjęć",
  "guest.madeWith": "Stworzone z Loopd",
  "guest.signinHint": "Podaj swoje imię, aby organizator wiedział, kto przesłał pliki.",
  "guest.name": "Imię",
  "guest.email": "E-mail",
  "guest.marketing": "Informuj mnie o tym wydarzeniu",
  "guest.terms": "Regulamin",
  "guest.loading": "Ładowanie wydarzenia",
  "guest.notFound": "Nie znaleziono tego wydarzenia.",
  "guest.uploadTitle": "Dodaj media",
  "guest.signInTitle": "Zaloguj się",
  "account.suspended": "Twoje konto jest zawieszone. Skontaktuj się z agencją lub wyloguj się.",
};

const tr: Catalog = {
  ...en,
  "nav.events": "Etkinliklerim",
  "nav.profile": "Profil",
  "nav.agency": "Ajans",
  "nav.home": "Ana sayfa",
  "nav.photos": "Fotoğraflar ve videolar",
  "nav.upload": "Yükle",
  "nav.settings": "Ayarlar",
  "nav.plans": "Planlar",
  "nav.wall": "Fotoğraf duvarı",
  "language.label": "Dil",
  "common.save": "Kaydet",
  "common.signOut": "Çıkış yap",
  "common.loading": "Yükleniyor",
  "common.cancel": "İptal",
  "events.title": "Etkinliklerim",
  "events.subtitle": "Tüm etkinliklerinizi burada bulabilir veya yenilerini oluşturabilirsiniz",
  "events.create": "Yeni etkinlik oluştur",
  "events.empty": "Etkinlik bulunamadı",
  "events.freePlan": "Ücretsiz plan",
  "events.plusPlan": "Plus planı",
  "events.proPlan": "Pro planı",
  "profile.title": "Profil",
  "profile.givenName": "Ad",
  "profile.familyName": "Soyad",
  "profile.avatar": "Avatar",
  "profile.noAvatar": "Henüz avatar yok",
  "profile.deleteAccount": "Hesabı sil",
  "profile.deleteConfirm":
    "Loopd hesabınızı ve tüm etkinliklerinizi silmek istiyor musunuz? Bu işlem geri alınamaz.",
  "agency.title": "Ajans",
  "agency.subtitle":
    "Paketinizin alt hesaplarını yönetin. Etkinliklerini buradan açamazsınız.",
  "agency.seats": "Kullanılan koltuklar {used} / {seats}",
  "agency.create": "Alt hesap oluştur",
  "agency.name": "Yeni alt hesap adı",
  "agency.suspend": "Askıya al",
  "agency.restore": "Geri yükle",
  "agency.close": "Kapat",
  "agency.active": "Aktif",
  "agency.suspended": "Askıya alındı",
  "agency.bundleFull": "Bu paketteki tüm koltuklar kullanılıyor.",
  "guest.welcome": "Hoş geldiniz",
  "guest.addMedia": "Medya ekle",
  "guest.openWall": "Fotoğraf duvarını aç",
  "guest.madeWith": "Loopd ile yapıldı",
  "guest.signinHint": "Organizatörün kim yüklediğini bilmesi için adınızı paylaşın.",
  "guest.name": "Ad",
  "guest.email": "E-posta",
  "guest.marketing": "Bu etkinlik hakkında beni bilgilendir",
  "guest.terms": "Koşullar",
  "guest.loading": "Etkinlik yükleniyor",
  "guest.notFound": "Bu etkinlik bulunamadı.",
  "guest.uploadTitle": "Medya ekle",
  "guest.signInTitle": "Giriş yap",
  "account.suspended": "Hesabınız askıya alındı. Ajansınızla iletişime geçin veya çıkış yapın.",
};

export const catalogs: Record<string, Catalog> = { en, de, ar, fr, es, ru, vi, it, hi, pl, tr };

export const languageLabels: Record<Locale, string> = {
  en: "English",
  fr: "Français",
  es: "Español",
  de: "Deutsch",
  ru: "Русский",
  vi: "Tiếng Việt",
  it: "Italiano",
  hi: "हिन्दी",
  ar: "العربية",
  pl: "Polski",
  tr: "Türkçe",
};

export function t(
  locale: string,
  key: MessageKey,
  vars?: Record<string, string | number>,
): string {
  const catalog = catalogs[locale] ?? catalogs[fallbackLocale];
  const template = catalog[key] ?? catalogs[fallbackLocale][key] ?? key;
  if (!vars) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (_match, name: string) => String(vars[name] ?? `{${name}}`));
}

/** True when `key` is a known message key. */
export function hasMessage(key: string): key is MessageKey {
  return key in en;
}
