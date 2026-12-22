This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.


# PO & Quote Follow-Up

A Next.js application for comparing purchase orders (POs) with approved quotes and drafting follow-up messages when details need clarification.

## Features

- Submit a purchase order and its approved quote for review.
- Provide a reason or rule result to guide the follow-up.
- Generate a draft message through a server-side API route.
- Keep model API credentials on the server rather than exposing them in the browser.

## Tech Stack

- [Next.js](https://nextjs.org/)
- TypeScript
- React
- Google Gemini API (if configured)

## Getting Started

### Prerequisites

- Node.js (use a version supported by your Next.js version)
- npm, pnpm, yarn, or bun
- An API key for the AI provider, if your app uses one

### Installation

Clone the repository:

```bash
git clone https://github.com/YOUR-USERNAME/productorder-quote-followup.git
cd po-quote-followup

Install dependencies:

npm install
Create a local environment file:

cp .env.example .env.local
If the repository does not include .env.example, create .env.local manually and add the environment variables your application expects. For example:

GEMINI_API_KEY=your_api_key_here
 Use the exact variable name referenced by your route code. Do not commit .env.local or publish API keys.
Run Locally

npm run dev
Open http://localhost:3000 in your browser.
API Route
The application sends a POST request to:


/api/draft-followup
Example request body:

{
  "po": {},
  "quote": {},
  "reason": "Please confirm the PO details against the approved quote."
}
 The route is expected to return a generated follow-up draft. The precise request and response shapes depend on the implementation in app/api/draft-followup/route.ts.
Available Scripts
Common Next.js scripts include:

                    
          
npm run dev      # Start the development server
npm run build    # Create a production build
npm run start    # Run the production build
npm run lint     # Run lint checks, if configured