# How to Host this App for FREE on the Internet

I have configured the internal system to run on **PostgreSQL**, which is the required database structure for free serverless hosts like Vercel. 

To easily put this on the internet for yourself or your friends:

### 1. Set up a Free Postgres Database
1. Go to [Neon.tech](https://neon.tech) and sign in with GitHub.
2. Create a Free Project.
3. Once created, it will give you a **Postgres Connection String** (looks like `postgresql://USER:PASSWORD@ep-xxx-xxx.us-east-2.aws.neon.tech/neondb?sslmode=require`). Copy this!

### 2. Push to GitHub
1. Open the project folder `e:\kashyap\Attendance-Management\temp-app` in your Terminal.
2. Run `git add .` then `git commit -m "Ready for deploy"`
3. Create a new repository on your GitHub account.
4. Run `git remote add origin <YOUR_GITHUB_REPO_URL>`
5. Run `git push -u origin master`

### 3. Connect to Vercel
1. Go to [Vercel.com](https://vercel.com) and sign in with GitHub.
2. Click **"Add New..." -> "Project"** and select the repository you just created.
3. Before clicking Deploy, open the **Environment Variables** tab.
4. Add the following variables:
   - **Key**: `DATABASE_URL`
   - **Value**: *(Paste the Connection String from Neon here)*
   
   - **Key**: `JWT_SECRET`
   - **Value**: *(Type a random, long string of letters and numbers. E.g. `mySuperSecretSecureString492190`)*

### 4. Deploy
1. Open the **Build & Development Settings** overrides.
2. Override the **Build Command** to:
   ```bash
   npx prisma generate && next build
   ```
3. Click **Deploy**. That's it! Vercel's cloud servers will securely compile your system without Windows CLI errors and give you a live shareable URL!
