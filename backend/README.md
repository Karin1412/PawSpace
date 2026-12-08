# PawSpace Backend 3.0 — Node 26 migration preview

Based on Backend Foundation. Existing routes and Socket.IO preserved. JWT migrated from jsonwebtoken to jose (HS256); async signing and verification. Express 5, native watch, updated dependencies, Helmet, auth rate limit and Zod auth input validation.

Windows PowerShell: open backend, copy your existing .env from Foundation (do not share it), then `npm.cmd install` and `npm.cmd run dev`. If no .env, copy .env.example and configure MONGO_URI (Atlas pawspace_db), JWT_SECRET (32+ characters), NODE_ENV=development. Check http://127.0.0.1:5000/api/health. No need to recreate Atlas. Cloudinary required for actual image uploads; AI service separate.

No lockfile supplied: npm registry inaccessible in build environment. Generate it with npm install and retain it. Syntax checked on Node 22 only; Node 26, dependency installation, database and realtime integration not verified. Admin separation, full moderation, and frontend integration remain pending. Not production-ready.
