# Personal Powers — Back End

An Express API for the Personal Powers application. It serves personal and professional power lists, handles basic registration and login, and stores users' selected Powers Card values in MongoDB.

## Project links

- Back-end repository: https://github.com/venkygoud4518-oss/personal-powers-backend
- Front-end repository: https://github.com/venkygoud4518-oss/personal-powers-frontend

## Technology

- Node.js
- Express 5
- MongoDB Node.js driver
- bcryptjs
- CORS
- dotenv

## API routes present in the current source

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/` | Basic backend status response |
| GET | `/api/powers/personal` | Return the personal powers list |
| GET | `/api/powers/personal/categories` | Return personal power categories |
| GET | `/api/powers/professional` | Return the professional powers list |
| POST | `/api/auth/register` | Register a user; password is hashed with bcryptjs |
| POST | `/api/auth/login` | Check the supplied email and password |
| POST | `/api/selections` | Save or update a user's power selections |
| GET | `/api/selections/:userId` | Retrieve saved selections for a user |

## Run locally

Prerequisites: Node.js, npm, and access to a MongoDB database.

1. Clone the repository:

   ```bash
   git clone https://github.com/venkygoud4518-oss/personal-powers-backend.git
   cd personal-powers-backend
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Create a local `.env` file in the project root:

   ```env
   MONGODB_URI=your_mongodb_connection_string
   PORT=5001
   ```

   Keep real credentials private. The repository's `.gitignore` excludes `.env`.

4. Start the API:

   ```bash
   node server.js
   ```

5. Check the status endpoint:

   ```text
   http://localhost:5001/
   ```

The server uses port `5001` by default and reads `PORT` when supplied.

## Data collections

The server connects to the MongoDB database named `personal-powers` and uses:

- `users` — registered user records
- `selections` — saved personal/professional power selections

## Important implementation notes

- The current source hashes passwords with bcryptjs.
- A JWT package is listed in dependencies, but the reviewed login route does not currently issue a JWT or establish a server-side session.
- Add production-grade validation, authentication/session management, rate limiting, restrictive CORS configuration, and robust database connection handling before using this API with real users.
- Never commit a real MongoDB connection string, passwords, tokens, or other secrets.
- Share only project material and data that you are authorised to publish.

## Repository structure

```text
.
├── powers.js       # Personal and professional power data
├── server.js       # Express app and API routes
├── package.json
├── package-lock.json
└── .gitignore
```

This README documents the repository source inspected on 1 December 2026.
