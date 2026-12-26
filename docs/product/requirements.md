# Product Requirements

What the portfolio must do. How it does it is defined in [database](../architecture/database.md), [API contract](../architecture/api-contract.md) and [security architecture](../security/security-architecture.md).

## Goals

1. Present the owner's work credibly to employers, collaborators and researchers.
2. Let the owner publish without a deployment.
3. Demonstrate sound engineering in the implementation itself.

## Roles

| Role | Description | May |
| --- | --- | --- |
| Visitor | Anyone, unauthenticated | Read published content, send a contact message |
| Owner | The single administrator | Everything, after signing in |

There is no registration and no other role.

## Public website

| ID | Feature | Requirement |
| --- | --- | --- |
| PUB-1 | Home | Introduction, featured projects, featured publications and latest posts |
| PUB-2 | About | Biography and professional links |
| PUB-3 | Skills | Skills grouped by category |
| PUB-4 | Projects | List with filtering by area and by skill, and a case study page for each project |
| PUB-5 | Publications | List with filtering by type, linking to external sources |
| PUB-6 | Experience | Reverse chronological history |
| PUB-7 | Education | Reverse chronological history |
| PUB-8 | Blog | Paginated list with filtering by tag, and a page for each post |
| PUB-9 | Contact | Contact form and public links |

### Acceptance criteria

**All public pages**
- Only published content is visible. A draft's address returns 404, the same as an address that never existed.
- Sections without content show no empty headings. Lists without results say so.
- A backend failure shows a friendly error page, and static pages still work.
- Published changes appear within five minutes.

**PUB-1 Home and PUB-2 About**
- Introduction, biography, portrait, email and links come from the profile the owner edits.
- The end of the home page shows every profile link, grouped as professional, problem solving and social. Other pages show only GitHub, LinkedIn and email.
- Before the profile is first saved, Home shows its other sections and About returns 404.

**PUB-1 Home**
- Names ongoing research by title and status only. Details stay off the site until the work is published.
- Shows up to three featured projects, three featured publications and three latest posts.
- If one of these cannot load, the rest of the page still renders.

**PUB-6 Experience**
- Shown on Home after About, with current roles first, then by latest start.
- Professional roles and volunteering are listed apart. A kind without roles is not mentioned.
- The Experience page adds what was organized or done in each role, in the owner's order: a name, a format, and optionally dates, a venue, a description and photos.
- Each role is one compact block. Professional roles come first and are larger. Events are small tiles that open their details in place, one at a time.

**PUB-3 Skills**
- Categories and skills follow the order set by the owner.
- A skill without a category is not shown here, but can still label a project.
- Choosing a project marks the skills it uses, and choosing a skill marks the projects that use it.

**PUB-4 Projects**
- Projects follow the owner's order.
- A filter is part of the URL, so it can be shared and survives a reload.
- A project without a case study body still has a useful page: summary, skills and links.

**PUB-5 Publications**
- Newest first. Each shows title, authors in order, venue, year and available links.
- Work without a venue or DOI displays correctly.

**PUB-6 and PUB-7**
- Current entries show "Present" and come first.

**PUB-8 Blog**
- Newest first, 10 per page. Posts show publication date, and code is highlighted.
- Provides an RSS feed of published posts.

**PUB-9 Contact**
- Name, email and message are required. A subject is optional.
- Success and failure are announced to assistive technology. Failure keeps what was typed.
- Repeated submissions are limited, with a message saying when to retry.
- The form states what is stored and for how long.

## Administration dashboard

| ID | Feature | Requirement |
| --- | --- | --- |
| ADM-1 | Authentication | Sign in with password and one-time code, sign out, change password |
| ADM-2 | Overview | The first page after sign-in: visitors, technical status and recent activity. Unread messages follow with ADM-8. |
| ADM-3 | Projects | Create, edit, publish, unpublish, delete, feature and order |
| ADM-4 | Publications | Create, edit, publish, unpublish, delete and feature |
| ADM-5 | Experience | Create, edit and delete |
| ADM-6 | Education | Create, edit and delete |
| ADM-7 | Blog | Create, edit, preview, publish, unpublish, delete and tag |
| ADM-8 | Messages | List, read, archive and delete |
| ADM-9 | Analytics | Visitors over time, by country and device, and views by page and source. Part of the overview. |
| ADM-10 | Skills | Manage skills and categories |
| ADM-11 | Media | Upload images with alternative text, and delete unused ones |
| ADM-12 | Home and About | Edit the introduction, biography, portrait, contact email and links |
| ADM-13 | Security events | See recent sign-ins, account changes and content changes |

### Additions to the request

These were not in the owner's original list. The owner confirmed them on review:

| Addition | Reason |
| --- | --- |
| ADM-10 Skills | PUB-3 cannot be maintained without it |
| ADM-11 Media | Covers, post images and the portrait need uploads |
| RSS feed in PUB-8 | Expected of an engineering blog |
| Notification of new messages in ADM-8 | Messages could otherwise go unnoticed |
| Deletion of messages after 12 months in ADM-8 | Stored personal data needs a limit |

### Acceptance criteria

**ADM-1 Authentication**
- Every administration address redirects to sign-in without a valid session, and the API independently returns 401.
- Sign-in needs the email, password and a current one-time code. It cannot succeed without all three.
- A failed sign-in never says which of them was wrong.
- A one-time code works once.
- Repeated wrong codes with a correct password delay sign-in by at most 15 minutes and are shown to the owner. Someone without the password cannot cause a delay.
- No page or endpoint can create an account or enroll an authenticator.
- Sessions end after 60 minutes idle, 12 hours in total, or sign-out.
- Changing the password requires the current one and a one-time code, and ends all other sessions.
- If a session expires during editing, the text is not lost.

**ADM-3, ADM-4 and ADM-7: draft and published states**
- New items are drafts.
- Publishing checks that the item is complete. Unpublishing hides it from visitors.
- An item keeps its original publication date when it is unpublished and published again.
- Edits to a published item go live when saved. There are no separate revisions.
- The address of a project or post can change until it is first published, and not afterwards.
- A draft can be previewed exactly as visitors would see it.

**ADM-12 Home and About**
- All fields are edited on one screen, with a preview of the Markdown.
- Saving is live within five minutes, without a deployment. There is no draft state.
- Name and headline are required. Other fields can be empty, and empty ones are not shown.
- Links appear in the order the owner sets.

**Deletion (all types)**
- Requires confirmation naming the item and is permanent.
- A skill, category or image in use cannot be deleted. The interface says where it is used, where practical.

**ADM-8 Messages**
- Opening a message marks it read. Unread and archived messages can be filtered.
- The dashboard shows how many messages are unread. There is no notification outside the dashboard ([ADR-0020](../decisions/0020-alerts-without-new-services.md)).
- Messages are deleted automatically 12 months after they arrive.

**ADM-9 Analytics**
- Shows the last 7 days, 30 days or 12 months, compared with the period before once that was counted too.
- Counts people per day without cookies or stored addresses ([ADR-0021](../decisions/0021-counting-visitors.md)), and says so.
- The owner's visits are not counted while they are signed in.

## Non-functional requirements

| ID | Area | Requirement |
| --- | --- | --- |
| NFR-1 | Security | Meets the [security architecture](../security/security-architecture.md) |
| NFR-2 | Accessibility | WCAG 2.2 level AA on public pages and the dashboard |
| NFR-3 | Performance | [Core Web Vitals targets](../architecture/frontend-architecture.md#performance) on public pages |
| NFR-4 | API latency | 95% of warm requests complete within 300 ms, excluding uploads and sign-in |
| NFR-5 | Availability | Best effort, 99.5% monthly objective, no contractual guarantee |
| NFR-6 | Recovery | Lose at most 7 days of data, restore within 4 hours |
| NFR-7 | Privacy | Personal data is limited to contact messages, the owner's account and [hashes kept for a day](../decisions/0021-counting-visitors.md) |
| NFR-8 | SEO | Metadata, sitemap and structured data on public pages. The dashboard is never indexed. |
| NFR-9 | Compatibility | Current versions of major browsers. Usable from 320 px wide. |
| NFR-10 | Operability | A current failure can be diagnosed from logs, which are kept for one hour. A release can be rolled back within minutes. |
| NFR-11 | Cost | No monthly fee, and no payment method on the hosting accounts ([ADR-0018](../decisions/0018-free-hosting.md)) |
| NFR-12 | Use | Personal and non-commercial, as the free hosting requires |

Published content must remain readable without client JavaScript. The contact form should work without it too.

## Out of scope for the first release

Registration, comments, likes, newsletters, full-text search, multiple languages, scheduled publishing, revision history, multiple administrators, file downloads other than images, replying to messages from the dashboard, and following individual visitors.
