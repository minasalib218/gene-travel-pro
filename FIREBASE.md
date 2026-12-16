# Gene Travel Firebase setup

This branch adds a separate /firebase-account route. Existing Supabase sessions, admin checks, customer records and Prisma data remain separate. Never grant admin access from an email match or a client document.

## Local test

With Node 24, Java 21 and dependencies installed, run

    npx -y firebase-tools@latest emulators:exec --only auth,firestore --project demo-gene 'node scripts/firebase-test.mjs'

The test uses isolated emulators and disposable credentials.

## Project setup

Use an authorized Google account in a trusted terminal at the repository root.

    npx -y firebase-tools@latest login
    npx -y firebase-tools@latest apps:list WEB --project gene-48cbd
    npx -y firebase-tools@latest firestore:databases:list --project gene-48cbd
    node scripts/firebase-web.mjs

The script reads the registered web app 1:329911985396:web:e857c3f305acdc88ec2aa1 without creating another app. Copy the two public settings in .env.firebase.local to .env.local and the Vercel preview environment. Restart Next.js. Never put a service account key in the web app.

Review existing providers before enabling Email/Password in Firebase Authentication. For a new Auth configuration use

    npx -y firebase-tools@latest deploy --only auth --project gene-48cbd

Check the default database edition and region first. The emulator uses Standard edition. If absent, choose a supported free Standard region in the console before proceeding. Stay on Spark. Compare existing rules and merge any needed access before deploying. Deploying the supplied file as-is denies client access to every other collection.

    npx -y firebase-tools@latest deploy --only firestore:rules --project gene-48cbd

Test registration, verification, sign-out, sign-in and saving currency on /firebase-account before enabling production. Only verified password users may get, create or update their own travelPreferences/{uid}. Lists, deletes, role fields, forged timestamps and other users' documents are denied. Review any existing wildcard grants because matching rules are additive.
