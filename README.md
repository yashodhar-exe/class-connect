<div align="center">
  <img src="./client/public/favicon.svg" alt="Class Connect logo" width="64" height="64" />
  <h1>Class Connect</h1>
  <p>A minimal, real-time academic workspace for organizing coursework, sharing files through Google Drive, tracking schedules, and staying in sync as a class.</p>
</div>

---

## Overview

Class Connect brings everyday classroom coordination into a single, calm web app instead of scattering files, deadlines, and announcements across chat threads and drive links. Built with an iOS-inspired minimal light interface and customizable accent themes, it separates shared class essentials (assignments, resources, question papers, timetable, reminders, and ephemeral messages) from private personal notes while keeping uploaded files directly inside each student's own Google Drive.

> [!NOTE]
> All academic content is gated behind account approval. New accounts remain in a pending state until reviewed and approved by an administrator.

## Features

### Academic Workspace
- **Dashboard:** Shows a quick snapshot of pending assignments, active projects, and upcoming items with direct navigation into each section.
- **Timetable:** Weekly Monday–Saturday schedule with period timings and room numbers. Administrators can add or remove periods manually or upload a timetable image for AI-powered extraction and bulk import via Gemini.
- **Assignments:** Shared coursework feed where students and admins can post assignments (with optional marks), upload multiple files at once (documents, slides, archives, code, and images such as JPG, PNG, WEBP, and GIF), open or download any classmate's files, and like files (including self-likes) with animated rolling counts.
- **Projects:** Tracks mini-projects with team members, progress bars, deadlines, and GitHub or external links.
- **Lab Records:** Subject-organized experiments featuring aims, downloadable lab manuals, and sample code snippets with one-click copy.
- **Resources:** Searchable library of shared study materials filtered by subject (`CNS`, `AI`, `NOSQL`, `ST`, `MAD`, `CODING`), supporting multi-file uploads.
- **Question Papers:** Archive of previous exam papers filtered by exam (`FA-1`, `FA-2`, `FA-3`, `FA-4`, `Semester-End`) and subject (`CNS`, `AI`, `NOSQL`, `ST`), with optional answer keys.

### Collaboration & Productivity
- **Notes:** Strictly private per-user notes with pinning, subject labels, tags, search, and a **Quick Note** modal accessible from any page.
- **Reminders:** Shared class reminders visible to all approved users, featuring animated shared completion states, priority badges, and due-date indicators. Only the author or an admin can delete a reminder.
- **Messages:** Real-time class chat powered by Socket.IO with live typing indicators and instant delivery. Every message automatically expires and is permanently deleted after 24 hours.

### Administration & Personalization
- **Admin Approval:** Dedicated queue for reviewing pending accounts, approving or declining requests, pausing or restoring access, searching students, and checking Google Drive connection status.
- **Settings:** Editable profile details (`Full Name`, `Email`, `Roll Number`, `Phone Number`, `Bio`), personal Google Drive connection with live storage usage, and a **Theme** color picker with 10 accent presets (including Sky Blue, Orange `#FF5A1F`, Indigo, Purple, Pink, Red, Teal, Green, Amber, and Graphite) persisted in the browser.

## How File Storage Works

Instead of storing large file binaries in the database, Class Connect uses **student-owned Google Drive storage**:

1. Users connect their own Google account in **Settings** using the least-privilege `drive.file` OAuth scope.
2. When files are uploaded to Assignments, Resources, Lab Records, or Question Papers, the server streams them into the uploader's dedicated Google Drive folder and configures link-based view/download access.
3. Only file metadata and Drive IDs are persisted in MongoDB.
4. When a user deletes a file they uploaded (or an admin deletes any file), Class Connect removes both the database record and the file from Drive (best-effort).

> [!IMPORTANT]
> Deletion is enforced on both the client and server: users can only delete their own uploaded files, assignments, messages, and reminders, while administrators can moderate and delete any entry.

## Architecture

```mermaid
flowchart LR
    Client["React + Vite Client\n(Tailwind CSS, Motion, Socket.IO Client)"]
    API["Express REST API\n(Node.js ES Modules)"]
    WS["Socket.IO Server\n(Real-Time Chat & Alerts)"]
    DB[("MongoDB\n(Mongoose + TTL Indexes)")]
    Drive["Google Drive API\n(User-Owned Files)"]
    AI["Gemini AI\n(Timetable Image Extraction)"]
    Cron["Node-Cron\n(Expiry Sweeps & Deadlines)"]

    Client <-->|REST + JWT| API
    Client <-->|WebSocket| WS
    API <-->|Metadata & Users| DB
    API -->|Upload / Delete| Drive
    API -->|Parse Schedule Images| AI
    Cron -->|24h Cleanup| DB
    Cron -->|Notifications| WS
```

## Design & Interactions

- **Visual System:** Light canvas (`#F5F5F7`), crisp white rounded surfaces, subtle hairlines, frosted glass top/side navigation, and a dynamic CSS-variable accent palette that updates links, buttons, active tabs, chat bubbles, focus rings, selection highlights, toasts, and loaders immediately.
- **Micro-Interactions:**
  - `JellyRadio` spring-physics filter and tab chips across pages.
  - `StatusMark` animated check and strikethrough transitions on shared reminders.
  - `PulseHeart` animated like button with rolling digit counts on assignment files.
  - `SwipeToast` bottom-center, swipe-to-dismiss notifications for actions and real-time alerts.
  - `ldrs` `Jelly` page loaders and `DotPulse` typing indicators in Messages.

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, React Router v7, Tailwind CSS, Motion, Lucide React, `ldrs`, Axios, Socket.IO Client |
| **Backend** | Node.js (ES Modules), Express, Mongoose, Socket.IO, Multer, `node-cron`, Zod, Helmet, CORS, `express-rate-limit` |
| **Data & Auth** | MongoDB (with Mongoose ODM and TTL expiry indexes), JWT authentication, `bcryptjs` password hashing |
| **Integrations** | Google Drive API (`googleapis`, OAuth 2.0 `drive.file`), Google Gemini API (`@google/genai`) |

## Project Structure

```text
Class Connect/
├── client/
│   ├── public/
│   │   └── favicon.svg
│   └── src/
│       ├── components/
│       │   ├── layout/          # AppLayout, SideNavBar, TopNavBar
│       │   └── ui/              # Button, Card, Badge, Input, Modal, Loader,
│       │                        # FileUploadInput, JellyRadio, PulseHeart,
│       │                        # StatusMark, SwipeToast
│       ├── constants/           # Subject list and metadata
│       ├── contexts/            # Auth, Socket, Theme, Toast providers
│       ├── pages/
│       │   ├── admin/           # Admin Approval queue & student directory
│       │   ├── assignments/     # Shared coursework, multi-file uploads, likes
│       │   ├── auth/            # Login, Register, Pending Approval
│       │   ├── dashboard/       # Home summary overview
│       │   ├── lab-records/     # Experiments, manuals, copyable code
│       │   ├── messages/        # Real-time 24h ephemeral chat
│       │   ├── notes/           # Private user notes
│       │   ├── profile/         # Settings, Google Drive link, Theme picker
│       │   ├── projects/        # Mini-projects and team links
│       │   ├── question-papers/ # Exam paper archive (FA-1..FA-4, Sem-End)
│       │   ├── reminders/       # Shared class reminders
│       │   ├── resources/       # Searchable study materials
│       │   └── timetable/       # Weekly schedule & AI image import
│       └── services/            # Axios API client & Drive upload helper
└── server/
    └── src/
        ├── config/              # Environment and database configuration
        ├── controllers/         # Request handlers for each module
        ├── middleware/          # Auth, RBAC, upload filters, rate limits, errors
        ├── models/              # Mongoose schemas (User, Assignment, Note, etc.)
        ├── routes/              # Express API route definitions
        ├── services/            # Google Drive, Socket.IO, cron, timetable AI
        ├── app.js               # Express app setup
        └── server.js            # HTTP and WebSocket entry point
```

## API Overview

| Prefix | Purpose | Access |
| :--- | :--- | :--- |
| `/api/health` | Service health status | Public |
| `/api/auth` | Registration, login, session profile, and profile updates | Public / Authenticated |
| `/api/admin` | Pending queue, account approval/decline, status management, user list | Admin only |
| `/api/academic` | Assignments (and file likes/deletes), projects, lab records, resources, question papers, timetable (and AI extraction) | Approved users (admin for timetable & lab creation) |
| `/api/user` | Private notes and shared reminders | Approved users |
| `/api/messages` | 24-hour ephemeral section messages (`/api/temporary-messages` alias supported) | Approved users |
| `/api/notifications` | In-app notifications and read states | Approved users |
| `/api/google-drive` | OAuth link generation, callback, status, disconnect, and file upload | Authenticated users |

## Security Notes

- Passwords are hashed with `bcryptjs` and sessions use signed JWTs.
- API routes enforce `authenticate`, approval status (`requireApproved`), and admin role (`requireAdmin`) middleware where appropriate.
- Security headers (`helmet`), explicit CORS rules, and rate limiting protect API endpoints.
- Uploaded files are validated by MIME type and file size limits before streaming to Google Drive.
