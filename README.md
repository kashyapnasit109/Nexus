# NEXUS COMMAND: Complete Project Guide (Layman's Edition)

Welcome to the **NEXUS Command Center** repository! 

This guide is written specifically for you—or anyone in the future—who wants to understand exactly how this system was built from scratch, what each piece of technology does, and how to modify, run, or rebuild a system like this in the simplest terms possible.

---

## 🏗️ 1. the "Big Picture" – What Technologies Did We Use?

To build a modern web application, we split the architecture into three main parts: the **Frontend** (what the user sees), the **Backend** (the server logic), and the **Database** (where data lives). 

Here is the exact stack we used and *why*:

*   **Next.js (React Framework):** Next.js is the core engine of our entire project. It allows us to write React code (for the UI) and Server code (APIs) in the exact same folder. It handles the routing (how you go from `/login` to `/profile`) automatically.
*   **Vanilla CSS & Framer Motion:** Instead of using basic styling libraries, we used raw CSS (`globals.css`) for ultimate control over our dark, glassmorphic UI. To make things move (like the orbital trajectory rings or the custom cursor), we used **Framer Motion**, an industry-standard physics-based animation library.
*   **PostgreSQL (Hosted on Neon / Supabase):** This is our Database. It safely stores Users, Subjects, and Attendance records. You don't host this on your local laptop; instead, companies like **Neon** or **Supabase** host the database on the cloud for you, providing a URL to connect to it.
*   **Prisma (The ORM):** Writing raw SQL queries (like `SELECT * FROM users`) can be messy. Prisma acts as a "translator." We define what our data looks like in a simple file (`schema.prisma`), and Prisma writes all the database queries for us in clean JavaScript/TypeScript.
*   **Vercel:** This is where the website lives on the internet. Vercel actually created Next.js, so hosting a Next.js app on Vercel is just a one-click process. 

---

## 📂 2. Folder Structure: What Does Each File Do?

When you open the project folder (`temp-app`), here is a simple breakdown of what the most important files and folders actually do:

```text
temp-app/
├── prisma/                 # The Database "Blueprint" folder
│   └── schema.prisma       # Here we tell the database exactly what a User and a Subject look like.
├── public/                 # For static files like images (if any).
├── src/                    # The "Heart" of the application. All our code lives here.
│   ├── app/                # Next.js "App Router" Directory. Every folder matches a URL route.
│   │   ├── api/            # THIS IS OUR BACKEND SERVER.
│   │   │   ├── attendance/ # API logic that calculates the safe bunks and fetches subject data.
│   │   │   ├── auth/       # API logic for login, register, and logout.
│   │   │   └── subjects/   # API logic to add, edit, or delete a subject.
│   │   ├── login/          # The Frontend UI for the "localhost:3000/login" screen.
│   │   ├── schedule/       # The Frontend UI for adding new subjects.
│   │   ├── globals.css     # The master styling file. (Controls the dark background, hides the default cursor, etc.)
│   │   ├── layout.tsx      # The "Wrapper" around every single page. Our background canvas and custom cursor are injected here.
│   │   └── page.tsx        # The main Dashboard (NEXUS COMMAND home page).
│   ├── components/         # Reusable UI building blocks.
│   │   ├── CustomCursor.tsx    # The code that makes the liquid glowing cursor follow your mouse.
│   │   ├── OrbitalRing.tsx     # The SVG code that draws the circular trajectory progress bars.
│   │   ├── ParticleNetwork.tsx # The floating neural-network dots buzzing in the background.
│   │   └── Motion.tsx          # Reusable 3D Tilt Cards.
│   └── lib/                # Helper tools.
│       ├── jwt.ts          # Handles creating secure login tokens.
│       └── prisma.ts       # Initializes our database connection so we don't crash it with too many requests.
├── .env                    # [SUPER IMPORTANT] This hidden file stores your secret passwords and Database URLs. Never share it!
├── package.json            # A list of all the outside libraries we installed (like framer-motion, bcrypt, etc).
└── PROJECT_GUIDE.md        # The file you are reading right now!
```

---

## 🗄️ 3. How the Database (Neon/Supabase) Works

Your database is hosted in the cloud. We use **Prisma** to communicate with it.

### How to make changes to your Database in the future:
Let's say in the future you want to add a `profilePicture` to the User.

1. **Step 1: Edit the Blueprint.**
   Open `prisma/schema.prisma`. 
   Find the `model User { ... }` section and add your new line:
   ```prisma
   model User {
     id             String   @id @default(uuid())
     name           String
     profilePicture String?  // <-- This is the new field you added (? means optional)
   }
   ```
2. **Step 2: Tell Prisma to synchronize.**
   Open your computer's terminal, make sure you are in the `temp-app` folder, and type:
   ```bash
   npx prisma generate
   ```
   *This updates Prisma's internal memory so it understands the new blueprint.*
3. **Step 3: Push changes to Neon/Supabase.**
   Type:
   ```bash
   npx prisma db push
   ```
   *Prisma physically connects to Neon/Supabase over the internet and edits the real database tables for you automatically!*

---

## 🚀 4. How Vercel (Hosting) Was Set Up

Vercel is magical because it hooks directly into your GitHub repository.

**How we set it up (and how you can too):**
1. We uploaded all this code to your GitHub account as a Repository.
2. We went to `vercel.com`, clicked **"Add New Project"**, and connected your GitHub repository.
3. **The Secret Sauce (Environment Variables):** Vercel doesn't have your `.env` file (because it's blocked from uploading to GitHub for security). In the Vercel dashboard for your project, we went to **Settings -> Environment Variables** and pasted in:
   *   `DATABASE_URL`: Your Neon/Supabase connection string.
   *   `JWT_SECRET`: A random long password we invented so the login system stays encrypted.
4. **Deploy:** Vercel automatically runs the code, builds the complex 3D animations, and gives you a link (like `nexus-command-tracker.vercel.app`).
5. **Future Updates:** Whenever you make a change to the code on your computer, you just type `git commit` and `git push` to upload to GitHub. Vercel sees the change and automatically updates the live website!

---

## 💻 5. How to Run & Edit This Locally on Your Laptop

If you ever get a new laptop or want to test extreme changes without breaking the live website, follow these steps:

1. **Download the Code**
   Download or clone the folder onto your computer. Open the folder (`temp-app`) in **VS Code**.

2. **Open the Terminal in VS Code**
   Make sure the terminal path says `.../temp-app`

3. **Install the Modules**
   Run this command to download all the open-source libraries (Next.js, Framer Motion, etc) that make the app work:
   ```bash
   npm install
   ```

4. **Set Up the Secret Key (.env)**
   Create a single file named exactly `.env` in the root of `temp-app`. Paste this inside it:
   ```env
   # Replace the dummy string below with your real Supabase/Neon URL!
   DATABASE_URL="postgres://[username]:[password]@[host]/[databasename]?sslmode=require"
   JWT_SECRET="my_random_secret_key_for_logins_123"
   ```

5. **Sync Prisma**
   Because you just downloaded the code on a new machine, configure the database:
   ```bash
   npx prisma generate
   ```

6. **Start the Local Server**
   Type:
   ```bash
   npm run dev
   ```
   The terminal will say `ready - started server on 0.0.0.0:3000`.

7. **View the Magic**
   Open your browser (Chrome, Edge, etc) and go to:
   **`http://localhost:3000`**

Every time you hit "Save" on a file in VS Code (like changing a color in `globals.css` or text in `page.tsx`), the browser will automatically refresh instantly to show your changes!

---

*This concludes the layman's overview of the NEXUS Command Center. You are now equipped to navigate, configure, and alter the system's core architecture indefinitely.*

---

## ⚖️ 6. License & Copyright

**© 2026 kashyapnasit109. All Rights Reserved.**

This project is publicly visible for educational and portfolio demonstration purposes. However, **no one is permitted to directly copy, modify, distribute, or derive work from this source code without explicit written permission.** 

If you wish to use, adapt, or build upon this project, you must first reach out and ask for permission.
