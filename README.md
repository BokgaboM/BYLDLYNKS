<p align="center">
  <img src="BYLDLYNKS-update/website/images/byldlynks-logo-on-black.png" alt="BYLDLYNKS logo" width="320">
</p>


## What is BYLDLYNKS?

BYLDLYNKS is a digital construction marketplace that brings together **people who need construction work done**, **skilled construction professionals** and **hardware stores** on one platform.

Today, finding a builder, plumber or electrician usually means relying on referrals, social-media posts and word of mouth. It's hard to check someone's experience or compare prices, and hard to keep a clear record of what was agreed. Many skilled workers struggle to find steady work or market themselves. Hardware stores have products and deals but often can't reach the people planning projects.

BYLDLYNKS brings services, jobs, materials, messaging, agreements, payments and reviews together in one place. Professionals can build a reputation from real work, portfolios and customer feedback, not only formal qualifications.

## Live website

**New BYLDLYNKS site:** **[bokgabom.github.io/BYLDLYNKS](https://bokgabom.github.io/BYLDLYNKS/)**

The live site has separate pages for Home, Find Professionals, Hardware Stores, Post a Job, About Us and Contact. Visitors can create a real account as a client, professional or hardware store and are taken to the right dashboard for their role. Clients can post real jobs, users can message each other from their dashboards, and forgotten passwords can be reset by email.

**Original Fixora prototype:** [tmosetlha.github.io/FIXORA_PROTOTYPE_MOCKBOARDS](https://tmosetlha.github.io/FIXORA_PROTOTYPE_MOCKBOARDS/) (the earlier single-page version, kept for reference)

## Screenshots

| Find Professionals | Post a Job |
|---|---|
| ![Find Professionals page with search, trade filters and top professionals](screenshots/find-professionals.png) | ![Post a Job page with the job form and a newly posted job](screenshots/post-job.png) |
| **Choose your role when signing up** | **About: who it's for** |
| ![Sign-up pop-up where users choose Client, Professional or Hardware Store](screenshots/sign-up-roles.png) | ![About page table of the four user types](screenshots/about.png) |
| **Professional dashboard** | **Live messaging** |
| ![Professional dashboard overview with jobs, payments and activity](screenshots/dashboard-professional.png) | ![Dashboard messages between a professional and a client](screenshots/dashboard-messages.png) |

## Who it's for

| User | What they can do |
|---|---|
| **Clients**: homeowners, tenants, landlords, property managers, businesses | Search and filter professionals, view profiles and portfolios, compare ratings, post jobs with a budget and deadline, receive quotes and hire |
| **Professionals**: builders, electricians, plumbers, painters, architects, carpenters, roofers and more | Create a business profile and portfolio, browse and apply for jobs, send quotations, respond to enquiries and build a verified reputation |
| **Hardware stores and suppliers** | Create a storefront, list materials and tools with prices and stock, promote deals and offer delivery or collection |
| **Administrators** | Verify accounts, moderate listings and reviews, handle reports and disputes, and monitor platform activity |

## Key features

- **Professional search and discovery**: filter by trade, location, rating, availability and experience
- **Profiles and portfolios**: show completed work, skills, service areas and reviews
- **Job posting and applications**: clients post jobs and professionals apply or quote
- **Hardware marketplace**: browse stores, compare products and find deals
- **In-platform messaging**: discussions and negotiations stay linked to the job, quote or order
- **Digital mini-contracts**: both parties accept the scope, price, milestones and dates before work starts, with versioned records
- **Secure payments**: handled by a third-party payment provider, with milestone payments and clear statuses (Pending, Paid, In Progress, Completed, Refund Requested, Disputed)
- **Reviews, ratings and verification**: trust signals built from real transactions
- **Notifications**: for messages, applications, quotes, payments and verification decisions
- **Disputes and refunds**: reviewed by admins using the agreement, messages and payment records

## How it works

1. **Find or post.** A client searches for a professional or posts a job.
2. **Connect.** Professionals apply or quote, and both sides chat on the platform.
3. **Agree.** Scope, price and milestones are captured in a digital mini-contract.
4. **Pay.** The client pays through a secure payment provider, in full or by milestone.
5. **Build.** Progress and payment status are tracked on the platform.
6. **Review.** The client leaves a rating and review, which builds the professional's reputation.

## Business model

- Premium subscriptions for professionals (more visibility, more applications, analytics)
- A service fee on completed deals (around 5% proposed, still being tested)
- Premium storefronts and promoted listings for hardware stores
- Clearly labelled sponsored listings and advertising
- Future services such as verification packages, business tools, and insurance or financing partnerships

## Roadmap

| Phase | Focus |
|---|---|
| **1. Beta website** | Responsive site, registration and login, role-based dashboards, profiles, job posting, hardware listings, core admin |
| **2. Marketplace operations** | Messaging, quotations, notifications, reviews, verification, mini-contracts, payment integration, disputes |
| **3. Mobile app** | Location services, push notifications, camera uploads, mobile messaging |
| **4. Growth and scale** | New regions, larger hardware partners, analytics, business tools, partnerships |

## Repository contents

```
index.html                          # Forwards visitors to the website folder
screenshots/                        # Screenshots used in this README
BYLDLYNKS-update/
├── README-main-repo.md             # README for the original FIXORA repo
└── website/
    ├── index.html                  # Home page
    ├── professionals.html          # Find Professionals (search + filters)
    ├── hardware.html               # Hardware Stores (deals)
    ├── post-job.html               # Post a Job (saves real jobs for signed-in clients)
    ├── about.html                  # About Us
    ├── contact.html                # Contact form
    ├── dashboard-client.html       # Client dashboard
    ├── dashboard-professional.html # Professional dashboard
    ├── dashboard-hardware.html     # Hardware store dashboard
    ├── styles.css / script.js      # Website styles and logic (sign-up, search, job posting, password reset)
    ├── dashboard.css / dashboard.js  # Shared dashboard styles and logic
    ├── supabase/                   # Database schema, permissions, messaging and connection settings
    └── images/                     # BYLDLYNKS logo, mark, wordmark and favicon
```

## Tech stack

- **Front end:** HTML, CSS and JavaScript (static multi-page site), hosted on GitHub Pages
- **Back end:** [Supabase](https://supabase.com): sign-up and login, password reset by email, a Postgres database protected by row-level security, and live messaging
- **Future:** payment and notification integrations, a mobile app, and cloud services as the platform grows

## Running locally

No build step is needed. Clone the repo and open `BYLDLYNKS-update/website/index.html` in your browser:

```bash
git clone https://github.com/BokgaboM/BYLDLYNKS.git
cd BYLDLYNKS/BYLDLYNKS-update/website
# open index.html in your browser
```

Database setup steps are in [`BYLDLYNKS-update/website/supabase/README.md`](BYLDLYNKS-update/website/supabase/README.md).

## Mission and vision

**Mission:** To empower the construction community through a trusted, innovative and accessible platform that connects people, creates opportunities and helps local businesses grow.

**Vision:** To become a leading digital construction ecosystem where clients, professionals and suppliers build trusted relationships, complete projects more efficiently and grow together.

## Team

- **Tshiamo Mosetlha** ([@tmosetlha](https://github.com/tmosetlha))
- **Bokgabo Mohlala** ([@BokgaboM](https://github.com/BokgaboM))
- **Thabiso Dlamini**

## License

This project is licensed under the [Apache License 2.0](BYLDLYNKS-update/website/LICENSE).
