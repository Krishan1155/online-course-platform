# Online Course Platform

A MERN learning platform where students can find courses, enroll for free or pay with Razorpay, and resume lessons. Admins publish courses, manage enrollments, track revenue and retry failed media cleanup jobs.

[Deployed frontend](https://online-course-platform-lyart.vercel.app/) · [Project source](https://github.com/Krishan1155/online-course-platform)

## Features

- **Accounts** — Email verification, Google sign-in, password recovery, refresh tokens, profile settings and student/admin roles.
- **Discovery** — Search and filter courses, view ratings and read reviews. The interface supports English, Hindi and French.
- **Shopping** — Visitors can add courses to a local cart. Signing in merges it with the account cart. Students can save courses under My Courses → Wishlist.
- **Enrollment** — Free enrollment, single-course purchases and multi-course checkout with Razorpay.
- **Learning** — Video playback, PDF materials, saved playback position, lesson completion and course progress.
- **Administration** — Manage courses, modules, lessons, users and enrollments. Review payments and revenue, and retry failed S3 jobs.

## Code map

| Location | Responsibility |
| --- | --- |
| [frontend/src/App.jsx](frontend/src/App.jsx) | Public, student and admin routes |
| [frontend/src/context](frontend/src/context) | Account state, shopping and cleanup alerts |
| [frontend/src/i18n](frontend/src/i18n) | Interface translations |
| [backend/server.js](backend/server.js) | Express API, MongoDB startup and cleanup worker |
| [backend/services](backend/services) | Payment processing and enrollment |
| [backend/utils/s3.js](backend/utils/s3.js) | S3 storage and CloudFront URLs |
| [backend/workers/s3CleanupWorker.js](backend/workers/s3CleanupWorker.js) | Background file deletion and retries |

The React frontend uses Vite, Tailwind CSS, React Router and Axios. The Node.js API uses Express and Mongoose.

## Run locally

Use Node.js 22 with npm as a starting point. Use MongoDB Atlas or a local replica set because course deletion and paid enrollment use transactions. A standalone MongoDB server cannot run these transactions.

### 1. Install both applications

Run these commands in Bash or Git Bash.

```bash
git clone https://github.com/Krishan1155/online-course-platform.git
cd online-course-platform
(cd backend && npm install && cp .env.example .env)
(cd frontend && npm install && cp .env.example .env)
```

### 2. Configure the environment

Edit the copied files. Add any missing keys below. Use development accounts and a dedicated test bucket. Keep both .env files and the CloudFront private key out of Git.

**backend/.env**

```dotenv
PORT=5001
CLIENT_URL=http://localhost:5173
MONGODB_URI=
JWT_SECRET=
GOOGLE_CLIENT_ID=
EMAIL_USER=
EMAIL_PASS=
EMAIL_FROM=
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
AWS_REGION=
AWS_S3_BUCKET_NAME=
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
CLOUDFRONT_DOMAIN=
CLOUDFRONT_PUBLIC_KEY_ID=
CLOUDFRONT_PRIVATE_KEY_PATH=
ADMIN_EMAIL=
ADMIN_PASSWORD=
```

- Set the database connection string and a unique JWT secret. Fill in the admin values before running the seed script.
- For email verification and password resets, the mail helper uses Gmail. Supply the sending account and an app password.
- For Google login, register the local frontend origin and use the same client ID in both apps.
- Use Razorpay test credentials. Checkout receives the public key ID from the order response. Keep the secret on the server.
- Configure S3 for uploads, listing and deletion. Set the CloudFront hostname without `https://`. Supply the public key ID and matching private key file path. Relative paths resolve from the backend working directory.

**frontend/.env**

```dotenv
VITE_API_URL=http://localhost:5001/api
VITE_GOOGLE_CLIENT_ID=
```

Values prefixed with `VITE_` are visible to the browser.

### 3. Start the API and frontend

From the repository root, run the following in two terminals. Run the seed script once if you need a local admin.

```bash
# Terminal 1
cd backend
node scripts/seedAdmin.js
npm run dev
```

```bash
# Terminal 2
cd frontend
npm run dev
```

Open the [health endpoint](http://localhost:5001/api/health) and [frontend](http://localhost:5173). To build the frontend, run `npm run build` inside `frontend/`.

## How failure handling works

### Payments and enrollment

The API creates an order for one course or a cart. After checkout, it verifies the payment and records capture before creating enrollments in a MongoDB transaction. A payment can succeed while enrollment is still pending. Check `fulfillmentStatus` before displaying success. A student who has already paid should not be asked to pay again.

### Course deletion

The API deletes course records and saves a cleanup job in one transaction. A background worker claims the job, renews its lock and deletes the course files from S3. Permanent errors go straight to manual review. Other deletion failures use increasing delays and stop after three failures.

If S3 deletion succeeds but MongoDB misses the completion update, the job can run again after the lock expires. A successful listing with no files counts as success. Admins can retry failed jobs at `/admin/cleanup-jobs`.

## Manual checks

1. Publish a free course with two lessons. Enroll, complete one lesson and refresh. Confirm the saved progress.
2. Add a course as a visitor, sign in and check that the cart contains one copy. Move it to the wishlist and back.
3. Use Razorpay test mode for both checkout paths. Verify one enrollment per course and confirm that a cancelled checkout grants no access.
4. Delete a disposable course in a test environment. Confirm its database records disappear and the worker clears only its S3 prefix.

## Open work

- **Payment recovery** — Add verified webhook processing and a retry path for captured payments that still need enrollment. Test duplicate events and browser closure.
- **Purchase history** — Connect `/purchase-history` to `GET /api/payments/history` and display pending and completed orders.
- **Notifications and teaching** — The navbar links to `/notifications` and `/teach` have no matching pages in App.jsx. Implement the pages or hide the links until ready.

Possible later additions include course sharing, completion certificates and quizzes. The current language files cover the interface. Translating course content would require a separate workflow.

## License

MIT
